import { UserProfileDisplay } from './UserProfileDisplay';
import { HealthBar } from './HealthBar';
import NDK from '@nostr-dev-kit/ndk'; // Import NDK type

interface PlayerHUDProps {
    pubkey: string;
    currentHp: number;
    maxHp: number;
    score?: number; // Optional: This player's score
    currentRound?: number; // Optional: Current round number (can be passed to one HUD or both)
    isPlayer1?: boolean; // To control layout (e.g., left vs right align)
    ndk: NDK; // Add NDK prop
}

export function PlayerHUD({ pubkey, currentHp, maxHp, score, currentRound, isPlayer1 = true, ndk }: PlayerHUDProps) { // Destructure ndk, score, currentRound
    const alignmentClass = isPlayer1 ? 'items-start' : 'items-end';
    const profileAlignment = isPlayer1 ? 'justify-start' : 'justify-end';

    return (
        <div className={`flex flex-col space-y-1 w-48 ${alignmentClass}`}> {/* Fixed width for now */}
            <div className={`flex w-full ${profileAlignment}`}> {/* Ensure profile takes full width */} 
                 <UserProfileDisplay pubkey={pubkey} ndk={ndk} /> {/* Pass ndk prop */}
            </div>
            <HealthBar currentHp={currentHp} maxHp={maxHp} />
            {/* Display Score and Round if available */}
            {typeof score === 'number' && (
                <p className={`text-sm ${isPlayer1 ? 'text-left' : 'text-right'}`}>Score: {score}</p>
            )}
            {typeof currentRound === 'number' && isPlayer1 && (
                 // Only display round on one HUD (e.g., Player 1's) to avoid redundancy, or style differently
                <p className={`text-sm ${isPlayer1 ? 'text-left' : 'text-right'}`}>Round: {currentRound}</p>
            )}
        </div>
    );
} 