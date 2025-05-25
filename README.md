# Zapslingers 🎮 - Nostr Artillery Fun!

Zapslingers is a 2-player space artillery game built on Nostr. Challenge your friends, lob projectiles around planets, and maybe win some sats!

We're using React, Vite, TypeScript, Matter.js for physics, and NDK for all things Nostr. It's designed mobile-first, so play anywhere!

## ✨ What's Cool About It?

*   **Physics Fun:** Launch projectiles that curve around planets. Bank shots ftw!
*   **Nostr Powered:** Uses Nostr for logins (`nostr-login`), challenges (DMs), and syncing game actions (`kind:30079`).
*   **Live Spectator Interactions (Planned):**
    *   Spectators will be able to join live games.
    *   Tip players with zaps.
    *   Contribute to prize pools.
    *   Place "Target Zaps" - bounties on specific coordinates!
*   **eCash Wagering (Planned):** Put your sats where your mouth is! Mandatory NUT-18 wagers via a backend are planned.
*   **Zapslingers Rules (Implemented):**
    *   HP system, ability costs/effects.
    *   Vulnerability mechanics.
    *   Detailed win/loss conditions per round.
    *   Sudden Death mode for tie rounds.
    *   Abilities like Splitter, Gravity, and Plastic.
*   **Dynamic Levels:** Random planets and gravity keep things fresh.
*   **Shot Tracers:** See your last 10 shots to dial in your aim.
*   **Keyboard Controls:** Aim with Left/Right arrows, set power with Up/Down.
*   **PWA Ready:** Install it on your device.

## 🚀 Getting Started

1.  Clone the repo: `git clone <your-repo-url> && cd Zapslingers`
2.  Install deps: `pnpm install`
3.  Run dev server: `pnpm run dev`

## 🔧 Current Status

We've got the core local gameplay loop working, including practice mode (best-of-3 rounds, scoring, etc.) and basic multiplayer where firing actions are synced over Nostr.

**What's Working:**
*   Physics, Firing, Gravity, Collisions
*   Random Level Generation
*   Shot Tracers
*   Practice Mode Logic
*   Nostr Login (`nostr-login`)
*   DM Challenges (`kind:4`)
*   Full Multiplayer Sync (`kind:30079` for actions, game state, turns, etc.)
*   "Wait for Own Shot" Gameplay Mechanic
*   Zapslingers Rules (HP, Abilities, Vulnerability, Sudden Death, etc.)
*   Updated Keyboard Controls

**What's Next:**
*   🎨 **Visuals:** Replacing placeholders with actual game sprites! 1/2 donish
*   👀 **Spectator Mode & Target Zaps:** Building out the live interaction features.
*   💰 **Wagering:** Building the NUT-18 backend.
*   ↔️ **Mirrored Gameplay:** Planning and implementing mirrored gameplay mode.
*   🔧 **Polish:** PWA setup, UI tweaks, testing.

*(See `src/docs/` for more details)*

## Recent Progress (May 24, 2025)

*   **Core Gameplay Update ("Wait for Own Shot"):** Implemented a key gameplay mechanic in `useGameLogic.ts` where a player cannot fire a new shot until their own previous projectile has resolved. This enhances the turn-based feel while keeping the action dynamic.
*   **Zapslingers Ruleset & Multiplayer Sync:** Successfully implemented the full Zapslingers ruleset (HP, abilities, vulnerability, win/loss conditions, Sudden Death) and further refined multiplayer synchronization for a stable and consistent game experience.
*   **UI Refinements (Multiplayer GameScreen):**
    *   Corrected control layout: Joystick/Power Bar to bottom-left, Action Buttons to bottom-right.
    *   Adjusted Player HUD positions to prevent overlap with corner buttons and ensured consistent opacity.
    *   Power Bar in `AimingInterface` made thinner and now displays the current power percentage (0-100%).
    *   Fire Button in `ActionButtons` made round and repositioned for better ergonomics.
    *   Refined aiming logic: `AimingInterface` (joystick/power bar) is visible when it's the player's turn. Pressing/dragging on the game screen initiates aiming, hiding other UI elements while keeping the `AimingInterface` active.
*   **Documentation Updates:** `LLM_Context_ZapSlingers.md` and `testGameplay.md` were updated to reflect the new "Wait for Own Shot" feature and to outline future goals, including Spectator Mode and Interactive Target Zaps.
*   **GitHub Pages Deployment:** Successfully configured the project for deployment to GitHub Pages. This involved:
    *   Setting the `base` path to `'/ZapSlingers/'` in `vite.config.ts`.
    *   Adding `homepage: "https://zapabug.github.io/ZapSlingers/"` to `package.json`.
    *   Ensuring the `vite-plugin-pwa` was correctly configured for the `/ZapSlingers/` subdirectory, including manifest scope, start_url, and icon paths.
    *   Troubleshooting and resolving initial deployment issues (blank page, MIME type errors) by ensuring the `vite build` command was executed *after* the `base` path was correctly set in `vite.config.ts`.
*   **Slinger Placement Enhancements:**
    *   Added new game settings (`SLINGGER_CORNER_OFFSET_X` and `SLINGGER_CORNER_OFFSET_Y`) to `gameSettings.ts` for finer control over Slinger placement in corners.
    *   Updated `useGameInitialization.ts` to utilize these new offset settings.
    *   Implemented an iterative Slinger placement strategy: if a Slinger's primary target corner is blocked (e.g., by a ship or planet), it will now attempt to place itself in the diagonally opposite corner.
*   **Camera Logic:** After experimentation, the camera logic was reverted to its original state where it zooms out immediately upon projectile fire if projectiles are active, to better suit the planned multiplayer turn structure.
*   **File Structure & Component Updates:**
    *   Refactored `GameScreen` component location and updated imports in `App.tsx`.
    *   `App.tsx` now passes necessary `settings` and `mode` props to `GameScreen`.
*   **Code Cleanup:** Addressed various linter warnings and removed unused imports.

## Nostr Notes

*   Uses NDK singleton pattern + `useNDKInit`.
*   Uses `ndk-hooks` for subscriptions like game actions.
*   Matchmaking is currently peer-to-peer via DMs (`kind:4`).
*   Game actions use ephemeral `kind:30079`.
*   Physics simulation runs client-side; sync currently only triggers actions.

## Tech Stack 🥞

*   [React](https://reactjs.org/)
*   [Vite](https://vitejs.dev/)
*   [TypeScript](https://www.typescriptlang.org/)
*   [@nostr-dev-kit/ndk](https://github.com/nostr-protocol/ndk)
*   [@nostr-dev-kit/ndk-hooks](https://github.com/nostr-protocol/ndk)
*   [nostr-login](https://github.com/nostrband/nostr-login)
*   [Matter.js](https://brm.io/matter-js/) (2D Physics)
*   [Tailwind CSS](https://tailwindcss.com/)
*   [vite-plugin-pwa](https://vite-pwa-org.netlify.app/)

---

_Built with Nostr and love (and maybe some eCash)._
