import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'BizReg Filler',
        short_name: 'BizReg',
        description: 'Fill Ghana business registration forms from client details.',
        theme_color: '#14532d',
        background_color: '#f6f7f5',
        display: 'standalone',
        start_url: '/',
        // PNG icons are made from icon.svg by scripts/make-icons.mjs (some phones ignore SVG icons).
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Blank ORC PDFs are cached so the app works fully offline (used from Phase 2).
        // mjs: the pdf.js worker (reading PDFs, calibration) must be cached too, or PDFs fail offline.
        // woff2: the bundled fonts.
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,pdf,json,woff2}'],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
      },
    }),
  ],
  test: {
    environment: 'node',
    setupFiles: ['./src/test/setup.ts'],
  },
});
