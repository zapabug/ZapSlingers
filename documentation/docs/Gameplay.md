# Zapslingers: Gameplay Mechanics

This document outlines the core gameplay loop and dynamics for Zapslingers.

**Current Status (Implementation):**
*   [x] Core game state management and logic handlers (aim, fire, abilities, hit detection, round structure, scoring) extracted to `useGameLogic` hook.
*   [x] `PracticeScreen` uses `useGameLogic` in `\'practice\'` mode. ***Status: Tested and operational.*** Provides a turn-based local gameplay loop on a **2D Canvas** featuring:
    *   [x] Best of 3 rounds format.
    *   [x] Scoring based on round wins.
    *   [x] HP tie-breaker if scores are tied after 3 rounds.
    *   [x] Alternating starting player each round.
    *   [x] Opponent profile display based on a predefined Npub (currently fiatjaf).
    *   [x] Keyboard controls updated: Left/Right for angle, Up/Down for power. Player 2 controls inverted.
*   [x] `GameScreen` uses `useGameLogic` in `\'multiplayer\'` mode. **Successfully refactored and builds.**
    *   [x] Allows simultaneous local control (each player controls their assigned ship).
    *   [x] Basic network sync for individual fire actions (`kind:30079`) is implemented within `useGameLogic`. This currently functions as a temporary IGO (I Go, You Go) style sync.
    *   [x] **Challenge Flow Update:** Nostr DM communication (`kind:4`) for the lobby challenge/acceptance flow is **now working reliably in both directions (PC <-> Phone)**. Both players successfully reach the `GameScreen`.
    *   [x] **Seed for Game Generation Sync:** Synchronized game world generation achieved using `event.id`-based seed exchange. Worlds are now identical.
    *   **Current Debugging Focus (Post-DM & Seed Fixes):**
        *   [x] **Event Reception:** Phone (Player 1) is not receiving `FIRE` events from PC (Player 0), causing the game to stall. PC correctly switches turns locally.
        *   [x] UI Controls (PC): Keyboard controls are missing/broken.
        *   [x] UI Controls (Mobile): Joystick and action buttons are stable. need to implement drag anywhere to aim not necessarily from joystic overlay, overlay should reflect drag direction and degrees of aim.
    *   **Next Major Step (After Event Reception & UI Controls are Fixed):**
        *   [x] Refine `useGameLogic.ts` for a robust IGO (turn-by-turn) multiplayer experience.
        *   [x] Subsequently, a WEGO (simultaneous turn execution) model could be developed.**no longer needed** might be implemented for some chalenges or other gamemodes in the future*
*   [x] Physics engine (`matter-js` via `useMatterPhysics` hook, called by `useGameLogic`) handles custom planetary gravity, collisions, projectile timeout, and dynamic viewport.
*   [x] Random level generation (`useGameInitialization` hook, called by `useGameLogic`) places ships and planets. **Now synchronized in multiplayer.**
*   [x] Aiming controls (**Left/Right for angle, Up/Down for power** via UI/keyboard) and firing are functional (routed via `useGameLogic`). **UI elements for these controls are currently missing/broken on some platforms, and visual cues for whose turn it is / waiting status are needed on mobile.**
*   [x] Active/Historical shot tracers (`useShotTracers` hook, state managed by `useGameLogic`) are displayed.
*   [x] Basic Zapslingers rules are partially implemented within `useGameLogic`: HP system used as ability resource, ability selection UI/logic works, standard hits trigger win callback.
*   [x] Nostr login (`useAuth`) is implemented. HTTPS setup for Vite dev server is now functional, improving NIP-46 reliability over local networks.
*   [x] Lobby screen (`LobbyScreen`) displays user ID and hosts the challenge component.
    *   [x] QR Code Reader (`QRCodeReader` using `html5-qrcode`) for scanning opponent npubs is now fully functional. Camera opens correctly (preferring rear), scans successfully, and provides an improved user experience (e.g., fewer clicks).
*   [x] Nostr Challenge/Acceptance handshake (`ChallengeHandler`) via DMs (`kind:4`).
*   **Remaining Implementation Focus (after current game sync & control issues):**
    *   [x] **Gameplay Model Refinement (`useGameLogic.ts`):** Implement a robust IGO (turn-by-turn) model for general multiplayer. Then, potentially develop a WEGO (simultaneous turn) model, possibly for a tournament mode. This includes full state synchronization (actions, physics results, scores, HP, ability effects) for the chosen model(s).
    *   [x] **Testing:** Verify `PracticeScreen`. Extensively test the implemented multiplayer model(s).**practice screeen is complete with its own rule set**
    *   [x] Full Zapslingers Rules: Implement detailed ability effects, refine win conditions for chosen model(s), implement Sudden Death.**sudden death will be optional furder testing and relection needed**
    *   [ ] Wagering: Payment integration (NUT-18).**
    *   [ ] Visuals: Rendering actual ship/planet sprites, particle effects. (Note: Sprites are basic, particles pending)

**1. Core Concept (Zapslingers Target):**
   - A 2-player, turn-based space artillery game with **2D physics-based projectiles** affected by planet gravity.
   - Built for mobile-first experience, suitable for meetups. Rendered on an **HTML Canvas**.
   - Mandatory pre-paid wagering using eCash (NUT-18).

**2. Game Structure:**
   - **Format:** Best of 3 rounds. First player to win 2 rounds wins the match.
   - **Rounds:** Max 5 turns (shots) per player. Unresolved rounds go to Sudden Death.
   - **Levels:** Randomly generated planet layouts per round.
   - **Initial Ship Placement:** Randomly placed in side zones, facing each other.
   - **Pre-Game State:** Login -> `LobbyScreen` (Challenge/Practice).
   - **Planet Types & Gravity:**
     - Standard Planets: Solid, destroy projectiles.
     - SLINGER planets (Future): Pass-through outer layers, solid core.
     - Gravity Strength: Proportional to effective planet size, randomized per level.

**3. Turn Flow Models:**

   **3.1. Target WEGO Model (Simultaneous Turns - e.g., for Tournament Mode / Future Enhancement):**
   This WEGO (We Go) model, where both players plan and submit actions simultaneously, and then both actions resolve concurrently, is a target for `useGameLogic.ts` after current lobby DM issues are resolved and potentially after an initial IGO implementation.

   - **A. Planning & Action Submission Phase (Simultaneous & Independent):**
     - Both players concurrently and independently set their aim, power, and select an ability (if any).
     - Controls: Rotate ship (**Keyboard Left/Right**, Joystick), adjust Power (**Keyboard Up/Down**, Slider), select Ability (Buttons).
     - No trajectory preview for opponent's potential shot. Local player might see their own trajectory preview.
     - Last 10 historical shot traces are visible.
     - **Action Submission:** Players "commit" or "lock-in" their actions by clicking a "Fire" or "Submit" button. This sends their planned action (aim, power, ability) to the opponent via a Nostr event (e.g., a `kind:30079` with a specific `type: 'submitAction'` payload, tagged with match and turn identifiers).
   - **B. Resolution Phase (Synchronized & Concurrent):**
     - Triggered on each client once it has received the opponent's `'submitAction'` event for the current turn *and* the local player has also submitted their action.
     - Both clients then independently (but using the same set of inputs: board state + both player actions) command `useMatterPhysics` to launch both projectiles.
     - **Multiplayer (Current IGO remnant for context):** The existing fire actions sent/received via Nostr `kind:30079` (without a `submitAction` wrapper) represent a temporary, IGO-like sync and will be replaced by the chosen primary gameplay model's action submission and resolution flow.
     - **Visuals:** Distinct projectile colors/trails. Ability visuals TBD. Active trail (solid line). *(Goal: Particles)*.
     - **Simulation:** Physics engine calculates paths for *both* projectiles simultaneously under planetary gravity.
     - **Collision Detection (Target for WEGO):**
       - All collisions (Self-Hit, Opponent Hit, Planet Hit, Boundary Hit, Timeout) for both projectiles are determined.
       - Game state (HP, scores) is updated based on the combined outcomes of both shots.
     - **Path Recording:** Handled by `useShotTracers` for both projectiles.
     - **World Update:** (Future: Moving planets update position before next planning phase).
   - **C. Outcome & Next Turn Prep Phase:**
     - Last 10 shot traces (from previous turns) rendered.
     - Check round/match win conditions based on the Zapslingers rules applied to the outcomes of the simultaneous resolution.
     - If no match winner, prepare for the next turn cycle (e.g., clear submitted actions, potentially start a new turn timer).
     - If match winner, proceed to End Match screen.
     - If max turns reached and no round winner, proceed to Sudden Death.
   - **D. Sudden Death Phase (Target - End of Round 5 if no winner):**
     - Projectiles bounce off boundaries and planets.
     - Ships exert gravity.
     - First player hit loses the round (still resolved simultaneously if both fire).

   **3.2. Potential Initial IGO Model (Turn-by-Turn):**
   After DM communication is stable, a robust IGO model might be the first multiplayer implementation.

   - **A. Player Turn (e.g., Player 0):**
     - Player 0 aims, selects ability (if any), and fires.
     - Action (aim, power, ability) is sent via Nostr event to Player 1.
     - Player 0's client optimistically fires the projectile; `useMatterPhysics` simulates its path.
   - **B. Opponent Receives & Simulates (Player 1):**
     - Player 1's client receives Player 0's action event.
     - Player 1's client commands `useMatterPhysics` to fire Player 0's projectile based on received data.
   - **C. Resolution & State Update:**
     - Collision detection occurs on both clients (ideally yielding same result due to deterministic physics from same input).
     - Game state (HP, score) is updated. If Player 0 wins the round, this is determined.
     - Turn control explicitly passes to Player 1. A Nostr event might signal this, or it's inferred.
   - **D. Player 1's Turn:** Repeats A-C for Player 1.
   - **Synchronization:** Requires careful handling of turn indicators, ensuring opponent actions are processed before the local player can take another turn, and consistent game state updates based on received actions.

**4. Key Dynamics:**
   - Chosen Turn Model: IGO (potentially first) or WEGO (Tournament/Future) (Target).
   *   Center-Point Gravity: Tuned force based on effective planet radius.
   - Last Shot Trace: Key aiming aid.
   - Client-Side Simulation (Target for Multiplayer): Essential for chosen model. Both clients need to arrive at the same outcome given the same inputs.
   - Moving Planets (Future): Add dynamic challenge.
   - Randomized Gravity: Adds replayability.
   - Sudden Death (Target): Chaotic end-phase.

**5. Power-ups & Special Mechanics (Zapslingers Target):**
   - **HP System:** Resource for abilities (start 100 HP).
   - **Ability Activation Cost:** 25 HP.
   - **Usage Limits:** Max 3 total abilities per player per *match*, max 1 of each *type* (`splitter`, `gravity`, `plastic`).
   - **Vulnerability:** Player becomes Vulnerable after using >= 2 abilities in a match.
   - **Available Abilities (Target Effects):**
     - **Splitter:** Splits into 3 fragments after ~1.5s.
     - **Gravity (Magnetic):** Attracted towards opponent ship.
     - **Plastic:** Less affected by planet gravity, higher air friction.
   - **Win Conditions (To be adapted for chosen model, e.g., IGO or WEGO):**
      - Standard Projectile Hit: Contributes to round win (e.g. reduces HP, or if it's the only hit, wins round).
      - Ability Projectile Hit: Contributes to round win, potentially with bonus effect if opponent is Vulnerable.
      - Self-Hit: Penalty (e.g. lose HP, or if both self-hit in WEGO, could be a draw or based on timing if determinable).
      *Critical for WEGO: How to determine winner if both players hit each other or self-hit simultaneously.*
      at end of round 5 player can choose draw or suddden death*
      draw splits wager equaly minus the devcomission

**6. Specific Interactions (Target):**
   - Based on Zapslingers win conditions (See 5), adapted for chosen turn model.

**7. Visual Presentation & Camera:**
   - [x] **Rendering:** 2D physics/logic, rendered onto **HTML Canvas**.
   - [x] **Ship Appearance:** Currently triangles (Blue/Red). (Target: Sprites). sprites done
   - [x] **Aspect Ratio Handling:** Letterboxing/Pillarboxing to maintain 2400x1200 virtual aspect ratio. gone ist now rendering properly
   - [x] **Camera Control:** Dynamic pan/zoom implemented (`useDynamicViewport`). yes
   - [x] **Player Orientation:** Ships rotate directly based on input.
   - [ ] **Aesthetic:** Sci-Fi mechanical contraption (Da Vinci/Trebuchet) via 2D sprites/vectors. good idea but are just regular ships opensource images (Marking as [ ] as "regular opensource images" might not be the final target aesthetic)
   - [ ] **Future Enhancement:** 2D sprite animations. 

**8. Additional Notes:**
   - [ ] Focus on balance, replayability, mobile-first.
   - Nostr Communication (Target):
     - [x] Challenges/Acceptances: `kind:4` DMs (**Working reliably in both directions; both players reach game screen**).
     - [ ] In-Game Actions (IGO/WEGO): `kind:30079` (or similar) for turn actions/submissions, tagged appropriately.
     - [~] **Seed for Game Generation Sync:**
       **Strategy: "Two-Way Seed Part Exchange in Payload"**
       1.  **Challenger's Action:**
           *   When creating the initial challenge DM, generate `seedPart1`.
           *   `seedPart1` is derived from an encoding (e.g., `neventString.slice(-16)` on `event.encode()`) of their *outgoing* challenge event *before* DM payload encryption.
           *   Include `seedPart1` in the encrypted payload of the challenge DM.
           *   Store `seedPart1` locally.
       2.  **Challenged Player's Action:**
           *   Upon decrypting the challenge DM, extract `seedPart1`.
           *   Generate `seedPart2` derived from an encoding of the *incoming* challenge event *as they received it* (using the same derivation method).
           *   Include `seedPart2` in the encrypted payload of their acceptance DM.
           *   Locally combine `seedPart1` (received) and their own `seedPart2` to form `finalSeed`.
       3.  **Challenger Receives Acceptance:**
           *   Upon decrypting the acceptance DM, extract `seedPart2`.
           *   Combine locally stored `seedPart1` with received `seedPart2` to form `finalSeed`.
       4.  **Final Seed Computation:**
           *   Both players independently compute `finalSeed` (e.g., `seedPart1 + seedPart2`).
       5.  **Game Initialization:**
           *   This `finalSeed` seeds a PRNG (e.g., `mulberry32`) in `useGameInitialization.ts` for identical procedural generation.
       **Key Files:** `ChallengeHandler.tsx` (seed exchange logic, DM payload updates), `App.tsx` (receives parts, computes final seed, passes to game), `GameScreen.tsx` (passes seed), `useGameLogic.ts` (passes seed), `useGameInitialization.ts` (uses seed).
       **Current Status:** Implemented, but initial tests show game worlds are different, indicating an issue in the `finalSeed` generation/consistency. Debugging is focused on verifying the correct derivation, transmission, and combination of `seedPart1` and `seedPart2`.
     - [ ] Wagering (Target): Mandatory NUT-18.