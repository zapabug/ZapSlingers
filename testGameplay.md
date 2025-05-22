'use strict';
# Testing Current Gameplay & Connection Flow

This document describes how to test the Nostr challenge handshake, the transition to the `GameScreen`, and initial multiplayer interactions.

**Update LATEST - 2024-05-22 21:00:00 UTC**
*   **DM Flow & Seed Sync STABLE:** Lobby-to-GameScreen transition and `finalSeed` synchronization are stable.
*   **P0 Publishing FIRE Events CONFIRMED:** P0 successfully publishes "FIRE" (Kind 30080) events.
*   **P1 Initial Event Reception CONFIRMED:** P1 client **DOES receive the initial "FIRE" event** from P0 via the direct NDK subscription in `useGameLogic.ts`.
*   **CRITICAL BUG 1 (Loop on P1): P0 Continuous Firing Loop on P1 Screen (PERSISTS):** After P1 receives and processes P0's initial "FIRE" event, P0's ship on P1's screen enters a state of continuously firing straight ahead. Hypothesis: A tracer (potentially active tracer distinct from historical) is re-rendering and causing a loop.
*   **CRITICAL BUG 2 (P0 Misinterprets P1 Event): P0 Fires P1's Shot (PERSISTS):** When P1 fires, P0 processes this event as if P0 itself fired the shot from its own ship.
*   **Historical Tracers:** Working as intended.

**Current Test Goals & To-Do List:**

1.  **Resolve P0 Continuous Firing Loop on P1 (CRITICAL BUG 1 - TOP PRIORITY):**
    *   **Problem:** After P1 receives P0's initial "FIRE" event, P0's ship on P1's screen continuously fires.
    *   **Current Hypothesis:** A re-rendering tracer (possibly the active projectile tracer) is involved in a loop within `useGameLogic.ts` or `GameRenderer.tsx` after event processing.
    *   **Debugging Strategy:**
        1.  Inspect the `useEffect` managing the NDK subscription in `useGameLogic.ts` and its dependencies. Although P1 receives the first event, could subsequent re-renders/re-subscriptions be incorrectly re-processing the *same* event or an unstable dependency related to rendering (like a tracer update function) be causing the loop?
        2.  Examine `useShotTracers.ts` and how its state/handlers (especially for active tracers) are used and updated by `useGameLogic.ts` and `GameRenderer.tsx`. Is there an unstable callback or state update that could trigger re-renders leading to the loop?
        3.  When P0's "FIRE" event is processed on P1, trace how the projectile is created, how its tracer is initiated, and what state changes occur that might feed back into the NDK subscription or rendering loop.

2.  **Resolve P0 Misinterpreting P1's FIRE Event (CRITICAL BUG 2 - HIGH PRIORITY):**
    *   **Problem:** When P1 fires, P0 processes this event as if P0 itself fired the shot from P0's ship.
    *   **Debugging Strategy:**
        1.  On P0's client, when an event from P1 is received in `useGameLogic.ts`, log the raw event data and how it's being processed. Check if `senderPubkey` or other identifiers are being correctly used to distinguish P1's actions from P0's own potential actions.
        2.  Verify that player indices and pubkeys are correctly mapped and utilized when P0 processes an incoming event from P1 to fire a projectile or update game state.

3.  **Verify UI Controls (After Critical Bugs Fixed):**
    *   [ ] PC: Keyboard controls for aiming, power, and abilities are functional for the active player.
    *   [ ] Mobile: Joystick for aiming/power and Action Buttons for abilities are functional for the active player.
4.  **Verify Basic IGO Fire Sync (After Critical Bugs & UI Controls Confirmed):**
    *   [ ] Verify basic IGO (turn-by-turn) fire actions are published and seen by both players, resulting in identical projectile paths on their synchronized game worlds.

5.  **Plan & Test Mirrored Gameplay (Future Step, After Basic Sync Verified):**
    *   [ ] **Design Discussion:** Finalize how mirroring will be triggered (e.g., for player index 1).
    *   [ ] **Implementation:** Apply visual mirroring at the rendering stage for the designated player.
    *   [ ] **Input Handling:** Ensure input for the mirrored player is correctly un-mirrored.
    *   [ ] **Testing:** Verify gameplay (controls, projectile paths, interactions) is correct and intuitive for the player with the mirrored view.

**Previously Verified (Considered Stable):**
*   **Lobby-to-GameScreen Transition**
*   **Deterministic Seed Generation (`finalSeed`)**
*   **NDK `pool.relays` Map Availability on P0 & P1 (initial check)**
*   **P0 Publishing FIRE (Kind 30080) & shotResolved (Kind 30081) Events**

**Prerequisites:**

- [x] Two separate devices or browser profiles/windows (e.g., PC and a mobile phone).
- [x] Two distinct Nostr accounts, accessible via NIP-07 extension (for PC) or a NIP-46 signer (for mobile). HTTPS setup for local dev server is functional.
- [x] Access to the running Zapslingers application on both instances.
- [x] Know the `npub` or hex `pubkey` of the other player.
- [x] Both clients configured to use at least one common, reliable, public Nostr relay.
- [ ] **Ensure images/assets load correctly on both devices.** (Believed resolved, but good to keep an eye on).

**Test Procedure (Lobby Flow - Considered Stable):**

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

**Next Focus: In-Game Bugs (As of 2024-05-22 21:00 UTC):**
*   [ ] **BUG 1 (PRIMARY - Loop on P1): P0 Continuous Firing on P1's Screen:**
    *   [X] P0 Client successfully publishes FIRE (Kind 30080) event.
    *   [X] P1 Client *receives* the initial FIRE event from P0.
    *   [ ] After P1 processes P0's event, P0's ship on P1's screen continuously fires. Suspect tracer re-render loop.
*   [ ] **BUG 2 (HIGH PRIORITY - P0 Misinterprets P1 Event): P0 Fires P1's Shot:** When P1 shoots, P0 renders it as if P0 shot from its own ship.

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

This test document focuses on resolving the Lobby-to-Game transition, implementing deterministic game world generation, **resolving the P1 client-side NDK event subscription issue**, and then moving towards testing UI controls and basic action synchronization. The concept of a mirrored view for one player is planned for after these foundational elements are stable.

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

### Test Case: Multiplayer Game Event Synchronization (Kind 30080 for FIRE, 30081 for shotResolved)

**Objective:** Verify that both players (P0 and P1) can send and receive game-specific events via Nostr, correctly filtered by `activeGameSeed`.
(Note: P1 receiving is currently the blocker).

**Preconditions:**
*   Two clients (e.g., two browser windows or two devices).
*   Both clients are connected to the Nostr network via NDK and have working relays.
*   Both clients have successfully completed the DM challenge/acceptance flow, establishing a common `activeGameSeed`.
*   Game screen is loaded on both clients with the `activeGameSeed` passed to `useGameLogic`.

**Steps & Expected Results:**

1.  **P1 Client (Challenger/Subscriber) - Monitor NDK Subscription (RAW):**
    *   **Action:** Observe P1's console logs when `useGameLogic` initializes its raw `ndk.subscribe()`.
    *   **Expected Log (P1):** `[Client useGameLogic DEBUG P1] Attempting RAW NDK subscription with filter: {kinds: [30080], authors: [<P0_PUBKEY_HERE>] ...}`.

2.  **P0 Client (Challenged/Publisher) - Publish "FIRE" Event (Kind 30080):**
    *   **Action:** P0 performs a "FIRE" action in the game.
    *   **Expected Log (P0):** `[Client useGameLogic] FIRE event (ID: ...) published to X relays. Event: {kind: 30080, ...}`.

3.  **P1 Client (Challenger/Subscriber) - Verify Event Reception (RAW):**
    *   **Action:** Observe P1's console logs immediately after P0 publishes the "FIRE" event.
    *   **Expected Log (P1 - SUCCESS SCENARIO):**
        *   `[Client useGameLogic DEBUG P1] RAW NDK EVENT RECEIVED: {kind: 30080, pubkey: <P0_PUBKEY_HERE> ...}` (event details for the FIRE event).
        *   Subsequent processing logs for the FIRE event.
    *   **Current Actual Log (P1 - FAILURE SCENARIO - As of 2024-05-22 20:30:00 UTC):**
        *   No `RAW NDK EVENT RECEIVED` log (or equivalent console output from the `on('event')` callback in `useGameLogic.ts`) for P0's FIRE or SHOT_RESOLVED events.
        *   The logic within P1's `ndk.subscribe(...).on('event', ...)` in `useGameLogic.ts` is not triggered by events from P0.
        *   (Anticipated, if events were received) P0's ship would likely start its continuous firing loop on P1's screen.

4.  **External Verification (Re-confirm with new kinds if necessary):**
    *   **Action:** Use a generic Nostr client.
    *   Subscribe to: `kinds: [30080, 30081], authors: [<P0_PUBKEY>]`, `'#d': [<ACTIVE_GAME_SEED>]`.
    *   **Result (Expected):** External client successfully receives both FIRE (30080) and shotResolved (30081) events from P0.

**Current Debugging Focus (Per User Update):**
*   **Primary:** The continuous firing loop of P0's ship on P1's screen after P1 receives P0's initial FIRE event. Hypothesis involves a tracer re-rendering loop.
*   **Secondary:** P0 misinterpreting P1's FIRE event and firing from its own ship.
