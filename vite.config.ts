import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string
}

// GitHub Pages serves the app from https://<user>.github.io/Daily-Tracker/
const PAGES_BASE = '/Daily-Tracker/'

// `npm run build:root` (mode "root") builds for hosts that serve from the domain root,
// like Netlify or Cloudflare Pages.
export default defineConfig(({ command, mode }) => ({
  base: command === 'build' && mode !== 'root' ? PAGES_BASE : '/',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'icon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        id: mode === 'root' ? '/' : PAGES_BASE,
        name: 'Daily Tracker',
        short_name: 'Tracker',
        description: 'Split shared costs with your roommates',
        lang: 'en-IN',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#f2f2f7',
        background_color: '#f2f2f7',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        cleanupOutdatedCaches: true,
        // Take control on the very first visit, so the app works offline and is
        // installable without a reload. Updates still wait for "Update" to be tapped.
        clientsClaim: true,
      },
    }),
  ],
}))
