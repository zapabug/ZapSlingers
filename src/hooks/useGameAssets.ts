import { useState, useEffect } from 'react';
import { getAssetPath } from '../utils/assetPath';

// Define the asset paths (relative to /public)
// Adjust these names to match your actual files in /public/assets
const ASSET_PATHS = {
    background: '/assets/backdrop.png',
    ship1: '/assets/ship_blue.png', // Updated path
    ship2: '/assets/ship_red.png',   // Updated path
    planet1: '/assets/planet_1.png', // Updated path
    planet2: '/assets/planet_2.png', // Updated path
    // Add other planets, projectiles, effects sprites here as needed
    // e.g., projectileStandard: '/assets/projectile_std.png',
    //       projectileSplitter: '/assets/projectile_split.png',
};

type AssetName = keyof typeof ASSET_PATHS;
type LoadedAssets = { [key in AssetName]?: HTMLImageElement };
type LoadingState = 'idle' | 'loading' | 'loaded' | 'error';

export interface UseGameAssetsReturn {
    assets: LoadedAssets;
    loadingState: LoadingState;
    error: string | null;
}

/**
 * Hook to preload game image assets defined in ASSET_PATHS.
 */
export const useGameAssets = (): UseGameAssetsReturn => {
    const [assets, setAssets] = useState<LoadedAssets>({});
    const [loadingState, setLoadingState] = useState<LoadingState>('idle');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        console.log('[useGameAssets] Starting asset loading...');
        setLoadingState('loading');
        const promises: Promise<void>[] = [];
        const loaded: LoadedAssets = {};
        let loadError = false;

        Object.entries(ASSET_PATHS).forEach(([name, path]) => {
            const assetName = name as AssetName;
            const promise = new Promise<void>((resolve) => {
                const img = new Image();
                img.onload = () => {
                    loaded[assetName] = img;
                    // console.log(`[useGameAssets] Loaded: ${path}`);
                    resolve();
                };
                img.onerror = () => {
                    console.error(`[useGameAssets] Failed to load: ${getAssetPath(path)}`);
                    loadError = true;
                    // Don't reject the promise here, let Promise.all finish
                    // Mark error and resolve so Promise.all doesn't fail early
                    resolve(); 
                };
                img.src = getAssetPath(path);
            });
            promises.push(promise);
        });

        Promise.all(promises)
            .then(() => {
                if (!loadError) {
                    setAssets(loaded);
                    setLoadingState('loaded');
                    setError(null);
                    console.log('[useGameAssets] All assets loaded successfully.');
                } else {
                   setAssets(loaded); // Set partially loaded assets anyway
                   setLoadingState('error');
                   setError('One or more assets failed to load. Check console for details.');
                   console.error('[useGameAssets] Finished loading with errors.');
                }
            })
            .catch((err) => {
                // Should ideally not be reached if individual errors just resolve
                setLoadingState('error');
                setError(err.message || 'An unexpected error occurred during Promise.all.');
                console.error('[useGameAssets] Unexpected Promise.all error:', err);
            });

        // Cleanup function is generally not needed for image loading
    }, []); // Run only once on mount

    return { assets, loadingState, error };
}; 