import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Not: Android APK (Capacitor) için base './' kullanılır; PWA için de göreli yol sorunsuz çalışır.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        name: 'Kitaplık Evim — 3D Kişisel Kütüphane',
        short_name: 'Kitaplık',
        description: 'Kitaplarını odalarda gezerek raflara diz, sayfa çevirerek oku, sayfa bazlı notlar al.',
        lang: 'tr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#120e0a',
        theme_color: '#120e0a',
        categories: ['books', 'lifestyle', 'productivity'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ],
        shortcuts: [{ name: 'Envanter', url: './#/envanter', short_name: 'Envanter' }]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,json,webmanifest}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/assets/'),
            handler: 'CacheFirst',
            options: { cacheName: 'kitaplik-3d-varliklar', expiration: { maxEntries: 400 }, cacheableResponse: { statuses: [0, 200] } }
          }
        ]
      }
    })
  ],
  build: { chunkSizeWarningLimit: 2500 }
});
