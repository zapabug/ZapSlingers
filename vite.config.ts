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
        scope: '/ZapSlingers/', // Explicitly set scope based on base path
        start_url: '/ZapSlingers/', // Explicitly set start_url based on base path
        icons: [
          {
            src: '/assets/icon-192.png', // Path relative to public, Vite handles base
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: '/assets/icon-512.png', // Path relative to public, Vite handles base
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    }),
    basicSsl()
  ],
  resolve: {
    alias: {
      '@': pathDefault.resolve(__dirname, './src')
    }
  },
  base: '/ZapSlingers/' // Ensure this is uncommented for GitHub Pages deployment
})
