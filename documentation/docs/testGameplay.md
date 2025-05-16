'use strict';
# Testing Current Gameplay & Connection Flow

This document describes how to test the Nostr challenge handshake, the transition to the `GameScreen`, and initial multiplayer interactions.
**Update (May 16, 2024): The primary bug where the Challenger (User 1) was getting stuck in the Lobby after User 2 accepted HAS BEEN RESOLVED. Both users now successfully transition to `GameScreen`.**

**Current Test Goals (Post Lobby Fix):**
1.  Verify both users transition to `GameScreen` smoothly after challenge acceptance.
2.  **Verify game generation synchronization:** Ensure both players see the identical game world (planet placements, etc.). **This is the NEW primary bug.**
3.  **Verify UI controls:**
    *   PC: Keyboard controls for aiming, power, and abilities are functional.
    *   Mobile: Joystick for aiming/power and Action Buttons for abilities are functional.
    **These are also NEW primary bugs.**
4.  Once game state is synced and controls are working, verify basic IGO (turn-by-turn) fire actions are seen by both players.

**Prerequisites:**

- [x] Two separate devices or browser profiles/windows (e.g., PC and a mobile phone).
- [x] Two distinct Nostr accounts, accessible via NIP-07 extension (for PC) or a NIP-46 signer (for mobile, if testing that flow specifically). **HTTPS setup for local dev server is now working, which should improve NIP-46 reliability over LAN.**
- [x] Access to the running Zapslingers application on both instances (e.g., `https://localhost:5173` on PC, `https://<YOUR_PC_IP>:5173` on mobile).
- [x] Know the `npub` or hex `pubkey` of the other player.
- [x] Both clients configured to use at least one common, reliable, public Nostr relay.
- [ ] **Ensure images/assets load correctly on both devices.** (This was a previous issue, now believed to be resolved with `assetPath.ts` and HTTPS fixes).

**Test Procedure:**

- [x] **Login (Both Users):**
    - [x] Both users log in to Zapslingers.
- [x] **Navigate to Lobby (Both Users):**
    - [x] Both users navigate from the Main Menu to the Multiplayer Lobby.
- [x] **Initiate Challenge (User 1 - Challenger):**
    - [x] User 1 enters User 2's `npub` or hex `pubkey`.
    - [x] User 1 clicks "Send Challenge".
    - [x] **Expected for User 1:** Sees "Challenge sent... Waiting for acceptance".
- [x] **Accept Challenge (User 2 - Challenged):**
    - [x] **Expected for User 2:** Sees "Incoming challenge from: [User 1 npub]".
    - [x] User 2 clicks "Accept Challenge".
    - [x] **Expected for User 2:** Navigates to `GameScreen`.
- [x] **Verify Challenger's Transition (User 1 - Challenger):**
    - [x] **Expected for User 1 (upon User 2's acceptance):** Navigates to `GameScreen`.
    - [ ] **(Verification Step):** Confirm both players are on the `GameScreen`.

- [ ] **Once Both in GameScreen:**
    - [ ] **BUG 1: Game State Synchronization:**
        - [ ] **Action:** Carefully compare the game setup on both screens. Are planet positions, sizes, and types identical? Are ship starting positions identical?
        - [ ] **Expected:** The game world should be an exact mirror on both devices.
        - [ ] **Current Bug:** Planet placements (and potentially other game elements) are different.
    - [ ] **BUG 2: UI Controls - PC (User 1 or User 2, whoever is on PC):**
        - [ ] **Action:** Attempt to use keyboard controls (Left/Right for angle, Up/Down for power, A/S/D for abilities if applicable to the current player).
        - [ ] **Expected:** Ship aims, power changes, abilities can be selected/activated via keyboard.
        - [ ] **Current Bug:** Keyboard controls are reported as missing or non-functional.
    - [ ] **BUG 3: UI Controls - Mobile (User 1 or User 2, whoever is on Mobile):**
        - [ ] **Action:** Attempt to use the on-screen joystick for aiming/power and the action buttons for abilities (if applicable).
        - [ ] **Expected:** Joystick controls ship aim/power. Action buttons select/activate abilities.
        - [ ] **Current Bug:** Joystick and/or action buttons are reported as missing or non-functional.

    - [ ] **Testable State (Basic Fire Sync - IGO remnant, *after above bugs are fixed*):**
        - [ ] **Player 0:** Use controls. Verify their assigned ship responds. Fire. Projectile should appear on both screens (and follow the same path, assuming physics are deterministic with same inputs).
        - [ ] **Player 1:** (After Player 0's turn) Use controls. Verify their ship responds. Fire. Projectile should appear on both screens.

**Expected Outcome (After ALL Bug Fixes & For This Test Document):**

*   **Lobby Flow Success:** Both players transition to the `GameScreen` smoothly.
*   **Game State Synchronized:** Both players see the exact same level layout (planets, ships).
*   **Controls Functional:** PC keyboard controls and Mobile joystick/buttons work as intended for the active player.
*   **Basic IGO Sync:** Fire actions from one player are reflected on the other player's screen.
*   **Future Goal (Simultaneous Turns):** Both players can independently plan their shots, submit them, and then see both shots resolve simultaneously.

**Known Limitations (General):**

*   **Full Game State Sync:** Beyond initial fire/action submission, comprehensive synchronization of physics results, HP, score, etc., for a WEGO model is not yet implemented. The current simulation is largely client-side after initial action broadcast.

This test document focuses on resolving the Lobby-to-Game transition and then moving towards testing the (eventual) simultaneous turn mechanics.

## Troubleshooting Mobile DM Sending Failures

(This section remains as is, but preface it with a note that current debugging is focused on NIP-07 on desktop/laptop for simplicity).
**Note:** Current primary debugging for the Lobby-to-Game flow is focused on NIP-07 on desktop/laptop environments to simplify troubleshooting. NIP-46 issues can be revisited once the core flow is stable.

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
