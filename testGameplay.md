'use strict';
# Testing Current Gameplay & Connection Flow

This document describes how to test the Nostr challenge handshake, the transition to the `GameScreen`, and multiplayer interactions.

**Update LATEST - {{CURRENT_DATE_TIME}}**
*   **DM Flow & Seed Sync STABLE:** Lobby-to-GameScreen transition and `finalSeed` synchronization are stable.
*   **P0 Publishing FIRE Events CONFIRMED:** P0 successfully publishes "FIRE" (Kind 30080) events.
*   **P1 Initial Event Reception CONFIRMED:** P1 client **DOES receive "FIRE" events** from P0 via the direct NDK subscription in `useGameLogic.ts`.
*   **MAJOR STABILITY IMPROVEMENT:** Recent fixes in `App.tsx` (stabilizing `onGameEnd` prop, resilient `GameScreen` mounting) have significantly reduced component re-initializations and "too many concurrent REQs" errors from relays. This has led to a much more stable multiplayer experience.
*   **BUG 1 (Loop on P1 - POTENTIALLY RESOLVED/IMPROVED):** The "P0 Continuous Firing Loop on P1 Screen" issue, previously observed after P1 processed P0's event, appears to be resolved or significantly improved with the new stability. Needs thorough testing.
*   **BUG 2 (P0 Misinterprets P1 Event - POTENTIALLY RESOLVED/IMPROVED):** The issue where P0 fired P1's shot also appears to be resolved or significantly improved. Needs thorough testing.
*   **Historical Tracers:** Working as intended. Traces are now correctly reset for new game instances.
*   **Current User Observation:** The game feels very responsive, almost like a WEGO (simultaneous turn) model.

**Current Test Goals & To-Do List:**

1.  **Verify Multiplayer Sync Stability (TOP PRIORITY):**
    *   Thoroughly test the current player-to-player synchronization.
    *   Observe for any remaining instances of the old loop behaviors (BUG 1) or shot misattribution (BUG 2) under various conditions.
    *   Confirm that both players see consistent game actions and outcomes.
    *   Test across different network conditions if possible.

2.  **Verify UI Controls (HIGH PRIORITY):**
    *   PC: Confirm keyboard controls for aiming, power, and abilities are fully functional for the active player.
    *   Mobile: Confirm Joystick for aiming/power and Action Buttons for abilities are fully functional for the active player.
    *   Ensure "Waiting for opponent" cues and turn indicators are clear.

3.  **Assess Current Gameplay Model (IGO vs. WEGO feel):**
    *   While the user notes a "WEGO feel," analyze the current implementation in `useGameLogic.ts`.
    *   Is it a very fast IGO, or does it have foundational elements of WEGO?
    *   This assessment will inform how to proceed with implementing the full Zapslingers ruleset (HP, abilities, win conditions).

4.  **Implement Full Zapslingers Rules (Next Major Feature Phase):**
    *   Based on the assessed gameplay model, integrate:
        *   HP system and ability costs/effects.
        *   Detailed win/loss conditions per round.
        *   Vulnerability mechanics.
        *   Turn structure (e.g., 5-shot limit per round if IGO, or simultaneous submission timers if WEGO).
        *   Sudden Death.

5.  **Plan & Test Mirrored Gameplay (Future Step, After Core Gameplay Solidified):**
    *   Design Discussion: Finalize how mirroring will be triggered.
    *   Implementation & Testing.

**Previously Verified (Considered Stable):**
*   Lobby-to-GameScreen Transition
*   Deterministic Seed Generation (`finalSeed`)
*   P0 Publishing FIRE (Kind 30080) & shotResolved (Kind 30081) Events (Note: shotResolved publishing was temporarily disabled for some tests, ensure it's re-enabled and tested if needed).

**Prerequisites:**

- [x] Two separate devices or browser profiles/windows (e.g., PC and a mobile phone).
- [x] Two distinct Nostr accounts, accessible via NIP-07 extension (for PC) or a NIP-46 signer (for mobile). HTTPS setup for local dev server is functional.
- [x] Access to the running Zapslingers application on both instances.
- [x] Know the `npub` or hex `pubkey` of the other player.
- [x] Both clients configured to use at least one common, reliable, public Nostr relay.
- [ ] **Ensure images/assets load correctly on both devices.** (Believed resolved, but good to keep an eye on).

**Test Procedure (Lobby Flow - Stable):**

- [x] **Login (Both Users):**
    - [x] Both users log in to Zapslingers.
- [x] **Navigate to Lobby (Both Users):**
    - [x] Both users navigate from the Main Menu to the Multiplayer Lobby.
- [x] **Initiate Challenge (User 1 - Challenger):**
    - [x] User 1 enters User 2\'s `npub` or hex `pubkey`.
    - [x] User 1 clicks "Send Challenge".
    *   **Expected for User 1:** Sees "Challenge sent... Waiting for acceptance".
- [x] **Accept Challenge (User 2 - Challenged):**
    - [x] **Expected for User 2:** Sees "Incoming challenge from: [User 1 npub]".
    - [x] User 2 clicks "Accept Challenge".
    - [x] **Expected for User 2:** Navigates to `GameScreen`.
- [x] **Verify Challenger's Transition (User 1 - Challenger):**
    - [x] **Expected for User 1 (upon User 2's acceptance):** Navigates to `GameScreen`.
    - [x] **(Verification Step):** Confirm both players are on the `GameScreen`.

**Next Focus: In-Game Stability & Controls (As of {{CURRENT_DATE_TIME}}):**
*   Verify the resolution of BUG 1 (P0 continuous firing loop on P1).
*   Verify the resolution of BUG 2 (P0 misinterprets P1's shot).
*   Thoroughly test UI controls on PC and Mobile.

**Expected Outcome (After ALL Bug Fixes & For This Test Document):**

*   **Lobby Flow Success:** Both players transition to the `GameScreen` smoothly.
*   **Game State Synchronized:** Both players see the exact same level layout (planets, ships) *due to shared seed*.
*   **NDK Relays Connected & `pool.relays` Map Populated:** NDK successfully connects to relays, AND its `pool.relays` Map remains populated and is correctly read, enabling Nostr event communication attempts.
*   **Controls Functional:** PC keyboard controls and Mobile joystick/buttons work as intended for the active player.
*   **Basic IGO Sync:** Fire actions from one player are reflected on the other player's screen with identical outcomes, **without looping behavior or misattributed shots.**
*   **Mirrored View (Future):** Player 2 will have a horizontally mirrored view for a consistent play experience.
*   **Future Goal (Simultaneous Turns):** Both players can independently plan their shots, submit them, and then see both shots resolve simultaneously.

**Known Limitations (General):**

*   **Full Game State Sync:** Beyond initial setup and fire/action submission, comprehensive synchronization of physics results, HP, score, etc., for a WEGO model is not yet implemented. The current simulation is largely client-side after initial action broadcast.

This test document focuses on verifying the new stability, confirming the resolution of previous critical bugs, testing UI controls, and then planning the implementation of the full Zapslingers ruleset.

## Troubleshooting Mobile DM Sending Failures

(This section remains as is, but preface it with a note that current debugging is focused on NIP-07 on desktop/laptop for simplicity).
**Note:** Current primary debugging for the Lobby-to-Game flow and seed generation is focused on NIP-07 on desktop/laptop environments to simplify troubleshooting. NIP-46 issues can be revisited once the core flow is stable.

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

**Current Debugging Focus (Historic - Potentially Resolved):**
*   ~~Primary: The continuous firing loop of P0's ship on P1's screen after P1 receives P0's initial FIRE event.~~
*   ~~Secondary: P0 misinterpreting P1's FIRE event and firing from its own ship.~~
