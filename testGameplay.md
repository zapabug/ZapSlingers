'use strict';
# Testing Current Gameplay & Connection Flow

This document describes how to test the Nostr challenge handshake, the transition to the `GameScreen`, and multiplayer interactions.

**Update LATEST - May 24th, 2024, 14:02**
*   **DM Flow & Seed Sync STABLE:** Lobby-to-GameScreen transition and `finalSeed` synchronization are stable.
*   **P0 Publishing FIRE Events CONFIRMED:** P0 successfully publishes "FIRE" (Kind 30080) events.
*   **P1 Initial Event Reception CONFIRMED:** P1 client **DOES receive "FIRE" events** from P0 via the direct NDK subscription in `useGameLogic.ts`.
*   **SCOREBOARD UI 통일:** Multiplayer scoreboard display in `GameScreen.tsx` now matches the practice mode's top-center layout.
*   **MAJOR STABILITY IMPROVEMENT:** Recent fixes in `App.tsx` (stabilizing `onGameEnd` prop, resilient `GameScreen` mounting) have significantly reduced component re-initializations and "too many concurrent REQs" errors from relays. This has led to a much more stable multiplayer experience.
*   **BUG 1 (Loop on P1 - RESOLVED/IMPROVED):** The "P0 Continuous Firing Loop on P1 Screen" issue, previously observed after P1 processed P0's event, appears to be resolved or significantly improved with the new stability. Needs thorough testing.
*   **BUG 2 (P0 Misinterprets P1 Event - RESOLVED/IMPROVED):** The issue where P0 fired P1's shot also appears to be resolved or significantly improved. Needs thorough testing.
*   **Historical Tracers:** Working as intended. Traces are now correctly reset for new game instances.
*   **Core Gameplay Model Clarified (Crucial Update):**
    *   The game feels dynamic, allowing a player to fire and potentially hit an opponent even if the opponent's last projectile is still in flight.
    *   Turns switch immediately upon a player firing their shot.
    *   **Outstanding:** A player cannot fire a new shot until their *own* previous shot has resolved. (This is the current focus for `useGameLogic.ts`).

**Current Known Issues (To Be Addressed Post-Refactor / Future Iteration):**

*   **Duplicate QR Scanner Modal:**
    *   *Symptom:* When navigating back to the lobby and attempting to scan a QR code for a second time (without a full page refresh), two QR scanner camera views are rendered.
    *   *Suspected Cause:* The `QRCodeReader` component or the `Html5QrcodeScanner` library it uses may not be cleaning up its previous instance or DOM elements correctly upon being re-rendered/re-opened. The key-based re-mounting in `LobbyScreen.tsx` was an attempt to fix this but the issue persists.
    *   *Status:* Active. Deferred for deeper investigation, potentially related to component lifecycle or library interaction.

*   **Multiplayer Turn Desynchronization on Reconnect:**
    *   *Symptom:* When a player disconnects and reconnects to an ongoing multiplayer game, the game state (specifically whose turn it is) is not always correctly restored. The client sometimes only processes the very last "FIRE" event from the opponent, leading to an incorrect turn assignment.
    *   *Suspected Cause:* The initial fetching of historical "FIRE" events via `ndk.fetchEvents` in `useGameLogic.ts` might be incomplete or failing to retrieve the full event history for the game session from relays. This prevents accurate calculation of the current turn based on the total number of shots fired.
    *   *Status:* Active. Attempts to make `ndk.fetchEvents` more robust (e.g., adjusting subscription options) have not yet fully resolved the issue. Deferred for deeper investigation into event fetching reliability and NDK behavior in this context.

**Current Test Goals & To-Do List (Updated 2025-05-24 14:11 - Refined for LLM Action):**

**Phase 1: UI/UX Refinement (Mostly RESOLVED - Ongoing Polish)**

1.  **Address Mobile UI Layout & Display Issues (RESOLVED - covered by subsequent general UI fixes)**
2.  **GameScreen UI Enhancements (Power Bar, Info Overlay, Controls Layout, HUDs) (RESOLVED/UPDATED - Ongoing Polish)**
    *   **Actions for LLM (`GameScreen.tsx`, `AimingInterface.tsx`, `ActionButtons.tsx` and related):**
        *   Power Bar Visibility (Portrait/Landscape): (Considered DONE)
        *   Settings/Info Overlay Button & Overlay (`GameInfoOverlay.tsx`): (Considered DONE - Fullscreen toggle added, placeholder for future settings)
        *   Hide Overlays While Aiming (NEW UX): (Considered DONE)
        *   Click Anywhere to Aim (NEW UX): (Considered DONE)
        *   **Recent Fixes (Multiplayer GameScreen):**
            *   Corrected control layout: Joystick/Power Bar to bottom-left, Action Buttons to bottom-right.
            *   Adjusted Player HUD positions (moved inwards) and ensured consistent opacity.
            *   Power Bar in `AimingInterface` made thinner and now displays current power percentage.
            *   Fire Button in `ActionButtons` made round and repositioned.
            *   Refined aiming logic for `AimingInterface` visibility and interaction.

3.  **Fullscreen Transition Robustness (Medium Priority - Feature Implemented):**
    *   *Context:* External signer popups can interrupt fullscreen. The game itself cannot prevent this.
    *   *Action:* Fullscreen toggle added to info overlay. Ensure the game UI (`GameScreen.tsx`) correctly re-renders and maintains its state/layout integrity if the browser window loses/regains focus or if viewport dimensions change. Check for resilience in UI state management.

**Phase 2: Core Gameplay Logic & Stability (MOSTLY RESOLVED)**

4.  **Implement "Wait for Own Shot Resolution" (RESOLVED):**
    *   **Task:** A player cannot fire a new shot until their *own* previous projectile has resolved (e.g., hit a planet, gone off-screen, hit opponent).
    *   **Affected Components:** `src/hooks/useGameLogic.ts` (primarily the `handleFire` or equivalent logic and state management for player's active shot).
    *   **Action:** Modify `useGameLogic.ts` to track the active state of the current player's projectile. Disable firing controls/logic until that projectile is marked as resolved.

5.  **Verify Multiplayer Sync & Core Rules (RESOLVED):**
    *   **Task:** Confirm continued stability of multiplayer synchronization and core gameplay rule consistency *after* "Wait for Own Shot" is implemented.
    *   **Affected Components:** `src/hooks/useGameLogic.ts`, game event handling logic.
    *   **Actions:**
        *   Confirm previously resolved issues (BUG 1, BUG 2) remain resolved.
        *   Verify that fundamental gameplay elements (basic firing, current planet interactions, scoring) function consistently in multiplayer.
        *   Log any observed anomalies for future investigation.

**Phase 3: Feature Implementation & Polish (CURRENT FOCUS)**

6.  **Implement Full Zapslingers Rules (RESOLVED):**
    *   Integrate:
        *   HP system and ability costs/effects.
        *   Detailed win/loss conditions per round.
        *   Vulnerability mechanics.
        *   Sudden Death or draw conditions (players choose and submit choices).

7.  **Plan & Test Mirrored Gameplay (Future Step):**
    *   Design Discussion: Finalize how mirroring will be triggered.
    *   Implementation & Testing.

8.  **Test Scoreboard Display & Polish (Mostly DONE - Future Polish):**
    *   Confirm the multiplayer scoreboard is correctly positioned and displaying information. (DONE)
    *   (Future Polish) Add subtle animations between rounds.

**Previously Verified (WORKING):**
*   Lobby-to-GameScreen Transition
*   Deterministic Seed Generation (`finalSeed`)
*   P0 Publishing FIRE (Kind 30080) & shotResolved (Kind 30081) Events (Note: shotResolved publishing to be verified as part of "Wait for Own Shot").

**Prerequisites:** (All Checked - Considered Stable)
- [x] Two separate devices or browser profiles/windows.
- [x] Two distinct Nostr accounts (NIP-07/NIP-46). HTTPS setup functional.
- [x] Access to the running Zapslingers application.
- [x] Know the `npub` or hex `pubkey` of the other player.
- [x] Both clients configured to use at least one common, reliable, public Nostr relay.
- [x] Images/assets load correctly.

**Test Procedure (Lobby Flow - Stable & COMPLETE):**
- [x] **Login (Both Users)**
- [x] **Navigate to Lobby (Both Users)**
- [x] **Initiate Challenge (User 1 - Challenger)**
- [x] **Accept Challenge (User 2 - Challenged)**
- [x] **Verify Challenger's Transition (User 1 - Challenger)**

**Next Focus (As of 2025-05-24 14:11):**
*   **Future Goals (Post-Core Gameplay):**
    *   **Spectator Mode & Interactive Target Zaps:**
        *   Enable spectators to join live game sessions and observe gameplay via Nostr.
        *   Allow spectators to tip players directly using zaps.
        *   Allow spectators to add to a prize pot or tournament pool.
        *   Implement "Target Zaps": interactive bounties placed by spectators at specific game coordinates, rewarding players who hit those targets.
    *   Implement other features according to the LLD, placing code within the structure outlined in @<documentation/docs/layout.md>. Modify hooks like `useMatterPhysics` and `useGameInitialization` as specified in the LLD.
*   **Plan & Test Mirrored Gameplay** (Item 7 from To-Do list).

**Expected Outcome (After Current Focus):**
*   **Lobby Flow Success:** Both players transition to the `GameScreen` smoothly. (DONE)
*   **Game State Synchronized:** Both players see the exact same level layout. (DONE)
*   **Controls Functional:** PC keyboard controls and Mobile joystick/buttons work, GameScreen layout for controls (joystick, power bar, action buttons) corrected. (VERIFIED)
*   **Core Firing Logic:**
    *   Fire actions from one player are reflected on the other player's screen.
    *   Turns switch immediately upon firing.
    *   A player cannot fire again until their own projectile has resolved. (RESOLVED)
*   **Zapslingers Rules Implemented:** HP, abilities, win conditions, etc., are functional. (RESOLVED)
*   **FUTURE GOAL (Spectators):** Allow external viewers to join a live game session. They can tip users, add money to game pot/tournament, place a target zap.
*   **Test Scoreboard Display:** Confirmed. (DONE)

**Known Limitations (General):**
*   **Full Game State Sync:** Beyond initial setup and fire/action submission, comprehensive synchronization of physics results, HP, score, etc., for a WEGO model is not yet implemented. The current simulation is largely client-side after initial action broadcast.

This test document focuses on verifying the new stability, confirming the resolution of previous critical bugs, testing UI controls, and then planning the implementation of the full Zapslingers ruleset.

## Troubleshooting Mobile DM Sending Failures **(Considered Resolved/Stable)**
**(Historic Reference - Keeping for now if NIP-46 issues re-emerge)**

- [ ] **Mobile Relay Connections:**
    - [ ] Check the mobile browser's developer console. Are there errors related to WebSocket disconnections or failures to connect to specific relays?
    - [ ] Ensure both clients share at least one reliable, common relay that permits Kind 4 DMs. Mobile network instability can make relay connections less reliable.
- [ ] **Mobile Signer Status (NIP-46):**
    - [ ] Is the mobile signer app (e.g., Amber, Nostr Wallet Connect) still running in the foreground or background? Mobile OS can aggressively close apps.
    - [ ] Did the connection between Zapslingers and the signer app time out or get closed by the OS? Check the console for NIP-46 related errors (`NostrConnectSignerWrapper` logs, connection closed messages).
    - [ ] Try keeping the signer app active in the foreground when sending the DM.
- [ ] **Detailed Mobile Console Logs:**
    - [ ] When sending a challenge/acceptance from mobile, look closely at the console logs *immediately following* the "Manual NIP-04 encryption... successful" message.
    - [ ] Are there any errors related to `event.publish()`, the specific signer (`NostrConnectSignerWrapper`), or WebSocket communication right after attempting to publish? NDK's publish is often fire-and-forget, but errors might still surface.
- [ ] **Verify Event on Relays:**
    - [ ] After the mobile app logs that the challenge/acceptance was sent, copy the logged `nevent` ID.
    - [ ] Use an external Nostr client or block explorer (like `astral.ninja`, `nostree.me`, `nos.social`) to search for that specific `nevent` ID on the relays you have configured in Zapslingers.
    - [ ] Does the event appear on *any* of the relays shortly after sending? If not, the publish definitely failed. If it appears on some but not others, it indicates relay propagation issues.
- [ ] **Signer Comparison (If Possible):**
    - [ ] If you can use a NIP-07 extension in your mobile browser, try logging in via NIP-07 on mobile and sending a challenge. Does it arrive? This helps isolate if the problem is specific to the NIP-46 signing path on mobile.

### Test Case: Multiplayer Game Event Synchronization (Reference)

**Current Debugging Focus (Historic - Resolved):**
*   ~~Primary: The continuous firing loop of P0's ship on P1's screen after P1 receives P0's initial FIRE event.~~
*   ~~Secondary: P0 misinterpreting P1's FIRE event and firing from its own ship.~~

**Future UX Considerations (For Later Planning):**
*   **Signer Request Timing:** Consider triggering Nostr signer requests for game communication permissions immediately upon the user selecting 'Multiplayer' mode from the `MainMenuScreen.tsx`, rather than waiting for a challenge to be sent/received from `LobbyScreen.tsx`. This might streamline the initial lobby interaction and reduce perceived delays before gameplay can commence, especially if fullscreen transitions are also desired early.
