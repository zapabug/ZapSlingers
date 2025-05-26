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
*   **New Issue 1 (Game Entry):** After the above fix, a new problem arose where players were not entering the game in multiplayer. This was traced to changes made during the chat to the initial turn synchronization logic in `useGameLoop.ts` (specifically, how it interacted with `useGameNostrEvents.isRelayPoolReady` and `fetchHistoricalFireEvents`).
*   **Attempted Fixes for Game Entry:** Several adjustments were made to `useGameLoop.ts`'s synchronization `useEffect` and `useGameNostrEvents.ts`'s `fetchHistoricalFireEvents` and `isRelayPoolReady` logic. Some of these changes were reverted by the user as they worsened the situation.
*   **Current Status (Game Entry Resolved):** After reverting some `useEffect` dependency changes in `useGameLoop.ts` (related to the initial sync logic), players are now successfully entering the game on both devices.
*   **New Issue 2 (Rendering/Input):** With game entry resolved, new issues have appeared:
    *   Console crashing (needs investigation).
    *   Ship aiming is problematic: ship appears stationary or only "twitches" with input, despite input seemingly being received. Feels like a "dual render" or desynchronization between physics and rendering.
    *   Dynamic camera correctly plots historic traces, but the regular game view camera becomes static after settling.
*   **Hypothesis for Rendering/Input Issues:** Likely a desynchronization between the Matter.js physics instance managed by `useMatterPhysics` (and updated by `useGameActions`) and the instance being used by `GameRenderer.tsx`. This could be due to stale `physicsHandles` if `GameScreen.tsx` or `GameRenderer.tsx` do not correctly re-initialize when the physics engine instance changes (e.g., on level change or game re-init). The problem might be in how `GameRenderer.tsx` consumes and reacts to `physicsHandles` from the refactored game logic.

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