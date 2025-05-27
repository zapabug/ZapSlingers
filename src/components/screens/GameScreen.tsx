import React, { useEffect, useState, useRef } from 'react';
import GameRenderer from '../game/GameRenderer';
import ActionButtons, { AbilityType } from '../ui_overlays/ActionButtons';
import { PlayerHUD } from '../ui_overlays/PlayerHUD';
import AimingInterface, { AimingInterfaceHandle } from '../ui_overlays/AimingInterface';
import GameInfoOverlay from '../ui_overlays/GameInfoOverlay';
import { useGameLogic } from '../../hooks/useGameLogic';
import { GameSettingsProfile } from '../../config/gameSettings';
import NDK from '@nostr-dev-kit/ndk';
import { GameEndResult } from '../../types/game';
import { useKeyboardControls } from '../../hooks/useKeyboardControls';

export interface GameScreenProps {
  settings: GameSettingsProfile;
  localPlayerPubkey: string;
  opponentPubkey: string;
  onGameEnd: (result: GameEndResult) => void;
  onQuit: () => void;
  ndk: NDK;
  activeGameSeed: string;
}

const GameScreen: React.FC<GameScreenProps> = ({
  settings,
  localPlayerPubkey,
  opponentPubkey,
  onGameEnd,
  onQuit,
  ndk,
  activeGameSeed,
}) => {
  // --- NDK INSTANCE CHECK ---
  console.log('[GameScreen Init] Received NDK instance. Checking connected relays...');
  if (ndk) {
    const connectedRelays = ndk.pool?.connectedRelays() || [];
    console.log(`[GameScreen Init] NDK connected relays: ${connectedRelays.length}`);
    if (connectedRelays.length > 0) {
      console.log('[GameScreen Init] Connected Relay URLs:', connectedRelays.map(r => r.url));
    } else {
      console.log('[GameScreen Init] No connected relays in NDK pool.');
      // Also log explicit relays to see if they are still there
      console.log('[GameScreen Init] NDK explicitRelayUrls:', ndk.explicitRelayUrls);
    }
    console.log(`[GameScreen Init] NDK Signer instance: ${ndk.signer ? 'Exists' : 'NULL'}`);
  } else {
    console.error('[GameScreen Init] NDK instance is NULL or undefined!');
  }
  // --- END NDK INSTANCE CHECK ---

  const [isDraggingOnGameArea, setIsDraggingOnGameArea] = useState(false);
  const [isInteractingWithPowerBar, setIsInteractingWithPowerBar] = useState(false);
  const [isInfoOverlayOpen, setIsInfoOverlayOpen] = useState(false);
  const aimingInterfaceRef = useRef<AimingInterfaceHandle>(null);
  const [dragStartPoint, setDragStartPoint] = useState<{ x: number; y: number } | null>(null);

  const isActivelyAiming = isDraggingOnGameArea || isInteractingWithPowerBar;

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        alert(`Error attempting to enable full-screen mode: ${err.message} (${err.name})`);
      });
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  };

  const gameLogic = useGameLogic({
    settings,
    mode: 'multiplayer',
    localPlayerPubkey,
    opponentPubkey,
    onGameEnd,
    ndk,
    activeGameSeed,
  });

  const {
    playerStates,
    currentPlayerIndex,
    aimStates,
    selectedAbility,
    handleFire,
    handleSelectAbility,
    handleAimChange,
    myPlayerIndex,
    physicsHandles,
    lastShotTraces,
  } = gameLogic;

  const showPlayer0Controls = myPlayerIndex === 0 && currentPlayerIndex === 0;
  const showPlayer1Controls = myPlayerIndex === 1 && currentPlayerIndex === 1;
  const isMyTurn = myPlayerIndex === currentPlayerIndex;
  const currentAim = aimStates[myPlayerIndex];

  // Derive player pubkeys based on my index
  const player0Pubkey = myPlayerIndex === 0 ? localPlayerPubkey : opponentPubkey;
  const player1Pubkey = myPlayerIndex === 1 ? localPlayerPubkey : opponentPubkey;

  // --- Initialize Keyboard Controls for Aiming and Firing ---
  useKeyboardControls({
    isActive: isMyTurn && !isActivelyAiming,
    currentAngle: currentAim.angle,
    currentPower: currentAim.power,
    handleAimChange: handleAimChange,
    handleFire: handleFire,
    handleSelectAbility: handleSelectAbility,
  });
  // --- End Keyboard Controls ---

  // Keyboard controls for abilities
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isMyTurn || isActivelyAiming) return;
      let abilityToSelect: AbilityType | null = null;
      switch (event.key.toLowerCase()) {
        case 'a': abilityToSelect = 'splitter'; break;
        case 's': abilityToSelect = 'gravity'; break;
        case 'd': abilityToSelect = 'plastic'; break;
        default: return;
      }
      if (abilityToSelect && settings.AVAILABLE_ABILITIES.includes(abilityToSelect)) {
        handleSelectAbility(abilityToSelect);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMyTurn, handleSelectAbility, settings.AVAILABLE_ABILITIES, isActivelyAiming]);

  if (!physicsHandles) {
    return <div className="w-full h-full flex items-center justify-center">Initializing Physics...</div>;
  }

  return (
    <div className="relative w-full h-dvh flex flex-col bg-black text-white overflow-hidden">
      {/* Top-Left Info Button */}
      <button
          onClick={() => {
            if (!isActivelyAiming) setIsInfoOverlayOpen(true);
          }}
          className={`absolute top-2 left-2 z-20 px-2 py-1 rounded text-lg font-bold text-white bg-black/30 hover:bg-black/50 transition-opacity duration-100 ${isActivelyAiming ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
          aria-label="Game Information"
      >
          i
      </button>

      {/* Top-Right Close Button */}
      <button
          onClick={onQuit}
          className={`absolute top-2 right-2 z-20 px-2 py-0.5 rounded text-sm font-semibold text-white bg-black/30 transition-opacity duration-100 ${isActivelyAiming ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
          aria-label="Back to Menu"
      >
          X
      </button>

      {/* Top-Center Score/Round Display */}
      <div className={`absolute top-2 left-1/2 transform -translate-x-1/2 z-20 flex items-center space-x-4 px-3 py-1 bg-black/30 rounded transition-opacity duration-100 ${isActivelyAiming ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
          <span className="text-sm font-semibold text-yellow-300">Round: {gameLogic.currentRound} / {settings.MAX_ROUNDS}</span>
          <span className="text-sm font-semibold text-yellow-300">Score: {gameLogic.score[0]} - {gameLogic.score[1]}</span>
      </div>

      {/* Player HUDs */}
      <div className={`absolute top-0 left-8 w-1/3 z-10 p-2 transition-opacity duration-100 ${isActivelyAiming ? 'opacity-0 pointer-events-none' : 'opacity-75'}`}>
        <PlayerHUD 
            pubkey={player0Pubkey} 
            currentHp={playerStates[0].hp} 
            maxHp={settings.MAX_HP} 
            isPlayer1={true}
            ndk={ndk} />
      </div>
      <div className={`absolute top-0 right-8 w-1/3 z-10 p-2 flex justify-end transition-opacity duration-75 ${isActivelyAiming ? 'opacity-0 pointer-events-none' : 'opacity-75'}`}>
        <PlayerHUD 
            pubkey={player1Pubkey} 
            currentHp={playerStates[1].hp} 
            maxHp={settings.MAX_HP} 
            isPlayer1={false}
            ndk={ndk} />
      </div>

      {/* Aiming Interface container */}
      {isMyTurn && (
        <div className={`absolute bottom-4 left-4 z-10 flex flex-col items-start w-auto max-w-sm md:max-w-md lg:max-w-lg px-0 transition-opacity duration-100 ${
            isDraggingOnGameArea ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
          }`}>
            <AimingInterface
                ref={aimingInterfaceRef}
                currentAngle={currentAim.angle}
                currentPower={currentAim.power}
                onAimChange={handleAimChange}
                onAngleDragEnd={() => setIsDraggingOnGameArea(false)}
                onPowerInteractionStart={() => {
                  if (!isDraggingOnGameArea) {
                    setIsInteractingWithPowerBar(true);
                  }
                }}
                onPowerInteractionEnd={() => setIsInteractingWithPowerBar(false)}
                isGameAreaDragging={isDraggingOnGameArea}
            />
        </div>
      )}

      {/* Action Buttons Area / Waiting Message */}
      <div className={`absolute bottom-0 right-4 z-10 flex justify-end p-4 transition-opacity duration-100 ${isMyTurn && isActivelyAiming ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
        {isMyTurn ? (
          <div className={`${isActivelyAiming ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}> 
            {(showPlayer0Controls || showPlayer1Controls) && (
              <ActionButtons
                onFire={handleFire}
                selectedAbility={selectedAbility}
                onAbilitySelect={handleSelectAbility}
                usedAbilities={playerStates[currentPlayerIndex].usedAbilities}
                currentHp={playerStates[currentPlayerIndex].hp}
                abilityCost={settings.ABILITY_COST_HP}
                maxAbilityUsesTotal={settings.MAX_ABILITIES_TOTAL}
                maxAbilityUsesPerType={settings.MAX_ABILITIES_PER_TYPE}
                availableAbilities={settings.AVAILABLE_ABILITIES}
                disabled={false}
                showTooltips={false}
              />
            )}
          </div>
        ) : (
          <div className="text-center text-gray-200 bg-black/75 p-3 rounded-lg shadow-md">
            Waiting for opponent...
          </div>
        )}
      </div>

      {/* Game Renderer - handles click/touch to start aiming */}
      <div 
        className="absolute inset-0 z-0 flex"
        onMouseDown={(e) => {
          if (isMyTurn && !isActivelyAiming) {
            const startPoint = { x: e.clientX, y: e.clientY };
            setDragStartPoint(startPoint);
            setIsDraggingOnGameArea(true);
            aimingInterfaceRef.current?.initiateDragFromEvent(e, startPoint);
          }
        }}
        onTouchStart={(e) => {
          if (isMyTurn && !isActivelyAiming) {
            if (e.touches[0]) {
              const startPoint = { x: e.touches[0].clientX, y: e.touches[0].clientY };
              setDragStartPoint(startPoint);
              setIsDraggingOnGameArea(true);
              aimingInterfaceRef.current?.initiateDragFromEvent(e, startPoint);
            }
          }
        }}
        onMouseUp={() => {
          if (isDraggingOnGameArea) {
            setIsDraggingOnGameArea(false);
            setDragStartPoint(null);
          }
        }}
        onMouseLeave={() => {
          if (isDraggingOnGameArea) {
            // User dragged off screen, treat as drag end for game area
            // AimingInterface window listeners will handle the actual aim update end via onAngleDragEnd
            // setIsDraggingOnGameArea(false); // This will be handled by onAngleDragEnd
            // setDragStartPoint(null);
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
        <GameRenderer 
            physicsHandles={physicsHandles} 
            lastShotTraces={lastShotTraces}
            settings={settings} 
            aimStates={aimStates} 
            currentPlayerIndex={currentPlayerIndex} />
      </div>

      {/* Information Overlay */}
      <GameInfoOverlay 
        isOpen={isInfoOverlayOpen} 
        onClose={() => setIsInfoOverlayOpen(false)} 
        onToggleFullscreen={handleToggleFullscreen} 
      />
    </div>
  );
};

export default GameScreen; 