import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

/** The manifest needs real colour values. Read them from the token file so no hex lives in this config (AGENTS.md Rule 5). */
function token(name: string): string {
  const css = readFileSync(new URL('./src/index.css', import.meta.url), 'utf8');
  const found = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!found?.[1]) throw new Error(`Design token --color-${name} was not found in src/index.css`);
  return found[1];
}

// In dev, /api goes to the Functions emulator (region australia-southeast1).
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      // The browser tint for the address bar, from the same token as the manifest.
      name: 'phrasewise-theme-color',
      transformIndexHtml: () => [
        { tag: 'meta', attrs: { name: 'theme-color', content: token('primary') }, injectTo: 'head' }
      ]
    },
    VitePWA({
      // "prompt" lets the app ask before swapping in a new version, so a half-finished
      // practice session is never reloaded under the learner.
      registerType: 'prompt',
      manifest: {
        name: 'Da Govorit',
        short_name: 'Da Govorit',
        description: 'Learn to say phrases in Russian and German, with audio you can slow down.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: token('primary'),
        background_color: token('page'),
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        // The app shell is precached. API calls are never cached by the service worker.
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        globPatterns: ['**/*.{js,css,html,png,svg}']
      }
    })
  ],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5001/phrase-wise/australia-southeast1/api',
        changeOrigin: true,
        rewrite: (path) => path
      }
    }
  }
});
