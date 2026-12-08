import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icon.svg',
        'favicon.ico',
        'favicon-16x16.png',
        'favicon-32x32.png',
        'apple-touch-icon-180x180.png',
        'pwa-icon-192x192.png',
        'pwa-icon-512x512.png',
        'pwa-maskable-512x512.png',
        'og-image.png',
        'fonts/inter-var-latin.woff2',
        'fonts/noto-sans-devanagari-regular.woff2',
        'fonts/noto-sans-devanagari-bold.woff2',
      ],
      manifest: {
        name: 'BE-FAST Stroke Triage & Pune Hospital Finder',
        short_name: 'BE-FAST 108',
        description:
          'Offline-first BE-FAST stroke check, 108 escalation, and Pune stroke hospital finder.',
        lang: 'en',
        categories: ['medical', 'health', 'utilities'],
        theme_color: '#0F766E',
        background_color: '#F7F6F2',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: 'pwa-icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'apple-touch-icon-180x180.png',
            sizes: '180x180',
            type: 'image/png',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,json,webmanifest,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
