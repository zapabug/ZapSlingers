'use strict';
import { useState, useCallback } from 'react';
import { AbilityType } from '../components/ui_overlays/ActionButtons';
import { PlayerState } from '../types/game';
import { GameSettingsProfile } from '../config/gameSettings';
import { MatterPhysicsHandles } from './useMatterPhysics';

export interface UseGameActionsProps {
    mode: 'practice' | 'multiplayer' | 'custom';
    myPlayerIndex: 0 | 1;
    currentPlayerIndex: 0 | 1;
    physicsHandles: MatterPhysicsHandles | null;
    settings: GameSettingsProfile;
    playerStates: [PlayerState, PlayerState];
    onFire?: (playerIndex: 0 | 1, aim: { angle: number; power: number }, ability: AbilityType | null) => void;
}

export interface UseGameActionsReturn {
    aimStates: [{ angle: number; power: number }, { angle: number; power: number }];
    selectedAbility: AbilityType | null;
    isLocalPlayerProjectileActive: boolean;
    handleAimChange: (aim: { angle: number; power: number }) => void;
    handleSelectAbility: (abilityType: AbilityType) => void;
    handleFire: () => void;
    setLocalPlayerProjectileActive: (active: boolean) => void;
    resetForNewRound: () => void;
}

export function useGameActions({
    mode,
    myPlayerIndex,
    currentPlayerIndex,
    physicsHandles,
    settings,
    playerStates,
    onFire,
}: UseGameActionsProps): UseGameActionsReturn {
    const { MAX_ABILITIES_PER_TYPE, MAX_ABILITIES_TOTAL, ABILITY_COST_HP } = settings;

    const [aimStates, setAimStates] = useState<[{ angle: number; power: number }, { angle: number; power: number }]>([
        { angle: 0, power: 50 },
        { angle: 180, power: 50 }
    ]);
    const [selectedAbility, setSelectedAbility] = useState<AbilityType | null>(null);
    const [isLocalPlayerProjectileActive, setIsLocalPlayerProjectileActive] = useState(false);

    const handleAimChange = useCallback((aim: { angle: number; power: number }) => {
        const playerIndex = mode === 'practice' ? currentPlayerIndex : myPlayerIndex;
        
        setAimStates(prev => {
            const newStates = [...prev] as typeof prev;
            newStates[playerIndex] = aim;
            return newStates;
        });
        
        physicsHandles?.setShipAim(playerIndex, aim.angle);
    }, [mode, myPlayerIndex, currentPlayerIndex, physicsHandles]);

    const handleSelectAbility = useCallback((abilityType: AbilityType) => {
        const playerIndex = mode === 'practice' ? currentPlayerIndex : myPlayerIndex;
        const currentState = playerStates[playerIndex];
        
        // Count how many times this ability type has been used
        const abilitiesOfTypeUsed = Array.from(currentState.usedAbilities).filter(used => used === abilityType).length;

        // Validation checks
        if (abilitiesOfTypeUsed >= MAX_ABILITIES_PER_TYPE) {
            console.log(`[useGameActions] Ability ${abilityType} already used max times (${MAX_ABILITIES_PER_TYPE}) for P${playerIndex}.`);
            return;
        }
        if (currentState.usedAbilities.size >= MAX_ABILITIES_TOTAL) {
            console.log(`[useGameActions] Max total abilities (${MAX_ABILITIES_TOTAL}) used for P${playerIndex}.`);
            return;
        }
        if (currentState.hp < ABILITY_COST_HP) {
            console.log(`[useGameActions] Not enough HP (${currentState.hp}) for P${playerIndex} to use ability (Cost: ${ABILITY_COST_HP}).`);
            return;
        }
        
        // Toggle ability selection
        setSelectedAbility(prev => prev === abilityType ? null : abilityType);
        console.log(`[useGameActions] Selected ability: ${selectedAbility === abilityType ? 'None' : abilityType}`);
    }, [mode, myPlayerIndex, currentPlayerIndex, playerStates, selectedAbility, MAX_ABILITIES_TOTAL, MAX_ABILITIES_PER_TYPE, ABILITY_COST_HP]);

    const handleFire = useCallback(() => {
        // Validation: Check turn in multiplayer
        if (mode === 'multiplayer' && currentPlayerIndex !== myPlayerIndex) {
            console.warn(`[useGameActions] Attempted to fire when not local player's turn. Current: P${currentPlayerIndex}, Local: P${myPlayerIndex}`);
            return;
        }

        const firingPlayerIndex = mode === 'practice' ? currentPlayerIndex : myPlayerIndex;

        // Check if projectile is already active
        if (isLocalPlayerProjectileActive && 
            ((mode === 'multiplayer' && firingPlayerIndex === myPlayerIndex) || 
             (mode === 'practice' && firingPlayerIndex === currentPlayerIndex))) {
            console.warn(`[useGameActions] Attempted to fire while projectile is already active for P${firingPlayerIndex}`);
            return;
        }

        const currentAim = aimStates[firingPlayerIndex];
        const currentAbility = selectedAbility;
        const playerState = playerStates[firingPlayerIndex];

        // Validate ability usage
        if (currentAbility && playerState.hp < ABILITY_COST_HP) {
            console.warn(`[useGameActions] Cannot fire ability ${currentAbility}: Not enough HP`);
            setSelectedAbility(null);
            return;
        }

        // Fire the projectile through physics
        const scaledPower = currentAim.power / 20;
        physicsHandles?.fireProjectile(firingPlayerIndex, scaledPower, currentAbility);
        
        // Clear ability selection
        setSelectedAbility(null);
        
        // Mark projectile as active
        setIsLocalPlayerProjectileActive(true);
        
        // Notify parent component
        if (onFire) {
            onFire(firingPlayerIndex, currentAim, currentAbility);
        }
        
        console.log(`[useGameActions] Fired for P${firingPlayerIndex} with aim ${JSON.stringify(currentAim)} and ability ${currentAbility || 'none'}`);
    }, [mode, myPlayerIndex, currentPlayerIndex, isLocalPlayerProjectileActive, aimStates, selectedAbility, playerStates, ABILITY_COST_HP, physicsHandles, onFire]);

    const setLocalPlayerProjectileActive = useCallback((active: boolean) => {
        setIsLocalPlayerProjectileActive(active);
    }, []);

    const resetForNewRound = useCallback(() => {
        setAimStates([
            { angle: 0, power: 50 },
            { angle: 180, power: 50 }
        ]);
        setSelectedAbility(null);
        // isLocalPlayerProjectileActive is already handled by gameLoop's handleRoundCompletion
        console.log('[useGameActions] Reset aimStates and selectedAbility for new round');
    }, []);

    return {
        aimStates,
        selectedAbility,
        isLocalPlayerProjectileActive,
        handleAimChange,
        handleSelectAbility,
        handleFire,
        setLocalPlayerProjectileActive,
        resetForNewRound,
    };
} 