# Zapslingers Project Layout

This document provides an overview of the Zapslingers project structure, key components, and custom hooks as currently implemented.

## Directory Structure

```
src/
├── App.css             # Main application styles
├── App.tsx             # Main application component, routing, global state (Uses useAuth)
├── assets/             # Static assets (e.g., images, fonts). Note: Visual assets like icons and backgrounds for the game are in public/assets/ NOT public/icons/
│   ├── aiminterface.png
│   └── react.svg
├── components/
│   ├── ChallengeHandler.tsx # Handles Nostr DM challenge logic (Uses manual NDK subscribe/publish)
│   ├── QRCodeReader.tsx     # Component for reading QR codes
│   ├── game/
│   │   ├── GameRenderer.tsx # Renders game state onto Canvas
│   │   ├── LauncherModel.tsx # 3D model for the launcher
│   │   ├── PlanetModel.tsx   # 3D model for planets
│   │   ├── ProjectileModel.tsx # 3D model for projectiles
│   │   └── Scene3D.tsx       # Main 3D scene container
│   ├── lobby/
│   │   └── LobbyScreen.tsx  # Main lobby component
│   ├── screens/
│   │   ├── DeveloperSandboxScreen.tsx # Dev testing screen
│   │   ├── GameScreen.tsx   # Main PvP game view container
│   │   ├── MainMenuScreen.tsx # Main menu screen
│   │   └── PracticeScreen.tsx # Main Practice mode view container
│   └── ui_overlays/
│       ├── AbilitySelector.tsx # UI for selecting abilities
│       ├── ActionButtons.tsx # Fire button, Ability buttons
│       ├── AimingInterface.tsx # Aiming controls (compass, power slider)
│       ├── GameInfoOverlay.tsx # Overlay for game information/settings
│       ├── HealthBar.tsx     # Displays player health
│       ├── OdometerDigit.tsx # Component for odometer-style number display
│       ├── PlayerHUD.tsx     # Displays player info
│       └── UserProfileDisplay.tsx # Fetches and displays Nostr profile info
├── config/             # Configuration files
│   └── gameSettings.ts   # Defines GameSettingsProfile interface and exports settings profiles
├── hooks/              # Custom React hooks
│   ├── useAuth.ts      # Centralized Auth Hook
│   ├── useDynamicViewport.ts  # Manages dynamic camera panning/zooming
│   ├── useGameActions.ts # Handles user game actions
│   ├── useGameAssets.ts       # Handles loading game image assets
│   ├── useGameInitialization.ts # Handles initial random placement of ships/planets
│   ├── useGameLogic.ts       # Encapsulates core game state/logic (refactored to useGameLoop)
│   ├── useGameLoop.ts  # Core game loop orchestrator
│   ├── useGameNostrEvents.ts # Handles Nostr event communication for the game
│   ├── useGameRules.ts # Defines game rules and win conditions
│   ├── useGameSettings.ts # Hook to provide game settings
│   ├── useKeyboardControls.ts # Handles keyboard inputs for game controls
│   ├── useMatterPhysics.ts    # Encapsulates Matter.js engine setup & physics loop
│   ├── useNDKInit.ts   # Internal Hook: Initializes and manages the NDK singleton
│   ├── usePlayerState.ts # Manages player HP, abilities, vulnerability
│   ├── useShotTracers.ts # Manages state and logic for projectile trails
│   ├── useTurnManager.ts # Manages turn synchronization
│   └── useUIState.ts   # Manages UI state for overlays based on game interactions
├── index.css           # Global styles, Tailwind directives
├── lib/                # Copied or external libraries adapted for the project
│   └── applesauce-nip46/ # Implementation of NIP-46 based on Applesauce signer code
│       ├── helpers.ts       # Utility functions (crypto, promises)
│       ├── nostr-connect-signer.ts # Core NIP-46 connection/request logic
│       ├── simple-signer.ts # Helper for local keypair generation
│       ├── types.ts         # Shared types for NIP-46 implementation
│       └── wrapper.ts       # NDKSigner wrapper for the Applesauce NostrConnectSigner
├── main.tsx            # Application entry point, NDK singleton instance creation
├── ndk.ts              # NDK singleton instance export
├── services/           # Services (e.g., physicsService)
│   └── physicsService.ts # Encapsulates Matter.js logic (potentially legacy or alternative)
├── types/              # TypeScript type definitions
│   └── game.ts         # Game-specific types
├── utils/              # Utility functions
│   ├── assetPath.ts      # Utility for constructing asset paths
│   ├── gameStateCache.ts # Utilities for caching game state in localStorage
│   └── mobileDetection.ts # Detects mobile browser environment
└── vite-env.d.ts       # Vite environment types
```

## Key Components & Responsibilities

*   **`App.tsx`**:
    *   Top-level component managing UI routing and global state via the `