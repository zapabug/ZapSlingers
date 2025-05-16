Thanks for the logs and screenshots!

**Observations from the logs:**

1.  **Callback Identity Issues Persist (PC Challenger):**
    *   The logs `--- handleDMEvent callback changed identity ---`, `--- handleEose callback changed identity ---`, etc., are still appearing on the PC (challenger) side. This means the main `useEffect` in `ChallengeHandler.tsx` is still re-subscribing to DMs more often than it should. This is a primary suspect for the "stuck waiting for player" issue.
    *   The main `useEffect` is also cleaning up and re-running: `[ChallengeHandler] Main Effect Cleanup...` followed by `[ChallengeHandler] Mount Effect...` and `[ChallengeHandler][Main Effect RUNNING]...`. This is triggered by its dependencies changing. Since we simplified its dependencies to `[ndk, loggedInPubkey, subscribeToDMs]`, one of these must be changing.
        *   `ndk` or `loggedInPubkey` (props) could change if `App.tsx` re-renders and passes new instances.
        *   `subscribeToDMs` changes if `handleDMEvent` or `handleEose` change.
        *   And `handleDMEvent`/`handleEose` change if their dependencies change. The key dependency for `handleDMEvent` that might be unstable is `onChallengeAccepted` (a prop).

2.  **Successful DM Exchange (Initially):**
    *   PC (Challenger) sends challenge: `Challenge sent to f2f8fab...`
    *   PC (Challenger) receives an event (presumably the acceptance from the phone): `[ChallengeHandler] Received potential DM event: nevent1qgs097...`
    *   It decrypts it: `[ChallengeHandler] Manual NIP-04 decryption successful (Standard Global).`
    *   It finds the `t-tag` correctly, which links the acceptance DM to the original challenge event.
    *   `[ChallengeHandler] Checking acceptance. currentActiveSentChallenge: { ... } event.pubkey: f2f8fab... challengeTag: [ "t", "nevent1qgsxnxh4tvf..." ]` This log looks good – it has the `currentActiveSentChallenge`, the `event.pubkey` matches the recipient, and the `challengeTag`'s event ID matches the sent challenge.

3.  **Challenge Expiry:**
    *   `[ChallengeHandler] Sent challenge ... expired.` This happens *after* the acceptance DM was seemingly processed. This implies that `onChallengeAccepted` might not have been called, or if it was, the transition to the game screen didn't prevent the expiry timeout from firing.

4.  **Phone Issues (from screenshot):**
    *   **Mixed Content:** `Mixed Content: The page at '<URL>' was loaded over HTTPS, but requested an insecure element '<URL>'. This request was not upgraded to HTTPS because its URL's host is an IP address.` This is a significant issue. If your main site is HTTPS, all assets (images, scripts, etc.) and WebSocket connections (relays) should also be over secure protocols (HTTPS, WSS). Browsers are very strict about this. This is likely the primary reason images are not loading: `[GameRenderer] Fallback: No image for planet-*`. The browser is blocking insecure HTTP image requests from an HTTPS page.
    *   **Ad Blocker Warning:** Chrome is blocking ads. This is likely unrelated to the core issues but good to be aware of.

**Hypotheses & Next Steps:**

**A. Stabilize `onChallengeAccepted` (Highest Priority for DM flow):**

The fact that `handleDMEvent` and other callbacks are still changing identity points strongly to `onChallengeAccepted` (or less likely, `ndk`/`loggedInPubkey` props themselves changing identity too often).

*   **Action:** We need to ensure `onChallengeAccepted` is memoized with `useCallback` in its defining component (`App.tsx`) and any intermediate components it passes through (`LobbyScreen.tsx`).

Let's trace `onChallengeAccepted`:
*   It's a prop to `ChallengeHandler`.
*   `ChallengeHandler` is used in `LobbyScreen.tsx`.
*   `LobbyScreen` receives `onChallengeAccepted` as a prop from `App.tsx`.

I will now inspect `App.tsx` and `LobbyScreen.tsx` to see how `onChallengeAccepted` is defined and passed down, and apply `useCallback` if needed.

Read file: src/App.tsx

Read file: src/components/lobby/LobbyScreen.tsx
The review of `App.tsx` and `LobbyScreen.tsx` reveals:

*   **`App.tsx`**:
    *   `handleChallengeAccepted` is already wrapped in `useCallback`. Its dependencies are `[clearActiveGameSession]`.
    *   `clearActiveGameSession` is also wrapped in `useCallback` with an empty dependency array `[]`, making it stable.
    *   So, `handleChallengeAccepted` in `App.tsx` *should* be stable as long as `clearActiveGameSession` is stable (which it is).

*   **`LobbyScreen.tsx`**:
    *   It receives `onChallengeAccepted` as a prop and passes it directly to `ChallengeHandler`. This is good; it doesn't redefine it.

This means the `onChallengeAccepted` prop passed to `ChallengeHandler` *should* be stable.

If `handleDMEvent` is still changing identity, the other dependencies are `loggedInPubkey`, `ndk`, `clearSentChallengeState`, `clearReceivedChallengeState`.
*   `clearSentChallengeState` and `clearReceivedChallengeState` in `ChallengeHandler` are `useCallback` with `[]`, so they are stable.
*   This leaves `loggedInPubkey` (string) and `ndk` (object) as props passed into `ChallengeHandler`. If `App.tsx` or `LobbyScreen.tsx` re-render in a way that causes these props to be new instances (even if their content is the same, especially for the `ndk` object), then `handleDMEvent` will be recreated.

**Let's address the Phone's Mixed Content Issue First:**

This is critical because it's breaking image loading and could be affecting other things.

*   **Ensure your development server (Vite, presumably) is running over HTTPS.**
    *   Vite can be configured to use HTTPS. You might need to generate a self-signed certificate for local development. Search for "vite https localhost".
    *   When accessing from your phone, you'll need to use `https://<your-pc-ip-address>:<port>` and you'll likely have to accept a security warning from the browser due to the self-signed certificate.
*   **Ensure all relay URLs in your NDK setup are `wss://` (WebSocket Secure).**
    *   Your logs show `wss://` for relays, which is good. The mixed content error specifically mentioned an `<URL>` being insecure, which usually points to HTTP resources like images.

**Action for Mixed Content (You'll need to do this in your development environment):**

1.  Configure your Vite development server to use HTTPS. A common way is to add something like this to your `vite.config.ts` (you might need to install `@vitejs/plugin-basic-ssl`):
    ```typescript
    import basicSsl from '@vitejs/plugin-basic-ssl';

    export default {
      // ... other config
      server: {
        https: true,
      },
      plugins: [
        basicSsl(),
        // ... other plugins
      ],
    };
    ```
2.  Restart your dev server.
3.  Access the site from your phone using `https://<your-pc-ip-address>:<port>`.

**Once the mixed content issue is resolved, and images load on the phone, we can better assess the game state.**

**Back to Callback Stability in `ChallengeHandler.tsx`:**

If `handleDMEvent` identity issues *still* persist after ensuring `onChallengeAccepted` is stable and props like `ndk` and `loggedInPubkey` aren't changing unnecessarily:

*   The `ndk` object instance itself might be changing. In `useAuth`, ensure that the `ndk` instance returned is stable unless it genuinely needs to be reinitialized. If `useAuth` re-runs and creates a `new NDK()` instance frequently, that would cause downstream instability. The `ndkInstance` from `main.ts` should be a singleton. `useAuth` should simply return this singleton.

**Regarding Game Generation Mismatch:**

This is the next big logic problem. The challenger needs to generate a seed for the game setup (planet positions, etc.) and send this seed to the opponent. Both clients then use this *same seed* to initialize `useGameInitialization`.

*   **Where to send the seed?**
    *   After the challenger receives the "accept" DM, *they* are the one confirming the match starts. The challenger could then send a new DM (or a `kind:30079` game-specific event) to the opponent that includes this game seed and perhaps other initial game parameters.
    *   Both players would then use this seed.

Let's prioritize:
1.  **Fix HTTPS/Mixed Content:** This is essential for basic functionality on the phone.
2.  **Re-test DM flow:** With HTTPS fixed, see if the "stuck waiting" issue changes or if callback identity logs persist.
3.  **Address Game Seed Sync:** This will be a modification to how the game state is initiated post-challenge acceptance.

I'll wait for you to address the HTTPS/mixed content issue and report back on the logs and behavior.

Ran tool
The web search results confirm that using HTTPS with Vite locally is well-supported and there are plugins to simplify this, like `@vitejs/plugin-basic-ssl` or `vite-plugin-mkcert`.

**Action Plan:**

1.  **Implement HTTPS in `vite.config.ts` (You need to do this):**
    *   Install one of the SSL plugins for Vite:
        *   `npm install --save-dev @vitejs/plugin-basic-ssl`
        *   OR `npm install --save-dev vite-plugin-mkcert` (this one often provides better browser trust with `mkcert`)
    *   Update your `vite.config.ts`.

    Example using `@vitejs/plugin-basic-ssl`:
    ```typescript
    import { defineConfig } from 'vite';
    import react from '@vitejs/plugin-react';
    import basicSsl from '@vitejs/plugin-basic-ssl';

    // https://vitejs.dev/config/
    export default defineConfig({
      plugins: [
        react(),
        basicSsl() // Add this plugin
      ],
      server: {
        https: true, // Enable HTTPS
        host: true, // Listen on all addresses, including LAN
      }
    });
    ```

    Example using `vite-plugin-mkcert` (often better for mobile device trust if you install the mkcert CA):
    ```typescript
    import { defineConfig } from 'vite';
    import react from '@vitejs/plugin-react';
    import mkcert from 'vite-plugin-mkcert';

    // https://vitejs.dev/config/
    export default defineConfig({
      plugins: [
        react(),
        mkcert() // Add this plugin
      ],
      server: {
        https: true, // Enable HTTPS
        host: true, // Listen on all addresses, including LAN
      }
      // For Vite 5+, `server: { https: true }` might be enough with mkcert plugin,
      // or you might explicitly pass `https: mkcert()`
    });
    ```
    *   **Important for `vite-plugin-mkcert` on mobile:** For the certificate to be trusted on your phone, you may need to install the root CA certificate generated by `mkcert` onto your phone. The `vite-plugin-mkcert` documentation usually has instructions for this (it involves finding the `rootCA.pem` file and transferring it to your phone to install).

2.  **Restart your Vite dev server.** It should now serve over HTTPS.
3.  **Access from your phone using `https://<your-pc-ip-address>:<port>`.**
    *   Your phone's browser will likely show a security warning because the certificate is self-signed (or signed by a locally trusted CA via mkcert). You'll need to accept this warning to proceed.
4.  **Check Phone Logs:**
    *   Verify the "Mixed Content" errors are gone.
    *   Verify that the planet images and ship images load correctly in `GameRenderer`.
5.  **Re-test Challenge Flow:**
    *   Attempt the challenge from PC to phone.
    *   Observe the console logs on both devices, paying close attention to:
        *   Any "callback changed identity" logs in `ChallengeHandler.tsx`.
        *   The sequence of DM events.
        *   Whether `onChallengeAccepted` is called on the challenger's side.
        *   Whether the phone (accepter) gets stuck "waiting for player" or if it transitions correctly.

**Regarding Game Generation Sync (After HTTPS is fixed):**

If the DM flow becomes stable but game generation is still different:
The most robust way to ensure identical game setups is for the **challenger** (who initiates the game sequence after acceptance) to:
1.  Generate a unique seed (e.g., using `Math.random().toString(36).substring(2)` or a more robust UUID).
2.  Send this seed to the opponent as part of the "game start" message. This could be a new DM or a specific `kind:30079` event.
3.  Both clients then use this *exact seed* to initialize their `useGameInitialization` hook. This hook needs to be modified to accept a seed and use it for all its random generations (planet placement, sizes, gravity, etc.).

This ensures that `Math.random()` or other pseudo-random generators on both clients start from the same point, producing identical layouts.

Please proceed with setting up HTTPS for your Vite server and then test again. Let me know how it goes!
