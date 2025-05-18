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
    challengeSeedPart?: string; // Challenger's own seed part derived from their sent challenge nevent
}

// Add new interface for active received challenge state
interface ActiveReceivedChallenge {
    challengerPubkey: string;
    challengeIdHash: string;
    challengeNevent: string;
    receivedChallengeSeedPart?: string; // Seed part received from the challenger
}

interface ChallengeHandlerProps {
    ndk: NDK;
    loggedInPubkey: string;
    onChallengeAccepted: (
        opponentPubkey: string,
        matchId: string, 
        seedPart1: string,
        seedPart2: string
    ) => void;
    recipientNpubOrHex: string;
    setRecipientNpubOrHex: (value: string) => void;
}

// NIP-07 doesn't expose methods on the signer object itself, but globally via window.nostr
// type Nip04CapableStandard = { decrypt: (pubkey: string, ciphertext: string) => Promise<string>; encrypt: (pubkey: string, plaintext: string) => Promise<string>; };

function hasNip04Wrapper(signer: NDKSigner): signer is NDKSigner & Nip04CapableWrapper {
    return signer &&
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
type Nip44Capable = { nip44: { decrypt: (pubkey: string, ciphertext: string) => Promise<string>; encrypt: (pubkey: string, plaintext: string) => Promise<string>; } };
function hasNip44(signer: NDKSigner): signer is NDKSigner & Nip44Capable {
    return signer &&
           'nip44' in signer &&
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
           typeof (signer as any).nip44?.decrypt === 'function' &&
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
           typeof (signer as any).nip44?.encrypt === 'function';
}

interface ChallengePayload {
    type: 'challenge';
    seedPart1_challengerPerspective?: string; // Challenger's contribution from their own nevent
}

interface AcceptPayload {
    type: 'accept';
    // Echo back the seed part the challenger originally sent (derived from challenger's nevent)
    seedPart1_challengerPerspective_echo?: string; 
    // The seed part derived by the challenged player from the nevent as they received it
    seedPart2_receiverPerspective?: string;       
}

// --- Constants ---
const CHALLENGE_EXPIRY_MS = 3 * 60 * 1000;
const LOCALSTORAGE_KEY = 'Zapslingers_active_sent_challenge';

// Helper function to derive a seed part from a string
const deriveSeedPartFromString = (str: string | undefined): string | undefined => {
    if (!str || str.length < 16) {
        // Fallback for very short or undefined strings, though nevent should be long enough
        const minLengthFallback = "0123456789abcdef"; // A consistent 16-char fallback
        return str ? str.padEnd(16, '0').slice(-16) : minLengthFallback;
    }
    return str.slice(-16);
};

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
    }, []);

    const clearReceivedChallengeState = useCallback(() => {
        if (receivedChallengeTimeoutRef.current) {
            clearTimeout(receivedChallengeTimeoutRef.current);
            receivedChallengeTimeoutRef.current = null;
        }
        setActiveReceivedChallenge(null);
    }, []);

    const clearTimeouts = useCallback(() => {
        // Only clear refs, state/localStorage handled by specific clear functions
        if (sentChallengeTimeoutRef.current) clearTimeout(sentChallengeTimeoutRef.current);
        if (receivedChallengeTimeoutRef.current) clearTimeout(receivedChallengeTimeoutRef.current);
        sentChallengeTimeoutRef.current = null;
        receivedChallengeTimeoutRef.current = null;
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
        if (!loggedInPubkey || event.pubkey === loggedInPubkey) return;

        console.log('[ChallengeHandler] Received potential DM event:', event.encode());
        try {
            const ciphertext = event.content;
            const isLikelyNip04 = ciphertext.includes("?iv=");
            let decryptedContent: string | undefined;

            const currentSigner = ndk?.signer;

            if (!currentSigner && !hasNip04StandardGlobal()) {
                console.warn("[ChallengeHandler] No active signer or NIP-04 capability found for decryption.");
                return;
            }

            if (isLikelyNip04) {
                console.log("[ChallengeHandler] Detected NIP-04 format. Checking signer capability...");
                if (currentSigner && hasNip04Wrapper(currentSigner)) {
                    console.log(`[ChallengeHandler] Attempting manual NIP-04 decrypt with Wrapper signer for sender ${event.pubkey}`);
                    decryptedContent = await currentSigner.nip04.decrypt(event.pubkey, ciphertext);
                    console.log("[ChallengeHandler] Manual NIP-04 decryption successful (Wrapper).");
                } else if (hasNip04StandardGlobal()) {
                    console.log(`[ChallengeHandler] Attempting manual NIP-04 decrypt with Standard NIP-07 (window.nostr) for sender ${event.pubkey}`);
                    if (!window.nostr?.nip04?.decrypt) throw new Error("window.nostr.nip04.decrypt not available");
                    decryptedContent = await window.nostr.nip04.decrypt(event.pubkey, ciphertext);
                    console.log("[ChallengeHandler] Manual NIP-04 decryption successful (Standard Global).");
                } else {
                    console.warn("[ChallengeHandler] Signer or environment does not support NIP-04 decryption.");
                    return;
                }
            } else {
                console.log("[ChallengeHandler] Detected non-NIP-04 format (assuming NIP-44). Checking signer capability...");
                if (currentSigner && hasNip44(currentSigner)) {
                    console.log(`[ChallengeHandler] Attempting manual NIP-44 decrypt with signer for sender ${event.pubkey}`);
                    decryptedContent = await currentSigner.nip44.decrypt(event.pubkey, ciphertext);
                    console.log("[ChallengeHandler] Manual NIP-44 decryption successful.");
                } else {
                    console.warn("[ChallengeHandler] Current signer does not support NIP-44 decryption for this content.");
                    return;
                }
            }

            if (decryptedContent === undefined) {
                console.warn("[ChallengeHandler] Decryption failed or did not produce content for event:", event.encode());
                return;
            }

            const content = decryptedContent.trim();
            let payload: ChallengePayload | AcceptPayload | null = null;
            try {
                const parsed = JSON.parse(content);
                if (parsed && (parsed.type === 'challenge' || parsed.type === 'accept')) {
                    payload = parsed as ChallengePayload | AcceptPayload;
                }
            } catch { /* Ignore if not JSON, payload remains null */ }

            const challengeETagValue = event.tags.find(t => t[0] === 'e')?.[1];
            const challengeTTagValue = event.tags.find(t => t[0] === 't')?.[1];
            console.log(`[ChallengeHandler] DM Event ${event.encode()} Tags:`, JSON.stringify(event.tags), "Found e-tag value:", challengeETagValue, "Found t-tag value:", challengeTTagValue);

            // <-- Use refs instead of state variables here
            const currentActiveSentChallenge = activeSentChallengeRef.current;
            const currentActiveReceivedChallenge = activeReceivedChallengeRef.current;

            // Add this log for diagnostics
            console.log('[ChallengeHandler] Checking DM. currentActiveSentChallenge:', JSON.stringify(currentActiveSentChallenge), 'currentActiveReceivedChallenge:', JSON.stringify(currentActiveReceivedChallenge), 'event.pubkey:', event.pubkey, 'challengeETagValue:', challengeETagValue, 'challengeTTagValue:', challengeTTagValue, 'payload:', payload, 'content:', content);

            const sentChallenge = activeSentChallengeRef.current; // Use a local var for clarity
            const isPubkeyMatch = sentChallenge && event.pubkey === sentChallenge.recipientPubkey;
            const isEventIdHashMatch = sentChallenge && challengeETagValue && challengeETagValue === sentChallenge.eventIdHash;

            // Added Log for PC RCV ACCEPT
            if (sentChallenge) {
                console.log(`[PC RCV ACCEPT] Comparing: Stored Challenge ID Hash: ${sentChallenge.eventIdHash} vs Received e-tag from acceptance: ${challengeETagValue}`);
            }

            console.log("######## PHONE DEBUG ACCEPTANCE CONDITION (WHEN PC ACCEPTS) ########");
            console.log("sentChallenge exists:", !!sentChallenge);
            if (sentChallenge) {
                console.log("  event.pubkey (from incoming DM):", event.pubkey);
                console.log("  sentChallenge.recipientPubkey (PC's target for the challenge):", sentChallenge.recipientPubkey);
                console.log("  sentChallenge.eventIdHash (stored by PC for its challenge):", sentChallenge.eventIdHash);
                console.log("  challengeETagValue (from incoming DM's 'e' tag):", challengeETagValue);
            }
            console.log("CALCULATED isPubkeyMatch:", isPubkeyMatch);
            console.log("CALCULATED isEventIdHashMatch (using e-tag vs stored hash):", isEventIdHashMatch);
            console.log("Overall Condition that needs to be true:", sentChallenge && isPubkeyMatch && isEventIdHashMatch);
            console.log("######################################################################");

            // Attempt to process as an ACCEPTANCE first
            if (sentChallenge && isPubkeyMatch && isEventIdHashMatch) {
                // ADD MORE LOGS HERE FOR DEBUGGING
                console.log("[ChallengeHandler] DEBUG ACCEPTANCE BLOCK ENTERED. Event:", event.encode());
                console.log("[ChallengeHandler] DEBUG sentChallenge.recipientPubkey:", sentChallenge.recipientPubkey, "vs event.pubkey:", event.pubkey, "Match:", event.pubkey === sentChallenge.recipientPubkey);
                console.log("[ChallengeHandler] DEBUG challengeETagValue (from 'e' tag):", challengeETagValue, "vs sentChallenge.eventIdHash:", sentChallenge.eventIdHash, "Match:", challengeETagValue === sentChallenge.eventIdHash);
                console.log("[ChallengeHandler] DEBUG payload:", JSON.stringify(payload));
                console.log("[ChallengeHandler] DEBUG content:", content);

                const isAcceptPayload = payload && payload.type === 'accept';
                const isAcceptMessage = isAcceptPayload || content.toLowerCase() === 'accept';
                console.log("[ChallengeHandler] DEBUG isAcceptMessage:", isAcceptMessage, "isAcceptPayload:", isAcceptPayload, "content.toLowerCase() === 'accept':", (content.toLowerCase() === 'accept'));

                if (isAcceptMessage) {
                    console.log(`[ChallengeHandler] Received ACCEPTANCE ${event.encode()} for our challenge (Hash: ${sentChallenge.eventIdHash}, Nevent: ${sentChallenge.eventNevent}) from ${event.pubkey}`);
                    const opponentPubkey = sentChallenge.recipientPubkey;
                    const matchIdentifier = sentChallenge.eventIdHash;
                    
                    const echoed_seedPart1 = (payload && payload.type === 'accept') ? payload.seedPart1_challengerPerspective_echo : undefined;
                    const seedPart2_from_acceptor_payload = (payload && payload.type === 'accept') ? payload.seedPart2_receiverPerspective : undefined;

                    const original_seedPart1_challenger_stored = sentChallenge.challengeSeedPart;

                    console.log(`[ChallengeHandler DM] Acceptance seeds: echoed_seedPart1: ${echoed_seedPart1}, seedPart2_from_acceptor_payload: ${seedPart2_from_acceptor_payload}, original_seedPart1_challenger_stored: ${original_seedPart1_challenger_stored}`);

                    if (echoed_seedPart1 !== original_seedPart1_challenger_stored) {
                        console.warn(`[ChallengeHandler DM] Seed part mismatch! Echoed P1: ${echoed_seedPart1}, Original P1: ${original_seedPart1_challenger_stored}. Using original for game seed.`);
                    }

                    clearSentChallengeState();
                    onChallengeAccepted(
                        opponentPubkey, 
                        matchIdentifier, 
                        original_seedPart1_challenger_stored || (deriveSeedPartFromString(undefined) as string), 
                        seedPart2_from_acceptor_payload || (deriveSeedPartFromString(undefined) as string)
                    );
                    return; 
                } else {
                    console.log(`[ChallengeHandler] DM from ${event.pubkey} matched sent challenge (Hash: ${sentChallenge.eventIdHash}) via 'e' tag, BUT IS_ACCEPT_MESSAGE WAS FALSE. Content:`, content, "Payload:", payload);
                }
            } else {
                // Log which part of the outer condition failed
                console.log("[ChallengeHandler] DEBUG ACCEPTANCE BLOCK SKIPPED. Event:", event.encode(), "Reason for skip was one of the 'false' flags logged above in ### PHONE DEBUG ###. Double check the Overall Condition value.");
            }

            // If NOT a valid acceptance, try to process as a new CHALLENGE OFFER
            const isChallengePayload = payload && payload.type === 'challenge';
            const isChallengeMessage = isChallengePayload || content.toLowerCase() === 'challenge';
            if (isChallengeMessage) {
                // It's a challenge message. Now check if we can accept a new challenge.
                if (!currentActiveSentChallenge && !currentActiveReceivedChallenge) {
                    // Added Log for PHONE RCV CHALLENGE
                    console.log(`[PHONE RCV CHALLENGE] Received Challenge. Event ID: ${event.id}, Nevent: ${event.encode()}. This ID will be used in 'e-tag' of acceptance.`);
                    
                    clearReceivedChallengeState(); // Clear any lingering received timeout

                    const seedPart1_from_challenger_payload = (payload && payload.type === 'challenge') ? payload.seedPart1_challengerPerspective : undefined;
                    console.log(`[ChallengeHandler DM] Extracted seedPart1_challengerPerspective from challenge payload: ${seedPart1_from_challenger_payload}`);

                    const newReceivedChallenge: ActiveReceivedChallenge = {
                        challengerPubkey: event.pubkey,
                        challengeIdHash: event.id,
                        challengeNevent: event.encode(),
                        receivedChallengeSeedPart: seedPart1_from_challenger_payload // Store the extracted seed part
                    };
                    setActiveReceivedChallenge(newReceivedChallenge);

                    receivedChallengeTimeoutRef.current = setTimeout(() => {
                        console.log(`[ChallengeHandler] Incoming challenge ${event.encode()} (Hash: ${event.id}) expired.`);
                        setActiveReceivedChallenge(current => (current?.challengeIdHash === newReceivedChallenge.challengeIdHash ? null : current));
                        receivedChallengeTimeoutRef.current = null;
                    }, CHALLENGE_EXPIRY_MS);
                } else {
                    console.log(`[ChallengeHandler] Ignoring new challenge ${event.encode()} from ${event.pubkey} while already in an active challenge state (Sent: ${!!currentActiveSentChallenge}, Received: ${!!currentActiveReceivedChallenge}). t-tag presence: ${!!challengeTTagValue}`);
                }
                return; // Processed (or ignored) as a challenge offer
            }

            // If it's neither a valid acceptance for a challenge we sent, nor a recognizable challenge offer to us
            console.log(`[ChallengeHandler] DM ${event.encode()} from ${event.pubkey} was not a recognized acceptance for an active sent challenge, nor a new challenge offer. Content:`, content, "Payload:", payload, "e-tag:", challengeETagValue, "t-tag:", challengeTTagValue);

        } catch (err) {
            console.error(`[ChallengeHandler] Failed to process DM ${event.encode()}:`, err);
        }
    }, [
        // Add ALL dependencies read inside handleDMEvent
        loggedInPubkey,
        ndk,
        // activeSentChallenge, // REMOVE
        // activeReceivedChallenge, // REMOVE
        clearSentChallengeState, // Keep (stable callback)
        onChallengeAccepted,     // Keep (prop)
        clearReceivedChallengeState // Keep (stable callback)
    ]);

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
            console.log('[ChallengeHandler] Main Effect Cleanup: Stopping DM subscription for NDK/User:', loggedInPubkey);
            subHandle?.stop(); // Stop the specific subscription from this effect instance
            
            // Also ensure the global ref is cleared if it was this subscription
            // This check might be overly cautious if subscribeToDMs always updates subscriptionRef.current
            if (subscriptionRef.current === subHandle) {
                subscriptionRef.current = null;
            }
            // Defensive: ensure any subscription potentially stored in ref is stopped too,
            // though subHandle should be the one created by this effect instance.
            subscriptionRef.current?.stop();
            subscriptionRef.current = null;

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
        const currentSigner = ndk?.signer;
        if (!ndk || !loggedInPubkey || !currentSigner) { setError("NDK not ready, user not logged in, or signer missing."); return; }
        if (!recipientNpubOrHex) { setError("Recipient pubkey is required."); return; }

        console.log("[ChallengeHandler] Initiating Send Challenge flow...");
        setError(null);
        clearSentChallengeState(); // Clear any previous sent challenge
        clearReceivedChallengeState(); // Also clear any received challenge

        let recipientHexPubkey: string;
        try {
            const decoded = nip19.decode(recipientNpubOrHex);
            if (decoded.type === 'npub') {
                recipientHexPubkey = decoded.data as string;
            } else if (decoded.type === 'nprofile') {
                recipientHexPubkey = decoded.data.pubkey;
            } else if (recipientNpubOrHex.match(/^[0-9a-fA-F]{64}$/)) {
                recipientHexPubkey = recipientNpubOrHex;
            } else {
                throw new Error("Invalid recipient format. Must be npub, nprofile, or hex pubkey.");
            }

            if (recipientHexPubkey === loggedInPubkey) {
                throw new Error("Cannot challenge yourself.");
            }

        } catch (e) {
            console.error("[ChallengeHandler] Error decoding recipient pubkey:", e);
            const message = e instanceof Error ? e.message : "Invalid recipient pubkey or nprofile.";
            setError(message);
            return;
        }

        const sentTimestamp = Math.floor(Date.now() / 1000);
        const event = new NDKEvent(ndk);
        event.kind = NDKKind.EncryptedDirectMessage;
        event.created_at = sentTimestamp;
        event.tags = [['p', recipientHexPubkey]];

        // REMOVE initial signing: await event.sign(currentSigner);
        // seedPart1_ChallengerPerspective will be derived from the event structure before final content encryption.
        const seedPart1_ChallengerPerspective = deriveSeedPartFromString(event.encode());
        console.log(`[ChallengeHandler Send] Derived seedPart1_ChallengerPerspective: ${seedPart1_ChallengerPerspective} from PRE-CONTENT nevent: ${event.encode()} (ID might be temp: ${event.id})`);

        const challengePayload: ChallengePayload = { 
            type: 'challenge',
            seedPart1_challengerPerspective: seedPart1_ChallengerPerspective
        };

        try {
            let content;
            // Prioritize NIP-44 if available, otherwise NIP-04
            if (hasNip44(currentSigner)) {
                console.log("[ChallengeHandler] Encrypting DM content with NIP-44 (Signer).");
                content = await currentSigner.nip44.encrypt(recipientHexPubkey, JSON.stringify(challengePayload));
            } else if (hasNip04Wrapper(currentSigner)) {
                console.log("[ChallengeHandler] Encrypting DM content with NIP-04 (Signer Wrapper).");
                content = await currentSigner.nip04.encrypt(recipientHexPubkey, JSON.stringify(challengePayload));
            } else if (hasNip04StandardGlobal()) {
                 console.log("[ChallengeHandler] Encrypting DM content with NIP-04 (Standard Global).");
                 if (!window.nostr?.nip04?.encrypt) throw new Error ("window.nostr.nip04.encrypt not available");
                 content = await window.nostr.nip04.encrypt(recipientHexPubkey, JSON.stringify(challengePayload));
            } else {
                throw new Error("Signer does not support NIP-04 or NIP-44 for DM encryption.");
            }
            event.content = content; // Set the encrypted content
            
            console.log(`[ChallengeHandler Send] Challenge event ${event.encode()} (Hash: ${event.id}, after content set) prepared for ${recipientHexPubkey}. Payload (pre-encryption):`, challengePayload);

            // Publish the event. NDK's publish will sign the event with its final content if not already signed or if signature is invalid.
            const publishedRelaySet = await event.publish(); 
            console.log(`[ChallengeHandler Send] Challenge DM ${event.id} published to ${publishedRelaySet?.size} relays.`);

            if (!publishedRelaySet || publishedRelaySet.size === 0) {
                throw new Error("Challenge DM failed to publish to any relays.");
            }

            // Added Log for PC SEND Challenge
            const finalEventId = event.id;
            const finalNevent = event.encode();
            console.log(`[PC SEND] Challenge Published. Final ID to be stored: ${finalEventId}, Final Nevent to be stored: ${finalNevent}`);

            const newChallenge: StoredChallenge = {
                recipientPubkey: recipientHexPubkey,
                eventIdHash: finalEventId, 
                eventNevent: finalNevent, 
                timestamp: sentTimestamp,
                challengeSeedPart: seedPart1_ChallengerPerspective
            };
            setActiveSentChallenge(newChallenge);
            localStorage.setItem(LOCALSTORAGE_KEY, JSON.stringify(newChallenge));
            console.log("[ChallengeHandler Send] Active sent challenge set in state and localStorage:", newChallenge);

            sentChallengeTimeoutRef.current = setTimeout(() => {
                console.log(`[ChallengeHandler Send] Sent challenge ${newChallenge.eventNevent} (Hash: ${newChallenge.eventIdHash}) timed out.`);
                setActiveSentChallenge(current => (current?.eventIdHash === newChallenge.eventIdHash ? null : current));
                if (activeSentChallengeRef.current?.eventIdHash === newChallenge.eventIdHash) {
                    localStorage.removeItem(LOCALSTORAGE_KEY);
                }
                sentChallengeTimeoutRef.current = null;
            }, CHALLENGE_EXPIRY_MS);

        } catch (e) {
            console.error("[ChallengeHandler Send] Error during challenge sending process:", e);
            const message = e instanceof Error ? e.message : "Failed to send challenge.";
            setError(message);
            clearSentChallengeState(); 
        }
    }, [ndk, loggedInPubkey, recipientNpubOrHex, clearSentChallengeState, clearReceivedChallengeState, activeSentChallengeRef]);

    const handleAcceptChallenge = useCallback(async () => {
        const currentSigner = ndk?.signer;
        if (!ndk || !loggedInPubkey || !activeReceivedChallenge || !currentSigner) {
            setError("Cannot accept challenge: Invalid state or signer missing.");
            return;
        }

        const { 
            challengerPubkey, 
            challengeIdHash, 
            challengeNevent, 
            receivedChallengeSeedPart 
        } = activeReceivedChallenge;
        setError(null);

        // Added Log for PHONE SEND ACCEPT
        console.log(`[PHONE SEND ACCEPT] Accepting challenge with ID_hash (for e-tag): ${challengeIdHash}, Nevent (for t-tag): ${challengeNevent}`);

        try {
            const seedPart2_receiverPerspective = deriveSeedPartFromString(challengeNevent) as string;
            
            console.log(`[ChallengeHandler Accept] 
                SeedPart1 (from challenger, echoed back): ${receivedChallengeSeedPart}, 
                SeedPart2 (our own derived): ${seedPart2_receiverPerspective}`);

            const acceptPayload: AcceptPayload = { 
                type: 'accept', 
                seedPart1_challengerPerspective_echo: receivedChallengeSeedPart, 
                seedPart2_receiverPerspective: seedPart2_receiverPerspective    
            };
            const event = new NDKEvent(ndk);
            event.kind = NDKKind.EncryptedDirectMessage;
            
            event.tags = [
                ['p', challengerPubkey],
                ['e', challengeIdHash], 
                ['t', challengeNevent]  
            ];

            const payloadStringAccept = JSON.stringify(acceptPayload);
            let encryptedContentAccept: string;

            console.log(`[ChallengeHandler] Attempting manual NIP-04 encrypt (accept challenge) for recipient ${challengerPubkey}`);
            if (currentSigner && hasNip04Wrapper(currentSigner)) {
                encryptedContentAccept = await currentSigner.nip04.encrypt(challengerPubkey, payloadStringAccept);
            } else if (hasNip04StandardGlobal()) {
                if (!window.nostr?.nip04?.encrypt) throw new Error("window.nostr.nip04.encrypt not available");
                encryptedContentAccept = await window.nostr.nip04.encrypt(challengerPubkey, payloadStringAccept);
            } else {
                throw new Error("Current signer or environment does not support NIP-04 encryption.");
            }
            event.content = encryptedContentAccept;
            console.log("[ChallengeHandler] Manual NIP-04 encryption (accept challenge) successful.");
            console.log("[ChallengeHandler] PRE-PUBLISH ACCEPTANCE EVENT (PC sending to Phone):", JSON.stringify(event.rawEvent()));
            await event.publish();
            const acceptanceEventNevent = event.encode(); 
            console.log(`Acceptance sent to ${challengerPubkey} for challenge (Hash: ${challengeIdHash}, Nevent: ${challengeNevent}). Acceptance event ID: ${acceptanceEventNevent}. Payload (pre-encryption):`, acceptPayload);

            clearReceivedChallengeState();
            const matchIdentifierForCallback = challengeIdHash;
            const opponentForCallback = challengerPubkey;

            onChallengeAccepted(
                opponentForCallback, 
                matchIdentifierForCallback, 
                receivedChallengeSeedPart || (deriveSeedPartFromString(undefined) as string), 
                seedPart2_receiverPerspective // This is already asserted as string where it's defined
            );

        } catch (e) {
            console.error("Failed to send acceptance:", e);
            setError(`Failed to send acceptance: ${e instanceof Error ? e.message : String(e)}`);
        }
    }, [ndk, loggedInPubkey, activeReceivedChallenge, onChallengeAccepted, clearReceivedChallengeState]);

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
