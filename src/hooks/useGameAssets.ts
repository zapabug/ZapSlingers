import { useState, useEffect } from 'react';

// Import assets directly. Vite will handle the correct paths.
import backdropImagePath from '/assets/backdrop.png';
import ship1ImagePath from '/assets/ship_blue.png';
import ship2ImagePath from '/assets/ship_red.png';
import planet1ImagePath from '/assets/planet_1.png';
import planet2ImagePath from '/assets/planet_2.png';
// Example for other assets if you add them:
// import projectileStandardImagePath from '/assets/projectile_std.png';

const ASSET_PATHS = {
    background: backdropImagePath,
    ship1: ship1ImagePath,
    ship2: ship2ImagePath,
    planet1: planet1ImagePath,
    planet2: planet2ImagePath,
    // projectileStandard: projectileStandardImagePath, // Example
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
                    resolve();
                };
                img.onerror = () => {
                    console.error(`[useGameAssets] Failed to load: ${path} (for asset ${name})`);
                    loadError = true;
                    resolve(); 
                };
                img.src = path; // path is now the URL from the import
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
                   setAssets(loaded); 
                   setLoadingState('error');
                   setError('One or more assets failed to load. Check console for details.');
                   console.error('[useGameAssets] Finished loading with errors.');
                }
            })
            .catch((err) => {
                setLoadingState('error');
                setError(err.message || 'An unexpected error occurred during Promise.all.');
                console.error('[useGameAssets] Unexpected Promise.all error:', err);
            });
    }, []);

    return { assets, loadingState, error };
}; 