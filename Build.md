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
   - **Lobby (`LobbyScreen`):** Basic lobby structure exists. QR Code reader for npub input is functional.
   - **Challenges (`ChallengeHandler`):** Nostr DM challenge sending/receiving implemented and **stable. Both players reliably transition to GameScreen.**
   - **Seed Generation (Deterministic World):** "Event ID Based Seed Generation" strategy implemented. Challenger sends challenge DM (`event.id` = `challengeId`). Challenged receives, sends acceptance DM (`event.id` = `acceptanceId`). Both combine `challengeId` and `acceptanceId` (e.g., sorted join) for `finalSeed`. DM payloads no longer carry seed parts. **Status: Implemented. Game worlds are now synchronized.**
   - **Multiplayer Sync (Basic - IGO Style):** Fire actions synchronized via Nostr events (`kind:30079`) using `useGameLogic` and manual NDK calls. `GameScreen` refactored to use `useGameLogic`. **NDK `pool.relays` Map access issue RESOLVED. `isRelayPoolReady` is now correctly true. NEW CRITICAL BLOCKER: `useSubscribe` is not receiving game events despite populated pool and correct filter. Focus is on comparing published event details with the filter. Game events (`#d` tag and `matchId` in content) now use `finalSeed` (derived from challenge and acceptance event IDs) for consistent match identification.**

   **Target Features (To Be Implemented/Completed):**
   - **Visuals:** Render actual sprites/assets for ships, planets, projectiles, effects.
   - **Mirrored Gameplay Perspective (Visual):** For the player controlling the second ship (typically the challenged player, `ships[1]`), the game view will be horizontally mirrored. This provides a consistent 'left-side start' experience for both players. The core physics and game logic will operate on standard, non-mirrored coordinates, with mirroring applied only at the rendering stage for the designated player. Input for the mirrored player will be un-mirrored before processing.
   - **Zapslingers Gameplay (Iterative - IGO First, then WEGO):**
        *   **IGO Model (Initial Target):** Solidify turn-by-turn gameplay. Implement ability *effects* (Splitter, Gravity, Plastic). Implement full win conditions (based on HP/Vulnerability). Implement Vulnerability state. Enforce match-level ability limits (3 total, 1 per type per match). Implement turn structure (timer, 5-shot limit), round scoring (Best of 3), and Sudden Death mechanics.
        *   **WEGO Model (Tournament/Future):** Design and implement a simultaneous turn execution model (both players plan and submit actions within a time window, then actions resolve). This is the target model for more advanced/competitive play.
   - **Advanced Levels:** Add SLINGER planets, moving planets.
   - **Nostr Integration:** Full matchmaking flow (Accept/Reject challenges). **Refine/Complete Turn/State synchronization (`kind:30080` for FIRE, `kind:30081` for SHOT_RESOLVED, `kind:30082` for GAME_STATE_UPDATE) for the chosen gameplay model (IGO, then WEGO), ensuring game events use `finalSeed` for the `#d` tag.** Robust error handling. Game state (round, score) is now persisted via Nostr events and local cache.
   - **Wagering (Cashu):** Agent/Bot implementation for stake handling and payouts.
   - **UX:** Finalize UI controls, add tutorials/tooltips, refine PWA behavior.
     - Implemented "click anywhere to aim" on `GameScreen`.
     - Implemented hiding all UI overlays (including aiming controls) when aiming is active (`isJoystickActive` state in `GameScreen`).
     - Re-added `GameInfoOverlay.tsx` and "i" button on `GameScreen` for future settings/info display, also hidden during active aiming.
     - Replaced joystick with a visual rotating compass (using image asset) in `AimingInterface.tsx`, displaying the current angle numerically. Compass rotation snaps instantly.
     - Adjusted keyboard aiming increment from 5° to 2.5° per key press in `useKeyboardControls.ts`.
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
   - **Multiplayer Sync (Functional):** Fire actions synchronized via `kind:30080` (FIRE). Shot resolution synchronized via `kind:30081` (SHOT_RESOLVED). Game state (round, score, winner) now persisted and synchronized via `kind:30082` (GAME_STATE_UPDATE) events published by Player 0, and also cached locally. `GameScreen` uses the refactored `useGameLoop.ts`. Linter errors in `useGameLoop.ts` related to `gameStateCache` import persist (likely TS server/env issue).
   - **GAME STATE PERSISTENCE (NEW):** Current round and scores are now persisted in multiplayer mode via Nostr Kind 30082 events (published by P0) and `localStorage` caching on both clients. This allows players to refresh and resume their game session.

**8. Comments & Education:**
   - `@nostr-dev-kit/ndk` provides a comprehensive toolkit...
   - The application uses a **singleton pattern** for NDK, initialized within the `useAuth` hook via `useNDKInit`.
   - **NDK Instance Propagation:** Components needing NDK receive it via props from parent components tracing back to `useAuth` (which gets it from `useNDKInit`).
   - **Manual NDK Usage:** Due to context/initialization complexities, the application favors direct NDK calls (`ndk.fetchProfile`, `ndk.subscribe`, `new NDKEvent().publish()`) over the `ndk-hooks` library for fetching/subscribing. For instance, game event subscriptions in `useGameLogic.ts` use `ndk.subscribe(...).on('event', ...)`.
   - `kind:4` (`NDKKind.EncryptedDirectMessage`) is used for challenges...
   - `kind:30080` (for "FIRE") and `kind:30081` (for "SHOT_RESOLVED") are used for game moves... (Currently blocked by P1 not receiving these events).
   - `Matter.js` allows simulating 2D physics...
   - Client-side simulation ensures consistency...
   - **Planet Path Pre-calculation** required...
   - **Cashu Wagering** requires an agent/bot (npub) to receive stakes and handle payouts via Cashu tokens. Users need Cashu wallets.
   - **Authentication (Auth Hook):** The `useAuth` hook centralizes login logic. It handles NIP-07 via `NDKNip07Signer` and NIP-46 using a custom wrapper (`NostrConnectSignerWrapper`) around integrated Applesauce code to address issues with the built-in `NDKNip46Signer`. Supports bunker, QR, and mobile deeplink NIP-46 flows.
   - **Matchmaking** relies on out-of-band pubkey exchange followed by DMs (`kind:4`)...
   - **UI Components:** `AimingInterface.tsx` handles left controls (now a rotating compass). `ActionButtons.tsx` handles right controls. `GameScreen.tsx` positions these components and renders `GameRenderer`, receiving state and handlers from `useGameLogic` (now `useGameLoop`).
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
     - **Seed Synchronization (RESOLVED):** The `finalSeed` is now identical on both clients.
     - **NDK `pool.relays` Map Emptiness (RESOLVED):** `useGameLogic.ts` correctly identifies the pool is populated.
     - **P1 Initial Event Reception (CONFIRMED - 2024-05-22 ~21:00 UTC):** P1's direct `ndk.subscribe(...).on('event', ...)` in `useGameLogic.ts` **DOES receive the initial "FIRE" event** from P0.
     - **CRITICAL BUG 1 (Loop on P1 - POTENTIALLY RESOLVED/IMPROVED):** The P0 continuous firing loop on P1's screen appears resolved or significantly improved. Needs verification.
     - **CRITICAL BUG 2 (P0 Misinterprets Event - POTENTIALLY RESOLVED/IMPROVED):** The issue where P0 fired P1's shot also appears resolved or significantly improved. Needs verification.
     - **Historical Tracers:** Working and correctly reset for new games.
     - **GAME STATE PERSISTENCE (NEW):** Current round and scores are now persisted in multiplayer mode via Nostr Kind 30082 events (published by P0) and `localStorage` caching on both clients. This allows players to refresh and resume their game session.
   - **Zapslingers Gameplay Completion (Iterative - IGO, then WEGO):**
     - **IGO Model (Blocked by Event Subscription Issue):** Implement ability physics effects, full win conditions, Vulnerability, ability limits, turn timer/limits, Sudden Death.
     - **WEGO Model (Later - Blocked by Event Subscription Issue):** Design and implement simultaneous turn logic (as per refined WEGO flow) if pursued after IGO stabilization.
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
*   Mobile-first controls (~~Joystick~~ Compass/Slider) + Keyboard support (aim increment 2.5°).
*   Practice Mode (`PracticeScreen`) using `useGameLogic` (now `useGameLoop`).
*   Developer Sandbox (`DeveloperSandboxScreen`) using `useGameLogic` (now `useGameLoop`).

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
*   Intuitive mobile controls (~~Joystick~~ Compass/Slider).

**Build Decisions & Implementation Notes:**
*   SLINGER planets are implemented as **single Matter.js bodies**. They are placed with their **edges at gameView corners (dynamically chosen based on Blue Ship Y-pos)**. Their unique force profile consists of a modified general attraction (`SLINGGER_ATTRACTION_FACTOR`) and a strong repulsive force (`SLINGGER_REPULSION_CONSTANT`) that activates if a projectile enters an extended field defined by `SlingerPhysicalRadius * SLINGGER_REPULSION_AOE_FACTOR` (configurable in `gameSettings.ts`).
*   Aiming interface uses a rotating compass image which snaps to angle, numeric angle display. Keyboard aim step is 2.5°.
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
    *   Updated `

## V. Current Status & Next Steps

**Last Updated:** May 23rd, 2024, 02:05 AM

*   **Current State:**
    *   Core single-player gameplay mechanics functional locally.
    *   Nostr NIP-07/NIP-46 login integrated (`useAuth`).
    *   Lobby (`LobbyScreen.tsx`) and DM Challenge flow (`ChallengeHandler.tsx`) stable. Seed sync (`finalSeed`) for game world generation is working.
    *   NDK singleton (`ndk.ts`, `useNDKInit.ts`) connects to relays; `pool.relays` map is correctly accessed.
    *   Game event processing in `useGameLogic.ts` uses direct `ndk.subscribe(...).on('event', ...)`, removing `allGameEventsRaw` state.
    *   **SCOREBOARD UI 통일:** Multiplayer scoreboard (`GameScreen.tsx`) now mirrors the practice mode's top-center display.
    *   **MAJOR STABILITY IMPROVEMENT:** Fixes in `App.tsx` (stabilizing `onGameEnd` prop, resilient `GameScreen` mounting) and `useGameLogic.ts` (event handling, tracer resets) have significantly reduced component re-initializations and "too many concurrent REQs" errors. Multiplayer is much more stable.
    *   **P1 Initial Event Reception CONFIRMED:** P1 client *does* receive "FIRE" events from P0.
    *   **CRITICAL BUG 1 (Loop on P1 - POTENTIALLY RESOLVED/IMPROVED):** The P0 continuous firing loop on P1's screen appears resolved or significantly improved. Needs verification.
    *   **CRITICAL BUG 2 (P0 Misinterprets Event - POTENTIALLY RESOLVED/IMPROVED):** The issue where P0 fired P1's shot also appears resolved or significantly improved. Needs verification.
    *   **Historical Tracers:** Working and correctly reset for new games.
    *   **GAME STATE PERSISTENCE (NEW):** Current round and scores are now persisted in multiplayer mode via Nostr Kind 30082 events (published by P0) and `localStorage` caching on both clients. This allows players to refresh and resume their game session.

*   **Immediate Next Steps (Order of Priority):**
    1.  **Verify Multiplayer Sync Stability & Game State Persistence (Top Priority):**
        *   Thoroughly test player-to-player synchronization.
        *   Confirm the resolution of former critical bugs (Loop on P1, P0 misinterprets P1's shot).
        *   Ensure consistent game actions and outcomes for both players.
    2.  **Verify UI Controls (High Priority):**
        *   PC: Confirm keyboard controls for aiming, power, and abilities are functional.
        *   Mobile: Confirm Joystick for aiming/power and Action Buttons for abilities are functional.
        *   Ensure turn indicators and opponent waiting cues are clear.
    3.  **Assess Current Gameplay Model & Plan Full Rules Implementation:**
        *   Analyze the current gameplay feel (fast IGO vs. elements of WEGO).
        *   Based on this, plan and begin implementing the full Zapslingers ruleset: HP system, ability costs/effects, detailed win conditions, Vulnerability, turn structure (timers/shot limits), Sudden Death.

## Current Build Focus & Debugging (As of May 23rd, 2024, 02:05 AM)

**Primary Goal:** Verify the stability of the multiplayer experience and the resolution of previous critical bugs. Test UI controls thoroughly.

**Secondary Goal:** Assess the current gameplay model (IGO/WEGO feel) to inform the strategy for implementing the full Zapslingers ruleset.

**Current Status:**
*   **DM Flow & Seed Sync:** Stable.
*   **Event Kinds:** Using `30080` for "FIRE", `30081` for "SHOT_RESOLVED", and `30082` for "GAME_STATE_UPDATE".
*   **P1 Event Reception:** Confirmed.
*   **NDK Relay Pool & Connections:** Stable, no excessive REQs.
*   **P0 Event Publishing:** Confirmed for all game-related events.
*   **Critical Bugs (Loop, Shot Misattribution): POTENTIALLY RESOLVED/IMPROVED** due to overall stability enhancements. Need extensive testing.
*   **Refactor of `useGameLogic.ts` into `useGameLoop.ts` and sub-hooks: COMPLETE & FUNCTIONAL.**
*   **Game State Persistence (Round/Score): IMPLEMENTED.**
*   **Historical Tracers:** Working & resetting correctly.
*   **Scoreboard UI:** Unified between practice and multiplayer.

**Conclusion:**
The application has reached a significant stability milestone with the completion of the `useGameLogic.ts` refactor and the implementation of game state persistence. The focus shifts from fixing fundamental connection/eventing issues to verifying this stability, ensuring UI controls are perfect, and then moving on to implementing the complete Zapslingers game rules and mechanics.

**Next Steps & Problem-Solving Strategy:**

1.  **Verification & UI Testing (`testGameplay.md`):**
    *   Execute test plan to confirm bug resolutions, UI control functionality, and correct game state restoration after refresh.
2.  **Gameplay Model Assessment & Rules Implementation (`useGameLoop.ts`, `Gameplay.md`):
    *   Document the characteristics of the current synchronized play.
    *   Begin incrementally adding HP, ability logic, scoring, win conditions, and other Zapslingers rules based on the findings.

**Build Log Updates:**
- **[Date of Fix]** Practice Mode: Resolved issue where practice mode would wait for an "opponent" to fire. Implemented `isProjectileActive: [boolean, boolean]` in `useGameActions.ts` to track each player ship's projectile status independently. Updated `useGameLoop.ts` to correctly use this new state, allowing sequential control of both ships in practice mode. Turns switch correctly after each shot.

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
*   Intuitive mobile controls (~~Joystick~~ Compass/Slider).

**Build Decisions & Implementation Notes:**
*   SLINGER planets are implemented as **single Matter.js bodies**. They are placed with their **edges at gameView corners (dynamically chosen based on Blue Ship Y-pos)**. Their unique force profile consists of a modified general attraction (`SLINGGER_ATTRACTION_FACTOR`) and a strong repulsive force (`SLINGGER_REPULSION_CONSTANT`) that activates if a projectile enters an extended field defined by `SlingerPhysicalRadius * SLINGGER_REPULSION_AOE_FACTOR` (configurable in `gameSettings.ts`).
*   Aiming interface uses a rotating compass image which snaps to angle, numeric angle display. Keyboard aim step is 2.5°.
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
    *   Updated `

## V. Current Status & Next Steps

**Last Updated:** May 23rd, 2024, 02:05 AM

*   **Current State:**
    *   Core single-player gameplay mechanics functional locally.
    *   Nostr NIP-07/NIP-46 login integrated (`useAuth`).
    *   Lobby (`LobbyScreen.tsx`) and DM Challenge flow (`ChallengeHandler.tsx`) stable. Seed sync (`finalSeed`) for game world generation is working.
    *   NDK singleton (`ndk.ts`, `useNDKInit.ts`) connects to relays; `pool.relays` map is correctly accessed.
    *   Game event processing in `useGameLogic.ts` uses direct `ndk.subscribe(...).on('event', ...)`, removing `allGameEventsRaw` state.
    *   **SCOREBOARD UI 통일:** Multiplayer scoreboard (`GameScreen.tsx`) now mirrors the practice mode's top-center display.
    *   **MAJOR STABILITY IMPROVEMENT:** Fixes in `App.tsx` (stabilizing `onGameEnd` prop, resilient `GameScreen` mounting) and `useGameLogic.ts` (event handling, tracer resets) have significantly reduced component re-initializations and "too many concurrent REQs" errors. Multiplayer is much more stable.
    *   **P1 Initial Event Reception CONFIRMED:** P1 client *does* receive "FIRE" events from P0.
    *   **CRITICAL BUG 1 (Loop on P1 - POTENTIALLY RESOLVED/IMPROVED):** The P0 continuous firing loop on P1's screen appears resolved or significantly improved. Needs verification.
    *   **CRITICAL BUG 2 (P0 Misinterprets Event - POTENTIALLY RESOLVED/IMPROVED):** The issue where P0 fired P1's shot also appears resolved or significantly improved. Needs verification.
    *   **Historical Tracers:** Working and correctly reset for new games.
    *   **GAME STATE PERSISTENCE (NEW):** Current round and scores are now persisted in multiplayer mode via Nostr Kind 30082 events (published by P0) and `localStorage` caching on both clients. This allows players to refresh and resume their game session.

*   **Immediate Next Steps (Order of Priority):**
    1.  **Verify Multiplayer Sync Stability & Game State Persistence (Top Priority):**
        *   Thoroughly test player-to-player synchronization.
        *   Confirm the resolution of former critical bugs (Loop on P1, P0 misinterprets P1's shot).
        *   Ensure consistent game actions and outcomes for both players.
    2.  **Verify UI Controls (High Priority):**
        *   PC: Confirm keyboard controls for aiming, power, and abilities are functional.
        *   Mobile: Confirm Joystick for aiming/power and Action Buttons for abilities are functional.
        *   Ensure turn indicators and opponent waiting cues are clear.
    3.  **Assess Current Gameplay Model & Plan Full Rules Implementation:**
        *   Analyze the current gameplay feel (fast IGO vs. elements of WEGO).
        *   Based on this, plan and begin implementing the full Zapslingers ruleset: HP system, ability costs/effects, detailed win conditions, Vulnerability, turn structure (timers/shot limits), Sudden Death.

## Current Build Focus & Debugging (As of May 23rd, 2024, 02:05 AM)

**Primary Goal:** Verify the stability of the multiplayer experience and the resolution of previous critical bugs. Test UI controls thoroughly.

**Secondary Goal:** Assess the current gameplay model (IGO/WEGO feel) to inform the strategy for implementing the full Zapslingers ruleset.

**Current Status:**
*   **DM Flow & Seed Sync:** Stable.
*   **Event Kinds:** Using `30080` for "FIRE", `30081` for "SHOT_RESOLVED", and `30082` for "GAME_STATE_UPDATE".
*   **P1 Event Reception:** Confirmed.
*   **NDK Relay Pool & Connections:** Stable, no excessive REQs.
*   **P0 Event Publishing:** Confirmed for all game-related events.
*   **Critical Bugs (Loop, Shot Misattribution): POTENTIALLY RESOLVED/IMPROVED** due to overall stability enhancements. Need extensive testing.
*   **Refactor of `useGameLogic.ts` into `useGameLoop.ts` and sub-hooks: COMPLETE & FUNCTIONAL.**
*   **Game State Persistence (Round/Score): IMPLEMENTED.**
*   **Historical Tracers:** Working & resetting correctly.
*   **Scoreboard UI:** Unified between practice and multiplayer.

**Conclusion:**
The application has reached a significant stability milestone with the completion of the `useGameLogic.ts` refactor and the implementation of game state persistence. The focus shifts from fixing fundamental connection/eventing issues to verifying this stability, ensuring UI controls are perfect, and then moving on to implementing the complete Zapslingers game rules and mechanics.

**Next Steps & Problem-Solving Strategy:**

1.  **Verification & UI Testing (`testGameplay.md`):**
    *   Execute test plan to confirm bug resolutions, UI control functionality, and correct game state restoration after refresh.
2.  **Gameplay Model Assessment & Rules Implementation (`useGameLoop.ts`, `Gameplay.md`):
    *   Document the characteristics of the current synchronized play.
    *   Begin incrementally adding HP, ability logic, scoring, win conditions, and other Zapslingers rules based on the findings.