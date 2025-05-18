import { useEffect, useRef } from 'react';
// Import specific types from html5-qrcode
import { Html5QrcodeScanner, Html5QrcodeResult } from 'html5-qrcode';

interface QRCodeReaderProps {
  onScanSuccess: (decodedText: string, result: Html5QrcodeResult) => void;
  onScanError?: (errorMessage: string) => void;
}

// Helper to get scanner state name (for logging)
function getScannerStateName(stateCode: number | undefined): string {
    if (stateCode === undefined) return 'UNDEFINED';
    // Based on Html5QrcodeScanner state values observed or commonly understood
    switch (stateCode) {
        case 0: return 'IDLE'; // Or NOT_STARTED
        case 1: return 'INITIALIZING'; // Or similar
        case 2: return 'SCANNING';
        case 3: return 'PAUSED';
        default: return `UNKNOWN_STATE_${stateCode}`;
    }
}

export const QRCodeReader = ({ onScanSuccess, onScanError }: QRCodeReaderProps) => {
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const readerId = 'qr-reader-element'; // Ensure this ID is unique

  useEffect(() => {
    // This instance variable is local to each run of the effect.
    let effectInstanceScanner: Html5QrcodeScanner | null = null;

    if (!scannerRef.current) { // Check the ref to prevent multiple initializations if effect re-runs unexpectedly without cleanup
      console.log(`[QRCodeReader-${readerId}] Initializing Html5QrcodeScanner...`);
      try {
        effectInstanceScanner = new Html5QrcodeScanner(
          readerId,
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
            aspectRatio: 1.0,
            videoConstraints: { // Correct place for facingMode
                facingMode: { ideal: "environment" }
            }
            // formatsToSupport: [0 /* QR_CODE */], 
          },
          true // Verbose mode for more logs from the library itself
        );
        scannerRef.current = effectInstanceScanner; // Store in ref for access outside effect or if needed by cleanup before this specific instance is cleared.

        console.log(`[QRCodeReader-${readerId}] Scanner instance created. Calling render...`);

        const qrCodeSuccessCallback = (decodedText: string, result: Html5QrcodeResult) => {
            console.log(`[QRCodeReader-${readerId}] Scan Success: Decoded Text: '${decodedText}', Full Result:`, result);
            onScanSuccess(decodedText, result);
            // Optional: To stop scanning after a success, you might call clear here,
            // but it depends on whether you want the user to be able to scan multiple QRs.
            // if (scannerRef.current) {
            //    try {
            //        console.log(`[QRCodeReader-${readerId}] Scan successful, clearing scanner.`);
            //        scannerRef.current.clear(); 
            //    } catch (e) {
            //        console.error(`[QRCodeReader-${readerId}] Error clearing scanner after success:`, e);
            //    }
            // }
        };

        const qrCodeErrorCallback = (errorMessage: string) => {
            console.warn(`[QRCodeReader-${readerId}] Scan Error Callback: Message:`, errorMessage);
            // The underlying library might call this frequently (e.g., if no QR code is found in a frame).
            // Only pass to parent if it's a persistent or critical error, or based on error content.
            if (onScanError) {
                // Filter out common non-error messages if needed, e.g., "No QR code found"
                // if (!errorMessage.toLowerCase().includes("no qr code found")) {
                     onScanError(errorMessage);
                // }
            }
        };

        effectInstanceScanner.render(qrCodeSuccessCallback, qrCodeErrorCallback);
        console.log(`[QRCodeReader-${readerId}] render() called on effect instance. UI should be attempting to show.`);

      } catch (initError: unknown) { 
        console.error(`[QRCodeReader-${readerId}] Critical error initializing Html5QrcodeScanner:`, initError);
        if (onScanError) {
          let message = "Error setting up QR Scanner.";
          if (initError instanceof Error) {
            message = initError.message;
          }
          onScanError(message);
        }
        // If init fails, ensure scannerRef.current is null if effectInstanceScanner wasn't assigned to it.
        if (scannerRef.current === effectInstanceScanner) { // only nullify if it's this failed instance
             scannerRef.current = null;
        }
      }
    }

    return () => {
      // Use the instance from the ref for cleanup, as this cleanup runs for the *effect instance* that is being unmounted.
      // In StrictMode, this will be the first instance primarily.
      const instanceToClear = scannerRef.current;

      if (instanceToClear) {
        console.log(`[QRCodeReader-${readerId}] Cleanup: Attempting to clear scanner instance. State:`, getScannerStateName(instanceToClear.getState()));
        try {
          instanceToClear.clear();
          console.log(`[QRCodeReader-${readerId}] Cleanup: Scanner instance cleared via library.`);
        } catch (clearError: unknown) {
          console.error(`[QRCodeReader-${readerId}] Cleanup: Error clearing scanner instance via library:`, clearError);
        }
        // After clearing this instance, set the ref to null so a new effect run can init a new one.
        scannerRef.current = null; 
      } else {
        console.log(`[QRCodeReader-${readerId}] Cleanup: No scanner instance found in ref to clear.`);
      }

      // Aggressive DOM clear (for diagnostics, especially with StrictMode)
      // This helps if the library's clear() doesn't remove all its injected UI elements promptly.
      const scannerPlaceholder = document.getElementById(readerId);
      if (scannerPlaceholder) {
        console.log(`[QRCodeReader-${readerId}] Cleanup: Manually clearing content of placeholder div #${readerId}.`);
        scannerPlaceholder.innerHTML = '';
      }
      console.log(`[QRCodeReader-${readerId}] Cleanup logic finished.`);
    };
    // Dependencies for useEffect: onScanSuccess and onScanError.
    // If these functions are redefined on every render of the parent, it will cause this effect to re-run.
    // Ensure they are stable (e.g., defined outside parent or wrapped in useCallback).
  }, [onScanSuccess, onScanError, readerId]); // Added readerId to dependency array as it's used in effect

  // The div that Html5QrcodeScanner will attach to.
  return <div id={readerId} className="w-full max-w-md mx-auto" />;
}; 