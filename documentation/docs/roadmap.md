**Zapslingers Development Roadmap (React/TS/NDK/matter-js - 2D Canvas)**

**Phase 1: Core Zapslingers Mechanics (Local Play - Mostly Complete)**

*   **Goal:** Implement the core local gameplay loop for Zapslingers, including physics, controls, and basic game rules.
*   **Key Steps:**
    - [x] **Setup & Rendering:** Integrate `matter-js`, HTML Canvas (`GameRenderer`), UI overlays.
    - [x] **Assets:** Load game assets (`useGameAssets`). Placeholder visuals currently used.
    - [x] **Physics Engine (`useMatterPhysics`):** Initialize engine, implement custom tuned gravity, handle basic collisions, implement projectile timeout.
    - [x] **Level Setup (`useGameInitialization`):** Random ship/planet placement, wide viewport.
    - [x] **Controls & Firing:** Implement aiming/power controls and projectile firing.
    - [x] **Aiming Aids (`useShotTracers`):** Render historical traces and active trails.
    - [x] **Zapslingers Rules (Partial):** Implement HP as resource, ability selection UI/logic, basic win condition callback.
    - [x] **Authentication (`useAuth`):** Implement NIP-07/NIP-46/nsec login.
    - [x] **Lobby:** Implement `LobbyScreen`.
    - [x] **Challenges (`ChallengeHandler`):** Implement basic DM challenge handling.
    - [x] **Viewport/Camera (`useDynamicViewport`):** Implement adaptive zoom/pan.
    - [x] **PWA Setup:** Configure `vite-plugin-pwa`.
    - [x] **Practice Mode:** Implement full practice mode logic (Best of 3 rounds, scoring, HP tie-breaker, alternating start, opponent display).

**Phase 2: Nostr Integration & Gameplay Completion (Current Focus)**

*   **Goal:** Integrate Nostr for multiplayer, complete Zapslingers ruleset, implement payments, and test thoroughly.
*   **Key Steps:**
    - [ ] **Visuals:** Render actual sprites/assets in `GameRenderer`. - *(Next Immediate Step)*
    - [ ] **Nostr Login Testing:** Debug and verify login flows (`useAuth`) on mobile devices.
    - [ ] **Matchmaking:** Implement full DM (`kind:4`) challenge flow (Accept/Reject) in `ChallengeHandler`/`LobbyScreen`.
    - [ ] **Wagering (NUT-18):** Define and implement backend service API, integrate frontend flow for payment requests/verification.
    - [ ] **Turn Synchronization (Full):**
        - [ ] Implement robust turn state management (Aiming, Waiting, Resolving). 
        - [ ] Send/Receive move submissions (`kind:30079`) and coordinate start of resolution phase.
        - [ ] Synchronize simulation results: Send/Receive completed path data (`kind:30079`) for opponent historical traces. 
        - [ ] Ensure game state (HP changes, hits) is consistently updated based on synchronized results.
        - [ ] Handle turn timers.
    - [ ] **Zapslingers Rules Completion:** Implement ability physics effects, full win conditions (HP/Vulnerability), Vulnerability state, ability limits, turn timer/limits, Sudden Death.
    - [ ] **Lobby Refinement:** Potentially refine challenge UI.

**Phase 3: Polish & Refinement**

*   **Goal:** Improve the user experience, add visual/audio flair, and finalize testing.
*   **Key Steps:**
    - [ ] **Visual Polish:** Add 2D sprite animations, particle effects, UI transitions.
    - [ ] **Sound Effects:** Integrate sound effects.
    - [ ] **Advanced Levels:** Add SLINGER planets, moving planets.
    - [ ] **Error Handling:** Improve Nostr/payment/game error handling robustness.
    - [ ] **Tutorials/Onboarding:** Implement help popups or guides.
    - [ ] **Testing:** Thoroughly test game balance, Nostr interactions, payments, and mobile responsiveness.

This roadmap reflects the current state where the local Zapslingers core is built, and the focus is now on completing the gameplay rules and integrating Nostr/payments.
