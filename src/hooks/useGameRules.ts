'use strict';
import { useCallback } from 'react';
import { PlayerState } from '../types/game';
import { GameSettingsProfile } from '../config/gameSettings';
import { AbilityType } from '../components/ui_overlays/ActionButtons';

export interface UseGameRulesProps {
    settings: GameSettingsProfile;
}

export interface UseGameRulesReturn {
    checkRoundWinner: (playerStates: [PlayerState, PlayerState], hitPlayerIndex?: 0 | 1, firingPlayerIndex?: 0 | 1, projectileType?: AbilityType | 'standard') => 0 | 1 | null;
    checkGameWinner: (score: [number, number], currentRound: number, playerStates: [PlayerState, PlayerState]) => { winnerIndex: 0 | 1 | null; reason: 'score' | 'hp_tiebreaker' | 'error' };
    canUseAbility: (playerState: PlayerState, abilityType: AbilityType, abilitiesOfTypeUsed: number) => { canUse: boolean; reason?: string };
    calculateDamage: (projectileType: AbilityType | 'standard') => number;
    shouldPlayerBeVulnerable: (usedAbilitiesCount: number) => boolean;
}

export function useGameRules({ settings }: UseGameRulesProps): UseGameRulesReturn {
    const { MAX_HP, MAX_ROUNDS, MAX_ABILITIES_TOTAL, MAX_ABILITIES_PER_TYPE, ABILITY_COST_HP } = settings;

    const checkRoundWinner = useCallback((
        playerStates: [PlayerState, PlayerState],
        hitPlayerIndex?: 0 | 1,
        firingPlayerIndex?: 0 | 1,
        projectileType?: AbilityType | 'standard'
    ): 0 | 1 | null => {
        // Check for self-hit
        if (hitPlayerIndex !== undefined && firingPlayerIndex !== undefined && hitPlayerIndex === firingPlayerIndex) {
            const winner = firingPlayerIndex === 0 ? 1 : 0;
            console.log(`[useGameRules] Self-hit by P${firingPlayerIndex}. P${winner} wins round.`);
            return winner;
        }

        // Check HP depletion
        for (let i = 0; i < 2; i++) {
            if (playerStates[i].hp <= 0) {
                const winner = i === 0 ? 1 : 0;
                console.log(`[useGameRules] P${i} HP depleted. P${winner} wins round.`);
                return winner;
            }
        }

        // Check vulnerability hit
        if (hitPlayerIndex !== undefined && firingPlayerIndex !== undefined && projectileType && projectileType !== 'standard') {
            const hitPlayer = playerStates[hitPlayerIndex];
            if (hitPlayer.isVulnerable) {
                console.log(`[useGameRules] P${hitPlayerIndex} was vulnerable and hit by ability. P${firingPlayerIndex} wins round.`);
                return firingPlayerIndex;
            }
        }

        return null;
    }, []);

    const checkGameWinner = useCallback((
        score: [number, number],
        currentRound: number,
        playerStates: [PlayerState, PlayerState]
    ): { winnerIndex: 0 | 1 | null; reason: 'score' | 'hp_tiebreaker' | 'error' } => {
        const roundsToWin = Math.ceil(MAX_ROUNDS / 2);
        const player0Wins = score[0] >= roundsToWin;
        const player1Wins = score[1] >= roundsToWin;
        const isFinalRound = currentRound >= MAX_ROUNDS;

        if (player0Wins) {
            return { winnerIndex: 0, reason: 'score' };
        } else if (player1Wins) {
            return { winnerIndex: 1, reason: 'score' };
        } else if (isFinalRound) {
            if (score[0] === score[1]) {
                // Tie-breaker by HP
                const hp0 = playerStates[0].hp;
                const hp1 = playerStates[1].hp;
                if (hp0 > hp1) {
                    return { winnerIndex: 0, reason: 'hp_tiebreaker' };
                } else if (hp1 > hp0) {
                    return { winnerIndex: 1, reason: 'hp_tiebreaker' };
                } else {
                    return { winnerIndex: null, reason: 'hp_tiebreaker' };
                }
            } else {
                // Higher score wins
                return { winnerIndex: score[0] > score[1] ? 0 : 1, reason: 'score' };
            }
        }

        // Game continues
        return { winnerIndex: null, reason: 'score' };
    }, [MAX_ROUNDS]);

    const canUseAbility = useCallback((
        playerState: PlayerState,
        abilityType: AbilityType,
        abilitiesOfTypeUsed: number
    ): { canUse: boolean; reason?: string } => {
        if (abilitiesOfTypeUsed >= MAX_ABILITIES_PER_TYPE) {
            return { canUse: false, reason: `Ability ${abilityType} already used max times (${MAX_ABILITIES_PER_TYPE})` };
        }
        if (playerState.usedAbilities.size >= MAX_ABILITIES_TOTAL) {
            return { canUse: false, reason: `Max total abilities (${MAX_ABILITIES_TOTAL}) already used` };
        }
        if (playerState.hp < ABILITY_COST_HP) {
            return { canUse: false, reason: `Not enough HP (${playerState.hp}/${ABILITY_COST_HP})` };
        }
        return { canUse: true };
    }, [MAX_ABILITIES_PER_TYPE, MAX_ABILITIES_TOTAL, ABILITY_COST_HP]);

    const calculateDamage = useCallback((projectileType: AbilityType | 'standard'): number => {
        if (projectileType === 'standard') {
            return MAX_HP; // Standard shot is instant kill
        } else {
            return MAX_HP * 0.5; // Ability shots do 50% damage
        }
    }, [MAX_HP]);

    const shouldPlayerBeVulnerable = useCallback((usedAbilitiesCount: number): boolean => {
        const VULNERABILITY_THRESHOLD = 2; // Player becomes vulnerable after using 2 or more abilities
        return usedAbilitiesCount >= VULNERABILITY_THRESHOLD;
    }, []);

    return {
        checkRoundWinner,
        checkGameWinner,
        canUseAbility,
        calculateDamage,
        shouldPlayerBeVulnerable,
    };
} 