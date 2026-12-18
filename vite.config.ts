import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { defineConfig, loadEnv, type HtmlTagDescriptor, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import type { BrandConfig } from './src/brands/types.ts';
import { brandColour, brandDir, readBrandConfig } from './scripts/lib/brand-tokens.ts';

/** Brand files served from the site root. Their names are fixed by the brand contract (scripts/lib/brand-tokens.ts). */
const ROOT_FILES: readonly string[] = [
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
  'favicon.svg',
  'privacy.html'
];

const CONTENT_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.html': 'text/html; charset=utf-8'
};

/** Serves the brand's icons and privacy page in dev, and puts them in the build output. */
function brandAssets(dir: string): Plugin {
  return {
    name: 'brand-assets',
    configureServer(server): void {
      server.middlewares.use((req, res, next): void => {
        const name = req.url?.split('?')[0]?.slice(1) ?? '';
        if (!ROOT_FILES.includes(name)) {
          next();
          return;
        }
        res.setHeader('Content-Type', CONTENT_TYPES[extname(name)] ?? 'application/octet-stream');
        res.end(readFileSync(join(dir, name)));
      });
    },
    generateBundle(): void {
      for (const fileName of ROOT_FILES) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(join(dir, fileName)) });
      }
    }
  };
}

/** The page title, description, browser tint and icons come from the brand, not from index.html. */
function brandHtml(brand: BrandConfig, themeColor: string): Plugin {
  return {
    name: 'brand-html',
    transformIndexHtml: (): HtmlTagDescriptor[] => [
      { tag: 'title', children: brand.appName, injectTo: 'head' },
      { tag: 'meta', attrs: { name: 'description', content: brand.description }, injectTo: 'head' },
      { tag: 'meta', attrs: { name: 'theme-color', content: themeColor }, injectTo: 'head' },
      { tag: 'link', attrs: { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }, injectTo: 'head' },
      { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }, injectTo: 'head' }
    ]
  };
}

// In dev, /api goes to the Functions emulator (region australia-southeast1).
export default defineConfig(({ mode }) => {
  // Which folder under src/brands/ to build with. Set VITE_BRAND to re-skin the whole app.
  const brandId = loadEnv(mode, process.cwd(), 'VITE_').VITE_BRAND || 'da-govorit';
  const dir = brandDir(brandId);
  const brand = readBrandConfig(brandId);
  const primary = brandColour(brandId, 'primary');

  return {
    resolve: { alias: { '@brand': dir.replace(/\/$/, '') } },
    plugins: [
      react(),
      tailwindcss(),
      brandAssets(dir),
      brandHtml(brand, primary),
      VitePWA({
        // "prompt" lets the app ask before swapping in a new version, so a half-finished
        // practice session is never reloaded under the learner.
        registerType: 'prompt',
        manifest: {
          name: brand.appName,
          short_name: brand.shortName,
          description: brand.description,
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait',
          theme_color: primary,
          background_color: brandColour(brandId, 'page'),
          icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
          ]
        },
        workbox: {
          // The app shell is precached, including the Latin and Cyrillic font files so Russian
          // text keeps its accent offline. The Devanagari font (~120 KB) is left out so only
          // people who learn Hindi download it; it is cached the first time it is used instead.
          // API calls are never cached by the service worker.
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
          globIgnores: ['**/*devanagari*.woff2'],
          runtimeCaching: [
            {
              urlPattern: /\/assets\/.*devanagari.*\.woff2$/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'devanagari-font',
                expiration: { maxEntries: 4 }
              }
            }
          ]
        }
      })
    ],
    server: {
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:5001/phrase-wise/australia-southeast1/api',
          changeOrigin: true,
          rewrite: (path: string): string => path
        }
      }
    }
  };
});
