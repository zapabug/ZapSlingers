import { PlayerGameProgressState } from '../types/game';

const CACHE_PREFIX = 'zapslingers_gameState_';

export interface CachedGameState {
    round: number;
    scoreP0: number;
    scoreP1: number;
    player0Progress?: PlayerGameProgressState;
    player1Progress?: PlayerGameProgressState;
    // We could also cache currentPlayerIndex if it's determined reliably after state restore
}

export const saveGameStateToCache = (
    matchId: string,
    round: number,
    scoreP0: number,
    scoreP1: number,
    player0Progress?: PlayerGameProgressState,
    player1Progress?: PlayerGameProgressState
): void => {
    if (typeof localStorage !== 'undefined') {
        try {
            const gameState: CachedGameState = { round, scoreP0, scoreP1, player0Progress, player1Progress };
            localStorage.setItem(`${CACHE_PREFIX}${matchId}`, JSON.stringify(gameState));
        } catch (e) {
            console.error("Error saving game state to cache:", e);
        }
    }
};

export const loadGameStateFromCache = (matchId: string): CachedGameState | null => {
    if (typeof localStorage !== 'undefined') {
        try {
            const cached = localStorage.getItem(`${CACHE_PREFIX}${matchId}`);
            if (cached) {
                return JSON.parse(cached) as CachedGameState;
            }
        } catch (e) {
            console.error("Error loading game state from cache:", e);
        }
    }
    return null;
};

export const clearGameStateFromCache = (matchId: string): void => {
    if (typeof localStorage !== 'undefined') {
        try {
            localStorage.removeItem(`${CACHE_PREFIX}${matchId}`);
        } catch (e) {
            console.error("Error clearing game state from cache:", e);
        }
    }
}; 