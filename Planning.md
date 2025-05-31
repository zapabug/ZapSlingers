# Vibe Coding Planning Log

## Interaction 1: 2025-07-26 10:00 (Placeholder Time)
**User Input:** "@https://github.com/ryanakca/slingshot i want to recreate this game using nostr for a multiplayer interactive game where users wage sats to play each other the app will take a cut of winnings"
**VibeStorm Questions:**
1. Normie-Friendly Experience? (Easy setup/UI, retro or modern style?)
2. Wagering Mechanics? (Fixed/variable sats, escrow/payout method?)
3. Nostr for Real-time? (How critical is perfect sync vs. using Nostr mainly for matchmaking?)
**VibeStorm Response:** Acknowledged the concept of recreating Slingshot on Nostr with sats wagering. Outlined key areas: Game Physics (suggested Matter.js), Nostr Integration (nostr-tools, NIP-07/NIP-46), Lightning Payments (API integration needed), Real-time Multiplayer (potential Nostr latency challenge). Confirmed tech stack (Vite, React, TS, Tailwind).
**Decisions:** Proposed initial concept: Multiplayer Slingshot on Nostr + Lightning. Tech stack confirmed. Physics engine (Matter.js) suggested. Need user input on UX, wagering, and real-time approach.
**Steps Explained:** Highlighted the need for a physics engine, Nostr tools for communication, Lightning integration for payments, and the challenge of real-time sync over Nostr relays. 

## Interaction 2: 2025-07-26 10:15 (Placeholder Time)
**User Input:** "basically real time as is turn based eveyplayer has 60s to draw when all playes have submitted their arrows the game renders the pathways calculates hits and all users can see the paths of the arrows"
**VibeStorm Questions:**
1. UX Style & Normie-Friendliness? (Retro vs Modern? Onboarding needed?)
2. Wagering Details? (Fixed/variable sats? Payout method - NWC zaps or escrow?)
3. Matchmaking Flow? (Lobby channel/kind? Direct invites?)
**VibeStorm Response:** Clarified that turn-based gameplay (60s turns, submit moves, then render) is suitable for Nostr. Proposed using custom Nostr kinds for matchmaking (e.g., 30078) and move submission (e.g., 30079 tagged with game ID and turn number). Each client fetches moves and runs physics locally.
**Decisions:** Confirmed turn-based game flow. Agreed to use Nostr events for move submissions within a turn time limit. Physics calculation will happen client-side after fetching moves.
**Steps Explained:** Explained how Nostr events can manage turn-based state without needing perfect real-time sync. Clients subscribe to game-specific events, process moves locally. Suggested specific Nostr kind numbers and tagging conventions. 

## Interaction 3: 2025-07-26 10:30 (Placeholder Time)
**User Input:** "ux syfi best out of 3  5 arrows each diferent levels increasing in dificulty"
**VibeStorm Questions:**
1. Normie-Friendly within Sci-Fi? (Tutorials, tooltips?)
2. Wagering Details? (Fixed 1000 sats? Post-game NWC zap?)
3. Matchmaking Flow? (Public lobby via `kind:30078`?)
**VibeStorm Response:** Confirmed Sci-Fi UX direction. Defined game structure: Best of 3 rounds, 5 shots/round per player, increasing difficulty levels. Proposed combining sci-fi with normie-friendly elements (tutorials/tooltips), a fixed wager (e.g., 1000 sats) settled via post-game NWC zap, and a public lobby using a dedicated Nostr kind.
**Decisions:** Agreed on Sci-Fi UX theme. Set game structure: Best of 3 rounds, 5 shots/player/round, increasing level difficulty. Pending confirmation on normie-friendliness specifics, fixed wager amount/method, and public lobby approach.
**Steps Explained:** Clarified how the game format (rounds, shots, levels) defines the core gameplay loop. Reiterated the remaining decisions needed for UX details, wagering implementation, and matchmaking mechanics. 

## Interaction 4: 2025-07-26 10:45 (Placeholder Time)
**User Input:** "always random gravity on plannets  some plannets might move after each turn ensure theres always a path to target availabe ie gravety cant be too strong and jus iman the arrows"
**VibeStorm Questions:** Confirmation requested on:
1. Normie-Friendly Sci-Fi (Tutorials/Tooltips)? - Assumed Yes
2. Wagering (Fixed 1000 sats, NWC Zap)? - Assumed Yes
3. Matchmaking (Public Lobby `kind:30078`)? - Assumed Yes
**VibeStorm Response:** Agreed to add random planet gravity, moving planets, ensuring level solvability (design constraint), and displaying predicted shot trajectory during aiming. Clarified how these would be implemented (random range for gravity, predefined movement patterns, local simulation for trajectory preview).
**Decisions:** Added random gravity per level load. Added moving planets with predefined paths. Added requirement for predicted trajectory display during aiming. Confirmed level design must ensure solvability. Assumed confirmation on normie-friendliness (tutorials/tooltips), fixed 1000 sat wager via NWC zap, and public lobby (`kind:30078`).
**Steps Explained:** Explained implementation details: gravity as a random multiplier, moving planets handled by physics engine based on level data, trajectory preview via local simulation. Emphasized path guarantee as a level design principle. 

## Interaction 5: 2025-07-26 11:15 (Placeholder Time)
**User Input:** "theres no matchmaking loby users can log adn send a not im ready to play, mostly for now it will be featured on meet ups or something of its sort should be mobile friendly"
**VibeStorm Questions:** Clarified how players connect without a lobby (proposed Direct Messages - `kind:4`).
**VibeStorm Response:** Agreed to remove the public lobby (`kind:30078`). Proposed using Nostr Direct Messages (`kind:4`) for challenges between players who exchange pubkeys (e.g., via QR at meetups). Confirmed the shift to a mobile-first responsive design approach.
**Decisions:** Removed public lobby concept. Adopted Nostr DMs (`kind:4`) for peer-to-peer matchmaking. Changed UX focus to mobile-first responsive design. Updated LLD accordingly.
**Steps Explained:** Explained the DM challenge flow (exchange pubkey, send DM, accept DM) and how it fits the meetup scenario. Emphasized that mobile-first design means focusing on small screen layouts initially using Tailwind CSS. 

## Interaction 6: 2025-07-26 11:30 (Placeholder Time)
**User Input:** "no users can go to the games npub, post a gm swap @https://github.com/vstabile/gm-swap with app taking a cut"
**VibeStorm Questions:** Clarified matchmaking flow (use game npub for discovery via `kind:1` mentions, then `kind:4` DM for confirmation?). Addressed wagering complexity (adaptor signatures vs NWC zap).
**VibeStorm Response:** Proposed a new matchmaking flow: Players post `kind:1` notes mentioning a dedicated game npub to signal LFG. Clients search for these notes. Players confirm matches via `kind:4` DMs. For wagering, acknowledged the user's interest in atomic swaps (adaptor signatures) inspired by `gm-swap`. Recommended keeping the simpler NWC zap method for the initial build (Phase 1) due to complexity, while logging atomic swaps as a future goal (Phase 2).
**Decisions:** Changed matchmaking to use `kind:1` notes mentioning game npub for discovery, followed by `kind:4` DMs for confirmation. Kept NWC zap wagering for initial build (Phase 1), designated atomic swaps (adaptor signatures) as Phase 2 goal. Added placeholder game npub. Updated LLD accordingly.
**Steps Explained:** Detailed the LFG note discovery process. Contrasted the complexity of atomic swaps (requiring advanced crypto/LN integration) with the simpler NWC zap approach suitable for starting. Emphasized phasing the implementation. 

## Interaction 7: 2025-07-26 11:45 (Placeholder Time)
**User Input:** "ecash is always the solution"
**VibeStorm Questions:** Explored eCash integration options (P2P post-game transfer vs. Trusted Escrow Service vs. Complex P2P). Compared complexity and trust models with NWC/Atomic Swaps.
**VibeStorm Response:** Acknowledged user preference for eCash. Proposed a phased approach: Keep NWC zap as the default Phase 1 method for simplicity and broad compatibility. Add P2P eCash transfer (loser pays winner via DM) as an alternative Phase 1 method, noting its trust limitations and difficulty for app cut. Logged exploring a trusted eCash escrow service (requiring a backend) or more advanced P2P eCash mechanisms as a Phase 2 goal.
**Decisions:** Updated LLD: Phase 1 wagering includes NWC zap (default) and P2P eCash transfer (alternative). Phase 2 goals include exploring trusted eCash escrow and atomic swaps. App cut method clarified based on Phase 1 choice.
**Steps Explained:** Detailed the P2P eCash flow and its reliance on user honesty. Contrasted this with the backend requirement for eCash escrow. Positioned NWC as the pragmatic starting point, allowing eCash as a user-driven alternative initially. 

## Interaction 8: Wagering & Payouts - Final Decision (Cashu Exclusive)
**User Input:** Clarification on using eCash exclusively, emphasizing freedom tech adoption and rejecting backend requirements or Lightning fallbacks. Also noting winner payout methods (DM + QR) and potential for ephemeral player keys.
**VibeStorm Questions:** Confirmed understanding of the mandate for a pure Cashu flow, dual payout methods for winner, and the ephemeral key scenario.
**VibeStorm Response:** Agreed to implement a fully Cashu-based wagering and payout system. This aligns with the project's goal of promoting freedom technologies and addresses the specified refinements.
**Refined Flow:**
1.  **Matchmaking:** Players find each other (e.g., via `kind:1` LFG notes mentioning the game npub, confirmed via `kind:4` DMs). Players might initiate contact using a temporary/session key.
2.  **Agent & Stake:** A designated agent/bot npub facilitates the game. Each player sends 1000 sats (likely via a Cashu-enabled Lightning Address like npub.cash, converted to tokens by the agent's mint) to the agent's address. The agent uses a wallet connected to trusted mints (e.g., cashu.me, Minibits). *The agent needs to associate the incoming stake with the player's intended persistent payout pubkey if a temporary key was used for matchmaking.*
3.  **Verification:** The agent verifies receipt of the 1000 sats worth of Cashu tokens *from both players* in its wallet and confirms the payout pubkeys.
4.  **Game Start:** Once both stakes and payout pubkeys are confirmed, the game begins.
5.  **Payout:** After the game concludes:
    *   The agent generates 1900 sats worth of Cashu tokens for the winner.
    *   The agent generates 100 sats worth of Cashu tokens for the developer split.
    *   The agent serializes these tokens into their `cashuA...` string format.
    *   The agent sends the winner's token string via encrypted NIP-04 DM to their confirmed persistent pubkey **and** generates a QR code containing the same token string for display in the winner's game UI.
    *   The agent sends the developer's token string via encrypted NIP-04 DM to the designated developer pubkey.
6.  **Redemption:** The winner (via DM or QR scan) and developer (via DM) must use a Cashu-compatible wallet/service (connected to the agent's mint) to redeem the received token string and claim their funds.
**Decisions:** Adopted **exclusive Cashu token transmission** as the sole method for handling stakes (implicitly, via agent receiving/holding tokens) and payouts. Winner receives token via **both DM and QR code**. Developer receives via DM. **No Lightning payouts or backend escrow service required.** The system must handle players potentially using temporary keys for matchmaking/gameplay and ensure payouts reach their intended persistent pubkeys. Updated LLD to reflect this pure eCash flow and identity handling consideration.
**Steps Explained:** Detailed the player-to-agent stake flow (assuming LN->Cashu conversion at the agent's mint), the agent's verification role (including associating stakes with correct payout pubkeys), the dual DM/QR winner payout mechanism, and the exclusive Cashu token DM payout for the developer. Emphasized the need for recipients to redeem tokens manually.

## Interaction 11: 2025-07-26 12:45 (Placeholder Time)
**User Input:** "Player Orientation: Ships start facing each other on the 2D plane. Their 3D models will reflect this orientation.\nalways never changing verry simple concept mabe some davincy looking contraptions or a mediaval tribuchet\nbut syfi vibe"
**VibeStorm Questions:** None needed, input was clear.
**VibeStorm Response:** Agreed on fixed player orientation (base doesn't rotate, only weapon aims) and the "sci-fi mechanical contraption" aesthetic (Da Vinci/Trebuchet inspired).
**Decisions:** Confirmed fixed player base orientation. Defined specific sci-fi visual aesthetic. Updated `Gameplay.md` and `Build.md` accordingly.
**Steps Explained:** Clarified how fixed orientation affects model design (base vs aiming part). Described the target visual style. 

## Interaction 12: 2025-07-26 13:00 (Placeholder Time) - Placeholder Time
**User Input:** "nip 07 is great and simple nip 46 for now only works with a single relay request nsec.app (get reak rlay) add nostr login as its robust keep it simple @https://github.com/nostrband/nostr-login \nlfg is not needed for now just basic game layout waiting for login,"
**VibeStorm Questions:** Confirmed understanding: Integrate `nostr-login` for NIP-07/NIP-46 (targeting nsec.app), defer LFG features.
**VibeStorm Response:** Agreed to use `nostr-login` for a unified login experience, simplifying the initial `App.tsx` logic which previously tried to handle NIP-07 directly via NDK. Confirmed LFG features (`kind:1` notes, associated UI components) will be deferred.
**Decisions:** Adopted `nostr-login` library for authentication. Modified `main.tsx` to remove direct NDK signer init. Updated `App.tsx` to initialize `nostr-login`, show a login button, and handle `nlAuth` events. Deferred implementation of LFG components.
**Steps Explained:** Detailed the installation of `nostr-login`, changes to NDK setup, and the implementation of the `nostr-login` initialization and event handling loop in `App.tsx`. Removed LFG-related files/mentions from immediate scope. 

## Interaction 13: 2025-07-27 (Placeholder Time)
**User Input:** Run dev server, clarification on mobile layout (horizontal PWA, overlays in play area), clarification on 2D logic / 3D rendering.
**VibeStorm Response:** Resolved dependency conflict between `@nostr-dev-kit/ndk` (peer dep `nostr-tools@^2`) and `nostr-login` (direct dep `nostr-tools@1.17.0`) by using `pnpm overrides` in `package.json` to force `nostr-tools@^2.0.0`. Successfully started dev server. Confirmed understanding of UI layout (overlays on Canvas) and rendering approach (2D physics, 3D visuals). Created initial `GameScreen.tsx` component hosting R3F `Canvas` and placeholder UI overlay divs. Created basic functional components for `AimingInterface.tsx`, `AbilitySelector.tsx`, `HpDisplay.tsx` in `/src/components/ui_overlays/`. Created `types/game.ts` with `GameAbility` interface. Updated `GameScreen.tsx` to use these components with mock data/state and basic conditional rendering for a 'waiting for payment' state.
**Decisions:** Adopted UI overlay approach within `GameScreen.tsx`. Created initial structure and components for game UI. Used `pnpm overrides` to fix dependency conflict. Integrated `GameScreen` into `App.tsx`. Created basic `Scene3D` component. Created placeholder geometry for `LauncherModel` (ship-like) and `PlanetModel` (sphere+ring). Implemented aiming rotation visually. Refined `AimingInterface`. Fixed `PlayerHUD` profile loading issues. Refined `App.tsx` layout.
**Steps Explained:** Walked through troubleshooting the dependency error, applying the override, creating component files, and structuring `GameScreen.tsx` with placeholders and basic state. Integrated `GameScreen`. Created `Scene3D`. Created model components. Added aiming props and state. Refined `AimingInterface`. Fixed `useProfile` usage in `UserProfileDisplay`. Refactored `App.tsx` layout. 

## Interaction 14 (Internal Debugging/Refactoring): 2025-07-28 (Placeholder)
**User Input:** Debugging multiple profile rendering, layout issues, "NDK instance not initialized" errors despite passing props.
**VibeStorm Response:** 
    - Identified redundant `PlayerHUD` rendering in `App.tsx` header causing layout issues. Removed it, consolidating HUDs within `GameScreen`.
    - Confirmed `ndk` instance was correctly passed down (`App` -> `GameScreen` -> `PlayerHUD` -> `UserProfileDisplay`).
    - Determined that `ndk-hooks` (`useProfile`, `useSubscribe`) likely rely on React Context even when `ndk` is passed explicitly, causing errors with our custom singleton/hook setup.
    - Refactored `UserProfileDisplay` to fetch profiles manually using `ndk.fetchProfile`.
    - Refactored `ChallengeHandler` to use passed `ndk` prop and manual `ndk.subscribe` instead of `ndk-hooks`.
    - Adjusted `App.tsx` and `GameScreen.tsx` layout classes for better horizontal, full-screen display.
**Decisions:** Removed `PlayerHUD` from `App.tsx` header. Switched `UserProfileDisplay` and `ChallengeHandler` to use direct NDK calls (manual fetching/subscription) instead of potentially problematic `ndk-hooks` with the current setup. Refined CSS classes for horizontal layout.
**Steps Explained:** Detailed removal of redundant component, modifications to `UserProfileDisplay` and `ChallengeHandler` to use direct NDK methods, and CSS class adjustments in `App.tsx` and `GameScreen.tsx`.

## Interaction 15: 2025-07-28 (Placeholder Time) - Lobby Component Refinement
**User Input:** User tested the app and realized the need for a distinct lobby/waiting/practice state after login, instead of immediately entering the game. The current "logged in but game not active" rendering within App.tsx could serve as the basis.
**VibeStorm Questions:** Brainstormed lobby purpose (challenges vs practice), vibe (minimal vs dashboard), and practice mode feel.
**VibeStorm Response:** Acknowledged the user's realization during testing. Confirmed the current rendering was inline within `App.tsx`. Proposed extracting this into a dedicated `LobbyScreen.tsx` component for better structure and refinement.
**Decisions:** Decided to undo the inline lobby implementation in `App.tsx`. Will create a new dedicated component `src/components/lobby/LobbyScreen.tsx` to handle the state between login and game start. This component will contain placeholders for challenge handling (using `ChallengeHandler`) and practice mode initiation.
**Steps Explained:** Outlined the plan: undo changes in `App.tsx`, update documentation (`Build.md`, `Planning.md`), create `LobbyScreen.tsx`, and reintegrate the rendering logic in `App.tsx` to use the new component.

## Interaction 16: UI Refinement (2025-07-29 Placeholder)
**User Input:** Refine game controls layout based on visual mockups/screenshots.
**VibeStorm Response:** Iteratively adjusted UI components:
    1. Split bottom controls in `GameScreen.tsx` into left (`AimingInterface`) and right (`ActionButtons`).
    2. Modified `AimingInterface.tsx` for Joystick placeholder and Power bar.
    3. Created `ActionButtons.tsx` for abilities and Fire button.
    4. Removed "Diamond Tip" ability based on user feedback.
    5. Refined layout of `ActionButtons.tsx`: Placed Fire button at bottom, abilities (Triple, Explosive, Lead) arcing above using specific angles (-100, -45, 10 deg) and radius (60px).
    6. Adjusted vertical positioning of both control clusters in `GameScreen.tsx` to `bottom-16`.
    7. Shifted the Fire button slightly right within `ActionButtons.tsx` using `translateX(20px)`.
**Decisions:** Finalized UI control layout: Joystick/Power bottom-left (`bottom-16 left-8`), Ability Arc/Fire (shifted right) bottom-right (`bottom-16 right-8`). Removed Diamond Tip ability.
**Steps Explained:** Edited `GameScreen.tsx`, `AimingInterface.tsx`, and `ActionButtons.tsx` multiple times, adjusting Tailwind classes and inline styles (`transform`) to achieve the desired visual positioning and component structure.

## Interaction 17: PWA Implementation (2025-07-30 Placeholder)
**User Input:** Desire for fullscreen, landscape experience, potentially via PWA.
**VibeStorm Questions:** Confirmed understanding: Implement PWA using `vite-plugin-pwa` to achieve better fullscreen/landscape behavior on installation.
**VibeStorm Response:** Agreed to adopt the PWA strategy. Detailed the necessary steps: install `vite-plugin-pwa`, configure `vite.config.ts` with manifest options (`display: 'fullscreen'`, `orientation: 'landscape'`, icons), generate necessary assets (icons, potentially service worker).
**Decisions:** Zapslingers will be developed as a PWA using `vite-plugin-pwa`. Updated `Build.md`, `roadmap.md` to reflect this.
**Steps Explained:** Outlined the process of adding PWA capabilities via the Vite plugin and configuring the manifest for the desired display behavior.

## Interaction 18: Strategy Shift - Replicate Original First (2025-07-31 Placeholder)
**User Input:** Desire to replicate the original Python Slingshot game's physics and core mechanics first using the web stack (React/TS/Canvas/Matter.js) before implementing the full Zapslingers ruleset (abilities, HP, etc.). Also requested using original game assets.
**VibeStorm Questions:** Clarified key original mechanics (planet gravity based on size, no bounce, projectile timeout, aiming trail). Located original assets.
**VibeStorm Response:** Agreed on the strategy to build a replica foundation. Copied assets from `slingshot/src/slingshot/data` to `public/images`. Updated `GameRenderer.tsx` to initialize `matter-js`, add static planets, and implement a basic render loop. Updated `GameRenderer.tsx` and `GameScreen.tsx` to implement a projectile firing mechanism triggered by the UI.
**Decisions:** Shifted immediate focus to replicating core original Slingshot mechanics: Gravity (planet size based attraction), Collisions (destroy on planet hit), Aiming (no preview), Projectile Timeout. Use original assets for now. Implemented basic Matter.js setup and firing.
**Steps Explained:** Copied assets. Set up Matter.js engine/runner in `GameRenderer`. Implemented `fireProjectile` method in `GameRenderer` exposed via ref. Connected `GameScreen` UI state and Fire button to trigger `fireProjectile`.

## Interaction 19: Widen Viewport & Random Positioning (2025-08-01 Placeholder)
**User Input:** Analyzed game layout, noting the central game area wasn't full width. Requested widening the play area and implementing random positioning for ships and planets with minimum distance constraints.
**VibeStorm Response:** Identified that the viewport constraint was due to the fixed 800x600 virtual coordinate system in `GameRenderer`. Implemented random positioning logic within `GameRenderer.tsx` using a `useEffect` hook to generate ship and planet positions on mount. Ensured ships spawn in designated side zones with minimum separation. Ensured planets spawn respecting minimum distances from ships and other planets. Updated the render loop's scaling logic to use a wider virtual width (1200x600).
**Decisions:** Increased `VIRTUAL_WIDTH` to 1200 in `GameRenderer`. Implemented random ship starting position generation with minimum separation check. Implemented random planet position generation with minimum distance checks against ships and other planets. Updated documentation.
**Steps Explained:** Modified constants in `GameRenderer`. Added `useState` for `initialPositions`. Added a `useEffect` hook for position generation logic using `Math.random()` and distance checks. Updated the Matter.js initialization `useEffect` to use the generated positions and depend on the `initialPositions` state. Updated the render loop to use the new `VIRTUAL_WIDTH` constant.

## Interaction 20: Gravity Tuning (Placeholder Date)
**User Input:** Feedback on gravity strength feeling too strong/weak or not having the desired Area of Effect (AoE) scaling with planet size.
**VibeStorm Response:** Iteratively adjusted gravity implementation in `GameRenderer.tsx`:
    1. Increased base `GRAVITY_CONSTANT` for overall stronger pull.
    2. Experimented with force scaling (linear `~ Radius / Distance^2` vs. quadratic `~ Radius^2 / Distance^2`). Quadratic felt too strong.
    3. Implemented an `effectiveRadius` calculation: `effectiveRadius = planetRadius * (1 + GRAVITY_AOE_BONUS_FACTOR * (planetRadius / VIRTUAL_WIDTH))`.
    4. Tuned `GRAVITY_CONSTANT` to `0.5` and `GRAVITY_AOE_BONUS_FACTOR` to `0.1`.
**Decisions:** Final gravity implementation uses the `effectiveRadius` (base + bonus scaling with `planetRadius^2`) within the force calculation (`~ effectiveRadius / Distance^2`). This provides a base pull proportional to radius, weakening with distance, but subtly enhances the influence range of larger planets.
**Steps Explained:** Modified `applyGravity` function within the main `useEffect` hook in `GameRenderer.tsx` to calculate and use `effectiveRadius`. Added related constants.

## Interaction 21: Shot Tracers Implementation (2025-08-02 Placeholder)
**User Input:** Add shot tracers - active trail for current projectile, persistent traces for previous shots.
**VibeStorm Response:** Implemented shot tracers:
    1. Created `useShotTracers` hook to manage state.
    2. Implemented active trail rendering (currently solid colored line) in `GameRenderer`. Goal: particle/smoke effect.
    3. Implemented historical trace storage (last 10 per player) using `useState` in the hook.
    4. Implemented historical trace rendering (currently dashed bright green lines) in `GameRenderer`.
    5. Debugged rendering issue caused by stale state in `renderLoop` closure.
    6. Resolved stale state issue by using a ref (`latestTracesRef`) updated via `useEffect` to provide `renderLoop` access to the latest historical trace data.
**Decisions:** Active trails are solid lines (for now). Historical traces show the last 10 shots per player as dashed lines. Logic encapsulated in `useShotTracers`. `GameRenderer` uses ref-based access for historical trace state in `renderLoop`.
**Steps Explained:** Created hook, modified `GameRenderer` to use hook, implemented drawing logic for both trail types, diagnosed and fixed the state closure issue with the ref pattern.

## Interaction 22: HP Resource & Ability Selection Logic (Placeholder Date)
**User Input:** Implement HP system based on Zapslingers rules (HP as resource), ability selection UI/logic, and basic round win condition.
**VibeStorm Response:**
    1. Confirmed Zapslingers rules: HP is only for abilities, standard hits win round.
    2. Refactored state in `GameScreen.tsx` to manage HP (starting 100), used abilities (Set), and vulnerability per player.
    3. Implemented `handleSelectAbility` in `GameScreen.tsx` to check cost (25 HP), max uses (3 total, 1 per type), update player state, set vulnerability (>=2 uses), and manage `selectedAbility` state.
    4. Updated `ActionButtons.tsx` to receive new props (`selectedAbility`, `usedAbilities`, `currentHp`, `abilityCost`) and provide visual feedback (highlight selection, disable based on cost/limits).
    5. Added `onRoundWin` callback prop to `GameRenderer.tsx`.
    6. Modified `handleCollisions` in `GameRenderer.tsx` to call `onRoundWin` when a standard projectile hits an opponent ship, passing the firing player's index.
    7. Added `handleRoundWin` callback handler in `GameScreen.tsx` (currently logs winner).
    8. Updated `fireProjectile` (in `GameRenderer`) and its interface/call in `GameScreen` to accept `abilityType: AbilityType | null`.
    9. Stored the `abilityType` on `projectile.custom`.
    10. Updated `ProjectileBody` interface in `useShotTracers.ts` to include `abilityType`.
**Decisions:** HP implemented solely as a resource for abilities (cost 25). Ability selection logic and state management handled in `GameScreen`. UI feedback provided by `ActionButtons`. Standard hits trigger round win via callback. Ability type is now passed down to physics engine and stored on projectile. Vulnerability state tracked. 
**Steps Explained:** Detailed the state refactoring in `GameScreen`, the logic implementation in `handleSelectAbility`, UI updates in `ActionButtons`, callback implementation (`onRoundWin`) between `GameRenderer` and `GameScreen`, and signature/type updates for passing `abilityType`.

## Interaction 23: Status Update & Focus Shift (Placeholder Date)
**User Input:** Game mechanics (gravity, HP/ability resource, basic collisions, aiming, tracers, local play) are functional. Need to update docs to remove Slingshot replica references and focus on next steps: Nostr integration (login, matchmaking, payments) and mobile testing.
**VibeStorm Response:** Acknowledged current status. Confirmed plan to update documentation (`Build.md`, `Gameplay.md`, `Planning.md`, `roadmap.md`) to reflect the implemented Zapslingers core, remove replica-phase language, and highlight the shift in focus towards Nostr features and testing.
**Decisions:** Documentation updated to represent the current state where local Zapslingers mechanics are implemented. Focus shifted to integrating Nostr (login testing, matchmaking flow, turn sync) and payments (NUT-18 backend).
**Steps Explained:** Outlined the documentation update process across all relevant files.

## Interaction 24: Basic Network Sync & Control Update (Current Date Placeholder)
**User Input:** Implement basic multiplayer sync based on `testGameplay.md`, swap keyboard controls, fix practice mode inversion.
**VibeStorm Response:** 
    1. Modified `useGameLogic.ts`:
        - Added `ndk`, `matchId` props.
        - Changed `handleFire` in multiplayer to publish a `kind:30079` event with aim/ability data, tagged with `matchId` and opponent `pubkey`.
        - Implemented optimistic local firing and state updates.
        - Added `useSubscribe` (`ndk-hooks`) to listen for opponent's `kind:30079` events.
        - Added effect to process received opponent fire events, call `fireProjectile`, and update opponent state.
    2. Modified `GameScreen.tsx`:
        - Passed `ndk` and `matchId` to `useGameLogic`.
        - Updated `handleKeyDown` to swap controls (Left/Right for angle, Up/Down for power).
    3. Modified `PracticeScreen.tsx`:
        - Updated `handleKeyDown` to swap controls.
        - Added logic to invert angle controls (`Left`/`Right`) when `currentPlayerIndex === 1`.
        - Added `currentPlayerIndex` to `useEffect` dependencies.
**Decisions:** Basic fire action synchronization implemented using Nostr `kind:30079` events. Keyboard controls updated (Angle=LR, Power=UD). Player 2 practice mode aim inversion fixed.
**Steps Explained:** Detailed modifications to `useGameLogic`, `GameScreen`, and `PracticeScreen` to implement event publishing/subscription and update keyboard handlers. Updated documentation (`testGameplay.md`, `Gameplay.md`, `Build.md`) to reflect new sync status and controls.

## Interaction 25: Refactor GameScreen & Resolve Build Errors (Current Date Placeholder)
**User Input:** Build failing with 5 errors in `GameScreen.tsx` after previous refactoring attempts. Need to integrate `useGameLogic` properly.
**VibeStorm Response:** Analyzed build errors (unused React import in `App.tsx`, missing `GameRendererRef`, incorrect `useGameInitialization` call, incorrect `ActionButtons` props, incorrect `GameRenderer` props). Refactored `GameScreen.tsx`:
    1. Removed local state management (`gameState`, `playerHp`, `playerScores`, etc.) and associated effects/handlers (`handleFire`, `handlePlayerHit`, etc.).
    2. Imported and called `useGameLogic` hook, passing necessary props (`settings`, `mode`, `ndk`, `matchId`, etc.).
    3. Updated child components (`GameRenderer`, `PlayerHUD`, `ActionButtons`) to receive correct props from `useGameLogic` and `settings`.
    4. Fixed import errors (e.g., `PlayerHUD` named import).
    5. Removed unused variables/imports resulting from refactor.
    6. Verified build success after refactoring.
**Decisions:** `GameScreen.tsx` fully refactored to delegate state management and core logic to `useGameLogic`. Build errors resolved.
**Steps Explained:** Detailed the process of removing local state, integrating `useGameLogic`, correcting prop passing to children, fixing imports, and cleaning up unused code in `GameScreen.tsx`. Confirmed build success.

## Interaction 26: SLINGGER Planet Mechanics Refinement & PROJECTILE_MASS Fix (Current Date Placeholder)
**User Input:** Series of refinements for SLINGGER planet behavior and projectile physics consistency.
**VibeStorm Response:** Iteratively updated SLINGGER planet mechanics and projectile mass handling:
    1.  **SLINGGER Planet Core Concept Evolution:**
        *   Initial: Separate repulsive inner core (`SLINGGER_CORE_RADIUS_FACTOR`).
        *   Intermediate: Projectiles pass through SLINGGER body, core repels.
        *   **Final:** SLINGGER's visible body *is* the core. Contact with the surface destroys the projectile. Repulsive force is active *inside* this visible body.
    2.  **Settings Changes (`gameSettings.ts`):**
        *   `SLINGGER_CORE_RADIUS_FACTOR` removed from interface and configurations.
        *   SLINGGER repulsion now solely governed by `SLINGGER_REPULSION_CONSTANT` and `SLINGGER_ATTRACTION_FACTOR` (for external gravity).
    3.  **Physics Updates (`useMatterPhysics.ts`):
        *   `handleCollisions`: Reverted to ensure projectiles are destroyed upon collision with `slingger-planet` bodies.
        *   `updateProjectilesAndApplyGravity`: Repulsion logic confirmed to be active when a projectile is *inside* the SLINGGER's main radius. `SLINGGER_CORE_RADIUS_FACTOR` removed from destructuring.
    4.  **Visual Updates (`GameRenderer.tsx`):
        *   An "equilibrium ring" is drawn around SLINGGER planets. This visualizes the theoretical distance where the SLINGGER's external gravitational pull balances its internal repulsive force. Given that the surface is destructive, this ring serves as an indicator of the high-force zone near the planet.
    5.  **`PROJECTILE_MASS` Fix (`useMatterPhysics.ts`):
        *   `fireProjectile`: Projectile `density` is now correctly calculated using `PROJECTILE_MASS` and `STANDARD_PROJECTILE_RADIUS` from settings, ensuring the `PROJECTILE_MASS` setting has the intended effect on physics.
        *   `updateProjectilesAndApplyGravity`: `PROJECTILE_MASS` (the setting) removed from destructuring, as `projectileBody.mass` (Matter.js calculated mass) is used and now correctly reflects the setting.
**Decisions:** SLINGGER planets are now destructive on surface contact, with repulsion acting internally. `SLINGGER_CORE_RADIUS_FACTOR` is removed. A visual equilibrium ring is added. `PROJECTILE_MASS` setting now correctly influences projectile physics. Updated relevant documentation.
**Steps Explained:** Detailed changes to `gameSettings.ts` (removal of `SLINGGER_CORE_RADIUS_FACTOR`), `useGameInitialization.ts` (removal of `coreRadius` from SLINGGER plugin data), `useMatterPhysics.ts` (collision handling reverted, repulsion logic confirmed, `PROJECTILE_MASS` usage fixed), and `GameRenderer.tsx` (addition of equilibrium ring).

## Interaction 27: Practice Mode Turn & Firing Logic Fix (Current Date Placeholder)
**User Input:** Practice mode was waiting for an opponent to fire, instead of allowing the single player to control both ships sequentially.
**VibeStorm Response:** 
    1.  Identified the root cause: The `isLocalPlayerProjectileActive` flag in `useGameActions.ts` was a single boolean. When P0 fired, it was set to true. After the turn switched to P1 (before P0's projectile resolved), P1 was blocked from firing because the flag was still true.
    2.  Refactored `isLocalPlayerProjectileActive` in `useGameActions.ts` to `isProjectileActive: [boolean, boolean]`, an array tracking active projectiles for each player (P0 and P1) independently.
    3.  Updated `handleFire` in `useGameActions.ts` to check and set `isProjectileActive[firingPlayerIndex]`.
    4.  Renamed `setLocalPlayerProjectileActive` to `setProjectileActiveState(playerIndex: 0 | 1, active: boolean)` and updated it to modify the correct index in the `isProjectileActive` array.
    5.  Updated `resetForNewRound` in `useGameActions.ts` to reset both flags in `isProjectileActive` to `false`.
    6.  In `useGameLoop.ts` (`handleProjectileResolved` callback):
        *   Modified logic to call `gameActionsRef.current.setProjectileActiveState(firedByPlayerIndex, false)`. For multiplayer, this is conditional on `firedByPlayerIndex === myPlayerIndex`. For practice/custom, it's called directly for `firedByPlayerIndex`.
    7.  In `useGameLoop.ts` (`handleRoundCompletion` callback):
        *   Removed a redundant call to `setLocalPlayerProjectileActive(false)` as `resetForNewRound` (called shortly after) now correctly handles resetting both projectile active states.
**Decisions:** Practice mode now correctly allows the user to control both ships, taking turns. Each ship's ability to fire is independent of the other's projectile state due to the new `isProjectileActive: [boolean, boolean]` state.
**Steps Explained:** Detailed the diagnosis of the single boolean flag issue. Explained the refactoring of projectile active state to an array in `useGameActions.ts` and the corresponding updates in `useGameLoop.ts` to correctly manage this new state per player, resolving the practice mode blockage.

## Interaction 28: SLINGGER Placement, Camera/Viewport, and Asset Path Corrections ({{CURRENT_DATE_TIME}})
**User Input:** Series of requests to refine SLINGGER planet placement (diagonal, outside inner border, avoid ship Y-axis), adjust camera to be centered on the main game view but zoom out dynamically for projectiles with padding, and correct image asset paths.
**VibeStorm Response:** Iteratively updated SLINGGER placement and camera/viewport logic:
    1.  **SLINGGER Planet Placement (`useGameInitialization.ts`):**
        *   Corrected logic for selecting the second SLINGGER's corner to ensure true diagonal placement (`chosenCorner = 3 - usedCorner`).
        *   Revised SLINGGER spawn range calculations to ensure the planet's body is correctly outside the `gameView` boundaries, considering `SLINGGER_BORDER_PADDING` and an `extraPadding` factor.
        *   Added a check to prevent SLINGGERs from being placed too close to the Y-axis of either ship (`Y_AXIS_TOLERANCE`).
    2.  **Camera/Viewport (`useDynamicViewport.ts`):**
        *   Modified `updateTargetViewport` to always center on the main game area (defined by `gameViewWidthFactor`, `gameViewHeightFactor`).
        *   Implemented logic for the camera to dynamically zoom out (expand `requiredWidth`/`requiredHeight`) to encompass active projectiles while maintaining the fixed center.
        *   `VIEWPORT_PADDING` (for when projectiles expand view) was increased, finally settling at `200` (user direct edit).
        *   Removed `MAX_ZOOM_FACTOR` as its functionality is now implicitly handled by ensuring the view is at least the size of the fixed game area.
    3.  **Asset Path Correction (`GameRenderer.tsx`):**
        *   Updated image loading paths to `/icons/...` from `/images/...` after user provided correct directory structure (`public/icons/`).
        *   Ensured drawing functions for background and ships are only called if the respective images have loaded.
    4.  **Documentation (`layout.md`):**
        *   Updated to clarify that visual assets are located in `public/icons/`.
**Decisions:** SLINGGER planet placement refined for accuracy and game view constraints. Camera behavior updated to a centered, dynamic zoom model with adjustable padding. Asset paths corrected for proper loading. `layout.md` updated.
**Steps Explained:** Detailed changes to `useGameInitialization.ts` (SLINGGER positioning logic), `useDynamicViewport.ts` (camera centering, dynamic zoom bounds, padding), `GameRenderer.tsx` (image paths, conditional drawing), and `layout.md` (asset location clarification).

## Sprint X+1: Gameplay Area Definition, Camera & Planet Placement Refinements (YYYY-MM-DD)

This sprint focused on aligning the visual gameplay area with logical definitions, refining camera behavior for better projectile tracking, and adjusting planet placement rules.

### Slingger Planet Placement & Game View Alignment
- **Initial Problem:** Slingger planets, intended for corners, were either not appearing correctly or their placement felt inconsistent with the visible "golden inner border."
- **Diagnosis & Solution:**
    1.  **Logical vs. Visual Game View:** Discovered that the `drawInnerBorder` function in `GameRenderer.tsx` was drawing a border much larger than the logical `gameView` (defined by `GAME_VIEW_WIDTH_FACTOR` & `GAME_VIEW_HEIGHT_FACTOR`) used for placements and camera logic.
        *   **Fix:** Modified `drawInnerBorder` to use these factors, ensuring the visible golden border accurately represents the intended gameplay area. This was crucial for visual consistency.
    2.  **Slingger Placement Iteration:**
        *   **Goal:** Place Slinggers at the corners of the (now correctly defined) `gameView`, fully outside its boundary, and maintaining a diagonal opposition.
        *   Attempt 1: Placing Slingger *centers* directly on `gameView` corners. This resulted in planets being half-inside, half-outside.
        *   Attempt 2 (Final): Adjusted placement in `useGameInitialization.ts` to offset Slingger centers by their radius from the `gameView` corners. This positions their *edges* as touching the corners, ensuring they are fully outside.
            *   First Slinger: Edge touches Bottom-Left corner of `gameView`.
            *   Second Slinger: Edge touches Top-Right corner of `gameView`.
- **Outcome:** Slingger planets are now consistently placed just outside the visible and logical main gameplay area, at diagonally opposite corners, fulfilling the design intent.

### Camera (`useDynamicViewport.ts`) Adjustments
- **Initial Zoom & Lerp Effect:**
    *   **Problem:** Camera felt "slightly more zoomed in" at the start of a round; initial attempt to remove all lerping made the camera feel "laggy."
    *   **Solution:** Implemented a conditional lerp. The camera snaps instantly to the `fixedGameView` when no projectiles are active. When projectiles are active and cause the view to expand/contract, `ZOOM_LERP_FACTOR` is used for smooth transitions. (A linter issue necessitated defining `ZOOM_LERP_FACTOR` within the hook itself).
- **Projectile Visibility & Tracking:**
    *   **Problem:** Projectiles were sometimes going out of view before the camera could react and zoom out.
    *   **Solution:**
        *   Increased `VIEWPORT_PADDING` from `200` to `400` to give the camera a larger buffer.
        *   Decreased the `updateTargetViewport` interval from `100ms` to `50ms` for faster calculation of the camera's target view.
- **Maximum Zoom Extent:**
    *   **Problem:** User reported camera not displaying further than the `VIRTUAL_WIDTH`.
    *   **Investigation:** `MAX_VIEW_FACTOR` was `1.5`, which should allow zooming beyond `VIRTUAL_WIDTH`.
    *   **Test:** Temporarily increased `MAX_VIEW_FACTOR` from `1.5` to `3.0` to definitively test if the camera *can* zoom out much further if projectile positions require it. This helps confirm if the previous limit was too restrictive or if projectiles weren't going far enough to trigger larger zooms.

### Regular Planet Placement Tiering
- **New Requirement:** Add more placement variety for regular (non-slingger) planets when many are configured.
- **Solution (`useGameInitialization.ts`):**
    *   The first three regular planets continue to be placed within the more restricted, centrally-biased `planetSpawnArea`.
    *   Any subsequent regular planets (4th, 5th, etc., if `NUM_PLANETS > 3`) can now be placed anywhere within the entire `VIRTUAL_WIDTH` and `VIRTUAL_HEIGHT` of the map.
    *   All placements still respect existing collision/overlap rules (minimum distance from other planets and ships).
- **Outcome:** Allows for more dispersed and potentially challenging level layouts when using a higher number of regular planets. 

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

## Sprint X+2: Gameplay Area Definition, Camera & Planet Placement Refinements (YYYY-MM-DD)

This sprint focused on aligning the visual gameplay area with logical definitions, refining camera behavior for better projectile tracking, and adjusting planet placement rules.

### Slingger Planet Placement & Game View Alignment
- **Initial Problem:** Slingger planets, intended for corners, were either not appearing correctly or their placement felt inconsistent with the visible "golden inner border."
- **Diagnosis & Solution:**
    1.  **Logical vs. Visual Game View:** Discovered that the `drawInnerBorder` function in `GameRenderer.tsx` was drawing a border much larger than the logical `gameView` (defined by `GAME_VIEW_WIDTH_FACTOR` & `GAME_VIEW_HEIGHT_FACTOR`) used for placements and camera logic.
        *   **Fix:** Modified `drawInnerBorder` to use these factors, ensuring the visible golden border accurately represents the intended gameplay area. This was crucial for visual consistency.
    2.  **Slingger Placement Iteration:**
        *   **Goal:** Place Slinggers at the corners of the (now correctly defined) `gameView`, fully outside its boundary, and maintaining a diagonal opposition.
        *   Attempt 1: Placing Slingger *centers* directly on `gameView` corners. This resulted in planets being half-inside, half-outside.
        *   Attempt 2 (Final): Adjusted placement in `useGameInitialization.ts` to offset Slingger centers by their radius from the `gameView` corners. This positions their *edges* as touching the corners, ensuring they are fully outside.
            *   First Slinger: Edge touches Bottom-Left corner of `gameView`.
            *   Second Slinger: Edge touches Top-Right corner of `gameView`.
- **Outcome:** Slingger planets are now consistently placed just outside the visible and logical main gameplay area, at diagonally opposite corners, fulfilling the design intent.

### Camera (`useDynamicViewport.ts`) Adjustments
- **Initial Zoom & Lerp Effect:**
    *   **Problem:** Camera felt "slightly more zoomed in" at the start of a round; initial attempt to remove all lerping made the camera feel "laggy."
    *   **Solution:** Implemented a conditional lerp. The camera snaps instantly to the `fixedGameView` when no projectiles are active. When projectiles are active and cause the view to expand/contract, `ZOOM_LERP_FACTOR` is used for smooth transitions. (A linter issue necessitated defining `ZOOM_LERP_FACTOR` within the hook itself).
- **Projectile Visibility & Tracking:**
    *   **Problem:** Projectiles were sometimes going out of view before the camera could react and zoom out.
    *   **Solution:**
        *   Increased `VIEWPORT_PADDING` from `200` to `400` to give the camera a larger buffer.
        *   Decreased the `updateTargetViewport` interval from `100ms` to `50ms` for faster calculation of the camera's target view.
- **Maximum Zoom Extent:**
    *   **Problem:** User reported camera not displaying further than the `VIRTUAL_WIDTH`.
    *   **Investigation:** `MAX_VIEW_FACTOR` was `1.5`, which should allow zooming beyond `VIRTUAL_WIDTH`.
    *   **Test:** Temporarily increased `MAX_VIEW_FACTOR` from `1.5` to `3.0` to definitively test if the camera *can* zoom out much further if projectile positions require it. This helps confirm if the previous limit was too restrictive or if projectiles weren't going far enough to trigger larger zooms.

### Regular Planet Placement Tiering
- **New Requirement:** Add more placement variety for regular (non-slingger) planets when many are configured.
- **Solution (`useGameInitialization.ts`):**
    *   The first three regular planets continue to be placed within the more restricted, centrally-biased `planetSpawnArea`.
    *   Any subsequent regular planets (4th, 5th, etc., if `NUM_PLANETS > 3`) can now be placed anywhere within the entire `VIRTUAL_WIDTH` and `VIRTUAL_HEIGHT` of the map.
    *   All placements still respect existing collision/overlap rules (minimum distance from other planets and ships).
- **Outcome:** Allows for more dispersed and potentially challenging level layouts when using a higher number of regular planets. 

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

## Technical Refinements (May 14, 2024, 4:33 PM)

### Visual and Collision Enhancement
- **Problem:** Players reported a visual inconsistency where projectiles appeared to collide with planets before they visually touched the planet surface.
- **Solution:** Modified the planet rendering in `GameRenderer.tsx` to make planets display 2px larger than their actual physics hitboxes.
  - Created separate variables for `physicsRadius` (used for game logic/collision) and `visualRadius` (used for drawing)
  - Set visual radius = physics radius + 2px
  - Updated all drawing operations to use the visual radius
  - Maintained all physics calculations with the original physics radius
- **Outcome:** This visual adjustment creates a more intuitive gameplay experience by aligning the visual representation with the actual collision boundaries, without changing the underlying physics.

### GitHub Pages Deployment
- **Problem:** Assets (images, icons) weren't loading correctly when deployed to GitHub Pages, resulting in a white screen.
- **Solution:** 
  - Created a utility function in `utils/assetPath.ts` that detects if the app is running on GitHub Pages and adds the correct base path to all asset references
  - Updated all components to use this utility function for asset paths
  - Updated path references in manifest.json and index.html
- **Outcome:** The application now correctly loads all assets when deployed to GitHub Pages with the `/ZapSlingers/` base path.

## Interaction - Width Debugging (YYYY-MM-DD)
User reported black bars on the sides of the game, indicating a width issue. Requested several files to investigate potential causes:
- `src/components/game/GameRenderer.tsx`: To verify canvas size setup and Matter.js rendering.
- `src/index.css`: To check CSS styles affecting the canvas container.
- `src/App.tsx`: To verify the DOM hierarchy (as parent of `GameScreen.tsx`).
- `src/hooks/useGameInitialization.ts`: To check `gameViewWidthFactor`, `gameViewHeightFactor`, and virtual world dimensions.
- `src/config/gameSettings.ts`: To verify the initial game view dimensions.
- `src/components/ui_overlays/PlayerHUD.tsx`: To check if UI overlays affect perceived game area width.
- `src/components/ui_overlays/AimingInterface.tsx`: To check if UI overlays affect perceived game area width.
- `src/components/ui_overlays/ActionButtons.tsx`: To check if UI overlays affect perceived game area width.
- Screenshot of browser developer tools (Elements tab) for canvas dimensions (informed user this cannot be provided by the assistant).

Provided the content of the requested files.

**Update (YYYY-MM-DD):** Changed virtual world dimensions in `src/config/gameSettings.ts` from 3600x1800 (2:1) to 3200x1800 (16:9) to better match common screen aspect ratios. **Note:** This change alone did not resolve the observed pillarboxing (black bars on sides), suggesting the root cause is likely related to the canvas element's own styling or its parent container's dimensions, preventing it from occupying the full screen width. Further investigation into `GameRenderer.tsx` (canvas element styling) and `App.tsx` (container styling) is indicated.

## Gameplay Area Definition, Camera & Planet Placement Refinements (YYYY-MM-DD)

This sprint focused on aligning the visual gameplay area with logical definitions, refining camera behavior for better projectile tracking, and adjusting planet placement rules.

### Slingger Planet Placement & Game View Alignment
- **Initial Problem:** Slingger planets, intended for corners, were either not appearing correctly or their placement felt inconsistent with the visible "golden inner border."
- **Diagnosis & Solution:**
    1.  **Logical vs. Visual Game View:** Discovered that the `drawInnerBorder` function in `GameRenderer.tsx` was drawing a border much larger than the logical `gameView` (defined by `GAME_VIEW_WIDTH_FACTOR` & `GAME_VIEW_HEIGHT_FACTOR`) used for placements and camera logic.
        *   **Fix:** Modified `drawInnerBorder` to use these factors, ensuring the visible golden border accurately represents the intended gameplay area. This was crucial for visual consistency.
    2.  **Slingger Placement Iteration:**
        *   **Goal:** Place Slinggers at the corners of the (now correctly defined) `gameView`, fully outside its boundary, and maintaining a diagonal opposition.
        *   Attempt 1: Placing Slingger *centers* directly on `gameView` corners. This resulted in planets being half-inside, half-outside.
        *   Attempt 2 (Final): Adjusted placement in `useGameInitialization.ts` to offset Slingger centers by their radius from the `gameView` corners. This positions their *edges* as touching the corners, ensuring they are fully outside.
            *   First Slinger: Edge touches Bottom-Left corner of `gameView`.
            *   Second Slinger: Edge touches Top-Right corner of `gameView`.
- **Outcome:** Slingger planets are now consistently placed just outside the visible and logical main gameplay area, at diagonally opposite corners, fulfilling the design intent.

### Camera (`useDynamicViewport.ts`) Adjustments
- **Initial Zoom & Lerp Effect:**
    *   **Problem:** Camera felt "slightly more zoomed in" at the start of a round; initial attempt to remove all lerping made the camera feel "laggy."
    *   **Solution:** Implemented a conditional lerp. The camera snaps instantly to the `fixedGameView` when no projectiles are active. When projectiles are active and cause the view to expand/contract, `ZOOM_LERP_FACTOR` is used for smooth transitions. (A linter issue necessitated defining `ZOOM_LERP_FACTOR` within the hook itself).
- **Projectile Visibility & Tracking:**
    *   **Problem:** Projectiles were sometimes going out of view before the camera could react and zoom out.
    *   **Solution:**
        *   Increased `VIEWPORT_PADDING` from `200` to `400` to give the camera a larger buffer.
        *   Decreased the `updateTargetViewport` interval from `100ms` to `50ms` for faster calculation of the camera's target view.
- **Maximum Zoom Extent:**
    *   **Problem:** User reported camera not displaying further than the `VIRTUAL_WIDTH`.
    *   **Investigation:** `MAX_VIEW_FACTOR` was `1.5`, which should allow zooming beyond `VIRTUAL_WIDTH`.
    *   **Test:** Temporarily increased `MAX_VIEW_FACTOR` from `1.5` to `3.0` to definitively test if the camera *can* zoom out much further if projectile positions require it. This helps confirm if the previous limit was too restrictive or if projectiles weren't going far enough to trigger larger zooms.

### Regular Planet Placement Tiering
- **New Requirement:** Add more placement variety for regular (non-slingger) planets when many are configured.
- **Solution (`useGameInitialization.ts`):**
    *   The first three regular planets continue to be placed within the more restricted, centrally-biased `planetSpawnArea`.
    *   Any subsequent regular planets (4th, 5th, etc., if `NUM_PLANETS > 3`) can now be placed anywhere within the entire `VIRTUAL_WIDTH` and `VIRTUAL_HEIGHT` of the map.
    *   All placements still respect existing collision/overlap rules (minimum distance from other planets and ships).
- **Outcome:** Allows for more dispersed and potentially challenging level layouts when using a higher number of regular planets. 

## Deployment Preparation (GitHub Pages)

- Updated `vite.config.ts` to set the `base` path to `/ZapSlingers/` for correct asset loading on GitHub Pages.
- Verified PWA setup using `vite-plugin-pwa`, ensuring manifest and service worker are configured.
- Checked image paths and manifest links for compatibility with GitHub Pages deployment.
- Awaiting clarification on "inner boundary box" uncommenting in game settings.

## To-Do & Next Focus Areas (Post-Deployment Setup - May 15, 2024)

With the GitHub Pages deployment pipeline established, the following areas are key for the next phase of development:

1.  **Deployment Verification & Testing:**
    *   Perform a full deployment to `https://zapabug.github.io/ZapSlingers/`.
    *   Thoroughly test all existing features on the live deployment, including:
        *   Single-player/practice mode.
        *   Multiplayer game flow (challenges, game start, basic fire sync).
        *   PWA functionality (installation, offline behavior if applicable).
        *   Asset loading and visual presentation.

2.  **Core Gameplay Feature Implementation (Advancing LLD Goals):**
    *   **Zapslingers Rules Engine (`useGameLogic.ts` & related components):**
        *   Implement HP system and ability costs.
        *   Develop logic for ability effects (Splitter, Magnetar, Gyro).
        *   Refine turn management and scoring.
        *   Design and implement Sudden Death conditions.
    *   **Visual Polish & Asset Integration:**
        *   Continue integrating game-specific sprites for ships, projectiles, and other UI elements to align with the Steampunk theme.
        *   Monitor rendering of large planets for quality; ensure source images are sufficiently large or explore alternative rendering/scaling techniques if pixelation is an issue for max radius planets.

3.  **Multiplayer Refinement:**
    *   **Robust State Synchronization:** Move beyond basic fire sync (`kind:30079`) to ensure comprehensive and reliable synchronization of game state (e.g., precise collision results, score updates, ability usage, turn changes) over Nostr.
    *   Test multiplayer interactions extensively on the deployed version.

4.  **Addressing Open/Deferred Items:**
    *   **"Inner Boundary Box":** Clarify the status of the "inner boundary box" setting mentioned previously. Determine if it's still a required feature, if it's implemented under a different name, or if it can be formally deferred/closed.
    *   **Slinger Placement & Behavior:** Continue to monitor Slinger placement and the effectiveness of their repulsive force. Fine-tune `SLINGGER_CORNER_OFFSET_X/Y` and repulsion constants in `gameSettings.ts` as needed based on gameplay testing.

5.  **Documentation & Housekeeping:**
    *   Maintain updates to `Build.md`, and `Planning.md` as features are implemented and decisions are made.
    *   Regularly review and address any new linter warnings or code cleanup opportunities.

## Interaction - Gameplay Model Clarification & Lobby Bug (YYYY-MM-DD - Fill in current date)
User Input: Clarification that the intended gameplay is simultaneous turn-based (WEGO model: both players plan, then both actions resolve simultaneously). Also reiterated that the immediate blocker is the challenger not transitioning to `GameScreen` after the opponent accepts a challenge in the lobby. Stated focus on NIP-07 for now to simplify debugging.
VibeStorm Questions: (Implicit) How does this affect `useGameLoop.ts` (formerly `useGameLogic.ts`) and the current debugging strategy?
VibeStorm Response: Acknowledged the significant impact of the WEGO model clarification, as `useGameLoop.ts` (formerly `useGameLogic.ts`) is currently structured for IGO (I Go, You Go). Confirmed that the Lobby-to-Game transition bug for the Challenger is the top priority and is independent of the in-game turn model.
Decisions:
1.  **Prioritize Lobby-to-Game Transition Fix:** Focus all efforts on debugging why the Challenger (User 1) does not proceed to `GameScreen` when User 2 accepts the challenge. Primary suspect is a breakdown in User 1 receiving or processing User 2's acceptance DM.
2.  **Update `testGameplay.md`:** Reflect the WEGO intention for future gameplay, clearly state the current Lobby transition bug as the primary test focus, and note the temporary NIP-07 only debugging approach. (Completed).
3.  **Defer `useGameLoop.ts` (formerly `useGameLogic.ts`) Refactor:** The major refactor of `useGameLoop.ts` to support simultaneous turns (WEGO) will be addressed *after* the lobby transition bug is resolved.
4.  **NIP-07 Focus:** Continue debugging with NIP-07 extensions to rule out NIP-46 complexities until the core DM flow is stable.
Steps Explained: Outlined the implications of a WEGO model on game state phases (Planning, Commit, Resolution, Outcome) and the Nostr event flow required (e.g., `submitAction` events from both players before resolution). Emphasized that the current `useGameLoop.ts` (formerly `useGameLogic.ts`) structure is incompatible with WEGO. Updated `testGameplay.md` accordingly. The immediate next actions are intensive debugging of the challenger's DM reception and processing flow in `ChallengeHandler.tsx` and `App.tsx`.

## Interaction - Gameplay Model Evolution: IGO First, WEGO for Tournament/Later (YYYY-MM-DD - Fill in current date)
User Input: Suggestion that an IGO (I Go, You Go) implementation might be a more practical first step for multiplayer, with WEGO (simultaneous turns) being a goal for a potential "Tournament Mode" or a later enhancement.
VibeStorm Questions: (Implicit) How does this modify the roadmap for `useGameLoop.ts` (formerly `useGameLogic.ts`) development post-DM fix?
VibeStorm Response: Acknowledged this as a pragmatic approach. This means that after fixing the lobby DM flow, the next step for `useGameLoop.ts` (formerly `useGameLogic.ts`) could be to first create a robust and well-synchronized IGO (turn-by-turn) model for general multiplayer. The more complex WEGO implementation could then follow.
Decisions:
1.  **Lobby DM Fix Remains Top Priority:** No change to the immediate focus on resolving the challenger transition bug using NIP-07.
2.  **Gameplay Model Phasing:** The development of multiplayer in `useGameLoop.ts` (formerly `useGameLogic.ts`) may be phased:
    *   **Phase 1 (Post-DM Fix):** Implement or solidify a robust IGO (turn-by-turn) model. This would involve ensuring clear turn transitions, reliable state synchronization for each player's actions, and consistent game state updates (scores, HP) based on those actions.
    *   **Phase 2 (Later):** Develop the WEGO (simultaneous turn) model. This could be targeted for a specific "Tournament Mode" or as a general enhancement, and would involve the more complex logic of both players submitting actions before a combined resolution phase.
3.  **Documentation Update:** All relevant documents (`LLM_Context_ZapSlingers.md`, `Gameplay.md`, `Build.md`, `Planning.md`) will be updated to reflect this nuanced, phased approach to gameplay model implementation.
Steps Explained: Clarified that the immediate debugging of DM flow is unchanged. Outlined how `useGameLoop.ts` (formerly `useGameLogic.ts`) might first be evolved to perfect an IGO model before a full WEGO refactor. This allows for incremental progress on multiplayer functionality. Updated all key documentation files to capture this refined strategy.

## Interaction - Future: Spectator Mode and Interaction (2025-05-31 01:17 AM)
**User Input:** The `ACTIVE_MATCH_ID_KEY` (representing the `matchId`) should eventually be published as a Nostr event. This is to support future spectator interaction, where viewers could zap sats to influence gameplay (e.g., affect planets, grant used abilities, add new obstacles/planets) in specific game modes.
**VibeStorm Considerations:** This introduces exciting possibilities for dynamic, viewer-influenced gameplay, aligning with the "chaotic fun" aspect sometimes discussed for Zapslingers. It would require a new Nostr event kind for announcing match IDs and a system for receiving and processing zaps tied to these matches and specific game elements.
**Decisions:**
1.  **Future Goal - Public Match ID:** Logged as a future enhancement the concept of publishing the `matchId` via a public Nostr event to enable game discovery by spectators.
2.  **Future Goal - Spectator Zap Interactions:** Logged the idea of allowing spectators to influence games through Nostr zaps. Examples include:
    *   Altering planet properties (e.g., temporary gravity changes).
    *   Adding new, temporary game elements (e.g., small asteroids).
    *   Allowing a player to re-use an already expended ability.
    *   Minor HP adjustments (with strict rules).
3.  **Design Considerations:** Noted that such features would need careful design to balance fun/chaos with fairness, likely tied to specific game modes and with clear rules/limits.
**Steps Explained:** Documented the user's vision for future spectator features, emphasizing the role of a public `matchId` and Nostr zaps. Highlighted the need for future design work on the mechanics and balance of these interactions.

## Interaction Log (YYYY-MM-DD)

## Interaction - NDK Subscription Failure & Loop Investigation (2024-05-22)
**User Input:** Reports of "P0 continuously firing straight ahead" loop on P1's screen. Also, P1 not receiving "SHOT_RESOLVED" events, leading to investigation of NIP-46 signing. Introduction of `baseFilterForOpponent` for NDK subscriptions in `useGameLoop.ts` (formerly `useGameLogic.ts`). User correction: Loop is NOT resolved.
**VibeStorm Analysis & Debugging Steps:**
*   **P1 Event Reception (Top Priority):**
    *   Shifted from `useSubscribe` hook to a direct `ndk.subscribe(...).on('event', ...)` call within `useGameLoop.ts` (formerly `useGameLogic.ts`) for opponent events, processing events directly in the callback to eliminate the `allGameEventsRaw` state and its associated re-render issues.
    *   Added a `useMemo` definition for `baseFilterForOpponent` in `useGameLoop.ts` (formerly `useGameLogic.ts`) to create a stable filter for the NDK subscription to opponent events. Added this filter to the dependency array of the NDK subscription `useEffect`.
    *   The `Uncaught ReferenceError: baseFilterForOpponent is not defined` was fixed by correctly defining it and adding it to the NDK subscription `useEffect`'s dependency array.
    *   Temporarily disabled signing and publishing of "SHOT_RESOLVED" events to reduce console noise from NIP-46 timeouts and isolate the "FIRE" event reception issue.
*   **Continuous Firing Loop (P0 on P1's screen - Secondary Priority, Still Present):**
    *   **Hypothesis:** The loop where P0 appeared to continuously fire was traced to the NDK subscription `useEffect` in `useGameLoop.ts` (formerly `useGameLogic.ts`) re-subscribing and re-processing P0's initial "FIRE" event. This was *thought* to be due to `currentPlayerIndex` being a dependency of `handleProjectileResolved`, which was a dependency for `useMatterPhysics` (providing `physicsHandles`), and `physicsHandles` being a dependency of the NDK subscription `useEffect`.
    *   **Previous Attempts (Did not fully resolve loop):** Removed `currentPlayerIndex` from `handleProjectileResolved`'s dependencies. Wrapped `onPlayerHit` and `onProjectileResolved` callbacks (passed to `useMatterPhysics`) in `useRef` within `useGameLoop.ts` (formerly `useGameLogic.ts`) to ensure stable references for `physicsHandles`.
**Decisions & Current Status (End of Day May 22, ~8:30 PM UTC):**
*   The direct NDK subscription with `on('event')` processing is in place for P1.
*   **CRITICAL BLOCKER (Top Priority):** P1 is still **NOT receiving game events** (Kind 30080 "FIRE" or Kind 30081 "SHOT_RESOLVED") from P0 in `useGameLoop.ts` (formerly `useGameLogic.ts`)'s `on('event')` callback, despite these events being visible on relays and P1 having active relay connections. The `baseFilterForOpponent` is correctly defined and used.
*   **PERSISTENT BUG (Secondary Priority):** The "P0 continuously firing straight ahead" loop on P1's screen **remains unresolved**. This will be tackled *after* P1 can reliably receive events.
**Next Steps:**
1.  **Resolve P1 Event Reception:** Deep dive into why P1's direct NDK subscription in `useGameLoop.ts` (formerly `useGameLogic.ts`) isn't receiving events from P0. Verify event content and tags on P0's publish against P1's filter. Investigate NDK core behavior on P1 if necessary.
2.  **Resolve Continuous Firing Loop:** Once P1 receives events, re-investigate and fix the continuous firing loop on P1's screen.

## Interaction - NDK Subscription & Loop Debugging (2024-05-22)
**User Input (Initial):** P1 not receiving events. P0 continuous firing loop. `baseFilterForOpponent` ref error.
**User Input (Correction ~21:00 UTC):** P1 *does* receive the initial "FIRE" event from P0. The primary problem is a loop occurring on P1 *after* this, where P0's ship on P1's screen continuously fires. A tracer (possibly active, distinct from historical) is suspected to be involved in a re-render loop. Additionally, when P1 shoots, P0 misinterprets it as P0's own shot. Historical tracers are working correctly.

**VibeStorm Analysis & Debugging Steps (Evolving based on user feedback):**
*   **Initial Event Reception on P1 Confirmed:** The direct NDK subscription (`ndk.subscribe(...).on('event', ...)`) in `useGameLoop.ts` (formerly `useGameLogic.ts`) is successfully delivering the *first* "FIRE" event from P0 to P1.
*   **`baseFilterForOpponent`:** Fixed `Uncaught ReferenceError` by defining it with `useMemo` and adding to `useEffect` dependency array.
*   **"SHOT_RESOLVED" Event Signing:** Temporarily disabled to reduce noise.

*   **CRITICAL BUG 1 (Loop on P1 - Top Priority): P0's ship on P1's screen continuously fires after P1 processes P0's initial "FIRE" event.**
    *   **Hypothesis:** A re-rendering tracer (possibly active projectile tracer) is involved in a loop within `useGameLoop.ts` (formerly `useGameLogic.ts`) or `GameRenderer.tsx` after event processing.
    *   **Previous Attempts (Did not fully resolve this specific loop):** Stabilizing `onPlayerHit`/`onProjectileResolved` callbacks with `useRef`; removing `currentPlayerIndex` from `handleProjectileResolved` dependencies.
    *   **Next Steps for Debugging Loop:**
        1.  Inspect `useEffect` for NDK subscription in `useGameLoop.ts` (formerly `useGameLogic.ts`): Could re-renders/re-subscriptions (even after initial event) re-process the event or interact badly with unstable rendering-related dependencies (e.g., tracer update functions)?
        2.  Examine `useShotTracers.ts`: How are its state/handlers (especially for active tracers) used/updated by `useGameLoop.ts` (formerly `useGameLogic.ts`) and `GameRenderer.tsx`? Look for unstable callbacks or state updates triggering re-renders leading to the loop.
        3.  Trace P1's processing of P0's "FIRE" event: projectile creation, tracer initiation, and subsequent state changes that might feed back into a loop.

*   **CRITICAL BUG 2 (P0 Misinterprets P1 Event - Secondary Priority): When P1 fires, P0 processes this event as if P0 itself fired the shot from P0's ship.**
    *   **Hypothesis:** Incorrect use of `senderPubkey` or player identifiers on P0 when processing incoming events.
    *   **Next Steps for Debugging Misinterpretation:**
        1.  On P0, log raw event data from P1 and how it's processed in `useGameLoop.ts` (formerly `useGameLogic.ts`). Check usage of `senderPubkey`.
        2.  Verify player index/pubkey mapping on P0 when processing P1's events.

**Decisions & Current Status (End of Day May 22, ~9:00 PM UTC):**
*   P1 **is receiving** the initial "FIRE" event from P0.
*   **CRITICAL BUG 1 (Top Priority):** The "P0 continuously firing" loop on P1's screen after processing P0's event is the primary focus. Suspect a tracer-related re-render loop.
*   **CRITICAL BUG 2 (Secondary Priority):** P0 misinterpreting P1's shots as its own.
*   Previous theories about P1 not receiving events at all are now incorrect.

**Next Steps (Order of Priority):**
1.  **Resolve P0 Continuous Firing Loop on P1:** Deep dive into the interaction between event processing in `useGameLoop.ts` (formerly `useGameLogic.ts`) (P1 side), `useShotTracers.ts` (active tracer), and `GameRenderer.tsx` to find the cause of the re-render loop.
2.  **Resolve P0 Misinterpreting P1's Shot:** Investigate event handling logic on P0's side in `useGameLoop.ts` (formerly `useGameLogic.ts`) to ensure correct attribution of shots.

## Interaction - Major Stability Fixes & Multiplayer Viability (2025-05-31 01:17 AM)
**User Input:** Reports that previous critical bugs (P0 continuous firing loop on P1, P0 misinterpreting P1 shots) appear resolved after a series of changes aimed at stabilizing `App.tsx` and its interaction with `GameScreen.tsx` and `useGameLoop.ts` (formerly `useGameLogic.ts`). The game now feels very responsive, "like a great WEGO already." Relays are no longer dropping connections due to excessive requests.
**VibeStorm Analysis & Actions Taken Over Several Iterations:**
*   **Prop Stability (`App.tsx` -> `GameScreen.tsx`):** Identified that the `onGameEnd` prop passed to `GameScreen` was not memoized. Wrapped `onGameEndedLogic` in `useCallback` within `App.tsx` and ensured `GameScreen` used this stable version. This was a key step in preventing `useGameLoop` (formerly `useGameLogic`) from re-initializing due to unstable prop identities.
*   **Resilient `GameScreen` Mounting (`App.tsx`):** Refactored the `renderContent` function in `App.tsx`. When `currentView` is `'game'`, the logic now prioritizes keeping `GameScreen` mounted if `currentUser` or `ndk` instance briefly become unavailable (showing a "Re-establishing connection..." message instead of unmounting). `GameScreen` is only unmounted and navigated away from if essential game setup data (`opponentPubkey`, `activeGameSeed`) is missing.
*   **Tracer Reset (`useGameLoop.ts` (formerly `useGameLogic.ts`)):** Ensured `shotTracerHandlerFunctions.resetTraces()` is called when `activeGameSeed` or `mode` changes, cleaning up historical traces for new game instances.
*   **Opponent Event ID Tracking (`useGameLoop.ts` (formerly `useGameLogic.ts`)):** Implemented tracking for processed opponent event IDs (`processedOpponentEventIdsRef`) to prevent duplicate processing of events if received multiple times (e.g., due to re-subscriptions during previous instability).
*   **Aim Correction for Opponent Shots (`useGameLoop.ts` (formerly `useGameLogic.ts`)):** When P1 processes P0's "FIRE" event, P1 now explicitly calls `physicsHandles.setShipAim(opponentIndex, content.aim.angle)` before firing the projectile in its local simulation, ensuring correct trajectory.
*   **Debounce `shotResolved` Event (`useGameLoop.ts` (formerly `useGameLogic.ts`)):** Added `shotResolvedSentForCurrentLocalShotRef` to prevent `handleProjectileResolved` from sending multiple `shotResolved` events for the same local shot if the physics engine emitted duplicate resolution signals.

**Decisions & Current Status:**
*   The series of fixes, particularly stabilizing `GameScreen` mounting and `onGameEnd` prop identity, has drastically improved multiplayer stability.
*   Previous critical bugs (looping, shot misattribution) seem resolved as a byproduct of this stability. Thorough verification is the next step.
*   The game is now in a state where focused testing of synchronization, UI controls, and then implementation of full Zapslingers rules can proceed.

**Next Steps (Reflected in `testGameplay.md`):**
1.  **Verify Multiplayer Sync Stability:** Confirm the resolution of old bugs and ensure consistent game actions.
2.  **Verify UI Controls:** Test PC and Mobile controls.
3.  **Assess Current Gameplay Feel:** Understand the current IGO/WEGO characteristics to inform further development.
4.  **Implement Full Zapslingers Rules:** Begin integrating HP, abilities, win conditions, etc.

## Interaction - Scoreboard UI Unification & Stability Update (May 23rd, 2024, 02:05 AM)
**User Input:** Request to update documentation following the successful unification of the scoreboard UI in multiplayer (`GameScreen.tsx`) to match the practice mode's top-center display, and to note overall stability improvements.
**VibeStorm Analysis & Actions Taken:**
*   **Scoreboard UI:** Confirmed that `GameScreen.tsx` now incorporates the top-center score/round display, removing this information from individual player HUDs, consistent with `PracticeScreen.tsx`.
*   **Stability:** Acknowledged the significant improvements in multiplayer stability due to cumulative fixes in `App.tsx` (prop memoization, resilient `GameScreen` mounting) and `useGameLoop.ts` (formerly `useGameLogic.ts`) (event handling, tracer resets, opponent event ID tracking, aim correction for opponent shots, debouncing `shotResolved`). These changes have mitigated previous issues like excessive NDK requests and component re-initializations.
*   **Critical Bug Status:** Noted that previously critical bugs (P0 continuous firing loop on P1, P0 misinterpreting P1 shots) are now considered potentially resolved or significantly improved due to the enhanced stability. Rigorous testing is required for full confirmation.

**Decisions & Current Status:**
*   Scoreboard UI in multiplayer is now consistent with practice mode.
*   Multiplayer stability is greatly enhanced, with previous critical bugs likely resolved.
*   The application is ready for focused testing on synchronization, UI controls, and then progressing to full Zapslingers rule implementation.

**Next Steps:**
1.  Thoroughly verify multiplayer synchronization stability and confirm the resolution of previous bugs.
2.  Test UI controls across PC and mobile.
3.  Assess the current gameplay model (IGO/WEGO characteristics) to guide further rules development.
4.  Proceed with implementing the complete Zapslingers game rules (HP, abilities, win conditions, etc.).

## Interaction - Aiming UX Refinements & Info Overlay (2025-05-24 13:32)
**User Input:** Requests to implement "click anywhere to aim" and hide all UI overlays (including joystick/power bar) when aiming is active. Also, a reversal on the Info Overlay, requesting it be re-added for future settings (sound, fullscreen, tips toggle).
**VibeStorm Analysis & Actions Taken:**
*   **Click Anywhere to Aim:** Implemented in `GameScreen.tsx` by adding event handlers (`onMouseDown`, `onTouchStart`) to the `GameRenderer` container. These set `isJoystickActive` to `true` if it's the player's turn and aiming isn't already active.
*   **Hide All Overlays While Aiming:** Modified `GameScreen.tsx` so that when `isJoystickActive` is true:
    *   Standard UI overlays (HUDs, Score, Close Button, new Info Button) become `opacity-0` and `pointer-events-none`.
    *   The `AimingInterface` container itself becomes `opacity-0` but crucially retains `pointer-events-auto` so the invisible controls remain interactive.
    *   The `ActionButtons` area also becomes `opacity-0` and `pointer-events-none`.
*   **Power Bar `onAimStart`/`onAimEnd`:** Updated `AimingInterface.tsx` to ensure interactions with the power bar correctly trigger `onAimStart` and `onAimEnd` callbacks, synchronizing `isJoystickActive` state.
*   **Info Overlay Re-added:**
    *   Recreated `src/components/ui_overlays/GameInfoOverlay.tsx`.
    *   Re-added the "i" button and state management for the overlay in `GameScreen.tsx`. The button and overlay are also hidden when `isJoystickActive` is true.
**Decisions:**
*   Implemented "click anywhere to aim" for a more fluid aiming initiation.
*   Implemented hiding all UI elements (including the aiming controls themselves via opacity) during active aiming to provide an unobstructed game view.
*   Re-instated the `GameInfoOverlay` and its trigger button, with the understanding it will serve as a placeholder for future game settings/toggles.
**Steps Explained:** Detailed changes in `GameScreen.tsx` for managing overlay visibility via `isJoystickActive`, adding global click-to-aim, and re-integrating the info overlay. Detailed changes in `AimingInterface.tsx` for correct `onAimStart`/`onAimEnd` propagation from power bar interactions. Updated `testGameplay.md` and `Build.md` to reflect these changes.

## Interaction - Game State Persistence & Refactor Completion (2025-07-27)
**User Input:** Series of requests to implement persistent game state (round, scores) for multiplayer games, allowing players to refresh and resume. This involved using Nostr events and localStorage. Also, numerous debugging and linter fix cycles for `useGameLoop.ts` and related hooks.
**VibeStorm Response & Actions Taken:**
*   **Game State Persistence Implemented:**
    *   **Nostr Event:** Defined `GameStateUpdateEventContent` (Kind 30082) in `src/types/game.ts` for Player 0 to publish round, score, and winner information.
    *   **Local Cache:** Created `src/utils/gameStateCache.ts` with `saveGameStateToCache`, `loadGameStateFromCache`, and `clearGameStateFromCache` functions using `localStorage`.
    *   **Nostr Event Handling (`useGameNostrEvents.ts`):**
        *   Added `publishGameStateUpdateEvent` for P0 to send updates.
        *   Added `fetchLatestGameState` to get the most recent state from relays on game load.
        *   Updated main subscription to listen for and process `GameStateUpdateEventContent` (Kind 30082).
    *   **Game Loop Integration (`useGameLoop.ts`):**
        *   **Initialization:** On mount (especially for multiplayer), the hook now attempts to load state from cache, then fetches the latest state from Nostr, prioritizing Nostr data. If no Nostr data and cache exists, cache is used. Initial state is saved to cache.
        *   **Round Completion:** When a round ends (or game ends), Player 0 (if in multiplayer) publishes a `GameStateUpdateEventContent`. Both players update their local state and save to cache upon receiving/processing this event.
        *   **Callbacks:** Added `onGameStateUpdateReceived` callback, passed from `useGameLoop` to `useGameNostrEvents`.
*   **Refinement & Bug Fixing (`useGameLoop.ts`, `useGameNostrEvents.ts`):**
    *   Addressed multiple linter warnings related to dependency arrays and unused variables.
    *   Corrected `localPlayerPubkey` dependency in `useGameNostrEvents.ts`.
    *   Investigated and attempted fixes for a persistent "Cannot find module '../utils/gameStateCache'" error in `useGameLoop.ts`, though this is suspected to be a TypeScript server/environment issue as the path and file are correct.
*   **Documentation:** Updated `RefractureStatus.md` and `Refracture.md` to reflect the completion of game state persistence and the status of `useGameLogic` refactoring.
**Decisions:** Game state (current round, scores) is now persisted for multiplayer games, enhancing resilience to page refreshes. Player 0 is the authoritative source for publishing game state updates. The refactoring of `useGameLogic.ts` into `useGameLoop.ts` and its sub-hooks is considered complete and functional.
**Steps Explained:** Detailed the creation/modification of `src/types/game.ts`, `src/utils/gameStateCache.ts`, `src/hooks/useGameNostrEvents.ts`, and `src/hooks/useGameLoop.ts` to achieve game state persistence and synchronization.

## Interaction - Aiming Interface Overhaul & Controls Refinement (2025-07-28)
**User Input:** Requests to replace the joystick with a visual compass for aiming, use a specific compass image, ensure the compass rotates to match ship angle, display the angle numerically, and integrate this with "click anywhere to aim". Also requested to change keyboard aiming increment from 5° to 2.5° and address compass rotation animation (remove transition).
**VibeStorm Response & Actions Taken:**
*   **Aiming Interface (`AimingInterface.tsx`):**
    *   Replaced the joystick `div` with an `<img>` tag using `/assets/aiminterface.png`.
    *   Implemented logic for the compass image to rotate based on `currentAngle`. After some trial and error (`currentAngle - 90`, then `currentAngle + 90`), the rotation was visually aligned with the ship.
    *   Added a numerical display of `currentAngle` (rounded, with °) overlaid on the compass center.
    *   Updated drag handling (`handleDragStart`, `handleWindowDragMove`, `handleWindowDragEnd`) to use the compass element's dimensions for angle calculation.
    *   Added `isAimingActive` prop to better integrate with `GameScreen`'s global aiming state.
    *   Removed CSS transitions for compass rotation to make it snap instantly, avoiding the "shortest path" spin on large angle changes across the 0/360 boundary.
*   **Game Screen Integration (`GameScreen.tsx`):
    *   Passed the `isJoystickActive` state to `AimingInterface` as the `isAimingActive` prop, enabling the "click anywhere to aim" to correctly activate the compass dragging logic.
*   **Keyboard Controls (`useKeyboardControls.ts`):
    *   Modified the angle adjustment for `ArrowLeft` and `ArrowRight` from `5` degrees to `2.5` degrees per key press for finer control.
**Decisions:** The aiming interface now uses a rotating compass image with a numerical angle display. "Click anywhere to aim" is functional with this new interface. Keyboard aiming precision has been increased. The compass rotation snaps instantly to avoid undesirable CSS transition behavior.
**Steps Explained:** Detailed modifications to `AimingInterface.tsx` for the new compass visual and interaction logic, including rotation and text display. Explained changes in `GameScreen.tsx` to pass the aiming state. Showed modifications in `useKeyboardControls.ts` for the new aiming increment.

## Interaction - OdometerDigits & Compass Sizing (May 29, 2025, 02:00 AM)
**User Input:** Fine-tuning of `OdometerDigit.tsx` display (settled on `DIGIT_HEIGHT_EM = 1.3` for now). Adjusted compass size in `AimingInterface.tsx` to `w-[8.5rem] h-[8.5rem]`. User reports these are working as intended but require further testing.
**VibeStorm Response & Actions Taken:**
*   **`OdometerDigit.tsx`:** The `DIGIT_HEIGHT_EM` was adjusted by the user to `1.3` and this value is currently in use. The component structure was previously modified to separate border styles from the viewport to correctly calculate height. The aim is to have digits settle cleanly.
*   **`AimingInterface.tsx`:** The main compass `div` was resized from `w-32 h-32` to `w-[8.5rem] h-[8.5rem]` using Tailwind's arbitrary value syntax.
**Decisions:** Current odometer digit styling (`DIGIT_HEIGHT_EM = 1.3`) and compass size (`w-[8.5rem] h-[8.5rem]`) are considered functionally acceptable for now.
**Steps Explained:** Documented the user's adjustment to `DIGIT_HEIGHT_EM` in `OdometerDigit.tsx` and the resize of the compass in `AimingInterface.tsx`. Noted that further bug testing is the next step for these components.

## Interaction - UI State Management Refactor (2025-05-31 01:17 AM)
**User Input:** Request to refactor UI state management (opacity/visibility of overlays based on aiming state) across `GameScreen.tsx`, `DeveloperSandboxScreen.tsx`, and `PracticeScreen.tsx` for consistency and cleaner code. This followed the resolution of aiming interface opacity and interaction issues.
**VibeStorm Response & Actions Taken:**
*   **`useUIState.ts` Hook Creation:** Created a new hook `src/hooks/useUIState.ts`. This hook takes `isDraggingOnGameArea`, `isInteractingWithPowerBar`, and `isMyTurn` as inputs.
*   **Hook Outputs:** The `useUIState` hook returns an object containing `isActivelyAiming` (a boolean derived from input states) and several Tailwind CSS class strings (`genericFadingControlsClasses`, `playerHUDsClasses`, `actionButtonsAreaClasses`, `actionButtonsInnerClasses`) for consistent styling of UI elements based on the aiming state.
*   **Integration into Screens:**
    *   **`GameScreen.tsx`:** Imported and integrated `useUIState`. Replaced inline conditional styling for various UI elements (top buttons, HUDs, action button area) with the class strings provided by the hook. Resolved linter errors related to hook placement and variable declaration order.
    *   **`DeveloperSandboxScreen.tsx`:** Refactored to use `useUIState` (passing `isMyTurn: true`). Standardized the container for `<AimingInterface />` to `opacity-100 pointer-events-none` to allow `AimingInterface` to manage its own opacity. Updated top bar and action button container classes to use values from `uiState`.
    *   **`PracticeScreen.tsx`:** Refactored similarly to `DeveloperSandboxScreen.tsx`. Aligned Player HUD opacity behavior with `GameScreen` by using `uiState.playerHUDsClasses`. Standardized `AimingInterface` container and Action Buttons container styling.
**Decisions:** UI state logic for overlay visibility and opacity during aiming is now centralized in `useUIState.ts`. `GameScreen`, `DeveloperSandboxScreen`, and `PracticeScreen` have been refactored to use this hook, promoting consistency and reducing redundant logic. The `AimingInterface` opacity is correctly managed internally (35% when dragging, 100% otherwise) due to the standardized non-interfering container.
**Steps Explained:** Detailed the creation of `useUIState.ts`, and the subsequent refactoring of `GameScreen.tsx`, `DeveloperSandboxScreen.tsx`, and `PracticeScreen.tsx` to import and utilize the new hook for managing UI element classes based on game interaction states.

## To-Do & Next Focus Areas (Post-UI Refactor - 2025-05-31 01:17 AM)

1.  **Visual Polish & Animations:**
    *   Implement Slinger (ship/contraption) animation for the login page.
    *   Design and implement Slinger animation for the main game menu/lobby screen.
    *   Develop pre-round start animations.
    *   Create round end animations (displaying winner/loser, score changes).

2.  **UI Element Functionality & Consistency:**
    *   Ensure the "X" (close/quit) and "i" (info/settings) UI elements are rendered consistently and correctly across all relevant screens (`GameScreen`, `PracticeScreen`, `DeveloperSandboxScreen`, `LobbyScreen`).
    *   Implement the full functionality of the "i" (info/settings) overlay (e.g., sound toggle, fullscreen toggle, practice tooltips toggle, link to game rules/help).

3.  **Nostr Integration & User Experience (UX):**
    *   **Persistent Game Keys/Signer Session:** Investigate methods to keep the game's Nostr "session" or connection with the signer open/reusable across multiple game actions or even between games, rather than potentially re-establishing or re-requesting permissions for each action. The goal is to reduce redundant permission requests from the signer (e.g., NIP-46 bunker).
    *   **Minimize Signer Permissions:** Review all Nostr event publishing and subscription actions. Aim to request the minimum necessary permissions from the user's signer. For example, if read-only access to DMs is sufficient for a feature, do not request write access. Explore reusing event kinds or structuring events to reduce the need for broad/excessive permissions.
    *   **User-Friendliness Enhancements:** Brainstorm and implement general UX improvements. This could include clearer visual feedback, more intuitive navigation, better error handling and messaging, and simplifying complex concepts for new users.

4.  **Gameplay Event Publishing:**
    *   Players publish their game results (win/loss/score) using game-specific keys or a defined Nostr event structure at the end of a match.

5.  **Documentation & Testing:**
    *   Continue to update `Build.md`, `Planning.md`, `RefractureStatus.md`, and `LLM_Context_ZapSlingers.md` as features are developed and decisions are made.
    *   Thoroughly test all new animations, UI functionalities, and Nostr interaction changes across different devices and scenarios.