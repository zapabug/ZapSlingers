'use strict';
import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { GameSettingsProfile } from '../config/gameSettings';
import { GameEndResult, ProjectilePathData, GameStateUpdateEventContent } from '../types/game';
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
import { saveGameStateToCache, loadGameStateFromCache } from '../utils/gameStateCache';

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
        const prevRound = currentRound; // Capture round that just ended
        const updatedScore = [...score] as [number, number];
        let roundWinnerPubkey: string | undefined | null = undefined;

        if (winningPlayerIndex !== null) {
            updatedScore[winningPlayerIndex]++;
            if (opponentPubkey) { // Ensure opponentPubkey exists for multiplayer context
                roundWinnerPubkey = winningPlayerIndex === myPlayerIndex ? localPlayerPubkey : opponentPubkey;
            }
        }

        setScore(updatedScore);

        const gameResult = gameRules.checkGameWinner(updatedScore, currentRound, playerStateHook.playerStates);
        
        if (gameResult.winnerIndex !== null || (gameResult.reason !== 'score' && currentRound >= settings.MAX_ROUNDS) ) { // Adjusted game end condition slightly
            // Game has ended
            const finalScoreToUse = gameResult.reason === 'hp_tiebreaker' && gameResult.winnerIndex !== null
                ? (gameResult.winnerIndex === 0 ? [Math.ceil(settings.MAX_ROUNDS / 2), updatedScore[1]] : [updatedScore[0], Math.ceil(settings.MAX_ROUNDS / 2)])
                : updatedScore;
            
            let gameWinnerPubkeyForEvent: string | undefined = undefined;
            if (gameResult.winnerIndex !== null && opponentPubkey) {
                gameWinnerPubkeyForEvent = gameResult.winnerIndex === myPlayerIndex ? localPlayerPubkey : opponentPubkey;
            } // if gameResult.winnerIndex is null (draw), gameWinnerPubkeyForEvent remains undefined, which is correct for the type.

            if (mode === 'multiplayer' && myPlayerIndex === 0 && nostrEventsRef.current && activeGameSeed) {
                // Construct player progress for publishing
                const p0State = playerStateHook.playerStates[0];
                const p1State = playerStateHook.playerStates[1];
                const player0Progress = {
                    hp: p0State.hp,
                    usedAbilities: Array.from(p0State.usedAbilities),
                    isVulnerable: p0State.isVulnerable,
                };
                const player1Progress = {
                    hp: p1State.hp,
                    usedAbilities: Array.from(p1State.usedAbilities),
                    isVulnerable: p1State.isVulnerable,
                };

                const gameStateContent = {
                    // matchId: activeGameSeed, // Not needed here, publishGameStateUpdateEvent adds it
                    roundEnded: prevRound,
                    nextRound: prevRound, // Or prevRound + 1, indicates game is over past this round.
                    scoreP0: finalScoreToUse[0],
                    scoreP1: finalScoreToUse[1],
                    player0Progress: player0Progress,
                    player1Progress: player1Progress,
                    roundWinnerPubkey: roundWinnerPubkey, // Winner of the final round (can be string | undefined | null, ensure compatible)
                    gameWinnerPubkey: gameWinnerPubkeyForEvent, // Correctly string | undefined
                };
                nostrEventsRef.current.publishGameStateUpdateEvent(gameStateContent)
                    .catch(err => console.error("[useGameLoop] Error publishing final GameStateUpdate:", err));
                saveGameStateToCache(activeGameSeed, prevRound, finalScoreToUse[0], finalScoreToUse[1], player0Progress, player1Progress);
                // Consider clearGameStateFromCache(activeGameSeed) here if desired after game over.
            }
            
            onGameEnd({
                winnerIndex: gameResult.winnerIndex,
                finalScore: finalScoreToUse as [number, number],
                reason: gameResult.reason
            });
        } else {
            // Continue to next round
            const nextRound = currentRound + 1;
            const startingPlayerIndex: 0 | 1 = (nextRound % 2 === 1) ? 0 : 1;
            
            setCurrentRound(nextRound);
            // Score already set
            if (mode === 'multiplayer' && myPlayerIndex === 0 && nostrEventsRef.current && activeGameSeed) {
                // Construct player progress for publishing (current state before reset for new round)
                const p0State = playerStateHook.playerStates[0];
                const p1State = playerStateHook.playerStates[1];
                const player0Progress = {
                    hp: p0State.hp,
                    usedAbilities: Array.from(p0State.usedAbilities),
                    isVulnerable: p0State.isVulnerable,
                };
                const player1Progress = {
                    hp: p1State.hp,
                    usedAbilities: Array.from(p1State.usedAbilities),
                    isVulnerable: p1State.isVulnerable,
                };
                
                const gameStateContent = {
                    // matchId: activeGameSeed, // Not needed here
                    roundEnded: prevRound,
                    nextRound: nextRound,
                    scoreP0: updatedScore[0],
                    scoreP1: updatedScore[1],
                    player0Progress: player0Progress,
                    player1Progress: player1Progress,
                    roundWinnerPubkey: roundWinnerPubkey, // ensure compatible (string | undefined | null)
                    gameWinnerPubkey: undefined, // Game not over yet, so explicitly undefined
                };
                nostrEventsRef.current.publishGameStateUpdateEvent(gameStateContent)
                    .catch(err => console.error("[useGameLoop] Error publishing GameStateUpdate for next round:", err));
                saveGameStateToCache(activeGameSeed, nextRound, updatedScore[0], updatedScore[1], player0Progress, player1Progress);
            }

            regenerateLevel();
            playerStateHook.resetPlayerStatesForNewRound();
            turnManager.setTurn(startingPlayerIndex);
            if (gameActionsRef.current) {
                gameActionsRef.current.resetForNewRound();
            }
        }
    }, [currentRound, score, settings.MAX_ROUNDS, gameRules, playerStateHook, onGameEnd, regenerateLevel, turnManager, mode, myPlayerIndex, nostrEventsRef, activeGameSeed, localPlayerPubkey, opponentPubkey, setCurrentRound, setScore]);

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
        
            if (gameActionsRef.current) {
            if (mode === 'multiplayer') {
                // In multiplayer, only affect the local player's projectile active state
                if (firedByPlayerIndex === myPlayerIndex) {
                    gameActionsRef.current.setProjectileActiveState(myPlayerIndex, false);
                }
            } else { 
                // In practice or custom mode, the projectile belongs to the player who fired it
                gameActionsRef.current.setProjectileActiveState(firedByPlayerIndex, false);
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

    const handleGameStateUpdateReceived = useCallback((gameState: GameStateUpdateEventContent) => {
        if (!activeGameSeed || gameState.matchId !== activeGameSeed) {
            console.warn('[useGameLoop] Received GameStateUpdate for wrong matchId. Ignoring.', gameState);
            return;
        }

        console.log('[useGameLoop] Received GameStateUpdate from P0:', gameState);
        setCurrentRound(gameState.nextRound);
        setScore([gameState.scoreP0, gameState.scoreP1]);

        // Update player states if progress info is available
        if (gameState.player0Progress) {
            playerStateHook.setPlayerProgressState(0, gameState.player0Progress);
        }
        if (gameState.player1Progress) {
            playerStateHook.setPlayerProgressState(1, gameState.player1Progress);
        }

        saveGameStateToCache(activeGameSeed, gameState.nextRound, gameState.scoreP0, gameState.scoreP1);

        // Check for game over condition from the event
        if (gameState.gameWinnerPubkey !== undefined && onGameEnd) { 
            let winnerIndex: 0 | 1 | null = null;
            if (gameState.gameWinnerPubkey === localPlayerPubkey) {
                winnerIndex = myPlayerIndex;
            } else if (opponentPubkey && gameState.gameWinnerPubkey === opponentPubkey) {
                winnerIndex = myPlayerIndex === 0 ? 1 : 0;
            } else if (gameState.gameWinnerPubkey === null) { 
                winnerIndex = null;
            }
            
            console.log(`[useGameLoop] Game ended by GameStateUpdate. Winner Pubkey: ${gameState.gameWinnerPubkey}, Index: ${winnerIndex}`);
            onGameEnd({
                winnerIndex: winnerIndex,
                finalScore: [gameState.scoreP0, gameState.scoreP1],
                reason: 'score' 
            });
        }
    }, [activeGameSeed, myPlayerIndex, opponentPubkey, localPlayerPubkey, onGameEnd, setCurrentRound, setScore, playerStateHook]);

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
        onGameStateUpdateReceived: handleGameStateUpdateReceived,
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

    // Initial Game State and Turn Synchronization for Multiplayer
    useEffect(() => {
        if (mode !== 'multiplayer' || !ndk || !activeGameSeed || !localPlayerPubkey || !opponentPubkey || !nostrEventsRef.current || !turnManager) {
            if (mode !== 'multiplayer' && turnManager && !turnManager.isInitialTurnSyncd) {
                turnManager.determineInitialTurn(0); // Practice/Custom mode: P0 starts, mark sync done
            }
            return;
        }

        const initializeMultiplayerGame = async () => {
            console.log('[useGameLoop] Initializing multiplayer game state...');
            let initialRound = 1;
            let initialScoreP0 = 0;
            let initialScoreP1 = 0;
            let gameAlreadyEnded = false;

            // 1. Try to load from cache (optimistic UI update)
            const cachedState = loadGameStateFromCache(activeGameSeed);
            if (cachedState) {
                console.log('[useGameLoop] Loaded from cache:', cachedState);
                initialRound = cachedState.round;
                initialScoreP0 = cachedState.scoreP0;
                initialScoreP1 = cachedState.scoreP1;
                setCurrentRound(initialRound);
                setScore([initialScoreP0, initialScoreP1]);

                // Restore player progress from cache if available
                if (cachedState.player0Progress) {
                    playerStateHook.setPlayerProgressState(0, cachedState.player0Progress);
                }
                if (cachedState.player1Progress) {
                    playerStateHook.setPlayerProgressState(1, cachedState.player1Progress);
                }
            }

            // 2. Fetch latest game state from Nostr (source of truth)
            // Ensure nostrEventsRef.current is available before calling its methods
            if (!nostrEventsRef.current) {
                console.error("[useGameLoop] nostrEventsRef.current is null during multiplayer init. Aborting init.");
                // Optionally, set turnManager to syncd with a default to prevent loops if this path is problematic
                if (turnManager && !turnManager.isInitialTurnSyncd) turnManager.determineInitialTurn(0);
                return;
            }
            const latestNostrGameState = await nostrEventsRef.current.fetchLatestGameState();
            if (latestNostrGameState) {
                console.log('[useGameLoop] Fetched from Nostr:', latestNostrGameState);
                initialRound = latestNostrGameState.nextRound;
                initialScoreP0 = latestNostrGameState.scoreP0;
                initialScoreP1 = latestNostrGameState.scoreP1;
                setCurrentRound(initialRound);
                setScore([initialScoreP0, initialScoreP1]);

                // Restore player progress from fetched state
                if (latestNostrGameState.player0Progress) {
                    playerStateHook.setPlayerProgressState(0, latestNostrGameState.player0Progress);
                }
                if (latestNostrGameState.player1Progress) {
                    playerStateHook.setPlayerProgressState(1, latestNostrGameState.player1Progress);
                }
                
                saveGameStateToCache(activeGameSeed, initialRound, initialScoreP0, initialScoreP1, latestNostrGameState.player0Progress, latestNostrGameState.player1Progress);

                if (latestNostrGameState.gameWinnerPubkey !== undefined) {
                    console.log('[useGameLoop] Game already ended per Nostr state.');
                    // onGameEnd will be called by handleGameStateUpdateReceived if this event is also live-processed,
                    // or we can call it here. For safety, let handleGameStateUpdateReceived manage it if it arrives live.
                    // However, if it *only* comes from fetch, we need to handle it.
                    // We check if onGameEnd is defined before calling it directly.
                    if (onGameEnd) {
                        let winnerIndex: 0 | 1 | null = null;
                        if (latestNostrGameState.gameWinnerPubkey === localPlayerPubkey) winnerIndex = myPlayerIndex;
                        else if (opponentPubkey && latestNostrGameState.gameWinnerPubkey === opponentPubkey) winnerIndex = myPlayerIndex === 0 ? 1 : 0;
                        else if (latestNostrGameState.gameWinnerPubkey === null) winnerIndex = null;
                        
                        onGameEnd({
                             winnerIndex: winnerIndex, 
                             finalScore: [initialScoreP0, initialScoreP1], 
                             reason: 'score' 
                        });
                    }
                    gameAlreadyEnded = true; // Prevent fetching fire events if game is over
                }
            } else if (!cachedState) {
                // No Nostr state and no cache - brand new game, save defaults
                console.log('[useGameLoop] New game: No cache, no Nostr state. Saving defaults.');
                const defaultP0Progress: import('../types/game').PlayerGameProgressState = { hp: settings.MAX_HP, usedAbilities: [], isVulnerable: false };
                const defaultP1Progress: import('../types/game').PlayerGameProgressState = { hp: settings.MAX_HP, usedAbilities: [], isVulnerable: false };
                saveGameStateToCache(activeGameSeed, initialRound, initialScoreP0, initialScoreP1, defaultP0Progress, defaultP1Progress);
            }

            if (gameAlreadyEnded) {
                console.log('[useGameLoop] Game ended during init, skipping turn sync.');
                // Call determineInitialTurn to set isInitialTurnSyncd to true
                if (turnManager) turnManager.determineInitialTurn(0); 
                return;
            }
            
            // 3. Fetch historical fire events for the current round to determine current player
            // TODO: Modify fetchHistoricalFireEvents to accept a `roundNumber` or filter by `since` based on round start
            // For now, it fetches all; this might lead to incorrect turn if round > 1 after refresh.
            // A temporary workaround: if round > 1, we assume turn might be P0 or rely on live events to correct.
            // This needs a robust solution for determining current player in a restored round.
            if (!turnManager.isInitialTurnSyncd) {
                console.log(`[useGameLoop] Attempting turn sync for round ${initialRound}.`);
                try {
                    // Ensure nostrEventsRef.current is available
                    if (!nostrEventsRef.current) {
                        console.error("[useGameLoop] nostrEventsRef.current is null during turn sync. Using fallback.");
                        turnManager.determineInitialTurn(0); // Fallback
                        return;
                    }
                    const fireEventCount = await nostrEventsRef.current.fetchHistoricalFireEvents(/* initialRound */);
                    turnManager.determineInitialTurn(fireEventCount);
                    console.log(`[useGameLoop] Turn sync complete. Current player for round ${initialRound} determined.`);
                } catch (error) {
                    console.error('[useGameLoop] Error during fetchHistoricalFireEvents for turn sync:', error);
                    turnManager.determineInitialTurn(0); // Fallback to P0
                }
            } else {
                console.log('[useGameLoop] Initial turn already synchronized.');
            }
        };

        if (!turnManager.isInitialTurnSyncd) {
            initializeMultiplayerGame().catch(err => {
                console.error("[useGameLoop] Error during initializeMultiplayerGame:", err);
                // Fallback: allow game to proceed, mark sync as done with P0 turn
                if (turnManager && !turnManager.isInitialTurnSyncd) { 
                    turnManager.determineInitialTurn(0);
                }
            });
        }
    // Dependencies need to be carefully managed for this effect
    // eslint-disable-next-line react-hooks/exhaustive-deps 
    }, [mode, ndk, activeGameSeed, localPlayerPubkey, opponentPubkey, nostrEventsRef.current, turnManager, myPlayerIndex, onGameEnd, setCurrentRound, setScore, playerStateHook]); // Added playerStateHook to dependency array of this useEffect for initializeMultiplayerGame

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
