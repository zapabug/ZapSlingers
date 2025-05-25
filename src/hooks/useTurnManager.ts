'use strict';
import { useState, useCallback, useEffect } from 'react';

export interface UseTurnManagerProps {
    mode: 'practice' | 'multiplayer' | 'custom';
    initialEventCount?: number; // For multiplayer sync
    onTurnChangeCallback?: (newPlayerIndex: 0 | 1) => void;
}

export interface UseTurnManagerReturn {
    currentPlayerIndex: 0 | 1;
    isInitialTurnSyncd: boolean;
    determineInitialTurn: (eventCount: number) => void;
    switchToNextPlayer: () => void;
    setTurn: (playerIndex: 0 | 1) => void;
}

export function useTurnManager({
    mode,
    initialEventCount = 0,
    onTurnChangeCallback,
}: UseTurnManagerProps): UseTurnManagerReturn {
    const [currentPlayerIndex, setCurrentPlayerIndex] = useState<0 | 1>(0);
    const [isInitialTurnSyncd, setIsInitialTurnSyncd] = useState(false);

    // Effect to mark sync complete for non-multiplayer modes
    useEffect(() => {
        if (mode !== 'multiplayer') {
            setIsInitialTurnSyncd(true);
        }
    }, [mode]);

    // Callback for turn changes
    useEffect(() => {
        if (onTurnChangeCallback) {
            onTurnChangeCallback(currentPlayerIndex);
        }
    }, [currentPlayerIndex, onTurnChangeCallback]);

    const determineInitialTurn = useCallback((eventCount: number) => {
        const initialTurnIndex = (eventCount % 2 === 0) ? 0 : 1;
        setCurrentPlayerIndex(initialTurnIndex);
        setIsInitialTurnSyncd(true);
        console.log(`[useTurnManager] Initial turn determined from ${eventCount} events. Current player: P${initialTurnIndex}`);
    }, []);

    const switchToNextPlayer = useCallback(() => {
        setCurrentPlayerIndex(prev => {
            const next = prev === 0 ? 1 : 0;
            console.log(`[useTurnManager] Switching turn from P${prev} to P${next}`);
            return next;
        });
    }, []);

    const setTurn = useCallback((playerIndex: 0 | 1) => {
        setCurrentPlayerIndex(playerIndex);
        console.log(`[useTurnManager] Turn set to P${playerIndex}`);
    }, []);

    // Initialize turn based on mode
    useEffect(() => {
        if (mode === 'practice') {
            // In practice mode, always start with P0
            setCurrentPlayerIndex(0);
            console.log('[useTurnManager] Practice mode: Starting with P0');
        } else if (mode === 'multiplayer' && initialEventCount !== undefined && !isInitialTurnSyncd) {
            // In multiplayer, use event count to determine initial turn
            determineInitialTurn(initialEventCount);
        }
    }, [mode, initialEventCount, isInitialTurnSyncd, determineInitialTurn]);

    return {
        currentPlayerIndex,
        isInitialTurnSyncd,
        determineInitialTurn,
        switchToNextPlayer,
        setTurn,
    };
} 