'use strict';
// Unused React imports removed
// Unused AbilityType import removed
// Unused useGameInitialization import removed
import NDK from '@nostr-dev-kit/ndk'; // NDKEvent, NDKFilter, etc. removed
import {
    // PlayerState, // Removed
    // FireActionEvent, // Removed
    // ShotResolvedEvent, // Removed
    // GameNostrEventContent, // Removed
    // ProjectilePathData, // Removed
    GameEndResult, // Kept
} from '../types/game';
// Unused useShotTracers import removed
// Unused ProjectileBody import removed
import { GameSettingsProfile } from '../config/gameSettings'; // Kept
// Unused useMatterPhysics import removed
import { useGameLoop, UseGameLoopReturn } from './useGameLoop'; // UseGameLoopProps removed

// Constants removed - now come from settings
// export const MAX_ROUNDS = 3; // Moved to settings (if needed)

// Original Input Props for the hook - keep this interface
export interface UseGameLogicProps {
    settings: GameSettingsProfile;
    mode: 'practice' | 'multiplayer' | 'custom';
    localPlayerPubkey: string;
    opponentPubkey?: string;
    onGameEnd: (result: GameEndResult) => void;
    ndk?: NDK;
    activeGameSeed?: string;
}

// Use a type alias instead of an empty interface extending another
export type UseGameLogicReturn = UseGameLoopReturn;

export function useGameLogic(props: UseGameLogicProps): UseGameLogicReturn {
    const gameLoop = useGameLoop(props);

    return {
        ...gameLoop,
    };
}