'use strict';
# Testing Current Gameplay & Connection Flow

This document describes how to test the Nostr challenge handshake and the transition to the `GameScreen`.
**The primary bug currently under investigation is the Challenger (User 1) getting stuck in the Lobby after the Challenged player (User 2) accepts the challenge.**

**Goal for this Test:**
1.  Verify User 2 (Challenged) transitions to `GameScreen` upon accepting a challenge.
2.  Verify User 1 (Challenger) *also* transitions to `GameScreen` after User 2 accepts. (THIS IS THE CURRENT BUGGY PART)
3.  Once both are in `GameScreen`, verify basic control of assigned ships and that individual fire actions are seen by both players (as a precursor to simultaneous turn logic).

**Prerequisites:**

- [ ] Two separate devices or browser profiles/windows.
- [ ] Two distinct Nostr accounts, accessible via NIP-07 extension. (Focusing on NIP-07 to simplify debugging, NIP-46 can be re-tested later).
- [ ] Access to the running Zapslingers application on both instances.
- [ ] Know the `npub` or hex `pubkey` of the other player.
- [ ] Both clients configured to use at least one common, reliable, public Nostr relay.

**Test Procedure:**

- [ ] **Login (Both Users):**
    - [ ] Both users log in to Zapslingers using the NIP-07 browser extension.
- [ ] **Navigate to Lobby (Both Users):**
    - [ ] Both users navigate from the Main Menu to the Multiplayer Lobby.
- [ ] **Initiate Challenge (User 1 - Challenger):**
    - [ ] User 1 enters User 2's `npub` or hex `pubkey`.
    - [ ] User 1 clicks "Send Challenge".
    - [ ] **Expected for User 1:** Sees "Challenge sent... Waiting for acceptance" message. Console logs should indicate challenge DM published. `activeSentChallenge` should be set in `ChallengeHandler`.
- [ ] **Accept Challenge (User 2 - Challenged):**
    - [ ] **Expected for User 2:** Sees "Incoming challenge from: [User 1 npub]". Console logs should show challenge DM received and decrypted. `activeReceivedChallenge` set.
    - [ ] User 2 clicks "Accept Challenge".
    - [ ] **Expected for User 2:**
        - [ ] Console logs indicate acceptance DM sent to User 1 (should be encrypted and tagged with User 1's original challenge event ID).
        - [ ] User 2's client calls `onChallengeAccepted` (from `App.tsx`) and navigates to `GameScreen`.
        - [ ] On `GameScreen`, User 2's controls might be initially disabled if they are Player 1 and Player 0 is supposed to act first (current IGO logic), or if waiting for a "both players ready" signal (future WEGO logic). The key is they *reach* `GameScreen`.
- [ ] **Verify Challenger's Transition (User 1 - Challenger):**
    - [ ] **THIS IS THE CRITICAL TEST POINT FOR THE BUG.**
    - [ ] **Expected for User 1 (upon User 2's acceptance):**
        - [ ] Console logs show User 2's acceptance DM received.
        - [ ] Console logs show successful decryption of the acceptance DM.
        - [ ] Console logs show `ChallengeHandler` matching the acceptance DM to the `activeSentChallenge` (checking `t-tag`).
        - [ ] `ChallengeHandler` calls its `onChallengeAccepted` prop.
        - [ ] `App.tsx`'s `handleChallengeAccepted` function is triggered, setting state to navigate User 1 to `GameScreen`.
        - [ ] User 1's UI transitions from `LobbyScreen` to `GameScreen`.
    - [ ] **Current Bug:** User 1 remains stuck on `LobbyScreen`. Identify missing console logs or errors on User 1's client.
- [ ] **Once Both in GameScreen (Future State, after bug fix):**
    - [ ] Observe ship colors/positions (Player 0 vs Player 1 based on sorted pubkeys).
    - [ ] **Intended Simultaneous Gameplay (Not Yet Implemented):**
        - [ ] Both players should be able to aim simultaneously.
        - [ ] Both players should "submit" their actions.
        - [ ] Once both actions are submitted and received by the other client, both projectiles should render and resolve simultaneously on both screens.
    - [ ] **Current Testable State (Basic Fire Sync - IGO remnant):**
        - [ ] **Player 0:** Use controls. Verify their assigned ship responds. Fire. Projectile should appear on both screens.
        - [ ] **Player 1:** (After Player 0's turn, if current IGO logic allows) Use controls. Verify their ship responds. Fire. Projectile should appear on both screens.
    - [ ] Check that `ActionButtons` UI reflects the state of the locally controlled ship (if/when turns allow).

**Expected Outcome (After Bug Fixes & For This Test Document):**

*   **Lobby Flow Success:** Both players transition to the `GameScreen` after the challenge acceptance.
*   **Initial Game State (Post-Bug Fix):** The game screen loads. Depending on the interim state of `useGameLogic` (whether it's still IGO or partially WEGO), one player might have initial control, or both might be in a planning phase.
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
