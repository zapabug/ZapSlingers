// import Matter from 'matter-js'; // Removed unused import
import { AbilityType } from '../components/ui_overlays/ActionButtons'; // Import AbilityType

export interface GameAbility {
  id: string; // e.g., 'diamond_tip', 'triple_shot'
  name: string;
  description: string;
  hpCost: number;
}

// Type for a point in a projectile's path
export interface PathPoint {
    x: number;
    y: number;
}

// Type for the full path data
export type ProjectilePathData = PathPoint[];

// Define the structure for game action events sent over Nostr
// Keeping 'fire' separate from 'shotResolved' for clarity
export interface FireActionEvent {
    type: 'fire';
    matchId: string; // Include matchId for filtering
    senderPubkey: string;
    aim: { angle: number; power: number };
    ability: string | null; // Use string representation if AbilityType is complex
    // shotId: string; // Consider adding a unique ID per shot if needed later
    didHit?: boolean; // Optional: Did this shot hit a target according to the sender's simulation?
}

// Define the structure for sending the resolved path data
export interface ShotResolvedEvent {
    type: 'shotResolved';
    matchId: string; // Include matchId for filtering
    senderPubkey: string;
    path: ProjectilePathData;
    hitTarget?: boolean; // Optional: Did this shot hit a target according to the sender's simulation?
    // shotId: string; // Include if added to FireActionEvent
}

// Union type for Nostr game events (Kind 30079)
export type GameNostrEventContent = FireActionEvent | ShotResolvedEvent;

// New interface for persisting detailed player progress in GameStateUpdateEvent
export interface PlayerGameProgressState {
    hp: number;
    usedAbilities: AbilityType[]; // Serialized from Set for JSON transport
    isVulnerable: boolean;
}

// New event type for game state updates (round, score)
export interface GameStateUpdateEventContent {
    type: 'gameStateUpdate'; // To distinguish from other potential content if kind 30082 is ever reused
    senderPubkey: string;    // Pubkey of the event publisher
    matchId: string;         // The activeGameSeed
    roundEnded: number;      // The round number that just finished
    nextRound: number;       // The round number that is about to start (or a marker for game over, e.g., MAX_ROUNDS + 1)
    scoreP0: number;         // Score of player 0
    scoreP1: number;         // Score of player 1
    player0Progress?: PlayerGameProgressState; // Detailed state for player 0
    player1Progress?: PlayerGameProgressState; // Detailed state for player 1
    roundWinnerPubkey?: string; // Pubkey of the player who won the round (optional)
    gameWinnerPubkey?: string;  // Pubkey of the player who won the game (optional)
}

// Export PlayerState
export interface PlayerState {
    hp: number;
    usedAbilities: Set<AbilityType>; // Use imported type
    isVulnerable: boolean;
}

// Add other game-related types here as needed
// e.g., Player, GameState, Level, Move 

export interface AimState {
    angle: number;
    power: number;
}

// Add GameEndResult type
export type GameEndResult = {
    winnerIndex: 0 | 1 | null; // 0 for player 1, 1 for player 2, null for draw/tie
    finalScore: [number, number]; // Final round scores [P1, P2]
    reason: 'score' | 'hp_tiebreaker' | 'opponent_left' | 'error'; // Reason for game end
}; 