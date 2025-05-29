'use strict';
import React, { useCallback, useState, useRef } from 'react';
import NDK from '@nostr-dev-kit/ndk';
import GameRenderer from '../game/GameRenderer';
import AimingInterface, { AimingInterfaceHandle } from '../ui_overlays/AimingInterface';
import ActionButtons from '../ui_overlays/ActionButtons';
import { useGameLogic } from '../../hooks/useGameLogic';
import { sandboxSettings } from '../../config/gameSettings';
import { GameEndResult } from '../../types/game';
import { useKeyboardControls } from '../../hooks/useKeyboardControls';
import { NDKUser } from '@nostr-dev-kit/ndk';

interface DeveloperSandboxScreenProps {
    ndk?: NDK;
    currentUser?: NDKUser;
    localPlayerPubkey?: string;
    onBackToMenu: () => void;
}

const DeveloperSandboxScreen: React.FC<DeveloperSandboxScreenProps> = ({ onBackToMenu, localPlayerPubkey = "sandbox-player-0" }) => {
    const [isDraggingOnGameArea, setIsDraggingOnGameArea] = useState(false);
    const [isInteractingWithPowerBar, setIsInteractingWithPowerBar] = useState(false);
    const [dragStartPoint, setDragStartPoint] = useState<{ x: number; y: number } | null>(null);
    const aimingInterfaceRef = useRef<AimingInterfaceHandle>(null);

    const isActivelyAiming = isDraggingOnGameArea || isInteractingWithPowerBar;

    const handleGameEnd = useCallback((result: GameEndResult) => {
        console.log('[Sandbox] Game Over:', result);
        alert(`[Sandbox] Game Over! Winner: ${result.winnerIndex === 0 ? 'Player 0' : result.winnerIndex === 1 ? 'Player 1' : 'Draw'}. Final Score: ${result.finalScore[0]}-${result.finalScore[1]}. Reason: ${result.reason}`);
    }, []);

    const {
        playerStates,
        aimStates,
        selectedAbility,
        levelData,
        score,
        currentRound,
        currentPlayerIndex,
        handleAimChange,
        handleFire,
        handleSelectAbility,
        physicsHandles,
        lastShotTraces,
        settings,
    } = useGameLogic({
        settings: sandboxSettings,
        mode: 'practice',
        localPlayerPubkey: localPlayerPubkey,
        opponentPubkey: "sandbox-player-1",
        onGameEnd: handleGameEnd,
    });

    const currentAim = aimStates[currentPlayerIndex];
    const activePlayerState = playerStates[currentPlayerIndex];

    useKeyboardControls({
        isActive: !isActivelyAiming,
        currentAngle: currentAim.angle,
        currentPower: currentAim.power,
        handleAimChange: handleAimChange,
        handleFire: handleFire,
        handleSelectAbility: handleSelectAbility,
    });

    return (
        <div className="relative w-full h-dvh bg-gray-900 text-white overflow-hidden flex flex-col">
            <div className={`flex-shrink-0 w-full flex justify-between items-center p-2 bg-gray-800 shadow-md z-20 transition-opacity duration-300 ${
                isActivelyAiming ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}>
                <button
                    onClick={onBackToMenu}
                    className="px-3 py-1 bg-red-600 hover:bg-red-700 rounded text-white font-semibold transition-colors duration-150"
                >
                    &larr; Back to Menu
                </button>
                <h1 className="text-xl font-bold text-yellow-300">Developer Sandbox</h1>
                <div className="text-lg font-semibold text-blue-300 flex items-center space-x-4 pr-4">
                     <span>Round: {currentRound} / {settings.MAX_ROUNDS}</span>
                     <span>Score: {score[0]} - {score[1]}</span>
                     <span>P1 HP: {playerStates[0].hp}</span>
                     <span>P2 HP: {playerStates[1].hp}</span>
                </div>
            </div>

            <div className="relative flex-grow w-full h-full"
                onMouseDown={(e) => {
                    if (!isActivelyAiming) {
                        const startPoint = { x: e.clientX, y: e.clientY };
                        setDragStartPoint(startPoint);
                        setIsDraggingOnGameArea(true);
                        aimingInterfaceRef.current?.initiateDragFromEvent(e, startPoint);
                    }
                }}
                onTouchStart={(e) => {
                    if (!isActivelyAiming && e.touches[0]) {
                        const startPoint = { x: e.touches[0].clientX, y: e.touches[0].clientY };
                        setDragStartPoint(startPoint);
                        setIsDraggingOnGameArea(true);
                        aimingInterfaceRef.current?.initiateDragFromEvent(e, startPoint);
                    }
                }}
                onMouseUp={() => {
                    if (isDraggingOnGameArea) {
                        setIsDraggingOnGameArea(false);
                        setDragStartPoint(null);
                    }
                }}
                onTouchEnd={() => {
                    if (isDraggingOnGameArea) {
                        setIsDraggingOnGameArea(false);
                        setDragStartPoint(null);
                    }
                }}
                onTouchCancel={() => {
                    if (isDraggingOnGameArea) {
                        setIsDraggingOnGameArea(false);
                        setDragStartPoint(null);
                    }
                }}
            >
                <div className="absolute inset-0 z-0 w-full h-full">
                    {levelData && physicsHandles && settings && (
                        <GameRenderer
                            physicsHandles={physicsHandles}
                            lastShotTraces={lastShotTraces}
                            settings={settings}
                            aimStates={aimStates}
                            currentPlayerIndex={currentPlayerIndex}
                        />
                    )}
                    {(!levelData || !physicsHandles) && (
                        <div className="absolute inset-0 flex items-center justify-center text-2xl font-bold text-gray-500">
                            Initializing Sandbox...
                        </div>
                    )}
                </div>

                <div className={`absolute bottom-4 left-4 z-10 flex flex-col items-start max-w-xs transition-opacity duration-100 ${
                    isDraggingOnGameArea ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
                }`}>
                        <AimingInterface
                        ref={aimingInterfaceRef}
                        currentAngle={currentAim.angle}
                        currentPower={currentAim.power}
                            onAimChange={handleAimChange}
                        onAngleDragEnd={() => setIsDraggingOnGameArea(false)}
                        onPowerInteractionStart={() => {
                            if (!isDraggingOnGameArea) setIsInteractingWithPowerBar(true);
                        }}
                        onPowerInteractionEnd={() => setIsInteractingWithPowerBar(false)}
                        isGameAreaDragging={isDraggingOnGameArea}
                        />
                    </div>

                <div className={`absolute bottom-4 right-4 z-10 flex flex-col items-end transition-opacity duration-100 ${
                    isActivelyAiming ? 'opacity-0 pointer-events-none' : 'opacity-100'
                }`}>
                        <ActionButtons
                            onFire={handleFire}
                            onAbilitySelect={handleSelectAbility}
                            selectedAbility={selectedAbility}
                        usedAbilities={activePlayerState.usedAbilities}
                        currentHp={activePlayerState.hp}
                            abilityCost={settings.ABILITY_COST_HP}
                            maxAbilityUsesTotal={settings.MAX_ABILITIES_TOTAL}
                            maxAbilityUsesPerType={settings.MAX_ABILITIES_PER_TYPE}
                            disabled={false}
                            availableAbilities={settings.AVAILABLE_ABILITIES}
                            showTooltips={false}
                        />
                    </div>
            </div>
        </div>
    );
};

export default DeveloperSandboxScreen;