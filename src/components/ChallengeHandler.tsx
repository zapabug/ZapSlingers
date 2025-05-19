import { useState, useCallback, useEffect, useRef } from 'react';
import { nip19 } from 'nostr-tools';
import NDK, { NDKEvent, NDKKind, NDKFilter, NDKSubscription, NDKSigner } from '@nostr-dev-kit/ndk';

// Define interface for expected wrapper structure
type Nip04CapableWrapper = { nip04: { decrypt: (pubkey: string, ciphertext: string) => Promise<string>; encrypt: (pubkey: string, plaintext: string) => Promise<string>; } };

interface StoredChallenge {
    recipientPubkey: string;
    eventIdHash: string;
    eventNevent: string;
    timestamp: number;
}

// Add new interface for active received challenge state
interface ActiveReceivedChallenge {
    challengerPubkey: string;
    challengeIdHash: string;
    challengeNevent: string;
}

interface ChallengeHandlerProps {
    ndk: NDK;
    loggedInPubkey: string;
    onChallengeAccepted: (
        opponentPubkey: string,
        challengeId: string,
        acceptanceId: string
    ) => void;
    recipientNpubOrHex: string;
    setRecipientNpubOrHex: (value: string) => void;
}

// NIP-07 doesn't expose methods on the signer object itself, but globally via window.nostr
// type Nip04CapableStandard = { decrypt: (pubkey: string, ciphertext: string) => Promise<string>; encrypt: (pubkey: string, plaintext: string) => Promise<string>; };

function hasNip04Wrapper(signer: NDKSigner | undefined): signer is NDKSigner & Nip04CapableWrapper {
    return !!signer && // Ensure signer is not undefined
           'nip04' in signer &&
           // eslint-disable-next-line @typescript-eslint/no-explicit-any
           typeof (signer as any).nip04?.decrypt === 'function' &&
           // eslint-disable-next-line @typescript-eslint/no-explicit-any
           typeof (signer as any).nip04?.encrypt === 'function';
}

// Updated Guard: Check for global window.nostr NIP-04 capability
function hasNip04StandardGlobal(): boolean {
    if (typeof window === 'undefined' || !window.nostr) {
        return false;
    }
    const nip04 = window.nostr.nip04;
    return typeof nip04 === 'object' &&
           nip04 !== null &&
           typeof nip04.decrypt === 'function' &&
           typeof nip04.encrypt === 'function';
}

// Type Guard for NIP-44 support (Likely only on wrapper)
// Define interface for expected structure
// type Nip44Capable = { nip44: { decrypt: (pubkey: string, ciphertext: string) => Promise<string>; encrypt: (pubkey: string, plaintext: string) => Promise<string>; } };
// function hasNip44(signer: NDKSigner): signer is NDKSigner & Nip44Capable {
//     return signer &&
//            'nip44' in signer &&
//             // eslint-disable-next-line @typescript-eslint/no-explicit-any
//            typeof (signer as any).nip44?.decrypt === 'function' &&
//             // eslint-disable-next-line @typescript-eslint/no-explicit-any
//            typeof (signer as any).nip44?.encrypt === 'function';
// }

interface ChallengePayload {
    type: 'challenge';
}

interface AcceptPayload {
    type: 'accept';
}

// --- Constants ---
const CHALLENGE_EXPIRY_MS = 3 * 60 * 1000;
const LOCALSTORAGE_KEY = 'Zapslingers_active_sent_challenge';

// Helper function to derive a seed part from a string
// const deriveSeedPartFromString = (str: string | undefined): string | undefined => {
//     if (!str || str.length < 16) {
//         // Fallback for very short or undefined strings, though nevent should be long enough
//         const minLengthFallback = "0123456789abcdef"; // A consistent 16-char fallback
//         return str ? str.padEnd(16, '0').slice(-16) : minLengthFallback;
//     }
//     return str.slice(-16);
// };

export default function ChallengeHandler({
    ndk,
    loggedInPubkey,
    onChallengeAccepted,
    recipientNpubOrHex,
    setRecipientNpubOrHex
}: ChallengeHandlerProps) {
    const [error, setError] = useState<string | null>(null);
    const [activeSentChallenge, setActiveSentChallenge] = useState<StoredChallenge | null>(null);
    const [activeReceivedChallenge, setActiveReceivedChallenge] = useState<ActiveReceivedChallenge | null>(null);
    const sentChallengeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const receivedChallengeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const subscriptionRef = useRef<NDKSubscription | null>(null);
    const activeSentChallengeRef = useRef(activeSentChallenge);
    const activeReceivedChallengeRef = useRef(activeReceivedChallenge);

    // Refs to store previous versions of props/callbacks for identity checking
    const prevNdkRef = useRef(ndk);
    const prevLoggedInPubkeyRef = useRef(loggedInPubkey);
    const prevOnChallengeAcceptedRef = useRef(onChallengeAccepted);
    const prevHandleDMEventRef = useRef<typeof handleDMEvent | undefined>(); // Initialize with undefined
    const prevHandleEoseRef = useRef<typeof handleEose | undefined>();     // Initialize with undefined
    const prevClearSentRef = useRef<typeof clearSentChallengeState | undefined>(); // Initialize with undefined
    const prevClearReceivedRef = useRef<typeof clearReceivedChallengeState | undefined>();// Initialize with undefined

    // ADD: Effect to keep ref updated
    useEffect(() => {
        console.log('[ChallengeHandler DEBUG] Updating activeSentChallengeRef.current. Previous ref value was:', activeSentChallengeRef.current, 'New activeSentChallenge state is:', activeSentChallenge);
        activeSentChallengeRef.current = activeSentChallenge;
    }, [activeSentChallenge]);

    // <-- ADD Effect to keep received challenge ref updated
    useEffect(() => {
        activeReceivedChallengeRef.current = activeReceivedChallenge;
    }, [activeReceivedChallenge]);

    const clearSentChallengeState = useCallback(() => {
        if (sentChallengeTimeoutRef.current) {
            clearTimeout(sentChallengeTimeoutRef.current);
            sentChallengeTimeoutRef.current = null;
        }
        setActiveSentChallenge(null);
        try {
            localStorage.removeItem(LOCALSTORAGE_KEY);
        } catch (e) {
            console.error("[ChallengeHandler] Failed to remove item from localStorage:", e);
        }
        setActiveReceivedChallenge(null);
    }, []);

    const clearReceivedChallengeState = useCallback(() => {
        if (receivedChallengeTimeoutRef.current) {
            clearTimeout(receivedChallengeTimeoutRef.current);
            receivedChallengeTimeoutRef.current = null;
        }
        setActiveReceivedChallenge(null);
    }, []);

    // --- Effect to Load Pending Challenge on Mount ---
    useEffect(() => {
        console.log("[ChallengeHandler] Mount Effect: Checking for pending sent challenge...");
        let restoredChallenge: StoredChallenge | null = null;
        try {
            const storedData = localStorage.getItem(LOCALSTORAGE_KEY);
            console.log(`[ChallengeHandler] Raw data from localStorage for ${LOCALSTORAGE_KEY}:`, storedData);
            if (storedData) {
                const challenge: StoredChallenge = JSON.parse(storedData);
                console.log("[ChallengeHandler] Parsed challenge data:", challenge);
                // Basic validation
                if (challenge && challenge.recipientPubkey && challenge.eventIdHash && challenge.eventNevent && challenge.timestamp) {
                    const timeElapsed = Date.now() - challenge.timestamp;
                     console.log(`[ChallengeHandler] Time elapsed since challenge sent: ${timeElapsed}ms`);
                    if (timeElapsed < CHALLENGE_EXPIRY_MS) {
                        const remainingTime = CHALLENGE_EXPIRY_MS - timeElapsed;
                        console.log(`[ChallengeHandler] Found VALID pending challenge ${challenge.eventIdHash}. Restoring with ${remainingTime.toFixed(0)}ms remaining.`);
                        // setActiveSentChallenge(challenge); // Defer setting state
                        restoredChallenge = challenge;

                        // Restart expiry timer
                        sentChallengeTimeoutRef.current = setTimeout(() => {
                            console.log(`[ChallengeHandler] Restored sent challenge ${challenge.eventIdHash} expired.`);
                            clearSentChallengeState();
                        }, remainingTime);
                    } else {
                        console.log(`[ChallengeHandler] Found EXPIRED pending challenge ${challenge.eventIdHash}. Clearing storage.`);
                        localStorage.removeItem(LOCALSTORAGE_KEY);
                    }
                } else {
                     console.warn("[ChallengeHandler] Invalid data structure found in localStorage. Clearing.", challenge);
                     localStorage.removeItem(LOCALSTORAGE_KEY);
                }
            } else {
                 console.log("[ChallengeHandler] No pending challenge data found in localStorage.");
            }
        } catch (e) {
            console.error("[ChallengeHandler] Failed to load or parse challenge from localStorage:", e);
            localStorage.removeItem(LOCALSTORAGE_KEY); // Clear potentially corrupt data
        }

        // Set state outside the main try-catch, only if a valid challenge was found
        if (restoredChallenge) {
            setActiveSentChallenge(restoredChallenge);
             console.log("[ChallengeHandler] Restored challenge state set.");
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // Run only on mount. Explicitly disable lint warning for this line.
    // --- END Load Effect ---

    // WRAP handleDMEvent in useCallback
    const handleDMEvent = useCallback(async (event: NDKEvent) => {
        console.log("[ChallengeHandler] handleDMEvent: Received DM event. Event ID:", event.id, "Author:", event.pubkey, "Created_at:", event.created_at);
        console.log("[ChallengeHandler DEBUG] Current loggedInPubkey:", loggedInPubkey);
        console.log("[ChallengeHandler DEBUG] Current activeSentChallengeRef.current:", activeSentChallengeRef.current);
        console.log("[ChallengeHandler DEBUG] Current activeReceivedChallengeRef.current:", activeReceivedChallengeRef.current);
        
        // Ignore events older than a certain threshold (e.g., 5 minutes) to prevent processing stale DMs
        const fiveMinutesAgo = Math.floor(Date.now() / 1000) - (5 * 60);
        if (event.created_at && event.created_at < fiveMinutesAgo) {
            console.log(`[ChallengeHandler] Ignoring old DM event ${event.id} from ${new Date(event.created_at * 1000).toISOString()}`);
                return;
            }

        // Ensure the event is for the logged-in user
        const pTag = event.tags.find(tag => tag[0] === 'p');
        if (!pTag || pTag[1] !== loggedInPubkey) {
            console.log(`[ChallengeHandler] Ignoring DM event ${event.id} not addressed to loggedInPubkey ${loggedInPubkey}. Addressed to: ${pTag ? pTag[1]: 'unknown'}`);
                    return;
                }
        
        // Attempt to decrypt
        let decryptedContent: string | undefined;
        const remotePubkey = event.pubkey; // The sender of this DM

        try {
            const signer = ndk.signer;
            if (hasNip04Wrapper(signer)) {
                console.log(`[ChallengeHandler] Attempting NIP-04 decryption with signer wrapper for event ${event.id} from ${remotePubkey}`);
                decryptedContent = await signer.nip04.decrypt(remotePubkey, event.content);
            } else if (hasNip04StandardGlobal()) {
                console.log(`[ChallengeHandler] Attempting NIP-04 decryption with window.nostr for event ${event.id} from ${remotePubkey}`);
                decryptedContent = await window.nostr!.nip04!.decrypt(remotePubkey, event.content);
            } else {
                throw new Error("NIP-04 decryption capability not found.");
            }
            console.log(`[ChallengeHandler] Decryption successful for event ${event.id}. Decrypted content:`, decryptedContent);
        } catch (e) {
            console.error(`[ChallengeHandler] Failed to decrypt DM event ${event.id} from ${remotePubkey}:`, e);
            setError(`Failed to decrypt message from ${remotePubkey}.`);
                    return;
            }

        if (!decryptedContent) {
            console.warn(`[ChallengeHandler] Decryption resulted in undefined content for event ${event.id}.`);
                return;
            }

        let payload;
            try {
            payload = JSON.parse(decryptedContent);
            console.log(`[ChallengeHandler] Parsed payload for event ${event.id}:`, payload);
        } catch (e) {
            console.error(`[ChallengeHandler] Failed to parse decrypted content for event ${event.id}:`, e, "Content was:", decryptedContent);
            setError(`Received unparseable message from ${remotePubkey}.`);
            return;
        }

        // --- Process based on payload type ---
        if (payload && payload.type === 'challenge') {
            // This is an incoming challenge from someone else
            console.log(`[ChallengeHandler] Received 'challenge' type DM from ${remotePubkey}. Event ID: ${event.id}`);
            
            // Check if we already have an active received challenge or an active sent one
            if (activeReceivedChallengeRef.current) {
                console.warn(`[ChallengeHandler] Already have an active INCOMING challenge from ${activeReceivedChallengeRef.current.challengerPubkey}. Ignoring new challenge ${event.id} from ${remotePubkey}.`);
                return;
            }
            if (activeSentChallengeRef.current) {
                 console.warn(`[ChallengeHandler] Currently have an active OUTGOING challenge to ${activeSentChallengeRef.current.recipientPubkey}. Ignoring new incoming challenge ${event.id} from ${remotePubkey} to avoid conflicts.`);
                 setError(`You have an active challenge sent. Please resolve it before accepting new ones.`);
                 return;
            }

            const receivedChallengeData: ActiveReceivedChallenge = {
                challengerPubkey: remotePubkey,
                challengeIdHash: event.id, // This is the challengeId
                challengeNevent: event.encode(),
            };
            setActiveReceivedChallenge(receivedChallengeData);
            console.log("[ChallengeHandler] Set active received challenge:", receivedChallengeData);

            // Set a timeout for this received challenge
            if (receivedChallengeTimeoutRef.current) clearTimeout(receivedChallengeTimeoutRef.current);
            receivedChallengeTimeoutRef.current = setTimeout(() => {
                console.log(`[ChallengeHandler] Received challenge ${event.id} from ${remotePubkey} expired.`);
                clearReceivedChallengeState();
            }, CHALLENGE_EXPIRY_MS);

        } else if (payload && payload.type === 'accept') {
            // This is an acceptance of a challenge we sent
            console.log(`[ChallengeHandler] Received 'accept' type DM from ${remotePubkey}. Event ID (acceptanceId): ${event.id}`);

            const originalChallenge = activeSentChallengeRef.current;
            if (!originalChallenge) {
                console.warn(`[ChallengeHandler] Received acceptance DM ${event.id}, but no active sent challenge found. Ignoring.`);
                return;
            }

            // Check if the acceptance is from the correct opponent
            if (remotePubkey !== originalChallenge.recipientPubkey) {
                console.warn(`[ChallengeHandler] Received acceptance DM ${event.id} from ${remotePubkey}, but active sent challenge was for ${originalChallenge.recipientPubkey}. Ignoring.`);
                    return; 
            }

            // Check if the acceptance is replying to the correct challenge event
            const replyTag = event.tags.find(tag => tag[0] === 'e' && tag[3] === 'reply');
            if (!replyTag || replyTag[1] !== originalChallenge.eventIdHash) {
                console.warn(`[ChallengeHandler] Received acceptance DM ${event.id} does not correctly reply to active challenge ${originalChallenge.eventIdHash}. Reply tag:`, replyTag, "Ignoring.");
                return;
            }
            
            const challengeId = originalChallenge.eventIdHash; // The ID of the challenge we sent
            const acceptanceId = event.id; // The ID of this acceptance DM

            console.log(`[ChallengeHandler] Calling onChallengeAccepted with: opponentPubkey=${remotePubkey}, challengeId=${challengeId}, acceptanceId=${acceptanceId}`);
            onChallengeAccepted(remotePubkey, challengeId, acceptanceId);
            
            clearSentChallengeState(); // Challenge accepted, clear our sent state

        } else if (payload && payload.type === 'reject') {
            // This is a rejection of a challenge we sent
            console.warn(`[ChallengeHandler] Received 'reject' type DM from ${remotePubkey}. Event ID: ${event.id}. Ignoring.`);
            return;
        } else {
            console.warn(`[ChallengeHandler] Received unrecognized DM type from ${remotePubkey}. Event ID: ${event.id}. Ignoring.`);
            return;
        }
    }, [ndk, loggedInPubkey, onChallengeAccepted, clearSentChallengeState, clearReceivedChallengeState]);

    // WRAP handleEose in useCallback (even though it does nothing now, good practice)
    const handleEose = useCallback(() => {
         // console.log('[ChallengeHandler] DM subscription EOSE received.');
    }, []);

    // Now subscribeToDMs should be stable if its dependencies are stable
    const subscribeToDMs = useCallback(() => {
        if (!loggedInPubkey || !ndk) return null;
        console.log("[ChallengeHandler][subscribeToDMs] CALLED. loggedInPubkey:", loggedInPubkey);

        subscriptionRef.current?.stop();
        console.log('[ChallengeHandler] Stopping previous DM subscription (if any).');

        const challengeFilter: NDKFilter = {
            kinds: [NDKKind.EncryptedDirectMessage],
            '#p': [loggedInPubkey],
            since: Math.floor(Date.now() / 1000) - (5 * 60)
        };

        console.log('[ChallengeHandler] Subscribing to DMs with filter:', challengeFilter);
        const newSub = ndk.subscribe([challengeFilter], { closeOnEose: false });

        newSub.on('event', handleDMEvent);
        newSub.on('eose', handleEose);

        console.log('[ChallengeHandler] New DM subscription created and listeners attached.');
        subscriptionRef.current = newSub;
        return newSub;

    }, [ndk, loggedInPubkey, handleDMEvent, handleEose]); // Dependencies are now stable callbacks

    // --- Main Subscription Effect ---
    useEffect(() => {
        console.log("[ChallengeHandler][Main Effect Deps Check]");
        if (prevNdkRef.current !== ndk) console.log("--- NDK prop changed identity ---");
        if (prevLoggedInPubkeyRef.current !== loggedInPubkey) console.log("--- loggedInPubkey prop changed identity ---");
        if (prevOnChallengeAcceptedRef.current !== onChallengeAccepted) console.log("--- onChallengeAccepted prop changed identity ---");
        if (prevHandleDMEventRef.current !== handleDMEvent) console.log("--- handleDMEvent callback changed identity ---");
        if (prevHandleEoseRef.current !== handleEose) console.log("--- handleEose callback changed identity ---");
        if (prevClearSentRef.current !== clearSentChallengeState) console.log("--- clearSentChallengeState callback changed identity ---");
        if (prevClearReceivedRef.current !== clearReceivedChallengeState) console.log("--- clearReceivedChallengeState callback changed identity ---");

        prevNdkRef.current = ndk;
        prevLoggedInPubkeyRef.current = loggedInPubkey;
        prevOnChallengeAcceptedRef.current = onChallengeAccepted;
        prevHandleDMEventRef.current = handleDMEvent;
        prevHandleEoseRef.current = handleEose;
        prevClearSentRef.current = clearSentChallengeState;
        prevClearReceivedRef.current = clearReceivedChallengeState;

        console.log("[ChallengeHandler][Main Effect RUNNING] For NDK/User:", loggedInPubkey);

        // subscribeToDMs will be recreated if its own dependencies changed (handleDMEvent, etc.)
        // but the effect itself only re-runs if ndk or loggedInPubkey changes primarily, or if the key callbacks change identity.
        const subHandle = subscribeToDMs(); 

        const cleanup = () => {
            console.log('[ChallengeHandler] Main Effect Cleanup: Stopping DM subscription (subHandle) for NDK/User:', loggedInPubkey);
            subHandle?.stop(); // Stop only the specific subscription from this effect instance
            
            // If this effect instance was the one that set the main subscriptionRef, clear it.
            // This prevents a future effect instance from trying to stop an already stopped subscription if the ref wasn't updated.
            if (subscriptionRef.current === subHandle) {
                subscriptionRef.current = null;
            }

            // Do NOT globally stop subscriptionRef.current here again, as it might have been
            // replaced by a new subscription if the component re-rendered and the effect re-ran quickly.

            // Clearing component-local state is fine.
            clearSentChallengeState();
            clearReceivedChallengeState();
        };

        return cleanup;
    }, [
        ndk, 
        loggedInPubkey, 
        subscribeToDMs, 
        onChallengeAccepted, 
        handleDMEvent, 
        handleEose,    
        clearSentChallengeState, 
        clearReceivedChallengeState 
    ]);
    // --- End Main Subscription Effect ---

    // Restore Manual Refresh Handler and related useEffect
    const handleManualRefresh = useCallback(() => {
        console.log("[ChallengeHandler] Manual refresh triggered.");
        subscribeToDMs(); // Re-subscribe (stops previous sub inside)
    }, [subscribeToDMs]);

    const handleSendChallenge = useCallback(async () => {
        setError(null);
        console.log("[ChallengeHandler] handleSendChallenge: Attempting to send challenge...");

        if (!loggedInPubkey) {
            setError("Login required to send challenges.");
            console.error("[ChallengeHandler] Error: Not logged in.");
            return;
        }

        if (!recipientNpubOrHex.trim()) {
            setError("Opponent's NPub or Hex Pubkey required.");
            console.error("[ChallengeHandler] Error: Recipient NPub/Hex not provided.");
            return;
        }

        let recipientPubkey: string;
        try {
            if (recipientNpubOrHex.startsWith("npub1")) {
                const { data } = nip19.decode(recipientNpubOrHex);
                recipientPubkey = data as string;
            } else {
                // Validate if it's a hex pubkey (64 char hex string)
                if (!/^[0-9a-fA-F]{64}$/.test(recipientNpubOrHex)) {
                    throw new Error("Invalid hex public key format.");
            }
                recipientPubkey = recipientNpubOrHex;
            }
            console.log("[ChallengeHandler] Decoded recipient pubkey:", recipientPubkey);
        } catch (e) {
            setError("Invalid recipient NPub or Hex Pubkey format.");
            console.error("[ChallengeHandler] Error decoding NPub/Hex:", e);
            return;
        }

        if (recipientPubkey === loggedInPubkey) {
            setError("Cannot challenge yourself.");
            console.error("[ChallengeHandler] Error: Cannot challenge self.");
            return;
        }

        const challengeEvent = new NDKEvent(ndk);
        challengeEvent.kind = NDKKind.EncryptedDirectMessage;
        challengeEvent.created_at = Math.floor(Date.now() / 1000);
        challengeEvent.tags = [['p', recipientPubkey]];

        const payload: ChallengePayload = { type: 'challenge' };
        // No seed part needed in payload anymore

        try {
            // Manual NIP-04 encryption
            let encryptedContent: string | undefined;
            const signer = ndk.signer;

            if (hasNip04Wrapper(signer)) {
                console.log("[ChallengeHandler] Using signer's NIP-04 wrapper for encryption.");
                encryptedContent = await signer.nip04.encrypt(recipientPubkey, JSON.stringify(payload));
            } else if (hasNip04StandardGlobal()) {
                console.log("[ChallengeHandler] Using window.nostr NIP-04 for encryption.");
                encryptedContent = await window.nostr!.nip04!.encrypt(recipientPubkey, JSON.stringify(payload));
            } else {
                throw new Error("NIP-04 encryption capability not found on signer or window.nostr.");
            }
            
            if (!encryptedContent) {
                throw new Error("Encryption returned undefined content.");
            }
            challengeEvent.content = encryptedContent;
            console.log("[ChallengeHandler] Manual NIP-04 encryption successful. Content:", challengeEvent.content);

            console.log("[ChallengeHandler] Publishing challenge event...");
            await challengeEvent.publish(); // Signs implicitly if not already signed
            console.log("[ChallengeHandler] Challenge event published. Event ID (challengeId):", challengeEvent.id, "Nevent:", challengeEvent.encode());

            const storedChallengeData: StoredChallenge = {
                recipientPubkey,
                eventIdHash: challengeEvent.id, // This is the challengeId
                eventNevent: challengeEvent.encode(),
                timestamp: Date.now(),
            };

            setActiveSentChallenge(storedChallengeData);
            try {
                localStorage.setItem(LOCALSTORAGE_KEY, JSON.stringify(storedChallengeData));
                console.log("[ChallengeHandler] Stored challenge in localStorage:", storedChallengeData);
            } catch (e) {
                console.error("[ChallengeHandler] Failed to save to localStorage:", e);
                setError("Failed to save challenge locally. Please try again.");
                // Optionally, clear active state if localStorage save fails critically
                // clearSentChallengeState(); 
                // return; // Stop if local persistence is critical
            }

            sentChallengeTimeoutRef.current = setTimeout(() => {
                console.log(`[ChallengeHandler] Sent challenge ${challengeEvent.id} expired.`);
                clearSentChallengeState();
            }, CHALLENGE_EXPIRY_MS);

        } catch (err) {
            console.error("[ChallengeHandler] Error sending challenge:", err);
            setError(`Failed to send challenge: ${err instanceof Error ? err.message : String(err)}`);
        }
    }, [ndk, loggedInPubkey, recipientNpubOrHex, clearSentChallengeState]);

    const handleAcceptChallenge = useCallback(async () => {
        setError(null);
        console.log("[ChallengeHandler] handleAcceptChallenge: Attempting to accept challenge...");

        if (!activeReceivedChallengeRef.current || !activeReceivedChallengeRef.current.challengerPubkey) {
            setError("No active challenge to accept.");
            console.error("[ChallengeHandler] Error: No active received challenge to accept.");
            return;
        }

        const { challengerPubkey, challengeIdHash } = activeReceivedChallengeRef.current;
        console.log(`[ChallengeHandler] Accepting challenge from ${challengerPubkey}, challengeId: ${challengeIdHash}`);

        const acceptEvent = new NDKEvent(ndk);
        acceptEvent.kind = NDKKind.EncryptedDirectMessage;
        acceptEvent.created_at = Math.floor(Date.now() / 1000);
        acceptEvent.tags = [
                ['p', challengerPubkey],
            ['e', challengeIdHash, '', 'reply'] // Tag the original challenge event
            ];

        const payload: AcceptPayload = { type: 'accept' };
        // No seed parts needed in payload anymore

        try {
            // Manual NIP-04 encryption
            let encryptedContent: string | undefined;
            const signer = ndk.signer;

            if (hasNip04Wrapper(signer)) {
                console.log("[ChallengeHandler] Using signer's NIP-04 wrapper for encryption (acceptance).");
                encryptedContent = await signer.nip04.encrypt(challengerPubkey, JSON.stringify(payload));
            } else if (hasNip04StandardGlobal()) {
                console.log("[ChallengeHandler] Using window.nostr NIP-04 for encryption (acceptance).");
                encryptedContent = await window.nostr!.nip04!.encrypt(challengerPubkey, JSON.stringify(payload));
            } else {
                throw new Error("NIP-04 encryption capability not found for acceptance.");
            }

            if (!encryptedContent) {
                throw new Error("Encryption returned undefined content for acceptance.");
            }
            acceptEvent.content = encryptedContent;
            console.log("[ChallengeHandler] Acceptance DM encryption successful. Content:", acceptEvent.content);
            
            console.log("[ChallengeHandler] Publishing acceptance event...");
            await acceptEvent.publish(); // Signs implicitly
            const acceptanceId = acceptEvent.id;
            console.log("[ChallengeHandler] Acceptance event published. Event ID (acceptanceId):", acceptanceId, "Nevent:", acceptEvent.encode());

            // Call onChallengeAccepted with challengeId and acceptanceId
            // activeReceivedChallengeRef.current should hold challengeIdHash
            console.log(`[ChallengeHandler] Calling onChallengeAccepted with: opponentPubkey=${challengerPubkey}, challengeId=${challengeIdHash}, acceptanceId=${acceptanceId}`);
            onChallengeAccepted(challengerPubkey, challengeIdHash, acceptanceId);

            clearReceivedChallengeState(); // Clear the received challenge from UI state

        } catch (err) {
            console.error("[ChallengeHandler] Error accepting challenge:", err);
            setError(`Failed to accept challenge: ${err instanceof Error ? err.message : String(err)}`);
        }
    }, [ndk, onChallengeAccepted, clearReceivedChallengeState]);

    const handleDismissChallenge = useCallback(() => {
        if (!activeReceivedChallenge) return; // Prevent multiple calls
        // Log with nevent for better readability
        console.log(`[ChallengeHandler] Dismissing incoming challenge: ${activeReceivedChallenge?.challengeNevent} (Hash: ${activeReceivedChallenge?.challengeIdHash})`);
        clearReceivedChallengeState();
    }, [activeReceivedChallenge, clearReceivedChallengeState]);

    const canInteract = loggedInPubkey && !activeSentChallenge && !activeReceivedChallenge;
    const isWaitingForAcceptance = !!activeSentChallenge;
    const hasIncomingChallenge = !!activeReceivedChallenge;

    return (
        <div className="p-4 border rounded border-gray-600">
            {/* Restore Manual Refresh Button and surrounding div */}
             <div className="flex justify-between items-center mb-3">
                 <h2 className="text-xl font-semibold">Challenge a Player</h2>
                 {loggedInPubkey && (
                     <button
                        onClick={handleManualRefresh}
                        className="px-3 py-1 bg-gray-600 rounded hover:bg-gray-500 text-sm"
                     >
                         Refresh DMs
                     </button>
                 )}
             </div>

            {canInteract && (
                <div className="flex items-center space-x-2 mb-2">
                    <input
                        type="text"
                        value={recipientNpubOrHex}
                        onChange={(e) => setRecipientNpubOrHex(e.target.value)}
                        placeholder="Enter opponent's npub or hex pubkey"
                        className="flex-grow text-black p-2 border rounded"
                        disabled={!loggedInPubkey}
                    />
                    <button
                        onClick={handleSendChallenge}
                        disabled={!recipientNpubOrHex || !loggedInPubkey}
                        className="px-4 py-2 bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        Send Challenge
                    </button>
                </div>
            )}

            {error && <p className="text-red-500 mt-1 text-sm">Error: {error}</p>}

            {isWaitingForAcceptance && (
                <p className="text-yellow-400 mt-2">
                    Challenge sent to {activeSentChallenge?.recipientPubkey ? nip19.npubEncode(activeSentChallenge.recipientPubkey).substring(0, 12) + '...' : '...'}. Waiting for acceptance.
                </p>
            )}

            {hasIncomingChallenge && (
                 <div className="mt-4 p-3 bg-gray-700 rounded">
                     <p className="text-green-400 font-medium mb-2">
                         Incoming challenge from: {activeReceivedChallenge?.challengerPubkey ? nip19.npubEncode(activeReceivedChallenge.challengerPubkey).substring(0, 12) + '...' : '...'}
                     </p>
                     <div className="flex space-x-2">
                         <button
                             onClick={handleAcceptChallenge}
                             className="px-3 py-1 bg-green-600 rounded hover:bg-green-700 text-sm disabled:opacity-50"
                             disabled={!activeReceivedChallenge}
                         >
                             Accept
                         </button>
                         <button
                             onClick={handleDismissChallenge}
                             className="px-3 py-1 bg-red-600 rounded hover:bg-red-700 text-sm disabled:opacity-50"
                             disabled={!activeReceivedChallenge}
                         >
                             Dismiss
                         </button>
                     </div>
                 </div>
            )}

            {!loggedInPubkey && (
                 <p className="text-gray-400 mt-2">Log in to send or receive challenges.</p>
            )}
        </div>
    );
}
