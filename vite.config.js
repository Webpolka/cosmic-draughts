import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Relative base by default: the build works both at a domain root and inside
 * a subdirectory (shared hosting, GitHub Pages project sites).
 * Can be overridden for unusual deployments: VITE_BASE=/some/path/ npm run build
 */
const base = process.env.VITE_BASE || './';

export default defineConfig({
  base,
  build: {
    target: 'es2020',
    assetsInlineLimit: 2048,
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      // All local assets are covered by workbox.globPatterns below. Listing
      // them again in includeAssets creates conflicting precache entries.
      manifest: {
        name: 'Cosmic Draughts',
        short_name: 'Cosmic',
        description: 'Cosmic Draughts — Russian Checkers',
        lang: 'en',
        id: './',
        start_url: './',
        scope: './',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        theme_color: '#050817',
        background_color: '#03050e',
        categories: ['games', 'entertainment'],
        icons: [
          {
            src: 'assets/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'assets/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'assets/icons/icon-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest,json,ogg,mp3,woff2}'],
        // The plugin adds the manifest and its icons to the precache itself.
        // Excluding them from the glob avoids duplicate entries with different
        // revisions, which makes Workbox refuse the whole precache install.
        globIgnores: [
          'manifest.webmanifest',
          'assets/icons/icon-192.png',
          'assets/icons/icon-512.png',
          'assets/icons/icon-512-maskable.png',
        ],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        navigateFallback: 'index.html',
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
});
