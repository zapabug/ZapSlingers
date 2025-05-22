import { useState, useEffect, useCallback, useMemo } from 'react';
import NDK, { NDKPool, NDKRelay, NDKRelayStatus } from '@nostr-dev-kit/ndk';
import ndkInstanceFromMain from '../ndk'; // Changed import style and name

interface UseNDKInitReturn {
  isReady: boolean;
  connectionError: Error | null;
  ndkInstance: NDK;
  connectedRelayCount: number;
}

/**
 * Initializes and manages the NDK instance connection status.
 * Returns the NDK instance, readiness state, connection error, and connected relay count.
 */
export const useNDKInit = (): UseNDKInitReturn => {
    const ndkInstance = useMemo(() => ndkInstanceFromMain, []); // Use renamed import
    const [isReady, setIsReady] = useState(false);
    const [connectionError, setConnectionError] = useState<Error | null>(null);
    const [connectedRelayCount, setConnectedRelayCount] = useState(0);

    const updateReadyState = useCallback((pool: NDKPool) => {
        const count = pool.connectedRelays().length;
        setConnectedRelayCount(count);
        setIsReady(count > 0);
        if (count === 0 && (ndkInstance.explicitRelayUrls?.length ?? 0) > 0) {
            // Only set error if we have explicit relays and none are connected after attempts
            // This avoids premature error state during initial connection attempts.
            // console.warn("[useNDKInit] No relays connected despite explicit URLs."); // Potentially noisy
        }
    }, [ndkInstance.explicitRelayUrls]);

    const handleRelayConnect = useCallback((relay: NDKRelay) => {
        console.log(`[useNDKInit] Relay CONNECTED: ${relay.url}`);
        updateReadyState(ndkInstance.pool);
    }, [ndkInstance.pool, updateReadyState]);

    const handleRelayDisconnect = useCallback((relay: NDKRelay) => {
        console.warn(`[useNDKInit] Relay DISCONNECTED: ${relay.url}`);
        updateReadyState(ndkInstance.pool);
    }, [ndkInstance.pool, updateReadyState]);

    const handleRelayNotice = useCallback((relay: NDKRelay, notice: string) => {
        console.warn(`[useNDKInit] Notice from ${relay.url}: ${notice}`);
        // Consider if notices should affect ready state or trigger error
    }, []);

    useEffect(() => {
        if (!ndkInstance) return;

        // console.log("[useNDKInit] useEffect: Attaching NDK listeners...");
        ndkInstance.pool.on('relay:connect', handleRelayConnect);
        ndkInstance.pool.on('relay:disconnect', handleRelayDisconnect);
        ndkInstance.pool.on('notice', handleRelayNotice);
        // console.log("[useNDKInit] useEffect: Listeners attached.");

        // Initial check for already connected relays
        let alreadyConnectedCount = 0;
        try {
            if (ndkInstance.pool?.relays) {
                for (const relay of ndkInstance.pool.relays.values()) {
                    if (relay.status === NDKRelayStatus.CONNECTED) {
                        alreadyConnectedCount++;
                    }
                }
            }
        } catch (e: unknown) { // Type as unknown
            console.warn("[useNDKInit] Error iterating initial relay pool for connected count:", e instanceof Error ? e.message : e);
        }
        setConnectedRelayCount(alreadyConnectedCount);

        if (alreadyConnectedCount === 0 && (ndkInstance.explicitRelayUrls?.length ?? 0) > 0) {
            // console.log("[useNDKInit] useEffect: Attempting NDK connection (no relays currently connected)...");
            ndkInstance.connect().catch((error: unknown) => { // Type as unknown
                console.error("[useNDKInit] NDK connection failed on initial attempt:", error instanceof Error ? error.message : error);
                setConnectionError(error instanceof Error ? error : new Error(String(error)));
                setIsReady(false); // Explicitly set not ready on connect failure
            });
        } else if (alreadyConnectedCount > 0) {
            setIsReady(true); // Already connected to some relays
        }

        return () => {
            if (ndkInstance) {
                // console.log("[useNDKInit] useEffect Cleanup: Detaching NDK listeners.");
                ndkInstance.pool.off('relay:connect', handleRelayConnect);
                ndkInstance.pool.off('relay:disconnect', handleRelayDisconnect);
                ndkInstance.pool.off('notice', handleRelayNotice);
            }
        };
    }, [ndkInstance, handleRelayConnect, handleRelayDisconnect, handleRelayNotice]); // Add memoized handlers as dependencies

    return { isReady, connectionError, ndkInstance, connectedRelayCount };
}; 