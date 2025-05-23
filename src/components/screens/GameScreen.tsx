import React, { useEffect, useState } from 'react';
import GameRenderer from '../game/GameRenderer';
import ActionButtons, { AbilityType } from '../ui_overlays/ActionButtons';
import { PlayerHUD } from '../ui_overlays/PlayerHUD';
import AimingInterface from '../ui_overlays/AimingInterface';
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

  const [isJoystickActive, setIsJoystickActive] = useState(false);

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
    isActive: isMyTurn, // Only active if it's the local player's turn
    currentAngle: currentAim.angle,
    currentPower: currentAim.power,
    handleAimChange: handleAimChange,
    handleFire: handleFire,
    handleSelectAbility: handleSelectAbility, // Pass this down even if abilities also handled below
  });
  // --- End Keyboard Controls ---

  // Keyboard controls for abilities
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isMyTurn) return;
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
  }, [isMyTurn, handleSelectAbility, settings.AVAILABLE_ABILITIES]);

  if (!physicsHandles) {
    return <div className="w-full h-full flex items-center justify-center">Initializing Physics...</div>;
  }

  return (
    <div className="relative w-full h-screen flex flex-col bg-black text-white overflow-hidden">
      {/* Top-Right Close Button */}
      <button
          onClick={onQuit}
          className={`absolute top-2 right-2 z-20 px-2 py-0.5 rounded text-sm font-semibold text-white opacity-50 bg-black/30 transition-opacity duration-300 ${isJoystickActive ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
          aria-label="Back to Menu"
      >
          X
      </button>

      {/* Player HUDs */}
      <div className={`absolute top-0 left-0 w-1/3 z-10 p-2 opacity-50 transition-opacity duration-300 ${isJoystickActive ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
        <PlayerHUD 
            pubkey={player0Pubkey} 
            currentHp={playerStates[0].hp} 
            maxHp={settings.MAX_HP} 
            score={gameLogic.score[0]}
            currentRound={gameLogic.currentRound}
            isPlayer1={true}
            ndk={ndk} />
      </div>
      <div className={`absolute top-0 right-0 w-1/3 z-10 p-2 flex justify-end opacity-50 transition-opacity duration-300 ${isJoystickActive ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
        <PlayerHUD 
            pubkey={player1Pubkey} 
            currentHp={playerStates[1].hp} 
            maxHp={settings.MAX_HP} 
            score={gameLogic.score[1]}
            isPlayer1={false}
            ndk={ndk} />
      </div>

      {/* Aiming Interface for current player if it's their turn */}
      {isMyTurn && (
        <div className="absolute bottom-4 left-4 z-10 pointer-events-auto flex flex-col items-start max-w-xs">
            <AimingInterface
                currentAngle={currentAim.angle}
                currentPower={currentAim.power}
                onAimChange={handleAimChange}
                onAimStart={() => setIsJoystickActive(true)}
                onAimEnd={() => setIsJoystickActive(false)}
            />
        </div>
      )}

      {/* Action Buttons Area */}
      <div className={`absolute bottom-0 left-0 right-0 z-10 flex justify-center p-4 opacity-50 ${isJoystickActive && isMyTurn ? 'hidden' : ''} ${isMyTurn ? '' : 'pointer-events-none'}`}>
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
              disabled={!isMyTurn}
              showTooltips={false}
            />
        )}
        {!isMyTurn && (
          <div className="text-center text-gray-400 bg-black/50 p-2 rounded opacity-100">
            Waiting for opponent...
          </div>
        )}
      </div>

      {/* Game Renderer */}
      <div className="absolute inset-0 z-0 flex">
        <GameRenderer 
            physicsHandles={physicsHandles} 
            lastShotTraces={lastShotTraces}
            settings={settings} 
            aimStates={aimStates} 
            currentPlayerIndex={currentPlayerIndex} />
      </div>
    </div>
  );
};

export default GameScreen; 