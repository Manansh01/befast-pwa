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
      manifestFilename: 'manifest.json',
      includeAssets: [
        'icon.svg',
        'favicon.ico',
        'favicon-16x16.png',
        'favicon-32x32.png',
        'apple-touch-icon-180x180.png',
        'pwa-icon-192x192.png',
        'pwa-maskable-192x192.png',
        'pwa-icon-512x512.png',
        'pwa-maskable-512x512.png',
        'og-image.png',
        'fonts/plus-jakarta-sans-var-latin.woff2',
        'fonts/jetbrains-mono-var-latin.woff2',
        'fonts/inter-var-latin.woff2',
        'fonts/noto-sans-devanagari-regular.woff2',
        'fonts/noto-sans-devanagari-bold.woff2',
      ],
      manifest: {
        id: '/',
        scope: '/',
        name: 'Prana 108 — Golden Hour Emergency Care',
        short_name: 'Prana 108',
        description:
          'Offline-first Golden Hour emergency care, stroke triage, 108 escalation, and hospital finder.',
        lang: 'en',
        dir: 'ltr',
        categories: ['medical', 'health', 'utilities'],
        theme_color: '#F7F8FA',
        background_color: '#F7F8FA',
        display: 'standalone',
        start_url: '/',
        shortcuts: [
          {
            name: 'CPR Coach & Call 108',
            short_name: 'CPR & 108',
            description:
              'Open instant 110 BPM hands-only CPR coach and 108 call.',
            url: '/?shortcut=cpr',
          },
          {
            name: 'My Emergency QR ID',
            short_name: 'QR ID',
            description:
              'Display personal Medical ID and QR code for ER teams.',
            url: '/?shortcut=passport',
          },
          {
            name: 'Nearest Capable ERs',
            short_name: 'Capable ERs',
            description: 'Find nearby verified emergency hospitals.',
            url: '/?shortcut=ers',
          },
        ],
        icons: [
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: 'pwa-icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-maskable-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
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
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('src/data/indiaHospitals.json')) {
            return 'data-hospitals';
          }
          if (id.includes('src/data/locations.json')) {
            return 'data-locations';
          }
          if (id.includes('node_modules/@supabase')) {
            return 'vendor-supabase';
          }
          if (
            id.includes('node_modules/lucide-react') ||
            id.includes('node_modules/qrcode.react')
          ) {
            return 'vendor-ui';
          }
          if (
            id.includes('node_modules/react') ||
            id.includes('node_modules/react-dom')
          ) {
            return 'vendor-react';
          }
          return undefined;
        },
      },
    },
  },
});
