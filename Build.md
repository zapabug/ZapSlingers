# Vibe Coding Build Log
# Vibe Coding Build Log

## LLD 1: Zapslingers (Current State)

**1. Goal:**
   - Complete the Zapslingers game: A turn-based, 2-player online space artillery game **rendered in 2D on HTML Canvas** using `matter-js` for physics.
   - Players shoot projectiles affected by planet gravity (scaling with size) to hit their opponent.
   - Implement Nostr integration for login (`useAuth`), matchmaking (DMs `kind:4`), and gameplay communication (`kind:30079`).
   - Implement mandatory wagering using Cashu tokens via an agent/bot.
   - Test and refine, particularly mobile login and overall UX.
   - **Game NPub** `npub10nxjs7e4vh7a05a0qz8u7x4kdtlq6nk5lugeczddk5l40x5kdysqt2e96x`

**2. Features:**
   **Current Implementation (Local Zapslingers Core + Basic Sync):**
   - **Rendering:** 2D rendering on HTML Canvas via `GameRenderer.tsx`. Uses direct new Image() for current assets. Adaptive camera/viewport implemented (`useDynamicViewport`) - **behavior updated to center on main game view and dynamically zoom out with padding (200 units) for projectiles.**
   - **Physics (`useMatterPhysics`):** `matter-js` engine running. Encapsulated within `useGameLogic`. Tuned planetary gravity implemented. Basic projectile-planet/boundary collisions handled. Projectile timeout functional.
   - **Level Setup (`useGameInitialization`):** Random initial placement of ships/planets respecting distance constraints. **SLINGGER planet placement logic refined for true diagonal positioning, correct placement outside game view, and Y-axis avoidance from ships.** Encapsulated within `useGameLogic`.
   - **Controls & Firing:** Aiming (rotation/power via UI/keyboard) and firing implemented via `GameScreen`/`PracticeScreen` -> `useGameLogic` -> `GameRenderer`.
   - **Aiming Aids (`useShotTracers`):** Historical shot traces and active projectile trails rendered. State managed via `useGameLogic`.
   - **Zapslingers Rules (Partial):** Basic HP system (as resource), ability selection UI/logic functional. Standard projectile hits trigger round win callback. **Core game logic managed by `useGameLogic` hook.**
   - **Practice Mode:** Implemented (`PracticeScreen` + `useGameLogic`): turn-based, best-of-3 rounds, scoring, HP tie-breaker, alternating start player, opponent Npub display. - ***Status: Refactored, needs testing.***
   - **Authentication (`useAuth`):** Centralized authentication logic via custom `useAuth` hook. Supports NIP-07 and NIP-46 flows.
   - **Lobby (`LobbyScreen`):** Basic lobby structure exists.
   - **Challenges (`ChallengeHandler`):** Basic Nostr DM challenge sending/receiving implemented. **Currently debugging challenger not transitioning to GameScreen.**
   - **Multiplayer Sync (Basic - IGO Style):** Fire actions synchronized via Nostr events (`kind:30079`) using `useGameLogic` and manual NDK calls. `GameScreen` refactored to use `useGameLogic`.

   **Target Features (To Be Implemented/Completed):**
   - **Visuals:** Render actual sprites/assets for ships, planets, projectiles, effects.
   - **Zapslingers Gameplay (Iterative - IGO First, then WEGO):**
        *   **IGO Model (Initial Target):** Solidify turn-by-turn gameplay. Implement ability *effects* (Splitter, Gravity, Plastic). Implement full win conditions (based on HP/Vulnerability). Implement Vulnerability state. Enforce match-level ability limits (3 total, 1 per type per match). Implement turn structure (timer, 5-shot limit), round scoring (Best of 3), and Sudden Death mechanics.
        *   **WEGO Model (Tournament/Future):** Later, implement simultaneous turn execution, potentially for a specific mode.
   - **Advanced Levels:** Add SLINGER planets, moving planets.
   - **Nostr Integration:** Full matchmaking flow (Accept/Reject challenges). **Refine/Complete Turn/State synchronization (`kind:30079`) for the chosen gameplay model (IGO, then WEGO).** Robust error handling.
   - **Wagering (Cashu):** Agent/Bot implementation for stake handling and payouts.
   - **UX:** Finalize UI controls, add tutorials/tooltips, refine PWA behavior.
   - **Testing:** Thorough testing, especially mobile login flows and multiplayer synchronization.

**3. Tech Stack:**
   - **Frontend Framework:** React (v18.3.1) with TypeScript (v5.6.2)
   - **Build Tool:** Vite
   - **PWA Plugin:** `vite-plugin-pwa`
   - **Styling:** Tailwind CSS (v3.4.13)
   - **Physics Engine:** `matter-js` (via `useMatterPhysics` hook)
   - **2D Rendering:** HTML Canvas API (via `GameRenderer.tsx`)
   - **Nostr Client Library:** `@nostr-dev-kit/ndk`. NDK instance managed via singleton and initialized via custom `useNDKInit` hook (called within `useAuth`). **Manual NDK methods (`fetchProfile`, `subscribe`, event publishing) used where needed (e.g., in `useGameLogic` for sync, `UserProfileDisplay`, `ChallengeHandler`), minimal reliance on `ndk-hooks` library due to potential context issues.**
   - **Authentication:** Custom `useAuth` hook manages NDK initialization and signers. NIP-07 uses `NDKNip07Signer`. NIP-46 uses integrated Applesauce code via `NostrConnectSignerWrapper`.
   - **State Management:** Component state/prop drilling, React hooks. `useAuth` provides global auth state.
   - **Nostr Relays:** Default list, user-configurable preferred.
   - **Backend Service:** Required for NUT-18 (Wagering - Phase 2 goal, originally planned). **Current focus is Cashu.**
   - **eCash Wallet Requirement:** Users need Cashu-compatible wallets. Agent/Bot needs wallet connection for facilitating stakes/payouts.

**4. File Structure:** *(Refer to `layout.md` for the most up-to-date structure - **Note: layout.md updated to show assets in public/icons/**)*

**5. Setup Commands:**
   ```bash
   # 1. Create Vite project
   pnpm create vite@latest Zapslingers --template react-ts
   cd Zapslingers

   # 2. Install dependencies
   pnpm install tailwindcss@3.4.13 postcss autoprefixer
   pnpm install @nostr-dev-kit/ndk matter-js @types/matter-js qrcode.react @types/qrcode.react
   # Dependencies for copied Applesauce NIP-46 code:
   pnpm install buffer nanoid debug @types/debug
   # Remove nostr-login if no longer used directly
   # Removed ndk-hooks as primarily using direct NDK calls
   # Add zustand later if needed for state

   # 2b. Install PWA Plugin
   pnpm install -D vite-plugin-pwa

   # 3. Initialize Tailwind CSS
   pnpm exec tailwindcss init -p

   # 4. Configure Tailwind template paths in tailwind.config.js
   #    content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],

   # 5. Add Tailwind directives to src/index.css
   #    @tailwind base; @tailwind components; @tailwind utilities;

   # 6. Install dev dependencies (if needed, e.g., specific linters/formatters)
   pnpm install -D prettier eslint ... # Configure as desired

   # 7. Run the dev server
   pnpm run dev

   # Backend setup commands TBD (if agent requires separate service)
   ```

**6. Normie UX Considerations:**
   - **Onboarding:** First launch shows a modal explaining Nostr connection, **Cashu wallet requirement**, mandatory pre-paid wagering via **Cashu token submission to an agent**, and basic game rules.
   - **Tooltips:** Hover tooltips on buttons (Fire, Abilities) and key UI elements (Timer, Score).
   - **Clear Feedback:** **2D Visual cues** (sprite changes, effects on canvas) for successful connection, finding opponent, **receiving payment request, payment sent/verified**, turn start/end, hits, misses, **ability activation**, **AoE effects**, winner declaration, **payout received**.
   - **Payment Flow:** Clear display of the NUT-18 `creq...` payment request, potentially with a copy button or QR code. Clear indication of payment status (waiting, sent, verified by service). Clear notification when payout is received.
   - **Ability UI:** Intuitive way to select abilities during aiming phase (buttons arc around Fire button), clearly showing HP cost, current HP, disabling used abilities, and indicating total usage count.

**7. Decisions Logged:**
   - Tech Stack: Vite, React, TS, TailwindCSS, HTML Canvas, `matter-js`. - *Confirmed*.
   - Rendering: 2D rendering via HTML Canvas. - *Confirmed*.
   - Nostr Lib: `@nostr-dev-kit/ndk`, singleton instance. - *Confirmed*.
   - Physics Engine: `matter-js` abstracted via hooks. - *Done*.
   - Initial Level/Physics Setup: Random placement, custom gravity, basic collisions, projectile timeout implemented via hooks. - *Done*.
   - Aiming/Firing/Controls: Functional. Controls updated (Angle LR, Power UD). - *Done*.
   - Aiming Aids: Shot tracers implemented. - *Done*.
   - Authentication: Handled by `useAuth` hook. Uses `NDKNip07Signer` for NIP-07. Uses **integrated Applesauce NIP-46 code via wrapper** for NIP-46 (bunker, QR, mobile deeplink). - *Done*.
   - NDK Setup: Singleton instance initialized via `useNDKInit` within `useAuth`. **Manual NDK calls preferred over `ndk-hooks` library.** - *Done*.
   - State Mgt: Component state/prop drilling. `useAuth` for global auth state. - *Confirmed*.
   - Zapslingers Gameplay Rules (Target): Defined (Turn-based, Bo3, 5 shots/round, HP/Abilities, Vuln, Sudden Death). - *Confirmed Target*
   - Zapslingers Abilities (Target): Defined (Splitter, Gravity, Plastic - Cost/Limits TBD based on final HP implementation). - *Confirmed Target*
   - Matchmaking (Target): DM challenges (`kind:4`), potentially preceded by LFG notes (`kind:1`). - *Confirmed Target*
   - **Wagering (Target): Mandatory Cashu token based via agent/bot.** - *Confirmed Target*
   - UX (Target): Sci-Fi 2D (Canvas), Final Controls Layout, Mobile-First PWA. - *Confirmed Target*
   - PWA Strategy: Adopted `vite-plugin-pwa`. - *Configured*
   - Lobby Flow: Dedicated `LobbyScreen` with `LobbyPlayground` (for testing). - *Done*.
   - Viewport & Positioning: Implemented wider virtual viewport, random placement, adaptive camera zoom. - **Behavior refined to center on main game view, dynamically zoom out with padding (200 units) for projectiles. `MAX_ZOOM_FACTOR` removed.**
   - Gravity Tuning: Implemented effectiveRadius calculation. - *Done*.
   - HP/Ability Logic: Basic resource management and selection UI implemented. - *Done*
   - Practice Mode Logic: Implemented best-of-3 rounds, scoring, HP tie-breaker, alternating start via `useGameLogic`. - ***Status: Refactored, needs testing.***.
   - **Multiplayer Sync (Basic):** Fire actions synchronized via `kind:30079` using manual NDK calls within `useGameLogic`. `GameScreen` uses this hook. - *Refactored*. Build successful.
   - **SLINGGER Planet Placement:** Logic significantly refined for true diagonal placement outside game view borders, and to avoid ship Y-axes.
     - **Diagnostic Note:** Successful slinger placement is critically dependent on `virtualDimensions` being significantly larger than `gameViewDimensions` in `gameSettings.ts`. If `gameViewDimensions` approach or exceed `virtualDimensions`, the calculated spawn zones become invalid (e.g., negative width/height), preventing placement. Additionally, the `VIEWPORT_PADDING` (used as `extraPadding`) and `slingerBorderPadding` must allow sufficient space for the slinger's diameter; for instance, with `gameViewMinY = (virtualHeight - gameViewHeight) / 2`, the condition `radius < (gameViewMinY - extraPadding - slingerBorderPadding) / 2` must hold for top/bottom placements.
   - **Asset Paths:** Corrected image asset paths to use `/icons/` (from `public/icons/`) in `GameRenderer.tsx`. `layout.md` updated to reflect this asset location.

**8. Comments & Education:**
   - `@nostr-dev-kit/ndk` provides a comprehensive toolkit...
   - The application uses a **singleton pattern** for NDK, initialized within the `useAuth` hook via `useNDKInit`.
   - **NDK Instance Propagation:** Components needing NDK receive it via props from parent components tracing back to `useAuth`.
   - **Manual NDK Usage:** Due to context/initialization complexities, the application favors direct NDK calls (`ndk.fetchProfile`, `ndk.subscribe`, `new NDKEvent().publish()`) over the `ndk-hooks` library for fetching/subscribing.
   - `kind:4` (`NDKKind.EncryptedDirectMessage`) is used for challenges...
   - `kind:30079` (custom ephemeral kind) is used for game moves (currently just fire actions)...
   - `Matter.js` allows simulating 2D physics...
   - Client-side simulation ensures consistency...
   - **Planet Path Pre-calculation** required...
   - **Cashu Wagering** requires an agent/bot (npub) to receive stakes and handle payouts via Cashu tokens. Users need Cashu wallets.
   - **Authentication (Auth Hook):** The `useAuth` hook centralizes login logic. It handles NIP-07 via `NDKNip07Signer` and NIP-46 using a custom wrapper (`NostrConnectSignerWrapper`) around integrated Applesauce code to address issues with the built-in `NDKNip46Signer`. Supports bunker, QR, and mobile deeplink NIP-46 flows.
   - **Matchmaking** relies on out-of-band pubkey exchange followed by DMs (`kind:4`)...
   - **UI Components:** `AimingInterface.tsx` handles left controls. `ActionButtons.tsx` handles right controls. `GameScreen.tsx` positions these components and renders `GameRenderer`, receiving state and handlers from `useGameLogic`.
   - **Last Shot Trace:** Implement rendering of the previous shot's path.
   - **Level Loading:** Basic random level generation (place planets).
     - ~~Implement random generation of ship starting positions (within side zones, min separation enforced).~~ - *Done*.
     - ~~Implement random generation of planet positions (respecting min distance from ships and other planets).~~ - *Done*.
     - ~~Implement wider aspect ratio (1200x600) for the game's virtual coordinate system.~~ - *Done*.
   - **Phase 1B: Zapslingers Rules & Features:**
     - Implement HP system, Ability selection/effects, Vulnerability, Sudden Death.
     - Implement Zapslingers win conditions.
     - Implement turn structure (timer, state changes).
     - Add SLINGER planets, moving planets.
   - **Phase 2: Nostr Multiplayer & Wagering:**
     - **Challenge Flow:** Refine `LobbyScreen` UI for listing/accepting challenges... 
     - **Wagering (NUT-18):** Define/Implement Backend Service API...
     - **Turn Sync:** Implement sending/receiving moves (`kind:30079`)...
   - **Shot Tracers:** `useShotTracers` hook manages state for active/historical traces. `useState` for historical traces ensures re-renders, while `useRef` for active trails avoids unnecessary renders tied to Matter.js bodies. `GameRenderer` uses a ref (`latestTracesRef`) updated via `useEffect` to access the latest historical state in the `renderLoop` closure.

**9. Next Steps:**
   - **Integration & Testing (Current Focus):**
     - **Lobby/Challenge Flow:** Resolve issue where challenger does not transition to `GameScreen` after opponent accepts DM. (Top Priority - NIP-07 focus)
        - **Update (2024-05-15):** Identified that `LobbyScreen.tsx` was re-defining the `onChallengeAccepted` callback passed to `ChallengeHandler.tsx`, causing it to have an unstable identity. This triggered premature cleanup of `ChallengeHandler`'s state, preventing the challenger from processing the acceptance DM. 
        - **Fix Applied (2024-05-15):** `LobbyScreen.tsx` now passes the `onChallengeAccepted` prop (received from `App.tsx`) directly to `ChallengeHandler`. This is expected to stabilize the prop and resolve the issue.
        - **Status (2024-05-15):** Awaiting test results for this fix.
     - **Practice Mode:** Test functionality after `useGameLogic` refactor.
     - **Camera/Viewport:** Thoroughly test new centered dynamic zoom behavior.
     - **SLINGGER Placement:** Verify refined placement logic.
     - **Visuals:** Render actual sprites/assets in `GameRenderer`. - *Immediate Next*
     - **Nostr Login:** Testing complete for NIP-07/NIP-46.
     - **Wagering (Cashu):** Define/Implement Agent/Bot logic.
     - **Turn/State Sync (IGO First):** Refine/complete synchronization for a robust IGO model (collisions, turns, aiming) using `kind:30079`.
   - **Zapslingers Gameplay Completion (Iterative - IGO, then WEGO):**
     - **IGO Model:** Implement ability physics effects, full win conditions, Vulnerability, ability limits, turn timer/limits, Sudden Death.
     - **WEGO Model (Later):** Design and implement simultaneous turn logic if pursued.
   - **Polish:**
     - Add SLINGER planets, moving planets.
     - Visual polish (animations, effects), Sound, Error Handling, Tutorials.
   - **Future Enhancements (Spectator Mode & Interaction):**
     - Consider publishing the `matchId` (currently persisted in `localStorage` via `ACTIVE_MATCH_ID_KEY`) as a public Nostr event. This would allow discovery of ongoing games by third parties.
     - Spectators could then potentially interact with the game in specific modes, for example, by zapping sats to:
       - Influence planets (e.g., temporarily change gravity, add a new small obstacle).
       - Grant a player an already used ability for one-time re-use.
       - Slightly modify player HP (in specific, clearly defined scenarios).
     - This would require careful design to maintain game balance while adding a layer of "chaotic fun" for viewers.

--- 

## LLD 1: 2024-05-14 00:24

**Project:** Zapslingers

**Goal:** A 2-player, turn-based steampunk space artillery game rendered on an HTML Canvas, featuring physics-based projectiles influenced by planets and unique SLINGER planets. Built mobile-first with Nostr integration for challenges and core gameplay actions, focusing on a physics-grounded steampunk aesthetic.

**Theme:** Steampunk Contraptions vs. Space Physics.

**Core Gameplay Loop (Based on Gameplay.md & refinements - Target: IGO initially, WEGO for Tournament/Later):**
1.  **Setup:** Players connect via Nostr (`useAuth`, `ChallengeHandler`). `LobbyScreen` transitions to `GameScreen` (Currently debugging challenger transition).
2.  **Round Start:** `useGameInitialization` randomly places steampunk ships and celestial bodies. `useGameLogic` manages round state, turn order, scores, HP.
3.  **Aiming Phase (Active Player in IGO; Simultaneous Local Input in WEGO target):** Active player uses controls to set trajectory/power. Selects abilities.
4.  **Firing (Active Player in IGO; Both Submit then Resolve in WEGO target):** Player fires. `useGameLogic` handles action, sends Nostr event, calls `useMatterPhysics`.
5.  **Resolution Phase (Per shot in IGO; Combined resolution in WEGO target):**
    *   `useMatterPhysics` simulates projectile path, applying forces (Standard Planets, SLINGER planets, Boundaries).
    *   Collision Detection (`useMatterPhysics` events handled by `useGameLogic`).
    *   `useShotTracers` records/displays paths.
6.  **End of Round/Turn Transition:** `useGameLogic` updates scores/state. In IGO, turn passes. UI displays round score. Check for match win.
7.  **Next Round / End Match:** Proceed accordingly.
8.  **Sudden Death (Target):** Shared mechanic for unresolved rounds.

**Key Features:**
*   2-Player PvP via Nostr challenges (`kind:4`) and action sync (`kind:30079`). **Gameplay model to evolve: Robust IGO first, then potentially WEGO.**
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

## Project Update & Review (May 15, 2024)

### Key Changes Implemented:

*   **GitHub Pages Deployment Success:**
    *   Configured `vite.config.ts` with `base: '/ZapSlingers/'`.
    *   Added `homepage: "https://zapabug.github.io/ZapSlingers/"` to `package.json`.
    *   Ensured `vite-plugin-pwa` manifest (`scope`, `start_url`, icon paths) correctly uses the `/ZapSlingers/` prefix.
    *   Successfully troubleshooted and resolved deployment issues related to incorrect build-time `base` path configuration, ensuring `dist/index.html` now has correctly prefixed asset paths. The application should now be deployable and functional at `https://zapabug.github.io/ZapSlingers/`.
*   **Slinger Placement Enhancements:**
    *   Added `SLINGGER_CORNER_OFFSET_X` and `SLINGGER_CORNER_OFFSET_Y` to `gameSettings.ts` for better control over Slinger positioning relative to game view corners.
    *   Updated Slinger placement logic in `useGameInitialization.ts` to use these offsets and to attempt placing in a diagonally opposite corner if the primary target corner is blocked.
*   **Camera Logic Reverted:** After experimentation with alternative zoom behaviors, the camera logic in `useDynamicViewport.ts` was reverted to its original state. It zooms out immediately upon projectile fire if projectiles are active, which is deemed more suitable for the planned multiplayer turn structure.
*   **Component and Configuration Updates:**
    *   Refactored `GameScreen` component usage: deleted `src/components/game/GameScreen.tsx` and updated `App.tsx` to use `src/components/screens/GameScreen.tsx`.
    *   `App.tsx` now correctly passes `settings={gameSettings}` and `mode="multiplayer"` props to the `GameScreen` component.
*   **Code Maintenance:** Addressed various linter warnings and removed unused imports for better code health.

### LLM Review of Current Situation & Outlook:

The project has achieved a significant milestone with the successful configuration for GitHub Pages deployment. This enables broader testing and demonstration of the game.

**Current Strengths & Progress:**
*   **Deployability:** The main blocker for GitHub Pages deployment (asset pathing) has been resolved.
*   **Core Gameplay Foundation:** The LLD 1 outlines a solid core, and many pieces are in place (physics, basic Nostr sync, Slinger mechanics, PWA setup).
*   **Iterative Refinement:** Recent work on Slinger placement and camera logic shows good iterative development and response to arising issues.
*   **Modularity (Hooks & Components):** The use of custom hooks for distinct functionalities (`useMatterPhysics`, `useGameInitialization`, `useDynamicViewport`, etc.) and clear component structure is beneficial for ongoing development.

**Potential Next Focus Areas & Considerations:**
*   **Thorough Deployment Testing:** The immediate next step should be to deploy the latest build and rigorously test all features on GitHub Pages (`https://zapabug.github.io/ZapSlingers/`), especially multiplayer interactions.
*   **Advancing LLD Goals:**
    *   **Zapslingers Rules Implementation:** Focus on the detailed game rules (HP costs for abilities, ability effects like Splitter, Gravity, Plastic, turn management, scoring, sudden death) as outlined in the `README.md` and LLD.
    *   **Visual Polish:** Continue replacing placeholder visuals with game-specific sprites for ships, projectiles, and environmental details to match the Steampunk theme. The planet image integration was a good step in this direction.
    *   **Robust Multiplayer Sync:** While basic fire sync exists, ensuring full game state synchronization (collisions, turn changes, scores, ability effects) over Nostr is crucial for a seamless multiplayer experience.
*   **Addressing Open Questions:**
    *   **"Inner Boundary Box":** The item in "GitHub Pages Deployment Readiness" about verifying an "inner boundary box" setting in `src/config/gameSettings.ts` should be addressed—either confirm its status, implement it if necessary, or document why it's no longer relevant.
    *   **Planet Image Scaling:** Monitor the rendering of large planets to ensure the source images are adequate for `PLANET_MAX_RADIUS` to avoid excessive pixelation.
*   **Documentation:** Keep `Planning.md` and `Build.md` updated with decisions and progress.

Overall, the project is well-positioned to move towards richer gameplay feature implementation and multiplayer refinement now that the deployment pipeline is clearer.

## Game UI Enhancements

- [x] Set all UI overlays (HUDs, action buttons, close button) to 50% opacity for better game visibility (primarily `GameScreen`).
- [x] Change plastic ability emoji to a rocket (🚀) and fixed display issue.
- [x] Implement conditional tooltips for abilities: detailed tooltips shown only on `PracticeScreen`, basic titles otherwise.
- [x] Added a toggle button ("i") on `PracticeScreen` to show/hide ability tooltips.
- [x] Implemented HUD and top-bar UI elements hiding on `PracticeScreen` when joystick is actively being used for aiming.
- [x] Extended joystick-based UI hiding (including ActionButtons using `hidden` class) to `GameScreen` and `DeveloperSandboxScreen`.
- [x] Adjusted PlayerHUD positioning on `PracticeScreen` to prevent overlap issues with top buttons.
- [x] Standardized top button ("X", "i") backgrounds to `bg-black/75` (75% opacity black background).

## Gameplay Improvements

- [x] Implement keyboard shortcuts for selecting abilities:
    - 'a' for Splitter
    - 's' for Gravity (Magnet)
    - 'd' for Plastic

## Project Update & Review (May 16, 2024, ~1:30 AM)

### Recent Debugging & Changes:

*   **HTTPS & Asset Loading (Mobile):**
    *   Successfully configured Vite dev server for HTTPS using `basicSsl()` plugin and `host: '0.0.0.0'`.
    *   Modified `src/utils/assetPath.ts` to correctly resolve asset paths when the dev server is accessed via IP address (e.g., from a mobile device on the local network). This resolved the issue of images not loading on the phone.
    *   This also helps with NIP-46 signer communication when testing across devices on a local network.
*   **Challenge Flow & Game Entry:**
    *   The primary challenge flow (`ChallengeHandler.tsx`) is now working reliably, with both players (challenger and challenged) successfully transitioning to the `GameScreen`.
    *   ESLint warnings regarding `useEffect` dependencies in `ChallengeHandler.tsx` were addressed by re-adding necessary dependencies. The root cause of earlier instability (prop identity for `onChallengeAccepted`) had been previously fixed.
*   **Development Environment & Logging:**
    *   Commented out verbose canvas dimension and viewport logging in `GameRenderer.tsx` to clean up console output.
    *   Resolved a "no space left on device" error that was preventing Vite from building dependencies, allowing development to proceed.
*   **Minor Layout Adjustment:**
    *   Added `flex` display to the parent `div` of `GameRenderer` in `src/components/screens/GameScreen.tsx` as part of layout troubleshooting (impact on current issues TBD).

### Current Issues & Next Steps:

*   **Game Generation Synchronization:**
    *   **Issue:** The most critical current problem is that the game environment (planet placement, sizes, etc.) is not identical on both players' devices when entering a multiplayer match.
    *   **Next Step:** Implement a mechanism where the challenger generates a unique seed for the game, sends it to the opponent (likely as part of the game initiation DM or a subsequent event), and both clients use this seed in `useGameInitialization.ts` to ensure identical level generation.
*   **Missing UI Controls:**
    *   **Issue (PC):** Keyboard controls for player actions (aiming, firing, abilities) are reportedly missing or non-functional on the PC.
    *   **Issue (Mobile):** Joystick and action buttons are reportedly missing or non-functional on mobile devices.
    *   **Next Step:** Investigate `GameScreen.tsx` and related UI components (`AimingInterface.tsx`, `ActionButtons.tsx`) to determine why these controls are not rendering or functioning as expected on their respective platforms. Check for conditional rendering logic that might be misbehaving.
*   **Overall Stability & Refinement:**
    *   Once game generation is synchronized and UI controls are restored, further testing of the IGO (turn-by-turn) gameplay model will be necessary.
    *   Refine `useGameLogic.ts` to handle the full turn-based flow, including synchronized state updates for actions, physics outcomes, scores, and ability usage.

### Outlook:

Significant progress has been made in stabilizing the challenge flow and resolving critical asset loading issues for cross-device testing. The immediate priorities are to ensure both players experience the *same* game world and have functional controls. After these foundational elements are in place, the focus can shift back to implementing the full Zapslingers gameplay rules and refining the multiplayer experience.