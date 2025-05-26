'use strict';
import { useState, useCallback } from 'react';
import { PlayerState } from '../types/game';
import { AbilityType } from '../components/ui_overlays/ActionButtons';
import { GameSettingsProfile } from '../config/gameSettings';

export interface UsePlayerStateProps {
    settings: GameSettingsProfile;
}

export interface UsePlayerStateReturn {
    playerStates: [PlayerState, PlayerState];
    applyAbilityCost: (playerIndex: 0 | 1, ability: AbilityType) => void;
    applyDamage: (playerIndex: 0 | 1, damage: number) => [PlayerState, PlayerState];
    resetPlayerStatesForNewRound: () => void;
    setPlayerVulnerability: (playerIndex: 0 | 1, isVulnerable: boolean) => void;
    useAbility: (playerIndex: 0 | 1, ability: AbilityType) => boolean; // Returns true if ability was used
}

export function usePlayerState({ settings }: UsePlayerStateProps): UsePlayerStateReturn {
    const { MAX_HP, ABILITY_COST_HP, MAX_ABILITIES_TOTAL } = settings;

    const [playerStates, setPlayerStates] = useState<[PlayerState, PlayerState]>([
        { hp: MAX_HP, usedAbilities: new Set(), isVulnerable: false },
        { hp: MAX_HP, usedAbilities: new Set(), isVulnerable: false },
    ]);

    const applyAbilityCost = useCallback((playerIndex: 0 | 1, ability: AbilityType) => {
        setPlayerStates(prev => {
            const newStates = [...prev] as [PlayerState, PlayerState];
            const playerState = newStates[playerIndex];
            
            const newHp = Math.max(0, playerState.hp - ABILITY_COST_HP);
            const newUsedAbilities = new Set(playerState.usedAbilities);
            newUsedAbilities.add(ability);
            const newVulnerable = newUsedAbilities.size >= MAX_ABILITIES_TOTAL;
            
            newStates[playerIndex] = {
                hp: newHp,
                usedAbilities: newUsedAbilities,
                isVulnerable: newVulnerable,
            };
            
            console.log(`[usePlayerState] Applied ability cost to P${playerIndex}. New HP: ${newHp}, Vulnerable: ${newVulnerable} (Limit: ${MAX_ABILITIES_TOTAL})`);
            return newStates;
        });
    }, [ABILITY_COST_HP, MAX_ABILITIES_TOTAL]);

    const applyDamage = useCallback((playerIndex: 0 | 1, damage: number): [PlayerState, PlayerState] => {
        let newStatesTuple: [PlayerState, PlayerState] | null = null;
        setPlayerStates(prev => {
            const newStates = [...prev] as [PlayerState, PlayerState];
            const playerState = newStates[playerIndex];
            
            const newHp = Math.max(0, playerState.hp - damage);
            
            newStates[playerIndex] = {
                ...playerState,
                hp: newHp,
            };
            
            console.log(`[usePlayerState] Applied ${damage} damage to P${playerIndex}. New HP: ${newHp}`);
            newStatesTuple = newStates;
            return newStates;
        });
        if (!newStatesTuple) {
            console.warn('[usePlayerState] applyDamage: newStatesTuple was not set. This might indicate an issue.');
            const currentHp = playerStates[playerIndex].hp;
            const calculatedNewHp = Math.max(0, currentHp - damage);
            const defensiveStates = [...playerStates] as [PlayerState, PlayerState];
            defensiveStates[playerIndex] = {...defensiveStates[playerIndex], hp: calculatedNewHp };
            return defensiveStates;
        }
        return newStatesTuple;
    }, [playerStates]);

    const resetPlayerStatesForNewRound = useCallback(() => {
        setPlayerStates([
            { hp: MAX_HP, usedAbilities: new Set(), isVulnerable: false },
            { hp: MAX_HP, usedAbilities: new Set(), isVulnerable: false },
        ]);
        console.log('[usePlayerState] Reset player states for new round');
    }, [MAX_HP]);

    const setPlayerVulnerability = useCallback((playerIndex: 0 | 1, isVulnerable: boolean) => {
        setPlayerStates(prev => {
            const newStates = [...prev] as [PlayerState, PlayerState];
            newStates[playerIndex] = {
                ...newStates[playerIndex],
                isVulnerable,
            };
            return newStates;
        });
    }, []);

    const useAbility = useCallback((playerIndex: 0 | 1, ability: AbilityType): boolean => {
        const playerState = playerStates[playerIndex];
        
        // Check if player has enough HP
        if (playerState.hp < ABILITY_COST_HP) {
            console.log(`[usePlayerState] P${playerIndex} cannot use ability ${ability}: Not enough HP (${playerState.hp}/${ABILITY_COST_HP})`);
            return false;
        }
        
        // Apply the ability cost
        applyAbilityCost(playerIndex, ability);
        return true;
    }, [playerStates, ABILITY_COST_HP, applyAbilityCost]);

    return {
        playerStates,
        applyAbilityCost,
        applyDamage,
        resetPlayerStatesForNewRound,
        setPlayerVulnerability,
        useAbility,
    };
} 