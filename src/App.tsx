import { useState, useEffect, useCallback } from 'react'
// Use the standard hooks from the library
// import { NDKProvider } from '@nostr-dev-kit/ndk-hooks'; // REMOVE THIS - Was import NDKProvider from '@nostr-dev-kit/ndk-hooks';
// import { useNDK, useNDKInit } from '@nostr-dev-kit/ndk-hooks'
// Import NDKNip46Signer
// import { NDKNip46Signer } from '@nostr-dev-kit/ndk'
// Import the singleton NDK instance
// import { ndkInstance } from './main'; // Likely not needed if useNDKInit finds it
// Import the custom useAuth hook (which includes useNDKInit)
import { useAuth } from './hooks/useAuth'
import './App.css'
// Remove unused ChallengeHandler import
// import { ChallengeHandler } from './components/ChallengeHandler'
// import { PlayerHUD } from './components/ui_overlays/PlayerHUD'
import GameScreen from './components/screens/GameScreen'; // Corrected import path
// import { NostrLogin } from 'nostr-login';
// Import QRCode component
import { QRCodeCanvas } from 'qrcode.react';
// import { NDKUserProfile, NDKNip07Signer, NDKNip46Signer } from '@nostr-dev-kit/ndk'
// Remove unused import
// import { useNDK } from './hooks/useNDK'; 
// Removed unused import
// import { ChallengeHandler } from './components/ChallengeHandler'; 
// Import LobbyScreen
import LobbyScreen from './components/lobby/LobbyScreen';
// Import the new screen components from the correct location
// import MainMenuScreen from './components/MainMenuScreen'; // Commented out - File missing
import PracticeScreen from './components/screens/PracticeScreen'; // Corrected import path
import { isMobileDevice } from './utils/mobileDetection'; // <-- Import the utility
import DeveloperSandboxScreen from './components/screens/DeveloperSandboxScreen'; // Import the new screen
import NDK, { NDKUser } from '@nostr-dev-kit/ndk'; // Import NDKUser, remove NDK if not used elsewhere. Import NDK here.
import { gameSettings } from './config/gameSettings'; // <-- Import gameSettings
import { GameEndResult } from './types/game'; // <-- Import GameEndResult

// Define the Developer Npub and derive the Pubkey
const DEV_NPUB = "npub10nxjs7e4vh7a05a0qz8u7x4kdtlq6nk5lugeczddk5l40x5kdysqt2e96x";
let DEV_PUBKEY: string | null = null;
try {
    const devUserForNpub = new NDKUser({ npub: DEV_NPUB });
    DEV_PUBKEY = devUserForNpub.pubkey;
    if (!DEV_PUBKEY) {
        console.error("CRITICAL ERROR: Failed to derive developer pubkey from npub.");
    }
} catch (error) {
    console.error("CRITICAL ERROR: Failed to instantiate NDKUser for developer npub:", error);
}

// Define view states
type AppView = 'login' | 'connecting_ndk' | 'menu' | 'practice' | 'lobby' | 'game' | 'dev_sandbox';

// Define an interface for elements with potential fullscreen methods
interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void>;
  mozRequestFullScreen?: () => Promise<void>; // Firefox prefix (optional)
  msRequestFullscreen?: () => Promise<void>; // IE/Edge prefix (optional)
}

// Define keys for localStorage
// const ACTIVE_MATCH_ID_KEY = 'activeZapSlingersMatchId'; // Removed
const ACTIVE_OPPONENT_PUBKEY_KEY = 'activeZapSlingersOpponentPubkey';
const ACTIVE_GAME_SEED_KEY = 'activeZapSlingersGameSeed'; // Key for persisting seed

function App() { 
  // Initialize ndk-hooks with the singleton instance
  // Call useNDKInit directly at the top level of the component
  // useNDKInit();

  // Use the main authentication hook
  const {
    ndk,
    isNdkReady,
    ndkConnectionError,
    currentUser,
    isLoggedIn,
    // loginMethod, // Still unused, keep removed
    nip46AuthUrl, // Add back
    nip46Status,
    authError,
    loginWithNip07,
    // initiateNip46Login, // Remove unused function for now
    initiateNip46QrCodeLogin, // Add new function
    initiateNip46MobileDeepLinkLogin, // <-- Need to add this function to useAuth
    cancelNip46LoginAttempt, // <-- Assuming useAuth exports this
  } = useAuth();

  // console.log(`[App.tsx] After useAuth(). NDK object exists: ${!!ndk}. Pool Map Size: ${ndk?.pool?.relays?.size ?? 'NDK_Not_Available'}`); // Remove this log

  // Get the ndk instance via the hook
  // const { ndk } = useNDK();
  // TODO: Replace isReady and ndkConnectionError logic
  // const isReady = !!ndk; // Basic readiness check - assumes ndk is available when initialized
  // const ndkConnectionError = null; // Placeholder - need proper error handling

  // State for the current view
  const [currentView, setCurrentView] = useState<AppView>('connecting_ndk'); 
  // State for NIP-46 input - REMOVED as we trigger QR flow directly
  // const [bunkerUriInput, setBunkerUriInput] = useState('');
  // State for opponent pubkey when game starts
  const [opponentPubkey, setOpponentPubkey] = useState<string | null>(null);
  // State for the unique identifier of the match (derived from the challenge event)
  // const [matchId, setMatchId] = useState<string | null>(null); // Removed
  // State for the shared game seed
  const [activeGameSeed, setActiveGameSeed] = useState<string | null>(null);
  // Debug state for seed generation - REMOVED as seed parts are no longer directly handled here for debug
  // const [rawSeedPart1ForDebug, setRawSeedPart1ForDebug] = useState<string | null>(null);
  // const [rawSeedPart2ForDebug, setRawSeedPart2ForDebug] = useState<string | null>(null);
  // const [debugFinalSeed, setDebugFinalSeed] = useState<string | null>(null); // REMOVED

  // --- Fullscreen Request Handler (Moved here) ---
  const handleRequestFullscreen = () => {
    const element = document.documentElement as FullscreenElement;
    if (element.requestFullscreen) element.requestFullscreen().catch(err => console.warn(err));
    else if (element.webkitRequestFullscreen) element.webkitRequestFullscreen().catch(err => console.warn(err));
    else console.warn("Fullscreen API not supported by this browser.");
  };

  // --- Effects to manage view transitions based on NDK and Auth state --- 
  useEffect(() => {
    console.log(`[App View Effect] NDK Ready: ${isNdkReady}, Logged In: ${isLoggedIn}, Current View: ${currentView}`); // Simplified log
    if (!isNdkReady) {
      // Always show connecting if NDK isn't ready
      if (currentView !== 'connecting_ndk') {
        console.log('[App View Effect] NDK not ready, setting view to connecting_ndk');
        setCurrentView('connecting_ndk');
      }
    } else if (!isLoggedIn) {
      // NDK is ready, but user not logged in -> ensure login view
      if (currentView !== 'login') {
        console.log('[App View Effect] NDK ready, not logged in, setting view to login');
        setCurrentView('login');
      }
    } else { // NDK is ready AND user is logged in
      // Determine if current user is the developer
      const isDeveloper = currentUser?.pubkey === DEV_PUBKEY;
      
      if (currentView === 'connecting_ndk' || currentView === 'login') {
          console.log(`[App View Effect] Logged in and NDK ready (from ${currentView}), setting view to menu`);
          setCurrentView('menu');
      } 
      // --- Add check for dev sandbox access --- 
      // If trying to access dev_sandbox but not the developer, redirect to menu
      else if (currentView === 'dev_sandbox' && !isDeveloper) {
          console.warn('[App View Effect] Non-developer attempting to access dev_sandbox. Redirecting to menu.');
          setCurrentView('menu');
      } 
      // --- End check ---
      else {
           // console.log(`[App View Effect] Logged in and NDK ready, staying in current view: ${currentView}`); // Remove less critical log
       }
    }
  }, [isNdkReady, isLoggedIn, currentView, currentUser?.pubkey]); // Added currentUser?.pubkey dependency

  // --- Effect to restore active game session ---
  useEffect(() => {
    // console.log(`[App Restore Check EFFECT START] NDK Pool Relays MAP SIZE: ${ndk?.pool?.relays?.size ?? 'NDK_Not_Available'}`); // Remove this log
    if (isNdkReady && isLoggedIn && currentView !== 'game' && currentView !== 'practice' && !(opponentPubkey && activeGameSeed)) { // Added currentView !== 'practice'
        console.log("[App Restore Check] Checking for active game session in localStorage (and not in practice mode)...");
        // const storedMatchId = localStorage.getItem(ACTIVE_MATCH_ID_KEY); // Removed
        const storedOpponentPubkey = localStorage.getItem(ACTIVE_OPPONENT_PUBKEY_KEY);
        const storedGameSeed = localStorage.getItem(ACTIVE_GAME_SEED_KEY);

        if (/*storedMatchId && */ storedOpponentPubkey && storedGameSeed) { // Removed storedMatchId from condition
            console.log(`[App Restore Check] Found active game session: Opponent ${storedOpponentPubkey}, Seed ${storedGameSeed}. Restoring...`); // Removed Match ID from log
            console.log(`[App Restore Check] NDK connected relays before restoring game: ${ndk?.pool?.connectedRelays()?.length ?? 'NDK_Not_Available'}`);

            if (currentUser?.pubkey === storedOpponentPubkey) {
                 console.warn("[App Restore Check] Stored opponent pubkey is same as current user. Clearing invalid session.");
                 // localStorage.removeItem(ACTIVE_MATCH_ID_KEY); // Removed
                 localStorage.removeItem(ACTIVE_OPPONENT_PUBKEY_KEY);
                 localStorage.removeItem(ACTIVE_GAME_SEED_KEY);
                 return;
            }

            setOpponentPubkey(storedOpponentPubkey);
            // setMatchId(storedMatchId); // Removed
            setActiveGameSeed(storedGameSeed);
            console.log("[App Restore Check] Setting view to 'game'");
            setCurrentView('game');
        } else if (/*storedMatchId || */ storedOpponentPubkey || storedGameSeed) { // Removed storedMatchId from condition
            // If any part of a session is found but not all, clear it to prevent inconsistent states.
            console.log("[App Restore Check] Partial/incomplete session found in localStorage. Clearing.");
            // localStorage.removeItem(ACTIVE_MATCH_ID_KEY); // Removed
            localStorage.removeItem(ACTIVE_OPPONENT_PUBKEY_KEY);
            localStorage.removeItem(ACTIVE_GAME_SEED_KEY);
        }
    }
  }, [isNdkReady, isLoggedIn, currentUser?.pubkey, currentView, opponentPubkey, activeGameSeed, ndk]); // Removed matchId from dependencies

  // --- Event Handlers for Navigation/Login --- 
  // REMOVED handleNip46Login as the button now directly calls initiateNip46Login
  // const handleNip46Login = () => {
  //     if (!bunkerUriInput.trim()) return;
  //     initiateNip46Login(bunkerUriInput.trim());
  // };

  const handleSelectPractice = () => {
      if (isLoggedIn) setCurrentView('practice');
  };

  const handleSelectMultiplayer = () => {
      if (isLoggedIn) setCurrentView('lobby');
  };

  const handleSelectDevSandbox = () => {
      // Only allow navigation if logged in AND is the developer
      if (isLoggedIn && currentUser?.pubkey === DEV_PUBKEY) {
          setCurrentView('dev_sandbox');
      } else {
          console.warn("Attempted to navigate to dev sandbox without required permissions.");
          // Optionally redirect to menu or show a message
          setCurrentView('menu');
      }
  };

  const clearActiveGameSession = useCallback(() => {
    try {
        // localStorage.removeItem(ACTIVE_MATCH_ID_KEY); // Removed
        localStorage.removeItem(ACTIVE_OPPONENT_PUBKEY_KEY);
        localStorage.removeItem(ACTIVE_GAME_SEED_KEY); // Clear seed from localStorage
        console.log("[App] Cleared active game session from localStorage.");
    } catch (e) {
        console.error("Failed to clear active game session from localStorage", e);
    }
  }, []);

  const handleBackToMenu = useCallback(() => {
      setCurrentView('menu');
      setOpponentPubkey(null); // Clear opponent on back
      // setMatchId(null);      // Removed
      setActiveGameSeed(null); // Clear game seed
      clearActiveGameSession();
  }, [clearActiveGameSession]);

  const handleChallengeAccepted = useCallback(
    (acceptedOpponentPubkey: string, challengeDMEventId: string, acceptanceDMEventId: string) => {
      if (currentUser?.pubkey === acceptedOpponentPubkey) {
        console.error("[App handleChallengeAccepted] Opponent pubkey is the same as current user. This should not happen.");
        return;
      }
      console.log(`[App handleChallengeAccepted] Challenge accepted by ${acceptedOpponentPubkey}, ChallengeID: ${challengeDMEventId}, AcceptanceID: ${acceptanceDMEventId}`);
      console.log(`[App handleChallengeAccepted] NDK connected relays (length) before starting game: ${ndk?.pool?.connectedRelays()?.length ?? 'NDK_Not_Available'}`);
      console.log(`[App handleChallengeAccepted] NDK Pool Relays MAP SIZE before starting game: ${ndk?.pool?.relays?.size ?? 'NDK_Not_Available'}`);
      console.log(`[App handleChallengeAccepted] NDK Signer instance: ${ndk?.signer ? 'Exists' : 'NULL'}`);

      const finalSeed = [challengeDMEventId, acceptanceDMEventId].sort().join('');
      console.log(`[App handleChallengeAccepted] Combined finalSeed: ${finalSeed}`);

      // localStorage.setItem(ACTIVE_MATCH_ID_KEY, challengeDMEventId); // Removed - Match ID is the challenge event's ID
      localStorage.setItem(ACTIVE_OPPONENT_PUBKEY_KEY, acceptedOpponentPubkey);
      localStorage.setItem(ACTIVE_GAME_SEED_KEY, finalSeed);
      console.log("[App handleChallengeAccepted] Active game session persisted to localStorage.");

      setOpponentPubkey(acceptedOpponentPubkey);
      // setMatchId(challengeDMEventId); // Removed
      setActiveGameSeed(finalSeed);
      console.log("[App handleChallengeAccepted] Setting view to 'game'");
      setCurrentView('game');
    },
    [currentUser?.pubkey, ndk, setActiveGameSeed, setOpponentPubkey, setCurrentView] // Added dependencies
  );

  // --- onGameEnd handler for GameScreen ---
  const onGameEndedLogic = useCallback((result: GameEndResult) => { // Typed result
    console.log("[App] Game ended. Result:", result);
    // Potentially update score, show game over screen, etc.
    setCurrentView('lobby'); // Or a dedicated game over screen
    setOpponentPubkey(null);
    setActiveGameSeed(null);
    clearActiveGameSession();
  }, [setCurrentView, setOpponentPubkey, setActiveGameSeed, clearActiveGameSession]);

  const handleNip46Connect = useCallback(() => {
    if (isMobileDevice()) {
      console.log("[App] Mobile device detected, initiating NIP-46 deeplink flow.");
      initiateNip46MobileDeepLinkLogin(); // Call the new mobile-specific function
    } else {
      console.log("[App] Desktop device detected, initiating NIP-46 QR code flow.");
      initiateNip46QrCodeLogin(); // Call the existing QR code function
    }
  }, [initiateNip46MobileDeepLinkLogin, initiateNip46QrCodeLogin]);

  // --- Render Logic --- 
  const renderContent = () => {
    console.log(`[App Render] View: ${currentView}, NDK: ${isNdkReady}, LoggedIn: ${isLoggedIn}, NIP46: ${nip46Status}, IsDev: ${currentUser?.pubkey === DEV_PUBKEY}`);

    if (!isNdkReady && currentView !== 'login') {
        return <div className="flex items-center justify-center h-screen">Loading NDK...</div>;
    }

    // Specific handling for 'game' view to try and keep GameScreen mounted during transient NDK/user issues
    if (currentView === 'game') {
      if (!(currentUser && ndk)) {
        // If user or NDK instance is lost while in game view, show a reconnecting message
        // This prevents GameScreen from unmounting immediately due to transient issues.
        console.log("[App Render 'game'] currentUser or NDK not available. Displaying reconnecting message.");
        return (
          <div className="flex items-center justify-center h-screen bg-black text-white">
            Re-establishing connection to game services...
          </div>
        );
      }

      // If user and NDK are present, but opponent or seed is missing, it implies game setup isn't complete.
      // In this case, it's appropriate to navigate away as the game cannot proceed.
      if (!opponentPubkey || !activeGameSeed) {
        console.warn("[App Render 'game'] In 'game' view but opponentPubkey or activeGameSeed is missing. Navigating to menu.");
        // Schedule navigation to avoid direct state update during render, though useEffect in handleBackToMenu handles it.
        // queueMicrotask(() => handleBackToMenu());
        // Direct call is fine here as handleBackToMenu sets state triggering a re-render
        handleBackToMenu(); 
        return <div className="flex items-center justify-center h-screen bg-black text-white">Preparing to exit game...</div>; // Show a temporary message while navigating
      }

      // All conditions met to render GameScreen
      return (
        <GameScreen
          settings={gameSettings}
          localPlayerPubkey={currentUser.pubkey}
          opponentPubkey={opponentPubkey}
          activeGameSeed={activeGameSeed}
          ndk={ndk as NDK} // ndk is confirmed present here
          onGameEnd={onGameEndedLogic}
          onQuit={handleBackToMenu}
        />
      );
    }

    // 1. NDK Connecting
    if (currentView === 'connecting_ndk') {
      return (
        <div className="flex items-center justify-center h-full w-full">
          {ndkConnectionError 
            ? `Error connecting to Nostr relays: ${ndkConnectionError.message}` 
            : 'Connecting to Nostr relays...'}
        </div>
      );
    }

    // 2. Login View (Handles NIP-07 button, NIP-46 input/QR/Connecting)
    if (currentView === 'login') {
        // --- NIP-46 Flow States ---

        // NIP-46 QR Code Display (Desktop Only)
        if (nip46Status === 'waiting_for_scan' && nip46AuthUrl && !isMobileDevice()) {
             // console.log("[App NIP-46 QR] Displaying NIP-46 QR for authUrl:", nip46AuthUrl); // Remove this
             return (
                // Center content, add padding for mobile
                <div className="w-full h-full flex flex-col items-center justify-center p-4 sm:p-6 text-center">
                    <p className="mb-4 text-lg">Scan with your Nostr mobile app (like Amber, Nostore, etc.):</p>
                    {/* QR Code display with white background */}
                    <div className="bg-white p-3 sm:p-4 rounded-lg mb-4 inline-block">
                        <QRCodeCanvas value={nip46AuthUrl} size={200} className="sm:w-64 sm:h-64 w-48 h-48" /> { /* Responsive size */}
                    </div>
                     {/* Input to show/copy the URL - make it smaller on mobile */}
                    <input 
                        type="text" 
                        readOnly 
                        value={nip46AuthUrl} 
                        className="w-full max-w-xs sm:max-w-md p-2 border border-gray-600 rounded bg-gray-800 text-white text-[10px] sm:text-xs mb-2 break-all" 
                        onClick={(e) => (e.target as HTMLInputElement).select()} 
                        title="Click to select URI"
                    />
                    {/* Copy Button */} 
                    <button 
                        onClick={() => navigator.clipboard.writeText(nip46AuthUrl!)} 
                        className="px-4 py-2 rounded font-semibold text-white transition-colors bg-blue-600 hover:bg-blue-700 mb-4 text-sm sm:text-base"
                    >
                        Copy URI
                    </button>
                    <p className="text-gray-400 text-sm">Waiting for connection...</p>
                    {authError && <p className="text-red-500 text-xs mt-2">{authError.message}</p>}
                </div>
            );
        }

        // NIP-46 Waiting for Mobile App Approval
        if (nip46Status === 'waiting_for_mobile_approval') {
             return (
                 <div className="w-full h-full flex flex-col items-center justify-center p-4 sm:p-6 text-center">
                     <p className="text-lg mb-4">Check your Nostr mobile app</p>
                     <p className="text-gray-400 mb-4">Approve the connection request from Zapslingers in your signer (e.g., Amber, Damus).</p>
                     {/* Add a Cancel button */} 
                     <button 
                         onClick={cancelNip46LoginAttempt} 
                         className="px-4 py-2 rounded font-semibold text-white transition-colors bg-red-600 hover:bg-red-700 text-sm sm:text-base"
                     >
                         Cancel
                     </button>
                     {authError && <p className="text-red-500 text-xs mt-4">{authError.message}</p>}
                 </div>
             );
        }

        // --- Default Login Options Screen ---
        else {
            return (
                // Center the login box, responsive padding and width. Use flex-col on small screens.
                <div className="w-full min-h-screen flex flex-col sm:flex-row items-center justify-center p-4"> {/* Changed to min-h-screen, flex-col default */}
                    <div className="flex flex-col items-center justify-center p-6 sm:p-8 bg-gray-800 rounded-lg shadow-xl space-y-4 sm:space-y-6 w-full max-w-md"> {/* Adjusted max-w, consistent padding */}
                        <h1 className="text-2xl sm:text-3xl font-bold text-purple-400 mb-4 text-center">Zapslingers Login</h1>
                        
                        {/* NIP-07 Section - Explain if unavailable */} 
                        {window.nostr ? (
                            <button 
                                onClick={loginWithNip07} 
                                className="w-full px-6 py-3 rounded font-semibold text-white transition-colors bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50"
                            >
                                Login with Browser Extension (NIP-07)
                            </button>
                        ) : (
                            <div className="text-center w-full p-3 bg-gray-700 rounded">
                                 <p className="text-sm text-gray-400">
                                    Nostr Browser Extension (NIP-07) not detected.
                                 </p>
                                 <p className="text-xs text-gray-500 mt-1">
                                    (Mobile browsers usually don't support extensions. Use NIP-46 below.)
                                 </p>
                             </div>
                        )}
                        
                        {/* Separator */} 
                        <div className="w-full border-t border-gray-600 my-2"></div>
                        
                        {/* NIP-46 Section - Button now calls handleNip46Connect */} 
                        <p className="text-center text-gray-300 text-sm sm:text-base">
                            Connect using a mobile signing app:
                        </p>
                        <button 
                            // Call the new handler function
                            onClick={handleNip46Connect} 
                            // Disable button if waiting for QR (desktop) or mobile approval
                            // @ts-expect-error TS thinks this comparison is impossible, but it's valid logic
                            disabled={nip46Status === 'waiting_for_scan' || nip46Status === 'waiting_for_mobile_approval'} 
                            className="w-full px-4 sm:px-6 py-2 sm:py-3 rounded font-semibold text-white transition-colors bg-blue-600 hover:bg-blue-700 disabled:bg-gray-500 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 text-sm sm:text-base" /* Adjusted padding/text */
                        >
                            Connect with Mobile App (NIP-46)
                        </button>
                        
                        {/* Separator */} 
                        {/* 
                        <div className="w-full border-t border-gray-600 my-2"></div>
                        <button
                            onClick={handleRequestFullscreen}
                            className="w-full px-4 sm:px-6 py-2 sm:py-3 rounded font-semibold text-white transition-colors bg-purple-600 hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-opacity-50 text-sm sm:text-base"
                        >
                            Enter Fullscreen
                        </button>
                        */}

                        {authError && <p className="text-red-500 text-xs sm:text-sm mt-4 text-center">Login Failed: {authError.message}</p>} {/* Adjusted text size */}
                    </div>
                </div>
            );
        }
    }

    // --- Logged In Views --- 
    if (isLoggedIn && currentUser && ndk) {
      switch (currentView) {
        case 'menu':
          return (
            <div className="w-full h-full flex flex-col items-center justify-center space-y-4 p-4">
              <h1 className="text-3xl font-bold mb-6 text-purple-300">Zapslingers Menu</h1>
              <p className="text-gray-400">Logged in as: {currentUser.profile?.displayName || currentUser.profile?.name || currentUser.pubkey.slice(0,10)}...</p>
              <button onClick={handleSelectPractice} className="px-6 py-3 bg-blue-600 hover:bg-blue-700 rounded text-white font-semibold">Practice Mode</button>
              <button onClick={handleSelectMultiplayer} className="px-6 py-3 bg-green-600 hover:bg-green-700 rounded text-white font-semibold">Multiplayer Lobby</button>
              {currentUser.pubkey === DEV_PUBKEY && (
                  <button onClick={handleSelectDevSandbox} className="px-6 py-3 bg-yellow-600 hover:bg-yellow-700 rounded text-black font-semibold">Developer Sandbox</button>
              )}
              {/* --- Add Fullscreen Button Here --- */}
              <button 
                  onClick={handleRequestFullscreen} 
                  className="px-6 py-3 bg-purple-600 hover:bg-purple-700 rounded text-white font-semibold"
              >
                  Enter Fullscreen
              </button>
              {/* --- End Fullscreen Button --- */}
            </div>
          );
        case 'practice':
          return <PracticeScreen ndk={ndk} currentUser={currentUser} onBackToMenu={handleBackToMenu} />;
        case 'lobby':
          return <LobbyScreen ndk={ndk} currentUser={currentUser} onChallengeAccepted={handleChallengeAccepted} onBackToMenu={handleBackToMenu} />;
        case 'dev_sandbox':
          if (currentUser && ndk && currentUser.pubkey === DEV_PUBKEY) {
            return <DeveloperSandboxScreen ndk={ndk} currentUser={currentUser} onBackToMenu={handleBackToMenu} />;
          } else {
            console.warn("Render attempt for dev_sandbox blocked for non-developer.");
            setCurrentView('menu');
            return null;
          }
        default:
           console.error(`[App Render] Reached unexpected state: View=${currentView}, LoggedIn=${isLoggedIn}`);
           return <div className="flex items-center justify-center h-full w-full">Unexpected application state.</div>;
      }
    } 

    // Fallback for unexpected states
    console.error(`[App Render] Reached unexpected state: View=${currentView}, LoggedIn=${isLoggedIn}`);
    return <div className="flex items-center justify-center h-full w-full">Unexpected application state.</div>;
  };

  // Apply the main layout wrapper around the rendered content
  return (
    // Ensure the main App container takes full width and height
    <div className="App w-full h-full bg-black text-white flex flex-col min-h-screen">
      {/* <NDKProvider ndk={ndk}> REMOVE THIS WRAPPER */}
      {renderContent()} 
      {/* </NDKProvider> REMOVE THIS WRAPPER */}
    </div>
  );
}

export default App
