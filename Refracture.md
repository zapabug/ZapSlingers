# Component Refactoring Plan

This document outlines the plan and progress for refactoring large components into smaller, more manageable modules.

## General Plan of Action

1.  **Identify Large Components:** Scan the codebase for components with a high line count or complex responsibilities.
2.  **Analyze Component Logic:** Understand the different pieces of functionality within the component.
3.  **Define Sub-Components:** Identify logical sections that can be extracted into new, smaller components.
4.  **Create New Files:** Create new `.tsx` files for these sub-components.
5.  **Move Logic & UI:** Carefully move the relevant logic, state, props, and JSX to the new sub-component files.
6.  **Establish Communication:** Define how the parent and new child components will communicate (props, callbacks).
7.  **Update Parent Component:** Modify the original component to import and use the new sub-components.
8.  **Test Thoroughly:** Ensure that the refactored component behaves identically to the original.
9.  **Update Documentation:** Update any relevant documentation (`Build.md`, `Planning.md`, `layout.md`, etc.) to reflect the changes.

## Refactoring Checklist (for each component)

*   [ ] Component identified for refactoring.
*   [ ] Sub-components and their responsibilities defined.
*   [ ] New files for sub-components created.
*   [ ] Logic and UI successfully moved to sub-components.
*   [ ] Props and callbacks correctly established between parent and children.
*   [ ] Parent component updated to use new sub-components.
*   [ ] Functionality tested and verified.
*   [ ] No new linter errors introduced.
*   [ ] Relevant documentation updated.

## General Code Streamlining and Deduplication Strategies

Beyond refactoring individual large components, the following general strategies will be applied to improve code quality across the project:

1.  **Identify & Extract Reusable Logic:**
    *   Look for repeated code patterns or logical blocks in different components or hooks.
    *   Extract this logic into:
        *   **Utility Functions:** For pure, stateless functions. Place these in appropriately named files within `src/utils/`.
        *   **Custom Hooks:** For reusable stateful logic, especially if it involves React lifecycle, state, or context. Place these in `src/hooks/`.

2.  **Single Responsibility Principle (SRP) for Components & Hooks:**
    *   Ensure each component and hook has a clear, well-defined purpose.
    *   If a component/hook is managing too many unrelated concerns, break it down further.

3.  **Centralize Constants and Types:**
    *   Define widely used constants in `src/config/` or dedicated constant files (e.g., `src/constants.ts`) to avoid magic strings/numbers.
    *   Ensure all shared types and interfaces are defined in `src/types/` and imported where needed, avoiding inline type definitions for complex shared structures.

4.  **Optimize Data Flow:**
    *   Minimize prop drilling. If data needs to be passed through many layers, consider if component composition can be improved or if a more centralized state/context (where appropriate and not already handled by NDK) is needed.

5.  **Review UI Components for Reusability:**
    *   Identify common UI patterns or elements that are implemented multiple times.
    *   Create generic, reusable UI components for these patterns. Store them in relevant subdirectories of `src/components/` (e.g., `src/components/common/` if applicable).

6.  **Code Style and Consistency:**
    *   Maintain consistent coding style, naming conventions, and file structure as outlined in project documentation (e.g., `layout.md`).
    *   Leverage linters and formatters to enforce consistency.

## Components and Hooks to Refactor

*   [ ] `src/components/ChallengeHandler.tsx`
    *   **Strategy:** Extract Nostr DM handling, state management (active challenges, errors, timeouts), and localStorage logic into a new custom hook: `src/hooks/useChallengeNostr.ts`.
    *   The `ChallengeHandler` component will then use this hook and focus on UI rendering and invoking actions from the hook.
    *   **Sub-tasks:**
        *   [ ] Define the interface for `useChallengeNostr` (state exposed, functions provided).
        *   [ ] Create `src/hooks/useChallengeNostr.ts`.
        *   [ ] Move relevant state (activeSentChallenge, activeReceivedChallenge, error, timeouts) and associated logic from `ChallengeHandler.tsx` to the hook.
        *   [ ] Move DM subscription logic (`subscribeToDMs`, `handleDMEvent`, `handleEose`) to the hook.
        *   [ ] Move challenge action logic (`handleSendChallenge`, `handleAcceptChallenge`, `handleDismissChallenge`, localStorage interactions) to the hook.
        *   [ ] Update `ChallengeHandler.tsx` to use `useChallengeNostr`.
        *   [ ] Ensure all props (`ndk`, `loggedInPubkey`, `onChallengeAccepted`, `recipientNpubOrHex`, `setRecipientNpubOrHex`) are correctly passed to the hook or handled by it.
        *   [ ] Test challenge sending, receiving, accepting, dismissing, and local storage persistence.
*   [ ] `src/components/game/GameRenderer.tsx` (539 lines)
    *   **Strategy:** (To be defined after analysis)
*   [ ] `src/components/screens/GameScreen.tsx` (Marked as lower priority due to size)
*   [ ] `src/App.tsx` (515 lines)
    *   **Strategy:** Improve separation of concerns by extracting routing logic and game session management.
    *   **Sub-tasks:**
        *   [ ] **Create `LoginScreen.tsx`:** Move the NIP-07/NIP-46 login UI and logic (including QR code display, NIP-46 status messages) from `App.tsx`'s `renderContent` into a new `src/components/screens/LoginScreen.tsx`.
        *   [ ] **Create `AppRouter.tsx`:**
            *   Create `src/components/AppRouter.tsx`.
            *   Move the main view rendering logic (the `renderContent` function's switch/if-else structure) from `App.tsx` into `AppRouter.tsx`.
            *   `AppRouter` will take props like `currentView`, `isLoggedIn`, `isNdkReady`, `currentUser`, `ndk`, `gameSettings`, `gameMode`, `activeGameSeed`, `opponent`, `localPlayerPubkey`, etc., and render the appropriate screen component (`MainMenuScreen`, `LobbyScreen`, `GameScreen`, `LoginScreen`).
        *   [ ] **Simplify `App.tsx`:**
            *   `App.tsx` will primarily handle NDK initialization, authentication (`useAuth`), global state (like `currentView`, `gameSettings`), and passing these down to `AppRouter`.
            *   Game session state (`activeGameSeed`, `opponent`) will be managed in `App.tsx` and passed to `AppRouter` and then to `GameScreen`.
            *   The `handleChallengeAccepted`, `handleGameEnd`, `handleViewChange` logic will remain in `App.tsx` or be moved to a new dedicated hook if complex.
    *   **Potential New Hooks/Components:**
        *   `src/components/screens/LoginScreen.tsx`
        *   `src/components/AppRouter.tsx`
        *   Possibly `src/hooks/useAppNavigation.ts` or `useGameSession.ts` if logic in `App.tsx` remains too complex.
*   [ ] `src/hooks/useGameLogic.ts` (987 lines)
    *   **Strategy:** Decompose this very large hook into multiple smaller, focused hooks to handle distinct responsibilities: Nostr event communication, player state, turn management, game rules, and user actions. The original `useGameLogic.ts` will become a core orchestrator (`useGameLoop.ts`).
    *   **Sub-tasks & New Hooks:**
        *   **1. Create `src/hooks/useGameNostrEvents.ts`:**
            *   **Responsibility:** All Nostr-related communication for game events. This includes sending/receiving FIRE (Kind 30080), SHOT_RESOLVED (Kind 30081), and GAME_STATE_UPDATE (Kind 30082 for round/score/winner persistence). Manages event subscriptions and history fetching for these events.
            *   **Inputs:** `ndk`, `opponentPubkey`, `activeGameSeed`, `localPlayerPubkey`, callback props for received events (`onOpponentFire`, `onOpponentShotResolved`, `onGameStateUpdateReceived`).
            *   **Key Functions:** `publishFireEvent`, `publishShotResolvedEvent`, `publishGameStateUpdateEvent`, `fetchLatestGameState`, `fetchHistoricalFireEvents`. (Note: `publishGameOverEvent` might be redundant if covered by `GameStateUpdateEvent`).
        *   **2. Create `src/hooks/usePlayerState.ts`:**
            *   **Responsibility:** Manage HP, used abilities, and vulnerability for both players.
            *   **Inputs:** `initialSettings`.
            *   **State/Outputs:** `playerStates`.
            *   **Key Functions:** `applyAbilityCost`, `applyDamage`, `resetPlayerStatesForNewRound`, `setPlayerVulnerability`, `useAbility`.
        *   **3. Create `src/hooks/useTurnManager.ts`:**
            *   **Responsibility:** Manage `currentPlayerIndex` and synchronize turns in multiplayer.
            *   **Inputs:** `mode`, `myPlayerIndex`, `initialEventCount` (from `useGameNostrEvents`), `onTurnChangeCallback`.
            *   **State/Outputs:** `currentPlayerIndex`, `isInitialTurnSyncd`.
            *   **Key Functions:** `determineInitialTurn`, `switchToNextPlayer`, `setTurn`.
        *   **4. Create `src/hooks/useGameRules.ts` (or utils):**
            *   **Responsibility:** Encapsulate game-specific rules, win/loss conditions, ability validation.
            *   **Inputs:** `playerStates`, `score`, `currentRound`, `settings`.
            *   **Key Functions:** `checkRoundWinner`, `checkGameWinner`, `canUseAbility`, `calculateSuddenDeathOutcome`.
        *   **5. Create `src/hooks/useGameActions.ts`:**
            *   **Responsibility:** Handle user inputs like aiming, selecting abilities, and firing, coordinating with other new hooks.
            *   **Inputs:** `mode`, `myPlayerIndex`, `physicsHandles`, `shotTracerHandlers`, `settings`, `localPlayerPubkey`, `opponentPubkey`, `activeGameSeed`, `ndk`.
            *   **State/Outputs:** `aimStates`, `selectedAbility`.
            *   **Key Functions:** `handleAimChange`, `handleSelectAbility`, `handleFire` (simplified).
        *   **6. Refactor `useGameLogic.ts` into `src/hooks/useGameLoop.ts` (Core Orchestrator):**
            *   **Responsibility:** Initialize and integrate all the new hooks (`usePlayerState`, `useTurnManager`, `useGameNostrEvents`, `useGameActions`, `useGameRules`), plus existing `useShotTracers` and `useMatterPhysics` (via props).
            *   Manages overall game flow (rounds, score), including persisting and restoring round/score via `localStorage` and `useGameNostrEvents` (for multiplayer). Handles projectile impacts, calls `onGameEnd`.
            *   Retains states like `levelData`, `score`, `currentRound`.
    *   **Testing:** Each new hook should be testable in isolation.
*   [ ] `src/hooks/useAuth.ts` (474 lines) - Review if refactoring is beneficial.
    *   **Analysis:** This hook manages NIP-07 and multiple NIP-46 (bunker, QR, deeplink) login flows, along with their state (status, errors, user, signers). While functional, the distinct NIP-46 flows could be encapsulated into their own helper hooks/modules for better separation and clarity.
    *   **Potential Strategy:**
        *   Create `useNip46Bunker.ts` to handle bunker URI connections, persistence, and reconnect logic.
        *   Create `useNip46Connect.ts` to handle QR code and mobile deeplink flows (generating `nostrconnect:` URIs and waiting for connection).
        *   The main `useAuth.ts` would orchestrate these, manage shared state (currentUser, isLoggedIn), handle NIP-07, and provide the public API.
    *   **Decision:** Lower priority than `useGameLogic.ts`. A detailed plan can be formulated if this refactor is deemed necessary after addressing higher priority items.
*   [ ] `src/hooks/useMatterPhysics.ts` (572 lines)
    *   **Analysis:** This hook encapsulates all Matter.js physics simulation logic, including engine setup, body creation (ships, planets, projectiles), continuous updates (gravity, projectile abilities like splitter), collision detection, and external controls/callbacks. 
    *   The logic is highly interdependent due to the nature of physics simulations. Breaking it into multiple independent hooks would likely create complex interfaces and tight coupling, negating benefits.
    *   **Potential Minor Refinements (Internal Readability):**
        *   Extract complex calculation logic within `updateProjectilesAndApplyGravity` (e.g., specific force calculations for different planet types or abilities) into pure utility functions in a separate `projectileUpdaterUtils.ts`.
        *   Extract specific collision outcome logic within `handleCollisions` into utility functions in a `collisionHandlerUtils.ts`.
    *   **Decision:** Major refactoring into separate hooks is not recommended. The hook is cohesive. Minor internal refinements using utility functions can be considered for better readability if the main functions become too dense, but this is a low priority.

---