'use strict';
import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { GameSettingsProfile } from '../config/gameSettings';
import { GameEndResult, ProjectilePathData } from '../types/game';
import { AbilityType } from '../components/ui_overlays/ActionButtons';
import { InitialGamePositions, useGameInitialization } from './useGameInitialization';
import { usePlayerState } from './usePlayerState';
import { useTurnManager } from './useTurnManager';
import { useGameRules } from './useGameRules';
import { useGameActions } from './useGameActions';
import { useGameNostrEvents } from './useGameNostrEvents';
import { useShotTracers } from './useShotTracers';
import { useMatterPhysics, MatterPhysicsHandles } from './useMatterPhysics';
import NDK from '@nostr-dev-kit/ndk';

export interface UseGameLoopProps {
    settings: GameSettingsProfile;
    mode: 'practice' | 'multiplayer' | 'custom';
    localPlayerPubkey: string;
    opponentPubkey?: string;
    onGameEnd: (result: GameEndResult) => void;
    ndk?: NDK;
    activeGameSeed?: string;
}

export interface UseGameLoopReturn {
    // From usePlayerState
    playerStates: [import('../types/game').PlayerState, import('../types/game').PlayerState];
    // From useTurnManager
    currentPlayerIndex: 0 | 1;
    // From useGameActions
    aimStates: [{ angle: number; power: number }, { angle: number; power: number }];
    selectedAbility: AbilityType | null;
    handleAimChange: (aim: { angle: number; power: number }) => void;
    handleFire: () => void;
    handleSelectAbility: (abilityType: AbilityType) => void;
    // Game state
    levelData: InitialGamePositions | null;
    score: [number, number];
    currentRound: number;
    myPlayerIndex: 0 | 1;
    // Physics and rendering
    physicsHandles: MatterPhysicsHandles | null;
    lastShotTraces: { [key in 0 | 1]: Matter.Vector[][] };
    shotTracerHandlerFunctions: ReturnType<typeof useShotTracers>['handlers'];
    settings: GameSettingsProfile;
}

export function useGameLoop({
    settings,
    mode,
    localPlayerPubkey,
    opponentPubkey,
    onGameEnd,
    ndk,
    activeGameSeed,
}: UseGameLoopProps): UseGameLoopReturn {
    // Validate multiplayer requirements
    if (mode === 'multiplayer' && (!ndk || !activeGameSeed || !opponentPubkey)) {
        throw new Error("useGameLoop: NDK, activeGameSeed, and opponentPubkey required for multiplayer.");
    }

    // Determine player indices
    const myPlayerIndex = useMemo(() => {
        if (mode === 'practice' || !opponentPubkey) {
            return 0 as 0 | 1;
        }
        const sortedPubkeys = [localPlayerPubkey, opponentPubkey].sort();
        return (localPlayerPubkey === sortedPubkeys[0] ? 0 : 1) as 0 | 1;
    }, [mode, localPlayerPubkey, opponentPubkey]);

    // Game state
    const [score, setScore] = useState<[number, number]>([0, 0]);
    const [currentRound, setCurrentRound] = useState<number>(1);
    const lastShotDidHitOpponentRef = useRef<boolean>(false);
    const shotResolvedSentForCurrentLocalShotRef = useRef(false);

    // Generate seed for level initialization
    const seedForInitialization = useMemo(() => {
        if (mode === 'multiplayer' && activeGameSeed) {
            return activeGameSeed;
        }
        return Date.now().toString() + Math.random().toString().substring(2);
    }, [mode, activeGameSeed]);

    // Initialize sub-hooks
    const { levelData, regenerateLevel } = useGameInitialization(settings, seedForInitialization, currentRound);
    const { handlers: shotTracerHandlerFunctions, lastShotTraces } = useShotTracers();
    
    const playerStateHook = usePlayerState({ settings });
    const gameRules = useGameRules({ settings });
    const turnManager = useTurnManager({ mode });
    
    // Forward declarations for hooks due to circular dependencies in callbacks
    const gameActionsRef = useRef<ReturnType<typeof useGameActions> | null>(null);
    const nostrEventsRef = useRef<ReturnType<typeof useGameNostrEvents> | null>(null);

    // Handle round completion
    const handleRoundCompletion = useCallback((winningPlayerIndex: 0 | 1 | null) => {
        const updatedScore = [...score] as [number, number];
        if (winningPlayerIndex !== null) {
            updatedScore[winningPlayerIndex]++;
        }
        setScore(updatedScore);

        const gameResult = gameRules.checkGameWinner(updatedScore, currentRound, playerStateHook.playerStates);
        
        if (gameResult.winnerIndex !== null || gameResult.reason !== 'score') {
            // Game has ended
            const finalScore = gameResult.reason === 'hp_tiebreaker' && gameResult.winnerIndex !== null
                ? (gameResult.winnerIndex === 0 ? [Math.ceil(settings.MAX_ROUNDS / 2), updatedScore[1]] : [updatedScore[0], Math.ceil(settings.MAX_ROUNDS / 2)])
                : updatedScore;
            
            onGameEnd({
                winnerIndex: gameResult.winnerIndex,
                finalScore: finalScore as [number, number],
                reason: gameResult.reason
            });
        } else {
            // Continue to next round
            const nextRound = currentRound + 1;
            const startingPlayerIndex: 0 | 1 = (nextRound % 2 === 1) ? 0 : 1;
            
            setCurrentRound(nextRound);
            regenerateLevel();
            playerStateHook.resetPlayerStatesForNewRound();
            turnManager.setTurn(startingPlayerIndex);
            if (gameActionsRef.current) {
                gameActionsRef.current.setLocalPlayerProjectileActive(false);
                gameActionsRef.current.resetForNewRound();
            }
        }
    }, [currentRound, score, settings.MAX_ROUNDS, gameRules, playerStateHook, onGameEnd, regenerateLevel, turnManager]);

    // Handle player hit
    const handlePlayerHit = useCallback((hitPlayerIndex: 0 | 1, firingPlayerIndex: 0 | 1, projectileType: AbilityType | 'standard') => {
        console.log(`[useGameLoop] handlePlayerHit: P${firingPlayerIndex} (Type: ${projectileType}) hit P${hitPlayerIndex}.`);
        
        // Apply damage
        const damage = gameRules.calculateDamage(projectileType);
        // Capture the updated player states directly from applyDamage
        const updatedPlayerStates = playerStateHook.applyDamage(hitPlayerIndex, damage);
        
        // Track if local player hit opponent
        if (firingPlayerIndex === myPlayerIndex && hitPlayerIndex !== myPlayerIndex) {
            lastShotDidHitOpponentRef.current = true;
        }
        
        // Check for round winner using the updated states
        const roundWinner = gameRules.checkRoundWinner(
            updatedPlayerStates, // Use the directly updated states
            hitPlayerIndex,
            firingPlayerIndex,
            projectileType
        );
        
        if (roundWinner !== null) {
            handleRoundCompletion(roundWinner);
        }
    }, [gameRules, playerStateHook, myPlayerIndex, handleRoundCompletion]);

    // Handle projectile resolved
    const handleProjectileResolved = useCallback((path: ProjectilePathData, firedByPlayerIndex: 0 | 1) => {
        console.log(`[useGameLoop] handleProjectileResolved: P${firedByPlayerIndex}'s shot resolved.`);
        
        // Mark projectile as no longer active
        if ((mode === 'multiplayer' && firedByPlayerIndex === myPlayerIndex) || 
            (mode === 'practice' && firedByPlayerIndex === turnManager.currentPlayerIndex)) {
            if (gameActionsRef.current) {
                gameActionsRef.current.setLocalPlayerProjectileActive(false);
            }
        }
        
        // Publish shot resolved event in multiplayer
        if (mode === 'multiplayer' && firedByPlayerIndex === myPlayerIndex && !shotResolvedSentForCurrentLocalShotRef.current) {
            shotResolvedSentForCurrentLocalShotRef.current = true;
            const hitTarget = lastShotDidHitOpponentRef.current;
            lastShotDidHitOpponentRef.current = false;
            
            if (nostrEventsRef.current) {
                nostrEventsRef.current.publishShotResolvedEvent(path, hitTarget).catch(err => {
                    console.error('[useGameLoop] Error publishing shot resolved:', err);
                });
            }
        }
    }, [mode, myPlayerIndex, turnManager]);

    // Initialize physics with stable refs
    const handlePlayerHitRef = useRef(handlePlayerHit);
    const handleProjectileResolvedRef = useRef(handleProjectileResolved);
    
    useEffect(() => {
        handlePlayerHitRef.current = handlePlayerHit;
    }, [handlePlayerHit]);
    
    useEffect(() => {
        handleProjectileResolvedRef.current = handleProjectileResolved;
    }, [handleProjectileResolved]);

    const physicsHandles = useMatterPhysics({
        settings,
        levelData,
        shotTracerHandlers: shotTracerHandlerFunctions,
        onPlayerHit: handlePlayerHitRef.current,
        onProjectileResolved: handleProjectileResolvedRef.current,
    });

    // Effect to Reset Physics when Level Data Changes
    useEffect(() => {
        console.log('[useGameLoop] Physics Reset Effect Triggered. levelData:', levelData, 'physicsHandles:', !!physicsHandles, 'resetPhysics available:', !!physicsHandles?.resetPhysics);
        // Ensure both levelData and the resetPhysics function are available
        if (levelData && physicsHandles?.resetPhysics) {
            console.log('[useGameLoop] Conditions met! Resetting physics engine with levelData:', levelData);
            physicsHandles.resetPhysics(levelData);
        } else {
            console.log('[useGameLoop] Conditions NOT met for physics reset.');
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [levelData, physicsHandles?.resetPhysics]); // Depend on levelData and the resetPhysics function identity

    // Callbacks for useGameNostrEvents - must be defined before nostrEvents hook itself
    const handleOpponentFire = useCallback((event: import('../types/game').FireActionEvent) => {
        const opponentIndex = myPlayerIndex === 0 ? 1 : 0;
        
        if (event.ability) {
            playerStateHook.applyAbilityCost(opponentIndex, event.ability as AbilityType);
        }
        
        if (physicsHandles) {
            physicsHandles.setShipAim(opponentIndex, event.aim.angle);
            const scaledPower = event.aim.power / 20;
            physicsHandles.fireProjectile(opponentIndex, scaledPower, event.ability as AbilityType | null);
        }
        
        turnManager.setTurn(myPlayerIndex);
    }, [myPlayerIndex, playerStateHook, physicsHandles, turnManager]);

    const handleOpponentShotResolved = useCallback((event: import('../types/game').ShotResolvedEvent) => {
        const opponentIndex = myPlayerIndex === 0 ? 1 : 0;
        shotTracerHandlerFunctions.addOpponentTrace(opponentIndex, event.path);
    }, [myPlayerIndex, shotTracerHandlerFunctions]);

    // Initialize Nostr events (now before gameActions)
    const nostrEvents = useGameNostrEvents({
        ndk,
        opponentPubkey,
        activeGameSeed,
        localPlayerPubkey,
        onOpponentFire: handleOpponentFire,
        onOpponentShotResolved: handleOpponentShotResolved,
    });
    // Assign to ref after initialization
    nostrEventsRef.current = nostrEvents;

    // Initialize game actions
    const gameActions = useGameActions({
        mode,
        myPlayerIndex,
        currentPlayerIndex: turnManager.currentPlayerIndex,
        physicsHandles,
        settings,
        playerStates: playerStateHook.playerStates,
        onFire: async (playerIndex, aim, ability) => {
            // Apply ability cost if used
            if (ability) {
                playerStateHook.applyAbilityCost(playerIndex, ability);
            }
            
            // Reset shot resolved flag
            if (playerIndex === myPlayerIndex) {
                shotResolvedSentForCurrentLocalShotRef.current = false;
                lastShotDidHitOpponentRef.current = false;
            }
            
            // Publish fire event in multiplayer
            if (mode === 'multiplayer') {
                if (nostrEventsRef.current) {
                    await nostrEventsRef.current.publishFireEvent(aim, ability);
                }
                // Switch turn after firing in multiplayer
                turnManager.setTurn(myPlayerIndex === 0 ? 1 : 0);
            } else if (mode === 'practice') {
                // Switch turn after firing in practice
                turnManager.switchToNextPlayer();
            }
        },
    });
    // Assign to ref after initialization
    gameActionsRef.current = gameActions;

    // Initial turn synchronization for multiplayer
    useEffect(() => {
        // Original logic did not explicitly wait for isRelayPoolReady before this initial fetch,
        // only that NDK instance and game parameters were available.
        if (mode === 'multiplayer' && 
            !turnManager.isInitialTurnSyncd && 
            nostrEventsRef.current && // Ensure nostrEvents hook is initialized
            ndk && activeGameSeed && localPlayerPubkey && opponentPubkey) { // Ensure NDK and game params are present, like original
            
            console.log('[useGameLoop] Attempting initial turn synchronization via fetchHistoricalFireEvents.');
            nostrEventsRef.current.fetchHistoricalFireEvents().then(eventCount => {
                turnManager.determineInitialTurn(eventCount);
            }).catch(error => {
                console.error('[useGameLoop] Error during fetchHistoricalFireEvents for initial turn sync:', error);
                // Fallback or error state? Original allowed game to proceed, potentially desynced.
                // For now, marking as syncd to allow game to attempt to proceed.
                turnManager.determineInitialTurn(0); // Or handle error more explicitly
            });
        } else if (mode !== 'multiplayer' && !turnManager.isInitialTurnSyncd) {
            // For non-multiplayer, mark sync as done if not already
            turnManager.determineInitialTurn(0); // Effectively sets turn to P0 and marks syncd
        }
    }, [mode, turnManager, nostrEventsRef, ndk, activeGameSeed, localPlayerPubkey, opponentPubkey]);

    // Clear shot tracer on new game
    useEffect(() => {
        if (activeGameSeed) {
            shotTracerHandlerFunctions.resetTraces();
        }
    }, [activeGameSeed, shotTracerHandlerFunctions]);

    return {
        // Player state
        playerStates: playerStateHook.playerStates,
        // Turn management
        currentPlayerIndex: turnManager.currentPlayerIndex,
        // Game actions
        aimStates: gameActions.aimStates,
        selectedAbility: gameActions.selectedAbility,
        handleAimChange: gameActions.handleAimChange,
        handleFire: gameActions.handleFire,
        handleSelectAbility: gameActions.handleSelectAbility,
        // Game state
        levelData,
        score,
        currentRound,
        myPlayerIndex,
        // Physics and rendering
        physicsHandles,
        lastShotTraces,
        shotTracerHandlerFunctions,
        settings,
    };
}
