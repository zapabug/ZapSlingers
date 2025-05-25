import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import basicSsl from '@vitejs/plugin-basic-ssl'
import pathDefault, { dirname } from 'path'
import { fileURLToPath } from 'url'

// Define __dirname for ES modules
const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({ 
      registerType: 'autoUpdate', // Automatically update the service worker
      injectRegister: 'auto', // Let the plugin handle registration script injection
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json,woff,woff2}'], // Files to cache
        // runtimeCaching: [...] // Optional: Add runtime caching strategies if needed
      },
      includeAssets: [
        'favicon.ico',
        'apple-touch-icon.png',
        'assets/spaceship_small_blue.png',
        'assets/spaceship_small_red.png',
        'assets/backdrop.png',
        'assets/icon-192.png',
        'assets/icon-512.png'
      ],
      manifest: {
        name: 'ZapSlinggers',
        short_name: 'ZapSlinggers',
        description: 'A 2D Nostr space artillery game with eCash wagering.',
        theme_color: '#111827', // Approx bg-gray-900
        background_color: '#111827', // Approx bg-gray-900
        display: 'fullscreen', // Request fullscreen display
        orientation: 'landscape', // Request landscape orientation
        scope: '/ZapSlingers/',
        start_url: '/ZapSlingers/',
        icons: [
          {
            src: '/ZapSlingers/assets/icon-192.png', // Updated for GitHub Pages
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: '/ZapSlingers/assets/icon-192.png', // Updated for GitHub Pages
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    }),
    basicSsl()
  ],
  server: {
    // https: true, // basicSsl plugin should handle this
    host: '0.0.0.0', // Listen on all addresses, including LAN and public addresses
  },
  resolve: {
    alias: {
      '@': pathDefault.resolve(__dirname, './src')
    }
  },
//  base: '/ZapSlingers/' // Ensure this is uncommented for GitHub Pages deployment
})
