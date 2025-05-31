---
title: LLM Context Dump - Zapslingers Project
description: Overview and context for LLM and developer onboarding.
---

# LLM Context Dump: Zapslingers Project

**Date:** 2025-05-31 01:17:00 AM WEST

**Objective:** Provide a comprehensive context package for the Zapslingers project, suitable for onboarding an LLM or developer.

**1. Project Goal & Core Concept:**

Zapslingers is a 2-player, turn-based steampunk space artillery game. It features physics-based projectiles influenced by standard planets and unique **SLINGGER** planets, rendered on an HTML Canvas. **SLINGGER planets have a destructive surface and an internal repulsive force, with their gravitational attraction modified by `SLINGGER_ATTRACTION_FACTOR`. A visual "equilibrium ring" is drawn to indicate a theoretical balance point of forces.** The game emphasizes a physics-grounded steampunk aesthetic, utilizes Nostr for matchmaking and basic gameplay communication, and is designed with a mobile-first approach. The camera is centered on the main game view ("inner dashed border") and dynamically zooms out with padding to keep projectiles in view.

**Key Infrastructure:**
*   **Game Relay:** `wss://relay.degmods.com` (This should be a primary relay for game-related communications if general relays prove unreliable for DMs or specific game events).

**2. Planning & Decision Summary (See @<documentation/docs/Planning.md> for full history):**

*   **Origin:** Branched from the "Zapslingers" concept.
*   **Initial Ideas:** Explored a viewer-interaction feature using Nostr zaps for a "streaming chaos" mode (Deferred to future enhancement, now being expanded - see Future Goals).
*   **Theme Evolution:**
    *   Initial: Standard space artillery.
    *   Explored: Steampunk vs. Cyberpunk contrast.
    *   Explored: Steampunk Cosmic Pirates with whirlpools (Deemed too arcadey).
    *   **Final Theme:** Steampunk Contraptions vs. Space Physics (Planets & SLINGGER planets).
*   **Key Mechanic Decisions:**
    *   **SLINGGER planets:** The visible body is destructive upon projectile impact. An internal repulsive force (`SLINGGER_REPULSION_CONSTANT`) acts on projectiles within its radius. External gravity is modified by `SLINGGER_ATTRACTION_FACTOR`. `SLINGGER_CORE_RADIUS_FACTOR` has been removed. A visual ring indicates a theoretical force equilibrium point. **Placement logic refined for true diagonal positioning outside game view, avoiding ship Y-axes.**
    *   **PROJECTILE_MASS Setting:** Now correctly used to calculate projectile density, ensuring the setting accurately affects physics.
    *   **Boundaries:** Destructive by default, with a configurable setting (`gameSettings.ts`) to enable bouncing for sandbox/future modes.
    *   **Abilities:** Final names chosen: `ZapSplits` (Splitter), `Seeker` (Gravity/Magnetic), `Gyro` (Plastic). HP (25) cost and usage limits (3 total/1 per type per match) remain.
    *   **UX:** under development!
    *   **Camera/Viewport:** Centered on the main game area (inner border), dynamically zooms out with padding (currently 200 units) to keep projectiles visible.
    *   **Asset Paths:** Confirmed visual assets (icons, backgrounds) are served from `public/assets/`.
    *   **Gameplay Model Evolution:** 
        *   The core game logic, previously in `useGameLogic.ts`, has been refactored into `useGameLoop.ts` and associated hooks. It implements a fast-paced sequential turn system with overlapping projectile times (turns switch on fire, player can't fire again until own shot resolves).
        *   This distinct model will be the target for further refinement.
    *   **Current Blocker & Focus:** Ensuring "Wait for Own Shot Resolution" is fully robust in the refactored game logic (`useGameLoop.ts` and related hooks).

**3. Final Low-Level Design (LLD):**

*   The **definitive LLD (LLD 1)** detailing the target state, features, tech stack, file structure, setup, and implementation notes is located in:
    *   @<documentation/docs/Build.md>

**4. Essential Supporting Documentation Files (@<link> format):**

To provide full context, ensure the system processes the following links along with this summary and @<documentation/docs/Build.md>:

*   @<documentation/docs/Planning.md> : Complete history of the brainstorming and decision-making process.
*   @<documentation/docs/Gameplay.md> : Describes the core game mechanics and rules. (Note: This will need updates to detail the current refined gameplay model).
*   @<documentation/docs/Gamemodes.md> : Outlines the different game modes/screens.
*   @<documentation/docs/layout.md> : **Crucial** for understanding the existing project structure, key components, and custom hooks (also clarifies asset locations in `public/assets/`).

**(Optional but potentially helpful):**

*   @<documentation/docs/useAuth.md> / @<documentation/docs/useNDKInit.md> : Detailed specifics of the Nostr authentication flow.
*   (Consider linking the actual code file `@<src/config/gameSettings.ts>` if your system supports linking code files)

**5. Instructions for LLM/Developer:**

1.  Start with this `LLM_Context_ZapSlingers.md` overview.
2.  Refer to @<documentation/docs/Build.md> for the detailed **target LLD**.
3.  Consult @<documentation/docs/Planning.md> to understand the rationale behind decisions.
4.  Use @<documentation/docs/layout.md> to understand the existing code structure, component responsibilities, and confirmed asset locations in `public/assets/`.
5.  Use @<documentation/docs/Gameplay.md> and @<documentation/docs/Gamemodes.md> for foundational rules and mode descriptions.
6.  **Current Status & Focus:** 
    *   "Wait for Own Shot Resolution" mechanic implemented and verified in the refactored game logic (`useGameLoop.ts` and related hooks).
    *   Multiplayer synchronization further refined and core Zapslingers ruleset (HP, abilities, win conditions, Sudden Death) implemented.
    *   Major stability improvements achieved. Multiplayer experience is stable.
    *   UI Controls (PC and Mobile) verified.
7.  **Immediate Priority (COMPLETED):**
    1.  ~~**Verify "Wait for Own Shot Resolution"**~~ (COMPLETED)
    2.  ~~**Verify Multiplayer Sync Stability & Core Rules**~~ (COMPLETED)
    3.  ~~**Verify UI Controls**~~ (COMPLETED)
8.  **Next Major Step (Core Gameplay - COMPLETED):** ~~Implement the full Zapslingers ruleset (HP, abilities, win conditions, Sudden Death) within `useGameLogic.ts`.~~ (COMPLETED)
9.  **Current Focus & Next Steps (Post-Core Gameplay):**
    *   **Spectator Mode & Interactive Target Zaps:**
        *   Enable spectators to join live game sessions and observe gameplay via Nostr.
        *   Allow spectators to tip players directly using zaps.
        *   Allow spectators to add to a prize pot or tournament pool.
        *   Implement "Target Zaps": interactive bounties placed by spectators at specific game coordinates, rewarding players who hit those targets.
    *   **Plan & Test Mirrored Gameplay.**
    *   Implement other features according to the LLD, placing code within the structure outlined in @<documentation/docs/layout.md>. Modify hooks like `useMatterPhysics` and `useGameInitialization` as specified in the LLD.

**10. Future Enhancements & UX Improvements (User Requested - 2025-05-31 01:17:00 AM):**
*   **Visual Polish & Animations:**
    *   Slinger (ship/contraption) animation for the login page.
    *   Slinger animation for the main game menu/lobby screen.
    *   Pre-round start and round end animations (winner/loser, score changes).
*   **UI Element Functionality & Consistency:**
    *   Consistent rendering and functionality of "X" (close/quit) and "i" (info/settings) UI elements across all screens.
    *   Full implementation of the "i" (info/settings) overlay (sound, fullscreen, tooltips, help).
*   **Nostr Integration & User Experience (UX):**
    *   **Persistent Game Keys/Signer Session:** Explore ways to maintain signer sessions to reduce permission requests (e.g., for NIP-46 bunkers).
    *   **Minimize Signer Permissions:** Optimize Nostr event kinds and usage to request minimal permissions (especially concerning DMs).
    *   **General User-Friendliness:** Improve visual feedback, navigation, error handling, and simplify complex concepts.
*   **Gameplay Event Publishing:**
    *   Implement a system for players to publish their game results (win/loss/score) via Nostr events.

--- 