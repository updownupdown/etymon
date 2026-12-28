import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const base = env.VITE_BASE_PATH || '/';

  return {
    base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Etymon — English Etymology, IPA & Vocabulary Atlas',
        short_name: 'Etymon',
        description: 'Explore English word roots, interactive etymology constellations, IPA pronunciation, and FSRS spaced repetition.',
        theme_color: '#F6F7F9',
        background_color: '#F6F7F9',
        display: 'standalone',
        orientation: 'any',
        start_url: base,
        scope: base,
        categories: ['education', 'books', 'reference'],
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Keep large data files out of precache so first load is instant; cache them via runtimeCaching + Offline Pack
        globIgnores: ['data/**'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\/data\/(manifest|boot|index|roots|collections|forms|attestations|cognates|formulas|doublets|nuances|quotes|ipa_uk)\.json$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'etymon-core-data-v3',
              // Ask the server each time, or the browser's own cache can hand back data from before an update.
              fetchOptions: { cache: 'no-cache' },
              expiration: {
                maxEntries: 24,
                maxAgeSeconds: 60 * 60 * 24 * 30
              }
            }
          },
          {
            urlPattern: /\/data\/shards\/.*\.json$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'etymon-lexicon-shards-v3',
              // Ask the server each time, or the browser's own cache can hand back data from before an update.
              fetchOptions: { cache: 'no-cache' },
              expiration: {
                maxEntries: 128,
                maxAgeSeconds: 60 * 60 * 24 * 60
              }
            }
          },
          {
            urlPattern: /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/.*\.(?:mp3|ogg|wav)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'etymon-audio-on-demand-v1',
              expiration: {
                maxEntries: 150,
                maxAgeSeconds: 60 * 60 * 24 * 14
              }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-stylesheets',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365
              }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              expiration: {
                maxEntries: 40,
                maxAgeSeconds: 60 * 60 * 24 * 365
              }
            }
          }
        ]
      }
    })
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/') || id.includes('node_modules/scheduler/')) {
            return 'react-vendor';
          }
        },
      },
    },
  },
  };
});
