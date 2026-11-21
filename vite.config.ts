import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'BizReg Filler',
        short_name: 'BizReg',
        description: 'Fill Ghana business registration forms from client details.',
        theme_color: '#14532d',
        background_color: '#f6f7f5',
        display: 'standalone',
        start_url: '/',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: {
        // Blank ORC PDFs are cached so the app works fully offline (used from Phase 2).
        // mjs: the pdf.js worker (reading PDFs, calibration) must be cached too, or PDFs fail offline.
        globPatterns: ['**/*.{js,mjs,css,html,svg,pdf,json}'],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
      },
    }),
  ],
  test: {
    environment: 'node',
    setupFiles: ['./src/test/setup.ts'],
  },
});
