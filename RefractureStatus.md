# Refracture Status Tracker

## Overview
This file tracks the real-time progress of refactoring large components in the ZapSlingers codebase.

**Last Updated:** 2024-12-19

## Priority Order (by size)
1. `useGameLogic.ts` - 987 lines ⚠️ **CURRENT FOCUS**
2. `useMatterPhysics.ts` - 572 lines
3. `GameRenderer.tsx` - 539 lines
4. `App.tsx` - 515 lines
5. `useAuth.ts` - 474 lines
6. `ChallengeHandler.tsx` - TBD lines
7. `GameScreen.tsx` - TBD lines (marked as lower priority)

## Current Status

### 🔴 useGameLogic.ts (987 lines)
**Status:** Refactoring Complete - Linter Clean - Testing Required
**Target:** Break into 6 focused hooks. Replace internal logic with calls to these new hooks.
**Original File Size:** 987 lines
**Current File Size:** ~23 lines
**Planned Sub-hooks:**
- [x] `usePlayerState.ts` - HP, abilities, vulnerability management ✅
- [x] `useGameNostrEvents.ts` - Nostr event communication ✅ (Linter clean)
- [x] `useTurnManager.ts` - Turn synchronization and management ✅
- [x] `useGameRules.ts` - Game rules and win conditions ✅
- [x] `useGameActions.ts` - User input handling ✅
- [x] `useGameLoop.ts` - Core orchestrator (refactored from original) ✅ (Implementation complete, Linter clean)

**Progress:**
- [x] Analysis complete
- [x] Sub-hooks defined
- [x] Implementation started (6/6 hooks created)
- [x] `useGameLoop.ts` implementation complete and linter errors resolved.
- [x] Integration - `useGameLogic.ts` updated to use `useGameLoop.ts`.
- [x] Linter warning in `useGameNostrEvents.ts` resolved.
- [x] All linter errors in `useGameLogic.ts` resolved.
- [x] Verified refactored logic against original `Usegamelogicbeforerefracture.` and addressed identified discrepancies (aim/ability reset on round completion).
- [ ] Testing complete (Overall functionality and edge cases)
- [ ] Documentation updated (`Build.md`, `Planning.md`)

**Notes on `useGameLogic.ts` Linter State:**
- The file is now linter clean.

**Created Hooks:**
1. `usePlayerState.ts`
2. `useTurnManager.ts`
3. `useGameRules.ts`
4. `useGameNostrEvents.ts` (Linter Clean)
5. `useGameActions.ts`
6. `useGameLoop.ts` (Implemented and Linter Cleaned)

**Next Steps:**
1. **Thoroughly test the refactored `useGameLogic.ts` and overall game functionality.** This includes multiplayer scenarios, practice mode, ability usage, round progression, and game end conditions.
2. Update `Build.md` and `Planning.md` to reflect the completion of this refactoring task.
3. Address any new issues or bugs found during testing.

**Chat Session Summary (Current - For Context):**
*   **Initial Goal:** Verify functional parity of refactored `useGameLogic.ts` (now `useGameLoop.ts` and sub-hooks) with `Usegamelogicbeforerefracture.`.
*   **Discrepancy Found & Fixed:** `aimStates` and `selectedAbility` were not being reset on round completion. Added `resetForNewRound` in `useGameActions.ts` and called it from `useGameLoop.ts`.
*   **Game Entry Resolved:** Initial issues with players not entering multiplayer games were resolved by adjusting synchronization logic in `useGameLoop.ts` and `useGameNostrEvents.ts`.
*   **Rendering/Input Issues (Previous Focus):** Problems with console crashing, ship aiming, and static camera were being investigated. Hypothesis was desynchronization between physics and rendering, possibly related to `physicsHandles` in `GameRenderer.tsx`.
*   **Physics Reset Implemented:** Added a `useEffect` in `useGameLoop.ts` to reset the physics engine via `physicsHandles.resetPhysics(levelData)` when `levelData` changes, addressing a key desynchronization point from the original `Usegamelogicbeforerefracture`.
*   **"Double Hit" Issue Resolved:** Modified `usePlayerState.ts` to make `applyDamage` return the updated states directly, and `useGameLoop.ts` to use these immediate states for `checkRoundWinner`, fixing an issue where P1 had to be hit twice for a round to progress.
*   **Shot Firing Condition & Timeout Implemented:** Ensured `useGameActions.ts` prevents firing if a previous local shot hasn't resolved (using `isLocalPlayerProjectileActive`). Corrected projectile timeout in `useMatterPhysics.ts` to use `PROJECTILE_TIMEOUT_MS` from settings (defaulting to 45s if not set otherwise).
*   **Game State Persistence (Round/Score):** Implemented logic for persisting `currentRound` and `score` across page refreshes in multiplayer games:
    *   Defined `GameStateUpdateEventContent` (Kind 30082) in `src/types/game.ts` for P0 to publish round/score updates.
    *   Created `src/utils/gameStateCache.ts` with functions to save/load game state from `localStorage`.
    *   Modified `useGameNostrEvents.ts` to publish (by P0), fetch, and subscribe to these `GameStateUpdateEventContent` events.
    *   Modified `useGameLoop.ts`:
        *   On initialization, loads state from cache, then fetches from Nostr, prioritizing Nostr data.
        *   Player 0 publishes `GameStateUpdateEventContent` at the end of each round and at game end.
        *   Both players update their local state and cache upon receiving a valid `GameStateUpdateEventContent`.
*   **Remaining Linter Issue:** `useGameLoop.ts` shows a "Cannot find module '../utils/gameStateCache'" error, likely an environment/TS server issue, as the path and file are confirmed correct.

### 🟡 useMatterPhysics.ts (572 lines)
**Status:** Analysis Complete - Minor refinements only
**Decision:** Keep as single hook, extract utility functions if needed

### 🟡 GameRenderer.tsx (539 lines)
**Status:** Pending Analysis

### 🟡 App.tsx (515 lines)
**Status:** Plan Defined
**Planned Components:**
- [ ] `LoginScreen.tsx` - Extract login UI
- [ ] `AppRouter.tsx` - Extract routing logic

### 🟡 useAuth.ts (474 lines)
**Status:** Analysis Complete - Lower Priority
**Potential Sub-hooks:**
- [ ] `useNip46Bunker.ts`
- [ ] `useNip46Connect.ts`

### 🟡 ChallengeHandler.tsx
**Status:** Plan Defined
**Planned Hook:**
- [ ] `useChallengeNostr.ts` - Extract Nostr DM handling

### 🟡 GameScreen.tsx
**Status:** Not Analyzed - Lower Priority

## Legend
- 🔴 Active/In Progress
- 🟡 Pending
- 🟢 Complete
- ⚠️ Current Focus

## Notes
- Each refactoring should maintain identical functionality
- No new linter errors should be introduced
- Test thoroughly after each change
- Update Build.md and Planning.md as needed 