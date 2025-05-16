/**
 * Utility function to get the correct asset path whether running locally or on GitHub Pages
 */
export const getAssetPath = (path: string): string => {
  // Define hostnames that are considered local development
  const localDevHostnames = ['localhost', '127.0.0.1', '192.168.1.126']; // Add your specific dev IP if it can change or you use others
  
  // Check if the current hostname is one of the local development hostnames
  const isLocalDevelopment = localDevHostnames.includes(window.location.hostname);
  
  // If it's local development, return the path as is.
  // Otherwise, assume it needs the GitHub Pages base path prefix.
  return isLocalDevelopment ? path : `/ZapSlingers${path}`;
}; 