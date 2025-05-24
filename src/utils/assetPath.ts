/**
 * Utility function to get the correct asset path whether running locally or on GitHub Pages
 */
export const getAssetPath = (path: string): string => {
  // Ensure the input path doesn't accidentally start with a slash 
  // if we are also adding one, to prevent double slashes.
  const normalizedPath = path.startsWith('/') ? path.substring(1) : path;

  if (import.meta.env.DEV) {
    // For local development, assets are served from the root of the public directory.
    // Path should start with a '/'.
    return `/${normalizedPath}`;
  } else {
    // For production (GitHub Pages), prepend the repository name.
    // Path should be /<REPO_NAME>/<ASSET_PATH>
    return `/ZapSlingers/${normalizedPath}`;
  }
}; 