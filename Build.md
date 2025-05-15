# Vibe Coding Build Log

## LLD 1: 2024-05-14 00:24

**Project:** Zapslingers

**Goal:** A 2-player, turn-based steampunk space artillery game rendered on an HTML Canvas, featuring physics-based projectiles influenced by planets and unique SLINGER planets. Built mobile-first with Nostr integration for challenges and core gameplay actions, focusing on a physics-grounded steampunk aesthetic.

**Theme:** Steampunk Contraptions vs. Space Physics.

**Core Gameplay Loop (Based on Gameplay.md & refinements):**
1.  **Setup:** Players connect via Nostr (`useAuth`, `ChallengeHandler`). `LobbyScreen` transitions to `GameScreen`.
2.  **Round Start:** `useGameInitialization` randomly places steampunk ships and celestial bodies (standard planets, SLINGER planets) based on distance rules. `useGameLogic` manages round state (Best of 3), turn order (alternating start), scores, and HP (100 start).
3.  **Aiming Phase (Simultaneous Local Input in `GameScreen`):** Players use controls (Keyboard Left/Right angle, Up/Down power; UI Joystick/Slider) via `AimingInterface` to set trajectory and power. Select abilities (`ZapSplits`, `Magnetar`, `Gyro` via `ActionButtons`, cost 25 HP, max 3 total/1 per type per match).
4.  **Firing:** Players fire (Spacebar/Button). `useGameLogic` handles local fire action, sends Nostr `kind:30079` event (basic sync), and calls `useMatterPhysics` to add projectile.
5.  **Resolution Phase:**
    *   `useMatterPhysics` simulates projectile path, applying forces:
        *   **Standard Planets:** Attractive gravity.
        *   **SLINGER planets (Single Bodies):** These are single Matter.js bodies. Their unique behavior is due to:
            *   A general attractive force, tunable via `SLINGGER_ATTRACTION_FACTOR` (from `gameSettings.ts`).
            *   A strong, conditional repulsive force that activates if a projectile's center enters the Slinger's extended repulsive field. This field starts at `SlingerPhysicalRadius * SLINGGER_REPULSION_AOE_FACTOR` (a configurable setting, e.g., 1.3x physical radius). The repulsion strength is scaled by `SLINGGER_REPULSION_CONSTANT`.
        *   **Boundaries:** Destructive on impact (Default). Configurable toggle (`gameSettings.ts`) for bouncing boundaries (for sandbox/future modes).
    *   Collision Detection (`useMatterPhysics` events handled by `useGameLogic`):
        *   Hit Opponent (Standard Shot): Round win.
        *   Hit Opponent (Ability Shot): Round win *only if* opponent is Vulnerable (used >=2 abilities).
        *   Hit Self: Round loss.
        *   Hit Planet/slinger: Projectile removed (unless slinger has specific pass-through logic added later).
        *   Hit Boundary: Projectile removed (if destructive).
        *   Timeout (45s): Projectile removed.
    *   `useShotTracers` records/displays projectile paths (last 10).
6.  **End of Round:** `useGameLogic` updates scores. A UI element (e.g., temporary overlay or part of `PlayerHUD`) displays the round score (e.g., "1 - 0"). Check for match win (first to 2 rounds).
7.  **Next Round / End Match:** Proceed to next round or end match screen (payouts handled via NUT-18 TBD).
8.  **Sudden Death (Target - Round 5):** Boundaries become bouncy (if not already toggled), ships exert gravity, first hit loses.

**Key Features:**
*   2-Player PvP via Nostr challenges (`kind:4`) and action sync (`kind:30079`).
*   Physics-based artillery combat on HTML Canvas (`matter-js`).
*   Unique slinger mechanics: Single Slinger bodies with modified general attraction and a strong, conditional repulsive force that activates within an extended, configurable AoE (e.g., `1.3x` physical radius, tunable via `SLINGGER_REPULSION_AOE_FACTOR`).
*   Standard planets with attractive gravity.
*   HP system as resource for 3 distinct abilities: `ZapSplits`, `Magnetar`, `Gyro`.
*   Best of 3 rounds format.
*   Random level generation (`useGameInitialization`).
*   Dynamic camera (`useDynamicViewport`) with conditional lerp, increased padding, and faster updates.
*   Destructive boundaries (default) with bounce toggle setting.
*   End-of-round score display.
*   Mobile-first controls (Joystick/Slider) + Keyboard support.
*   Practice Mode (`PracticeScreen`) using `useGameLogic`.
*   Developer Sandbox (`DeveloperSandboxScreen`) using `useGameLogic`.

**Tech Stack:**
*   **Framework:** Vite + React (v18.3.1+)
*   **Language:** TypeScript (v5.6.2+)
*   **Styling:** Tailwind CSS (v3.4.13+)
*   **Physics:** `matter-js` (likely via `useMatterPhysics` hook)
*   **Nostr:** `nostr-tools` (v2.7.2+) or NDK, `useAuth`, `ChallengeHandler`, `useNDKInit`, NIP-07/NIP-46 (`applesauce-nip46` lib)
*   **State Management:** React Hooks (`useGameLogic`, `useAuth`, etc.)
*   **Rendering:** HTML Canvas (`GameRenderer`)

**File Structure (Key Files - based on `layout.md` with adjustments):**
*   `src/`: Root
    *   `App.tsx`: Main router, context providers (`useAuth`).
    *   `main.tsx`: Entry point, NDK init.
    *   `config/gameSettings.ts`: Game profiles (`main`, `practice`, `custom`), boundary bounce toggle.
    *   `components/`: UI Components
        *   `screens/GameScreen.tsx`: Main PvP container.
        *   `screens/PracticeScreen.tsx`: Practice mode container.
        *   `screens/DeveloperSandboxScreen.tsx`: Dev testing container.
        *   `screens/LobbyScreen.tsx`: Lobby view.
        *   `game/GameRenderer.tsx`: Canvas rendering logic. (Ensures `drawInnerBorder` aligns with logical game view).
        *   `ui_overlays/`: ActionButtons, AimingInterface, PlayerHUD, **EndOfRoundScoreDisplay.tsx** (New).
        *   `ChallengeHandler.tsx`: Nostr challenge logic.
    *   `hooks/`: Custom Hooks
        *   `useGameLogic.ts`: Core state machine, integrates other hooks.
        *   `useMatterPhysics.ts`: Physics engine, collision logic, **slinger force logic (modified attraction + conditional repulsion in extended AoE), boundary destruction/bounce logic.**
        *   `useGameInitialization.ts`: Level generation, **SLINGER planet placement (single bodies, edges at gameView corners, dynamically chosen based on Blue Ship Y-pos), tiered regular planet placement.**
        *   `useShotTracers.ts`: Projectile path history.
        *   `useDynamicViewport.ts`: Camera control (conditional lerp, `VIEWPORT_PADDING: 400`, `updateTargetViewport` interval: `50ms`, `MAX_VIEW_FACTOR` tested at `3.0`).
        *   `useAuth.ts`: Authentication and NDK management.
        *   `useNDKInit.ts`: NDK singleton helper.
        *   `useGameAssets.ts`: Asset loading.
    *   `types/game.ts`: Game-specific types.
    *   `lib/applesauce-nip46/`: NIP-46 implementation.
    *   `index.css`: Tailwind setup.

**Setup Commands:**
*   `npm create vite@latest Zapslingers --template react-ts`
*   `cd Zapslingers`
*   `npm install` (Installs React, TS, etc.)
*   `npm install tailwindcss@^3.4.13 postcss autoprefixer`
*   `npx tailwindcss init -p` (Configure `tailwind.config.js`, `index.css`)
*   `npm install nostr-tools@^2.7.2` (or preferred Nostr library like `@nostr-dev-kit/ndk`)
*   `npm install matter-js @types/matter-js`

**Normie-Friendly UX:**
*   **End-of-Round Score Display:** Show score clearly (e.g., "1 - 0") after each round.
*   (No intro pop-up, No tooltips as per decision).
*   Intuitive mobile controls (Joystick/Slider).

**Build Decisions & Implementation Notes:**
*   SLINGER planets are implemented as **single Matter.js bodies**. They are placed with their **edges at gameView corners (dynamically chosen based on Blue Ship Y-pos)**. Their unique force profile consists of a modified general attraction (`SLINGGER_ATTRACTION_FACTOR`) and a strong repulsive force (`SLINGGER_REPULSION_CONSTANT`) that activates if a projectile enters an extended field defined by `SlingerPhysicalRadius * SLINGGER_REPULSION_AOE_FACTOR` (configurable in `gameSettings.ts`).
*   Boundaries are destructive by default; add toggle in `gameSettings.ts` and logic in `useMatterPhysics`.
*   Abilities named: `ZapSplits`, `Magnetar`, `Gyro`.
*   Core game state managed centrally by `useGameLogic`.
*   Basic Nostr sync (`kind:30079` for fire) via `useGameLogic` - needs refinement for robust multiplayer.
*   Visuals: Focus on Steampunk ship sprites and appropriate planet/gas giant/projectile visuals later (`useGameAssets`, `GameRenderer`).
*   Future: Refine Nostr sync, implement Sudden Death, add NUT-18 wagering, add moons/other hazards (potentially via Sandbox first).

**Next Steps (Post-LLD):**
1.  Review and refine the implementation plan based on this LLD.
2.  Verify `useMatterPhysics` correctly implements the single-body Slinger force logic (modified attraction, conditional repulsion in extended AoE with `SLINGGER_REPULSION_AOE_FACTOR`) and the boundary toggle logic. Test with significantly higher `SLINGGER_REPULSION_CONSTANT` values (e.g., 300-1000+) to achieve noticeable repulsion.
3.  Verify `useGameInitialization` correctly places single SLINGER planets (dynamically based on Blue Ship Y-pos) and handles tiered regular planet placement. Monitor console for placement success/failure logs.
4.  Implement the `EndOfRoundScoreDisplay.tsx` component and integrate it with `useGameLogic` state.
5.  Update ability names in `ActionButtons` and related logic if not already done.
6.  Begin testing core mechanics in `PracticeScreen` and `DeveloperSandboxScreen`.
7.  Refine Nostr synchronization (`useGameLogic`) for multiplayer stability.

## Recent Updates (2024-07-15)

### Core Gameplay & Rendering:
*   **TypeScript Fix:** Resolved a `currentPlayerIndex` prop error in `GameRenderer` by correctly passing `myPlayerIndex` from `GameScreen.tsx`.
*   **Planet & Slinger Visuals:**
    *   Integrated new `.png` images for 4 types of regular planets and 1 type of slinger object, loaded from `/public/assets/`.
    *   Planets are now assigned one of four images sequentially during level generation (`planet1.png` - `planet4.png`).
    *   Slingers consistently use `slinger.png`.
    *   Updated `GameRenderer.tsx` to display these images, replacing previous gradient-based rendering (with gradient as fallback).
    *   Modified `useGameInitialization.ts` to assign an `imageIndex` to planet bodies for texture selection and ensure correct labels (`planet-X` for normal, `slingger-planet` for slingers).
*   **Planet Gravity Fix:**
    *   Adjusted `useMatterPhysics.ts` to correctly apply gravity to normal planets after their labels were updated (from `'planet'` to `planet-X`). The physics engine now recognizes these new labels for gravitational calculations.

### Camera & Viewport (`useDynamicViewport.ts`):
*   **Responsiveness & "Hunting" Issue:**
    *   Iteratively adjusted camera dynamics to address projectiles going out of focus and abrupt camera refocusing.
    *   The primary fix involved removing the "snap-back" logic in the camera's LERP (smooth interpolation) update. The camera now always transitions smoothly, even when zooming back to the default game view.
    *   Viewport parameters have been tuned (reflecting latest user adjustments and previous changes):
        *   `MAX_VIEW_FACTOR = 2.75`
        *   `VIEWPORT_PADDING = 50`
        *   `ZOOM_LERP_FACTOR = 0.8`
        *   `updateTargetViewport` interval: `30ms`

### Application & Assets:
*   **Icon Update:**
    *   Replaced the default Vite icon with a new application icon (`icon.png`).
    *   Updated `index.html` to reference `/assets/icon.png`.
    *   Updated `public/manifest.json` to use `/assets/icon-192.png` and `/assets/icon-152.png` for PWA and "Add to Home Screen" functionality.

### Version X.Y.Z (Current)

- **UI Enhancements:**
  - Adjusted opacity of all game screen UI overlays (HUDs, action buttons, close button) to 50% for improved visibility of the game area (this applies to `GameScreen`; `PracticeScreen` elements are generally full opacity unless individually specified or joystick is active).
  - Updated the emoji for the "Plastic" ability to a rocket (🚀) and corrected its display.
  - Implemented conditional tooltips for abilities: detailed tooltips (showing description, cost, usage) are displayed by default on the `PracticeScreen` and can be toggled via an "i" button. Other screens show a basic ability name tooltip.
  - On `PracticeScreen`, Player HUDs and other top-bar UI elements (score, close button, tooltip toggle) now fade out and become non-interactive when the aiming joystick is actively in use. PlayerHUD top positioning adjusted to `top-2` to align with other top buttons and prevent overlap.
  - Extended joystick-activated UI hiding to `GameScreen` and `DeveloperSandboxScreen`: PlayerHUDs (if applicable), top bar elements, and ActionButtons (now using `hidden` class for robust hiding) are concealed when the joystick is active for the current player.
  - Top buttons ("X", "i") on relevant screens now use a `bg-black/75` background for a consistent 75% opaque black shadow effect. `GameScreen` "X" button also has this in conjunction with its overall `opacity-50`.
- **Gameplay Improvements:**
  - Implemented keyboard shortcuts for ability selection during a player's turn:
    - 'A' key: Selects Splitter ability.
    - 'S' key: Selects Gravity (Magnet) ability.
    - 'D' key: Selects Plastic ability.
- **Bug Fixes & Refinements:**
  - Resolved mobile viewport issue where a top margin was present. Corrected by removing `padding-top: env(safe-area-inset-top);` from the global `body` style in `index.css`, allowing the game canvas to utilize the full screen height.
  - Adjusted viewport scaling in `useDynamicViewport.ts` to a "contain" strategy (fitting to the most constrained dimension) instead of "fit width", improving aspect ratio handling on various screen sizes.
  - Enhanced planet rendering to make visual radius 2px larger than physics radius, ensuring collision visuals match gameplay expectations. This addresses an issue where projectiles appeared to collide before visually touching the planet surface.
  - Fixed GitHub Pages deployment by implementing proper asset path handling that adjusts based on deployment environment.

### Debugging & Investigation (YYYY-MM-DD)
*   **Width Issue Investigation:**
    *   User reported black bars (letterboxing) on the sides of the game area, suggesting the canvas or viewport is not utilizing the full screen width.
    *   To aid debugging, provided the following files as requested by the user:
        *   `src/components/game/GameRenderer.tsx`
        *   `src/index.css`
        *   `src/App.tsx` (as parent of `GameScreen.tsx`)
        *   `src/hooks/useGameInitialization.ts`
        *   `src/config/gameSettings.ts`
        *   `src/components/ui_overlays/PlayerHUD.tsx`
        *   `src/components/ui_overlays/AimingInterface.tsx`
        *   `src/components/ui_overlays/ActionButtons.tsx`
    *   Informed the user that a screenshot of developer tools cannot be provided by the assistant.
    *   This investigation is ongoing to determine if the issue stems from canvas size propagation, Matter.js render options, CSS/DOM layout, game view factor misconfiguration, virtual world dimension misalignment, browser quirks, or UI overlays obscuring content.
    *   **Virtual Aspect Ratio Change (Attempted Fix for Pillarboxing):** Updated `VIRTUAL_WIDTH` in `src/config/gameSettings.ts` from 3600 to 3200 (keeping `VIRTUAL_HEIGHT` at 1800) to change the virtual world aspect ratio from 2:1 to 16:9. This was an attempt to better align with typical screen aspect ratios. **Outcome:** This change did not resolve the pillarboxing. The issue is now suspected to be primarily with the HTML canvas element in `GameRenderer.tsx` not being styled to 100% width of its container, or its container(s) (e.g., in `App.tsx`) not being full-width.

## GitHub Pages Deployment Readiness

- **Vite Configuration**: The `base` path in `vite.config.ts` has been set to `/ZapSlingers/` to ensure all assets are correctly referenced when deployed to `username.github.io/ZapSlingers/`.
- **PWA Setup**: The project utilizes `vite-plugin-pwa`, which will automatically generate and register a service worker. The `manifest.json` is configured with `scope` and `start_url` pointing to `/ZapSlingers/` and icon paths also correctly prefixed.
- **Image Paths**: Images are located in `public/assets` and referenced in a way that should be compatible with the GitHub Pages subdirectory deployment, assuming the `base` path is correctly set in Vite.
- **Next Steps**: Verify the "inner boundary box" setting in `src/config/gameSettings.ts` or clarify its location/name if the initial check was insufficient.