'use strict';
import { useState, useCallback, useEffect, useRef } from 'react';
import NDK, { NDKEvent, NDKFilter, NDKKind, NDKSubscriptionOptions } from '@nostr-dev-kit/ndk';
import { 
    FireActionEvent, 
    ShotResolvedEvent, 
    GameNostrEventContent,
    ProjectilePathData 
} from '../types/game';
import { AbilityType } from '../components/ui_overlays/ActionButtons';

export interface UseGameNostrEventsProps {
    ndk?: NDK;
    opponentPubkey?: string;
    activeGameSeed?: string;
    localPlayerPubkey: string;
    onOpponentFire?: (event: FireActionEvent) => void;
    onOpponentShotResolved?: (event: ShotResolvedEvent) => void;
}

export interface UseGameNostrEventsReturn {
    publishFireEvent: (aim: { angle: number; power: number }, ability: AbilityType | null) => Promise<void>;
    publishShotResolvedEvent: (path: ProjectilePathData, hitTarget: boolean) => Promise<void>;
    publishGameOverEvent: (winnerIndex: 0 | 1 | null, finalScore: [number, number]) => Promise<void>;
    isRelayPoolReady: boolean;
    processedOpponentEventIds: Set<string>;
    fetchHistoricalFireEvents: () => Promise<number>; // Returns count of valid events
}

export function useGameNostrEvents({
    ndk,
    opponentPubkey,
    activeGameSeed,
    localPlayerPubkey,
    onOpponentFire,
    onOpponentShotResolved,
}: UseGameNostrEventsProps): UseGameNostrEventsReturn {
    const [isRelayPoolReady, setIsRelayPoolReady] = useState(false);
    const processedOpponentEventIdsRef = useRef(new Set<string>());

    // Check relay pool readiness
    useEffect(() => {
        if (!ndk) return; // Ensure NDK object exists first
        
        const checkPoolReady = () => {
            // Safer check for pool and relays, ensuring ndk.pool and ndk.pool.relays exist
            const poolIsActuallyPopulated = ndk.pool && ndk.pool.relays && ndk.pool.relays.size > 0;
            
            if (!isRelayPoolReady && poolIsActuallyPopulated) {
                console.log('[useGameNostrEvents] NDK relay pool is now populated and ready.');
                setIsRelayPoolReady(true);
            } else if (isRelayPoolReady && !poolIsActuallyPopulated) {
                // Optional: Handle if pool becomes not populated after being ready (e.g. all relays disconnect)
                // console.log('[useGameNostrEvents] NDK relay pool was ready, but seems to be not populated anymore.');
                // setIsRelayPoolReady(false); // Consider if this state toggle is needed
            }
        };
        
        checkPoolReady();
        const interval = setInterval(checkPoolReady, 1000);
        return () => clearInterval(interval);
    }, [ndk, isRelayPoolReady]);

    // Clear processed events on game change
    useEffect(() => {
        if (activeGameSeed) {
            console.log(`[useGameNostrEvents] New game detected (${activeGameSeed}). Clearing processed events.`);
            processedOpponentEventIdsRef.current.clear();
        }
    }, [activeGameSeed]);

    // Subscribe to opponent events
    useEffect(() => {
        if (!ndk || !opponentPubkey || !activeGameSeed || !isRelayPoolReady) {
            return;
        }

        const filter: NDKFilter = {
            kinds: [30080 as NDKKind, 30081 as NDKKind],
            authors: [opponentPubkey],
            '#d': [activeGameSeed],
            since: Math.floor(Date.now() / 1000) - 3600,
        };

        console.log('[useGameNostrEvents] Starting subscription with filter:', filter);
        const sub = ndk.subscribe(filter, { closeOnEose: false, groupable: false });

        sub.on('event', (event: NDKEvent) => {
            if (processedOpponentEventIdsRef.current.has(event.id)) {
                return;
            }
            processedOpponentEventIdsRef.current.add(event.id);

            try {
                const content = JSON.parse(event.content) as GameNostrEventContent;
                
                if (content.matchId !== activeGameSeed || content.senderPubkey !== opponentPubkey) {
                    console.warn('[useGameNostrEvents] Event validation failed', { content, expected: { matchId: activeGameSeed, senderPubkey: opponentPubkey } });
                    return;
                }

                if (content.type === 'fire' && onOpponentFire) {
                    console.log('[useGameNostrEvents] Processing opponent FIRE event', content);
                    onOpponentFire(content as FireActionEvent);
                } else if (content.type === 'shotResolved' && onOpponentShotResolved) {
                    console.log('[useGameNostrEvents] Processing opponent SHOT_RESOLVED event', content);
                    onOpponentShotResolved(content as ShotResolvedEvent);
                }
            } catch (err) {
                console.error('[useGameNostrEvents] Error processing event:', err, event);
            }
        });

        sub.on('eose', () => {
            console.log('[useGameNostrEvents] EOSE received for opponent subscription');
        });

        return () => {
            console.log('[useGameNostrEvents] Cleaning up subscription');
            sub.stop();
        };
    }, [ndk, opponentPubkey, activeGameSeed, isRelayPoolReady, onOpponentFire, onOpponentShotResolved]);

    const publishFireEvent = useCallback(async (aim: { angle: number; power: number }, ability: AbilityType | null) => {
        if (!ndk || !opponentPubkey || !activeGameSeed) {
            console.warn('[useGameNostrEvents] Cannot publish FIRE event: missing required data');
            return;
        }

        const fireEventContent: FireActionEvent = {
            type: 'fire',
            senderPubkey: localPlayerPubkey,
            matchId: activeGameSeed,
            aim,
            ability,
        };

        const event = new NDKEvent(ndk);
        event.kind = 30080 as NDKKind;
        event.content = JSON.stringify(fireEventContent);
        event.tags = [
            ['p', opponentPubkey],
            ['d', activeGameSeed]
        ];

        try {
            await event.sign();
            const relays = await event.publish();
            console.log(`[useGameNostrEvents] FIRE event published to ${relays.size} relays`);
        } catch (err) {
            console.error('[useGameNostrEvents] Error publishing FIRE event:', err);
            throw err;
        }
    }, [ndk, opponentPubkey, activeGameSeed, localPlayerPubkey]);

    const publishShotResolvedEvent = useCallback(async (path: ProjectilePathData, hitTarget: boolean) => {
        if (!ndk || !opponentPubkey || !activeGameSeed) {
            console.warn('[useGameNostrEvents] Cannot publish SHOT_RESOLVED event: missing required data');
            return;
        }

        const shotResolvedContent: ShotResolvedEvent = {
            type: 'shotResolved',
            senderPubkey: localPlayerPubkey,
            matchId: activeGameSeed,
            path,
            hitTarget,
        };

        const event = new NDKEvent(ndk);
        event.kind = 30081 as NDKKind;
        event.content = JSON.stringify(shotResolvedContent);
        event.tags = [
            ['p', opponentPubkey],
            ['d', activeGameSeed]
        ];

        try {
            await event.sign();
            const relays = await event.publish();
            console.log(`[useGameNostrEvents] SHOT_RESOLVED event published to ${relays.size} relays`);
        } catch (err) {
            console.error('[useGameNostrEvents] Error publishing SHOT_RESOLVED event:', err);
            throw err;
        }
    }, [ndk, opponentPubkey, activeGameSeed, localPlayerPubkey]);

    const publishGameOverEvent = useCallback(async (winnerIndex: 0 | 1 | null, finalScore: [number, number]) => {
        if (!ndk || !opponentPubkey || !activeGameSeed) {
            console.warn('[useGameNostrEvents] Cannot publish GAME_OVER event: missing required data');
            return;
        }

        // TODO: Implement GAME_OVER event type and publishing
        console.log('[useGameNostrEvents] GAME_OVER event publishing not yet implemented', { winnerIndex, finalScore });
    }, [ndk, opponentPubkey, activeGameSeed]);

    const fetchHistoricalFireEvents = useCallback(async (): Promise<number> => {
        if (!ndk || !activeGameSeed) {
            console.warn('[useGameNostrEvents] Cannot fetch historical events: missing required data');
            return 0;
        }

        const filter: NDKFilter = {
            kinds: [30080 as NDKKind],
            '#d': [activeGameSeed],
        };

        try {
            const options: NDKSubscriptionOptions = { closeOnEose: true };
            const events = await ndk.fetchEvents(filter, options);
            
            let validFireEventCount = 0;
            const sortedEvents = Array.from(events).sort((a, b) => (a.created_at ?? 0) - (b.created_at ?? 0));
            
            sortedEvents.forEach(event => {
                try {
                    const content = JSON.parse(event.content) as GameNostrEventContent;
                    if (content.type === 'fire' && content.matchId === activeGameSeed) {
                        if (content.senderPubkey === localPlayerPubkey || content.senderPubkey === opponentPubkey) {
                            validFireEventCount++;
                        }
                    }
                } catch (e) {
                    console.error('[useGameNostrEvents] Error parsing historical event:', e);
                }
            });

            console.log(`[useGameNostrEvents] Found ${validFireEventCount} valid historical FIRE events`);
            return validFireEventCount;
        } catch (error) {
            console.error('[useGameNostrEvents] Error fetching historical events:', error);
            return 0;
        }
    }, [ndk, activeGameSeed, localPlayerPubkey, opponentPubkey]);

    return {
        publishFireEvent,
        publishShotResolvedEvent,
        publishGameOverEvent,
        isRelayPoolReady,
        processedOpponentEventIds: processedOpponentEventIdsRef.current,
        fetchHistoricalFireEvents,
    };
} 