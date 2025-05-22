'use strict';
import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { AbilityType } from '../components/ui_overlays/ActionButtons';
import { InitialGamePositions, useGameInitialization } from './useGameInitialization';
import NDK, { NDKEvent, NDKFilter, NDKKind } from '@nostr-dev-kit/ndk';
import {
    PlayerState,
    FireActionEvent,
    ShotResolvedEvent,
    GameNostrEventContent,
    ProjectilePathData,
    GameEndResult,
} from '../types/game';
import { useShotTracers } from './useShotTracers';
import type { ProjectileBody } from './useShotTracers';
import { GameSettingsProfile } from '../config/gameSettings';
import { useMatterPhysics, MatterPhysicsHandles } from './useMatterPhysics';

// Constants removed - now come from settings
// export const MAX_ROUNDS = 3; // Moved to settings (if needed)

// Input Props for the hook
export interface UseGameLogicProps {
    settings: GameSettingsProfile; // Settings are now required
    mode: 'practice' | 'multiplayer' | 'custom'; // Added 'custom' mode
    localPlayerPubkey: string;
    opponentPubkey?: string; // Optional for practice/custom?
    onGameEnd: (result: GameEndResult) => void;
    ndk?: NDK;
    activeGameSeed?: string; // Make optional
}

// Define the type for the shot tracer handlers explicitly
interface ShotTracerHandlers {
    getLastCompletedPath: () => ProjectilePathData | null;
    handleProjectileFired: (projectile: ProjectileBody) => void;
    handleProjectileUpdate: (projectile: ProjectileBody) => void;
    handleProjectileRemoved: (projectile: ProjectileBody) => void;
    addOpponentTrace: (playerIndex: 0 | 1, path: ProjectilePathData) => void;
    resetTraces: () => void;
}

// Return value of the hook
export interface UseGameLogicReturn {
    playerStates: [PlayerState, PlayerState];
    currentPlayerIndex: 0 | 1;
    aimStates: [{ angle: number; power: number }, { angle: number; power: number }];
    selectedAbility: AbilityType | null;
    levelData: InitialGamePositions | null; // Can be null while initializing
    score: [number, number];
    currentRound: number;
    handleAimChange: (aim: { angle: number; power: number }) => void;
    handleFire: () => void;
    handleSelectAbility: (abilityType: AbilityType) => void;
    myPlayerIndex: 0 | 1;
    // Expose physics handles for the renderer
    physicsHandles: MatterPhysicsHandles | null;
    // Expose shot tracer data and handlers separately
    lastShotTraces: { [key in 0 | 1]: Matter.Vector[][] }; 
    shotTracerHandlerFunctions: ShotTracerHandlers; 
    settings: GameSettingsProfile;
}

export function useGameLogic({
    settings,
    mode,
    localPlayerPubkey,
    opponentPubkey,
    onGameEnd,
    ndk,
    activeGameSeed,
}: UseGameLogicProps): UseGameLogicReturn {
    // Ensure no empty destructuring here

    // --- NDK INSTANCE CHECK AT HOOK ENTRY ---
    console.log('[useGameLogic Init] Hook received NDK instance. Checking connected relays...');
    if (ndk) {
        const connectedRelays = ndk.pool?.connectedRelays() || [];
        console.log(`[useGameLogic Init] NDK connected relays at hook entry: ${connectedRelays.length}`);
        if (connectedRelays.length > 0) {
            console.log('[useGameLogic Init] Connected Relay URLs at hook entry:', connectedRelays.map(r => r.url));
        } else {
            console.log('[useGameLogic Init] No connected relays in NDK pool at hook entry.');
            console.log('[useGameLogic Init] NDK explicitRelayUrls at hook entry:', ndk.explicitRelayUrls);
        }
        console.log(`[useGameLogic Init] NDK Signer instance at hook entry: ${ndk.signer ? 'Exists' : 'NULL'}`);
    } else {
        console.warn('[useGameLogic Init] NDK instance is NULL or undefined at hook entry!');
    }
    // --- END NDK INSTANCE CHECK ---

    // Extract needed settings
    const {
        ABILITY_COST_HP,
        MAX_ABILITIES_TOTAL,
        MAX_ABILITIES_PER_TYPE,
        MAX_HP, // Use MAX_HP from settings
        MAX_ROUNDS, // Use MAX_ROUNDS from settings
    } = settings;
    // const MAX_HP = 100; // Removed, use from settings
    // const MAX_ROUNDS_INTERNAL = 3; // Removed, use from settings

    // --- Validate Multiplayer Props ---
    if (mode === 'multiplayer' && (!ndk || !activeGameSeed || !opponentPubkey)) {
        throw new Error("useGameLogic: NDK, activeGameSeed, and opponentPubkey required for multiplayer.");
    }

    // --- Determine Player Indices ---
    const { myPlayerIndex } = useMemo(() => {
        // In practice mode, local player is always P0, opponent is placeholder/same
        if (mode === 'practice' || !opponentPubkey) {
            return {
                myPlayerIndex: 0 as 0 | 1,
            };
        }
        // In multiplayer, sort pubkeys to determine P0 and P1 consistently
        const sortedPubkeys = [localPlayerPubkey, opponentPubkey].sort();
        const p0 = sortedPubkeys[0];
        const myIndex = localPlayerPubkey === p0 ? 0 : 1;
        return {
            myPlayerIndex: myIndex as 0 | 1,
        };
    }, [mode, localPlayerPubkey, opponentPubkey]);

    // --- State ---
    // const [levelData, setLevelData] = useState<InitialGamePositions | null>(null); // Now handled by useGameInitialization
    const [aimStates, setAimStates] = useState<[{ angle: number; power: number }, { angle: number; power: number }]>(
        [{ angle: 0, power: 50 }, { angle: 180, power: 50 }]
    );
    const [currentPlayerIndex, setCurrentPlayerIndex] = useState<0 | 1>(0); // Practice/Custom turn tracking?
    const [playerStates, setPlayerStates] = useState<[PlayerState, PlayerState]>([
        { hp: MAX_HP, usedAbilities: new Set(), isVulnerable: false },
        { hp: MAX_HP, usedAbilities: new Set(), isVulnerable: false },
    ]);
    const [selectedAbility, setSelectedAbility] = useState<AbilityType | null>(null);
    const [score, setScore] = useState<[number, number]>([0, 0]);
    const [currentRound, setCurrentRound] = useState<number>(1);
    const [isRelayPoolReady, setIsRelayPoolReady] = useState(false); // New state
    // const [allGameEventsRaw, setAllGameEventsRaw] = useState<NDKEvent[]>([]); // REMOVED - Events processed directly in NDK subscription

    // --- Refs ---
    const playerStatesRef = useRef(playerStates);
    useEffect(() => { playerStatesRef.current = playerStates; }, [playerStates]);
    const shotResolvedSentForCurrentLocalShotRef = useRef(false);
    const processedOpponentEventIdsRef = useRef(new Set<string>()); // Added ref for processed opponent event IDs

    const { handlers: shotTracerHandlerFunctions, lastShotTraces } = useShotTracers();

    // --- Game Initialization (for regenerateLevel, must be before callbacks using it) ---
    const seedForInitialization = useMemo(() => {
        if (mode === 'multiplayer' && activeGameSeed) {
            console.log(`[useGameLogic] Using provided seed for multiplayer: ${activeGameSeed}`);
            return activeGameSeed;
        }
        const randomSeed = Date.now().toString() + Math.random().toString().substring(2);
        console.log(`[useGameLogic] Generating random seed for practice/fallback: ${randomSeed}`);
        return randomSeed;
    }, [mode, activeGameSeed]);

    const { levelData, regenerateLevel } = useGameInitialization(settings, seedForInitialization); 

    // --- Core Game Logic Callbacks (Defined BEFORE physics and refs that use them) ---
    const handleRoundCompletion = useCallback((winningPlayerIndex: 0 | 1 | null) => {
        const updatedScore = [...score] as [number, number];
        if (winningPlayerIndex !== null) {
            updatedScore[winningPlayerIndex]++;
            console.log(`Round ${currentRound} won by Player ${winningPlayerIndex}. Score: ${updatedScore[0]}-${updatedScore[1]}`);
        } else {
            console.log(`Round ${currentRound} completed (No score). Score: ${updatedScore[0]}-${updatedScore[1]}`);
        }
        setScore(updatedScore);

        const roundsToWin = Math.ceil(MAX_ROUNDS / 2);
        const player0Wins = updatedScore[0] >= roundsToWin;
        const player1Wins = updatedScore[1] >= roundsToWin;
        const isFinalRound = currentRound >= MAX_ROUNDS;

        // Check game end conditions (win score reached OR final round completed)
        if ((mode === 'practice' || mode === 'custom') && (player0Wins || player1Wins || isFinalRound)) {
            let finalScore: [number, number] = [...updatedScore];
            let winnerIndex: 0 | 1 | null = null;
            let reason: GameEndResult['reason'] = 'score';

            if (player0Wins) {
                winnerIndex = 0;
            } else if (player1Wins) {
                winnerIndex = 1;
            } else if (isFinalRound) { // Final round, check for tie-breaker
                if (finalScore[0] === finalScore[1]) {
                    // HP Tie-breaker
                    const hp0 = playerStatesRef.current[0].hp;
                    const hp1 = playerStatesRef.current[1].hp;
                    if (hp0 > hp1) {
                        winnerIndex = 0;
                        finalScore = [roundsToWin, finalScore[1]]; // Assign win score
                    } else if (hp1 > hp0) {
                        winnerIndex = 1;
                        finalScore = [finalScore[0], roundsToWin]; // Assign win score
                    } else {
                        winnerIndex = null; // True draw
                    }
                    reason = 'hp_tiebreaker';
                } else { // Scores unequal on final round
                    winnerIndex = finalScore[0] > finalScore[1] ? 0 : 1;
                }
            } else {
                // Should not happen if logic above is correct
                winnerIndex = null;
                reason = 'error'; 
                console.error("Game Over in unexpected state!");
            }

            const result: GameEndResult = {
                winnerIndex,
                finalScore,
                reason,
            };

            onGameEnd(result);

        } else if (mode === 'practice' || mode === 'custom'){
            // Start Next Round logic
            console.log(`Starting Round ${currentRound + 1}`);
            const nextRound = currentRound + 1;
            // Determine starting player based on round number (P0 starts odd rounds, P1 starts even)
            const startingPlayerIndex: 0 | 1 = (nextRound % 2 === 1) ? 0 : 1;
            setCurrentRound(nextRound);

            regenerateLevel(); // Trigger level regeneration

            // Reset player states (HP, abilities, vulnerability)
            setPlayerStates([
                { hp: MAX_HP, usedAbilities: new Set(), isVulnerable: false },
                { hp: MAX_HP, usedAbilities: new Set(), isVulnerable: false }
            ]);
            setCurrentPlayerIndex(startingPlayerIndex); // Set who starts next round
            setSelectedAbility(null);
            setAimStates([{ angle: 0, power: 50 }, { angle: 180, power: 50 }]);

        } else if (mode === 'multiplayer') {
            // Multiplayer game end logic needs refinement.
            // For now, just end game if win condition met.
            // TODO: Handle ties/HP tiebreaker in multiplayer?
            if (player0Wins || player1Wins || isFinalRound) {
                const winnerIndex = player0Wins ? 0 : (player1Wins ? 1 : null);
                const reason: GameEndResult['reason'] = 'score'; // Basic reason for now
                const result: GameEndResult = {
                    winnerIndex,
                    finalScore: updatedScore,
                    reason,
                };
                onGameEnd(result);
            } else {
                // Multiplayer next round logic (unchanged)
                // ...
            }
        }
    }, [mode, currentRound, score, onGameEnd, MAX_ROUNDS, MAX_HP, regenerateLevel, playerStatesRef]);

    const handlePlayerHit = useCallback((hitPlayerIndex: 0 | 1, firingPlayerIndex: 0 | 1, projectileType: AbilityType | 'standard') => {
        console.log(`[useGameLogic] handlePlayerHit: P${firingPlayerIndex} (Type: ${projectileType}) hit P${hitPlayerIndex}.`);

        let determinedWinningPlayer: 0 | 1 | null = null;
        const ABILITY_USED_VULNERABILITY_THRESHOLD = 2;
        
        const currentStates = playerStatesRef.current; // Use ref for up-to-date read
        const hitPlayerOriginalState = currentStates[hitPlayerIndex];
        let finalHpForHitPlayer = hitPlayerOriginalState.hp;
        let hpDidChange = false;

        // 1. Handle Self-Hit
        if (hitPlayerIndex === firingPlayerIndex) {
            determinedWinningPlayer = firingPlayerIndex === 0 ? 1 : 0;
            console.log(`[useGameLogic] Self-hit by P${firingPlayerIndex}. P${determinedWinningPlayer} wins round.`);
            // HP for self-hit player does not change due to this event's damage
        } else {
            // 2. Calculate HP Damage for Non-Self-Hits
            let damageToApply = 0;
            if (projectileType === 'standard') {
                damageToApply = MAX_HP; // Standard projectile does full MAX_HP damage
                console.log(`[useGameLogic] P${hitPlayerIndex} targeted by standard shot from P${firingPlayerIndex}. HP before: ${hitPlayerOriginalState.hp}. Damage: ${damageToApply}`);
            } else { // Ability Hit
                damageToApply = MAX_HP * 0.5; // Ability projectile does 50% MAX_HP damage
                console.log(`[useGameLogic] P${hitPlayerIndex} targeted by ability shot from P${firingPlayerIndex}. HP before: ${hitPlayerOriginalState.hp}. Damage: ${damageToApply}`);
            }
            
            const hpAfterDamage = Math.max(0, hitPlayerOriginalState.hp - damageToApply);

            if (hpAfterDamage !== hitPlayerOriginalState.hp) {
                finalHpForHitPlayer = hpAfterDamage;
                hpDidChange = true;
                console.log(`[useGameLogic] P${hitPlayerIndex} HP updated: ${hitPlayerOriginalState.hp} -> ${finalHpForHitPlayer}`);
            }

            // 3. Determine Round Winner for Non-Self-Hits (based on HP after damage AND vulnerability)
            if (finalHpForHitPlayer <= 0) {
                determinedWinningPlayer = firingPlayerIndex;
                console.log(`[useGameLogic] P${hitPlayerIndex} HP depleted by P${firingPlayerIndex}. P${determinedWinningPlayer} wins round.`);
            } else if (projectileType !== 'standard') { // Ability hit that didn't deplete HP
                // Vulnerability is based on the player's state *before* this hit
                const hitPlayerWasVulnerable = hitPlayerOriginalState.usedAbilities.size >= ABILITY_USED_VULNERABILITY_THRESHOLD;
                if (hitPlayerWasVulnerable) {
                    determinedWinningPlayer = firingPlayerIndex;
                    console.log(`[useGameLogic] P${hitPlayerIndex} was vulnerable (used ${hitPlayerOriginalState.usedAbilities.size} abilities) and hit by ability from P${firingPlayerIndex}. P${determinedWinningPlayer} wins round.`);
                } else {
                    console.log(`[useGameLogic] P${hitPlayerIndex} hit by ability from P${firingPlayerIndex}. Not vulnerable and HP > 0. No round change solely from this hit.`);
                }
            } else { // Standard hit that didn't deplete HP
                 console.log(`[useGameLogic] P${hitPlayerIndex} hit by standard shot from P${firingPlayerIndex}. HP > 0. No round change solely from this hit.`);
            }
        }

        // 4. Update Player State if HP changed
        if (hpDidChange) {
            setPlayerStates(prevPlayerStates => {
                // Create a new state tuple for the update
                const newStatesTuple: [PlayerState, PlayerState] = [
                    { ...prevPlayerStates[0], usedAbilities: new Set(prevPlayerStates[0].usedAbilities) },
                    { ...prevPlayerStates[1], usedAbilities: new Set(prevPlayerStates[1].usedAbilities) }
                ];
                
                // Update the HP of the correct player in the new tuple
                newStatesTuple[hitPlayerIndex].hp = finalHpForHitPlayer;
                
                return newStatesTuple;
            });
        }

        // 5. Complete Round if a winner was determined
        if (determinedWinningPlayer !== null) {
            handleRoundCompletion(determinedWinningPlayer);
        }

    }, [handleRoundCompletion, setPlayerStates, MAX_HP, playerStatesRef]);

    const handleProjectileResolved = useCallback((path: ProjectilePathData, firedByPlayerIndex: 0 | 1) => {
        console.log(`[useGameLogic ${mode}] handleProjectileResolved: P${firedByPlayerIndex}'s shot resolved.`);

        // Only send a ShotResolved event if it was the local player's projectile that resolved
        // AND we haven't sent one for this specific shot yet.
        if (mode === 'multiplayer' && ndk && activeGameSeed && opponentPubkey && firedByPlayerIndex === myPlayerIndex) {
            if (!shotResolvedSentForCurrentLocalShotRef.current) {
                shotResolvedSentForCurrentLocalShotRef.current = true; // Set flag immediately

                const shotResolvedContent: ShotResolvedEvent = {
                    type: 'shotResolved',
                    senderPubkey: localPlayerPubkey,
                    matchId: activeGameSeed,
                    path: path,
                };
                const ndkEvent = new NDKEvent(ndk);
                ndkEvent.kind = 30081 as NDKKind;
                ndkEvent.content = JSON.stringify(shotResolvedContent);
                ndkEvent.tags = [
                    ['p', opponentPubkey],
                    ['d', activeGameSeed]
                ];
                
                (async () => {
                    try {
                        await ndkEvent.sign(); 
                        const relaysToWhichPublished = await ndkEvent.publish();
                        if (relaysToWhichPublished.size > 0) {
                            console.log(`[Client useGameLogic] SHOT_RESOLVED event (ID: ${ndkEvent.id}) for own shot published to ${relaysToWhichPublished.size} relays.`);
                        } else {
                            console.warn(`[Client useGameLogic] SHOT_RESOLVED event (ID: ${ndkEvent.id}) for own shot published, but to 0 relays.`);
                        }
                    } catch (err) {
                        console.error(`Error publishing SHOT_RESOLVED event for own shot (ID: ${ndkEvent.id || 'N/A before sign'}):`, err, ndkEvent);
                         shotResolvedSentForCurrentLocalShotRef.current = false; // Allow retry on error? Or keep true?
                                                                             // For now, keeping it true to prevent loops on persistent errors.
                                                                             // If errors are transient, this might need adjustment.
                    }
                })();
            } else {
                console.log(`[Client useGameLogic] SHOT_RESOLVED for P${firedByPlayerIndex} (local) already sent for this turn. Skipping duplicate.`);
            }
        }
    }, [mode, ndk, activeGameSeed, opponentPubkey, localPlayerPubkey, myPlayerIndex]);

    // --- Refs for physics callbacks to stabilize physicsHandles ---
    const handlePlayerHitRef = useRef(handlePlayerHit);
    const handleProjectileResolvedRef = useRef(handleProjectileResolved);

    useEffect(() => {
        handlePlayerHitRef.current = handlePlayerHit;
    }, [handlePlayerHit]);

    useEffect(() => {
        handleProjectileResolvedRef.current = handleProjectileResolved;
    }, [handleProjectileResolved]);

    // --- Initialize Physics Engine (Pass settings) ---
    const physicsHandles = useMatterPhysics({
        settings: settings, // Pass settings to physics
        levelData: levelData, // Pass initial level data (might be null initially)
        shotTracerHandlers: shotTracerHandlerFunctions, // Pass only the stable handlers object
        onPlayerHit: handlePlayerHitRef.current, // Pass hit handler
        onProjectileResolved: handleProjectileResolvedRef.current, // Pass resolve handler
    });

    // --- Effect to Reset Physics when Level Data Changes ---
    useEffect(() => {
        console.log('[useGameLogic] Physics Reset Effect Triggered. levelData:', levelData, 'physicsHandles:', !!physicsHandles, 'resetPhysics available:', !!physicsHandles?.resetPhysics);
        // Ensure both levelData and the resetPhysics function are available
        if (levelData && physicsHandles?.resetPhysics) {
            console.log('[useGameLogic] Conditions met! Resetting physics engine with levelData:', levelData);
            physicsHandles.resetPhysics(levelData);
        } else {
            console.log('[useGameLogic] Conditions NOT met for physics reset.');
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [levelData, physicsHandles?.resetPhysics]); // Depend on levelData and the resetPhysics function identity

    // --- Effect for Turn/Round Initialization ---
    useEffect(() => {
        if (mode === 'practice' || mode === 'custom') {
            setSelectedAbility(null);
        }
    }, [currentPlayerIndex, currentRound, mode]);

    // --- NDK Filter Definitions ---
    const baseFilterForOpponent = useMemo((): NDKFilter | undefined => {
        if (mode !== 'multiplayer' || !opponentPubkey || !activeGameSeed) return undefined;
        const since = Math.floor(Date.now() / 1000) - 3600; // Calculate once
        console.log(`[Client useGameLogic DEBUG P1] Generating WIDE filter for OPPONENT events (pubkey: ${opponentPubkey}, seed: ${activeGameSeed}, since: ${since}):`, {
            kinds: [30080 as NDKKind, 30081 as NDKKind],
            authors: [opponentPubkey],
            '#d': [activeGameSeed],
            since: since,
        });
        return {
            kinds: [30080 as NDKKind, 30081 as NDKKind],
            authors: [opponentPubkey],
            '#d': [activeGameSeed],
            since: since,
        };
    }, [mode, opponentPubkey, activeGameSeed]);

    // For human-readable relay statuses (if still needed, ensure relayStatusMap is defined)
    const relayStatusMap: { [key: number]: string } = useMemo(() => ({
        0: "CONNECTING",
        1: "OPEN",
        2: "CLOSING",
        3: "CLOSED",
        4: "ERROR", 
        5: "AUTH_REQUIRED",
        6: "SLOW", 
    }), []);

    // --- Effect to clear processed opponent event IDs on new game/mode change ---
    useEffect(() => {
        if (mode === 'multiplayer' && activeGameSeed) {
            console.log(`[useGameLogic] New game detected (seed: ${activeGameSeed}). Clearing processed opponent event IDs and resetting traces.`);
            processedOpponentEventIdsRef.current.clear();
            shotTracerHandlerFunctions.resetTraces(); // Added resetTraces
        } else if (mode !== 'multiplayer') {
            // Clear for non-multiplayer modes or if transitioning away from multiplayer
            console.log(`[useGameLogic] Mode changed to non-multiplayer or activeGameSeed cleared. Clearing processed opponent event IDs and resetting traces.`);
            processedOpponentEventIdsRef.current.clear();
            shotTracerHandlerFunctions.resetTraces(); // Added resetTraces for mode change too
        }
    }, [activeGameSeed, mode, shotTracerHandlerFunctions]); // Added shotTracerHandlerFunctions to dependencies

    // --- NDK Subscription (Multiplayer Only) - events processed directly ---
    useEffect(() => {
        // DETAILED LOGGING AT THE VERY START OF THE EFFECT
        console.log('[useGameLogic opponentEvents useEffect - START] NDK instance exists:', !!ndk);
        if (ndk?.pool?.relays) {
            console.log('[useGameLogic opponentEvents useEffect - START] ndk.pool.relays.size:', ndk.pool.relays.size);
            console.log('[useGameLogic opponentEvents useEffect - START] ndk.pool.relays instance:', ndk.pool.relays);
            let manualCountStart = 0;
            console.log('[useGameLogic opponentEvents useEffect - START] Manual iteration:');
            try {
                for (const [key, value] of ndk.pool.relays) {
                    console.log(`    Key: ${key}, Status: ${value?.status}`);
                    manualCountStart++;
                }
                console.log(`    Manual iteration found ${manualCountStart} entries.`);
            } catch (e) {
                console.error('    Error during manual iteration:', e);
            }
            try {
                const objValues = Object.values(ndk.pool.relays);
                console.log('[useGameLogic opponentEvents useEffect - START] Object.values(ndk.pool.relAYS) result length:', objValues.length);
                // console.log('[useGameLogic opponentEvents useEffect - START] Object.values(ndk.pool.relAYS) result:', objValues); // Potentially too verbose
            } catch (e) {
                console.error('[useGameLogic opponentEvents useEffect - START] Error Object.values(ndk.pool.relays):', e);
            }
        } else {
            console.log('[useGameLogic opponentEvents useEffect - START] ndk.pool.relays is not accessible.');
        }
        // END OF DETAILED LOGGING AT THE START

        if (mode !== 'multiplayer' || !ndk) return; // Simplified guard

        let poolPopulated = false;
        if (ndk.pool && ndk.pool.relays) {
            const connectedRelays = ndk.pool.connectedRelays();
            const poolRelaysMap = ndk.pool.relays;
            poolPopulated = poolRelaysMap.size > 0;

            if (!isRelayPoolReady && poolPopulated) {
                console.log('[Client useGameLogic] NDK relay pool map is now populated. Setting isRelayPoolReady to true.');
                setIsRelayPoolReady(true);
            }
            // Logging moved after potential setIsRelayPoolReady to reflect current state for this render pass
            const relayStatuses: { url: string; status: number | undefined; statusText: string; connected: boolean }[] = [];
            for (const [, relay] of poolRelaysMap) {
                if (relay && typeof relay.url === 'string') {
                    relayStatuses.push({
                        url: relay.url,
                        status: relay.status,
                        statusText: relay.status !== undefined ? (relayStatusMap[relay.status] || `UNKNOWN (${relay.status})`) : 'N/A',
                        connected: connectedRelays.some(cr => cr.url === relay.url)
                    });
                }
            }

            console.log(`[${localPlayerPubkey === opponentPubkey ? 'DEBUG_OPPONENT_IS_SELF' : 'Client useGameLogic'}] Relay Pool Map Size (from .size): ${poolRelaysMap.size}`);
            console.log(`[${localPlayerPubkey === opponentPubkey ? 'DEBUG_OPPONENT_IS_SELF' : 'Client useGameLogic'}] Relay Pool Status (Full Map, manually iterated):`, relayStatuses);
            console.log(`[${localPlayerPubkey === opponentPubkey ? 'DEBUG_OPPONENT_IS_SELF' : 'Client useGameLogic'}] Connected Relays Count (from connectedRelays()): ${connectedRelays.length}`);
            console.log(`[${localPlayerPubkey === opponentPubkey ? 'DEBUG_OPPONENT_IS_SELF' : 'Client useGameLogic'}] isRelayPoolReady: ${isRelayPoolReady}`);

            if (poolRelaysMap.size === 0 && connectedRelays.length > 0) {
                console.warn(`[Client useGameLogic] pool.relays map is empty (size is 0), but connectedRelays() reports ${connectedRelays.length} connections.`);
            }
        } else {
            console.log(`[${localPlayerPubkey === opponentPubkey ? 'DEBUG_OPPONENT_IS_SELF' : 'Client useGameLogic'}] NDK Pool or relays object is undefined.`);
        }

        // --- RAW NDK SUBSCRIPTION TEST FOR P1 --- 
        if (mode === 'multiplayer' && ndk && isRelayPoolReady && baseFilterForOpponent) {
            console.log('[Client useGameLogic DEBUG P1] Attempting RAW NDK subscription with filter:', baseFilterForOpponent);
            const sub = ndk.subscribe(baseFilterForOpponent, { closeOnEose: false, groupable: false });
            
            sub.on('event', (event: NDKEvent) => {
                // Check if this event ID has already been processed
                if (processedOpponentEventIdsRef.current.has(event.id)) {
                    console.log(`[Client useGameLogic DEBUG P1] Skipping already processed opponent event ID: ${event.id}`);
                    return;
                }
                // Add event ID to processed set before further processing
                processedOpponentEventIdsRef.current.add(event.id);

                console.log('[Client useGameLogic DEBUG P1] RAW NDK EVENT RECEIVED (and added to processed set):', event);

                // Process event directly here instead of storing in allGameEventsRaw
                try {
                    const content = JSON.parse(event.content) as GameNostrEventContent;
                    console.log(`[useGameLogic - DIRECT PROCESSING] Event KIND ${event.kind} from ${event.pubkey}. Type: ${content.type}. MatchID: ${content.matchId}`);

                    if (event.pubkey === localPlayerPubkey) {
                        // console.log(`[useGameLogic] Received OWN event (ID: ${event.id}, Type: ${content.type}). Not processing as opponent action.`);
                        return;
                    }

                    if (!opponentPubkey || !activeGameSeed || content.matchId !== activeGameSeed || content.senderPubkey !== opponentPubkey) {
                        console.warn(`[useGameLogic] Received event from an unexpected sender or for a different match. Ignoring. Event MatchID: ${content.matchId}, Expected MatchID: ${activeGameSeed}. Event Sender: ${content.senderPubkey}, Expected Sender: ${opponentPubkey}. Full Event:`, event);
                        return;
                    }

                    const opponentIndex = myPlayerIndex === 0 ? 1 : 0;

                    if (content.type === 'fire') {
                        console.log(`[useGameLogic] Processing opponent FIRE event`, content);
                        if (content.ability) {
                            setPlayerStates(prev => {
                                const newState = [...prev] as [PlayerState, PlayerState];
                                const opponentState = newState[opponentIndex];
                                const newHp = Math.max(0, opponentState.hp - ABILITY_COST_HP);
                                const newUsedAbilities = new Set(opponentState.usedAbilities);
                                newUsedAbilities.add(content.ability as AbilityType);
                                const newVulnerable = newUsedAbilities.size >= settings.MAX_ABILITIES_TOTAL;
                                newState[opponentIndex] = {
                                    ...opponentState,
                                    hp: newHp,
                                    usedAbilities: newUsedAbilities,
                                    isVulnerable: newVulnerable,
                                };
                                console.log(`[useGameLogic] Applied HP cost to Opponent P${opponentIndex}. New HP: ${newHp}, Vulnerable: ${newVulnerable} (Limit: ${settings.MAX_ABILITIES_TOTAL})`);
                                return newState;
                            });
                        }
                        if (physicsHandles) {
                            // CRITICAL: Set the opponent's aim angle on our local simulation FIRST
                            physicsHandles.setShipAim(opponentIndex, content.aim.angle);

                            const scaledPower = content.aim.power / 20;
                            physicsHandles.fireProjectile(
                                opponentIndex,
                                scaledPower,
                                content.ability as AbilityType | null
                            );
                        }
                        setCurrentPlayerIndex(myPlayerIndex);
                        setSelectedAbility(null);
                        const eventSendingOpponentIndex = myPlayerIndex === 0 ? 1 : 0;
                        console.log(`[useGameLogic multiplayer] Opponent P${eventSendingOpponentIndex} (event sender) fired. Switching turn to local player P${myPlayerIndex}.`);

                    } else if (content.type === 'shotResolved') {
                        console.log(`[useGameLogic] Processing opponent SHOT_RESOLVED event`, content);
                        if (shotTracerHandlerFunctions) {
                            shotTracerHandlerFunctions.addOpponentTrace(opponentIndex, content.path);
                        }
                    } else {
                        const unknownContent = content as Partial<GameNostrEventContent>;
                        console.warn(`[useGameLogic] Received unhandled event type: ${unknownContent.type ?? 'unknown'}`);
                    }
                } catch (err) {
                    console.error("[useGameLogic] Error processing opponent event directly in subscription:", err, event);
                }
                // setAllGameEventsRaw(prevEvents => [...prevEvents, event]); // REMOVED - Store event for processing logic below
            });

            sub.on('eose', () => {
                console.log('[Client useGameLogic DEBUG P1] RAW NDK EOSE received for opponent subscription.');
            });
            
            // Cleanup function to unsubscribe when component unmounts or dependencies change
            return () => {
                console.log('[Client useGameLogic DEBUG P1] Cleaning up RAW NDK subscription.');
                sub.stop();
            };
        }
        // --- END RAW NDK SUBSCRIPTION TEST --- 

        // Only process events if the pool was ready when the filter for useSubscribe was generated
        // and the baseFilter (which activeSubscriptionFilter depends on) is defined.
        // if (!isRelayPoolReady || (combinedFiltersForSubscription.length === 0 && mode === 'multiplayer')) { // Condition for original useSubscribe
        //     console.log(`[Client useGameLogic] Relay pool not ready or no active filters for multiplayer. Skipping event processing. isRelayPoolReady: ${isRelayPoolReady}, combinedFilters: ${combinedFiltersForSubscription.length}`);
        //     return;
        // }
        
        // Guard for multiplayer-specific processing that might have been here, ensure still valid or remove.
        // if (mode === 'multiplayer' && (!physicsHandles || !opponentPubkey || !activeGameSeed)) { // This guard might still be relevant if some setup isn't complete
        //     console.log('[Client useGameLogic] Multiplayer mode but missing crucial data (physics, opponentPubkey, or activeGameSeed). Skipping event processing.');
        //     return;
        // } 

        // Log all received game events before any filtering - REMOVED as events are processed directly
        // console.log(`[Client useGameLogic] In event processing useEffect: isRelayPoolReady=${isRelayPoolReady}, combinedFilters=${combinedFiltersForSubscription.length}. ALL raw game events count: ${allGameEventsRaw.length}`);
        // if (allGameEventsRaw.length > 0) {
        //     console.log(`[Client useGameLogic] ALL raw game events received this cycle (Content):`, allGameEventsRaw.map(e => ({id: e.id, kind: e.kind, pubkey: e.pubkey, content: e.content ? JSON.parse(e.content) : '{}'})));
        // }

        // allGameEventsRaw.forEach(event => { // REMOVED - Logic moved into sub.on('event')
            // try {
            //     const content = JSON.parse(event.content) as GameNostrEventContent;
            //     console.log(`[useGameLogic - PROCESSING RAW EVENT] Processing event KIND ${event.kind} from ${event.pubkey}. Type: ${content.type}. MatchID: ${content.matchId}`);

            //     // If it's our own event, just log it for now (unless it requires local action not tied to opponent state)
            //     if (event.pubkey === localPlayerPubkey) {
            //         // console.log(`[useGameLogic] Received OWN event (ID: ${event.id}, Type: ${content.type}). Not processing as opponent action.`);
            //         // Potentially add logic here if self-events need to trigger local state changes
            //         // not covered by optimistic updates or direct function calls.
            //         return; // For now, skip further processing of self-events in this loop
            //     }

            //     // Basic validation for opponent events
            //     if (!opponentPubkey || !activeGameSeed || content.matchId !== activeGameSeed || content.senderPubkey !== opponentPubkey) {
            //         console.warn(`[useGameLogic] Received event from an unexpected sender or for a different match. Ignoring. Event MatchID: ${content.matchId}, Expected MatchID: ${activeGameSeed}. Event Sender: ${content.senderPubkey}, Expected Sender: ${opponentPubkey}. Full Event:`, event);
            //         return;
            //     }

            //     // At this point, event is from the opponent and for the current match.
            //     const opponentIndex = myPlayerIndex === 0 ? 1 : 0;

            //     if (content.type === 'fire') {
            //         console.log(`[useGameLogic] Processing opponent FIRE event`, content);

            //         // Apply opponent HP cost locally (important for consistency)
            //         if (content.ability) {
            //             setPlayerStates(prev => {
            //                 const newState = [...prev] as [PlayerState, PlayerState];
            //                 const opponentState = newState[opponentIndex];
            //                 const newHp = Math.max(0, opponentState.hp - ABILITY_COST_HP);
            //                 const newUsedAbilities = new Set(opponentState.usedAbilities);
            //                 newUsedAbilities.add(content.ability as AbilityType);
            //                 // Use MAX_ABILITIES_TOTAL from settings for vulnerability check
            //                 const newVulnerable = newUsedAbilities.size >= settings.MAX_ABILITIES_TOTAL;
            //                 newState[opponentIndex] = {
            //                     ...opponentState,
            //                     hp: newHp,
            //                     usedAbilities: newUsedAbilities,
            //                     isVulnerable: newVulnerable,
            //                 };
            //                 console.log(`[useGameLogic] Applied HP cost to Opponent P${opponentIndex}. New HP: ${newHp}, Vulnerable: ${newVulnerable} (Limit: ${settings.MAX_ABILITIES_TOTAL})`);
            //                 return newState;
            //             });
            //         }

            //         // Fire opponent projectile via physics handle
            //         if (physicsHandles) {
            //             const scaledPower = content.aim.power / 20; // Revisit power scaling?
            //             physicsHandles.fireProjectile(
            //                 opponentIndex,
            //                 scaledPower,
            //                 content.ability as AbilityType | null
            //             );
            //         }

            //         // Switch turn locally
            //         setCurrentPlayerIndex(myPlayerIndex);
            //         setSelectedAbility(null);
            //         const eventSendingOpponentIndex = myPlayerIndex === 0 ? 1 : 0;
            //         console.log(`[useGameLogic multiplayer] Opponent P${eventSendingOpponentIndex} (event sender) fired. Switching turn to local player P${myPlayerIndex}.`);

            //     } else if (content.type === 'shotResolved') {
            //         console.log(`[useGameLogic] Processing opponent SHOT_RESOLVED event`, content);
            //         if (shotTracerHandlers) {
            //             shotTracerHandlers.addOpponentTrace(opponentIndex, content.path);
            //         }
            //     } else {
            //         const unknownContent = content as Partial<GameNostrEventContent>; // Cast to allow type access
            //         console.warn(`[useGameLogic] Received unhandled event type: ${unknownContent.type ?? 'unknown'}`);
            //     }
            // } catch (err) {
            //     console.error("[useGameLogic] Error processing opponent event:", err, event);
            // }
        // }); // END REMOVED forEach loop
    },
    [mode, ndk, isRelayPoolReady, baseFilterForOpponent, physicsHandles, myPlayerIndex, opponentPubkey, activeGameSeed, shotTracerHandlerFunctions, setCurrentPlayerIndex, localPlayerPubkey, ABILITY_COST_HP, settings.MAX_ABILITIES_TOTAL, relayStatusMap]
);

    // --- Player Action Handlers ---
    const handleAimChange = useCallback((aim: { angle: number; power: number }) => {
        if (mode === 'practice'){
            setAimStates(prev => {
                const newStates = [...prev] as typeof prev;
                newStates[currentPlayerIndex] = aim;
                return newStates;
            });
            physicsHandles?.setShipAim(currentPlayerIndex, aim.angle);
        }
        else if (mode === 'multiplayer' || mode === 'custom') {
            setAimStates(prev => {
                const newStates = [...prev] as typeof prev;
                newStates[myPlayerIndex] = aim;
                return newStates;
            });
            physicsHandles?.setShipAim(myPlayerIndex, aim.angle);
        }
    }, [mode, myPlayerIndex, currentPlayerIndex, physicsHandles]);

    const handleSelectAbility = useCallback((abilityType: AbilityType) => {
        const playerIndexToCheck = (mode === 'practice') ? currentPlayerIndex : myPlayerIndex;
        const currentState = playerStates[playerIndexToCheck];
        const abilitiesOfTypeUsed = Array.from(currentState.usedAbilities).filter(used => used === abilityType).length;

        if (abilitiesOfTypeUsed >= MAX_ABILITIES_PER_TYPE) {
            console.log(`Ability ${abilityType} already used max times (${MAX_ABILITIES_PER_TYPE}) for P${playerIndexToCheck}.`);
            return;
        }
        if (currentState.usedAbilities.size >= MAX_ABILITIES_TOTAL) {
            console.log(`Max total abilities (${MAX_ABILITIES_TOTAL}) used for P${playerIndexToCheck}.`);
            return;
        }
        if (currentState.hp < ABILITY_COST_HP) {
            console.log(`Not enough HP (${currentState.hp}) for P${playerIndexToCheck} to use ability (Cost: ${ABILITY_COST_HP}).`);
            return;
        }
        setSelectedAbility(prev => prev === abilityType ? null : abilityType);
        console.log(`Selected ability: ${selectedAbility === abilityType ? 'None' : abilityType}`);
    }, [
        mode, myPlayerIndex, currentPlayerIndex, playerStates, selectedAbility,
        MAX_ABILITIES_TOTAL, MAX_ABILITIES_PER_TYPE, ABILITY_COST_HP
    ]);

    const handleFire = useCallback(async () => {
        if (mode === 'multiplayer' && currentPlayerIndex !== myPlayerIndex) {
            console.warn(`[useGameLogic handleFire] Attempted to fire in multiplayer when not local player's (P${myPlayerIndex}) turn. Current turn is P${currentPlayerIndex}. Ignoring.`);
            return;
        }

        const firingPlayerIndex = (mode === 'practice') ? currentPlayerIndex : myPlayerIndex;

        if (mode !== 'multiplayer') {
            console.log(`[handleFire ${mode}] Current Player Index: ${currentPlayerIndex}, Determined Firing Index: ${firingPlayerIndex}`);
        } else {
            console.log(`[handleFire ${mode}] My Index: ${myPlayerIndex}, Determined Firing Index: ${firingPlayerIndex}`);
        }

        // Reset the flag for sending shotResolved event for this new shot
        if (firingPlayerIndex === myPlayerIndex) {
            shotResolvedSentForCurrentLocalShotRef.current = false;
        }

        const currentAim = aimStates[firingPlayerIndex];
        const currentAbility = selectedAbility;
        const playerState = playerStates[firingPlayerIndex];

        if (currentAbility && playerState.hp < ABILITY_COST_HP) {
            console.warn(`Cannot fire ability ${currentAbility}: Not enough HP.`);
            setSelectedAbility(null);
            return;
        }

        if (currentAbility) {
            setPlayerStates(prev => {
                const newState = [...prev] as [PlayerState, PlayerState];
                const newUsedAbilities = new Set(playerState.usedAbilities);
                newUsedAbilities.add(currentAbility);
                const newHp = playerState.hp - ABILITY_COST_HP;
                const newVulnerable = newUsedAbilities.size >= settings.MAX_ABILITIES_TOTAL;
                newState[firingPlayerIndex] = {
                    hp: newHp,
                    usedAbilities: newUsedAbilities,
                    isVulnerable: newVulnerable,
                };
                console.log(`[useGameLogic] Applied HP cost to Self P${firingPlayerIndex}. New HP: ${newHp}, Vulnerable: ${newVulnerable} (Limit: ${settings.MAX_ABILITIES_TOTAL})`);
                return newState;
            });
        }

        const scaledPower = currentAim.power / 20;
        physicsHandles?.fireProjectile(firingPlayerIndex, scaledPower, currentAbility);
        setSelectedAbility(null);

        // --- Send FIRE event in multiplayer mode --- //
        console.log('[handleFire P0 DEBUG] Values for publish check:', {
            mode: mode,
            isNdkAvailable: !!ndk,
            activeGameSeed: activeGameSeed,
            opponentPubkey: opponentPubkey
        });

        if (mode === 'multiplayer' && ndk && activeGameSeed && opponentPubkey) {
            const fireEventContent: FireActionEvent = {
                type: 'fire',
                senderPubkey: localPlayerPubkey,
                matchId: activeGameSeed,
                aim: currentAim,
                ability: currentAbility,
            };
            const gameEvent = new NDKEvent(ndk);
            gameEvent.kind = 30080 as NDKKind;
            gameEvent.content = JSON.stringify(fireEventContent);
            gameEvent.tags = [
                ['p', opponentPubkey],
                ['d', activeGameSeed]
            ];
            console.log('[useGameLogic handleFire] Event to be published:', {
                kind: gameEvent.kind,
                content: gameEvent.content,
                tags: gameEvent.tags,
                pubkey: gameEvent.pubkey
            });
            try {
                await gameEvent.sign();
                const relaysToWhichPublished = await gameEvent.publish();
                if (relaysToWhichPublished.size > 0) {
                    console.log(`[Client useGameLogic] FIRE event (ID: ${gameEvent.id}) published to ${relaysToWhichPublished.size} relays. Event:`, gameEvent);
                } else {
                    console.warn(`[Client useGameLogic] FIRE event (ID: ${gameEvent.id}) published, but to 0 relays. Event:`, gameEvent);
                }
            } catch (err) {
                console.error(`Error publishing FIRE event (ID: ${gameEvent.id || 'N/A before sign'}):`, err, gameEvent);
            }
            if (mode === 'multiplayer') {
                const opponentIndex = myPlayerIndex === 0 ? 1 : 0;
                setCurrentPlayerIndex(opponentIndex);
                setSelectedAbility(null);
                console.log(`[useGameLogic multiplayer] Fired for P${myPlayerIndex}. Switching turn locally to P${opponentIndex}.`);
            }
        }
        else if (mode === 'practice') {
            const nextPlayerIndex = currentPlayerIndex === 0 ? 1 : 0;
            console.log(`[handleFire ${mode}] Fired for P${currentPlayerIndex}. Switching turn immediately to P${nextPlayerIndex}.`);
            setCurrentPlayerIndex(nextPlayerIndex);
        }
    }, [
        mode, myPlayerIndex, currentPlayerIndex, aimStates, selectedAbility, playerStates,
        physicsHandles, ndk, activeGameSeed, opponentPubkey, localPlayerPubkey, ABILITY_COST_HP, settings
    ]);

    return {
        playerStates,
        currentPlayerIndex,
        aimStates,
        selectedAbility,
        levelData,
        score,
        currentRound,
        handleAimChange,
        handleFire,
        handleSelectAbility,
        myPlayerIndex,
        physicsHandles,
        lastShotTraces,
        shotTracerHandlerFunctions,
        settings,
    };
}