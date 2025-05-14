/**
 * Utility function to get the correct asset path whether running locally or on GitHub Pages
 */
export const getAssetPath = (path: string): string => {
  // Check if we're running on GitHub Pages
  const isGitHubPages = window.location.hostname !== 'localhost' && 
                        window.location.hostname !== '127.0.0.1';
  
  // Add the base path prefix for GitHub Pages
  return isGitHubPages ? `/ZapSlingers${path}` : path;
}; 