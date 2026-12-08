import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Relative paths, so the built site works at any address, e.g. https://<you>.github.io/gym-tracker/
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // A new version installs itself in the background and is used the next time the app opens.
      registerType: 'autoUpdate',
      // Icons are already picked up by globPatterns below; don't list them twice.
      includeManifestIcons: false,
      manifest: {
        id: './',
        name: 'Gym Tracker',
        short_name: 'Gym Tracker',
        description: 'Log workouts and track your progress. Works offline; your data stays on your phone.',
        lang: 'en-GB',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f4f4f5',
        theme_color: '#059669',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Cache the whole app on first visit so it works fully offline afterwards.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Database tests behave like Safari for the IndexedDB quirks that matter on iPhone.
    setupFiles: ['src/test/safariIndexedDb.ts'],
  },
})
