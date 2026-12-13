import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const BASE = '/marrakech/';
// Identifica la build: l'app lo confronta con version.json sul sito per sapere se c'è una versione nuova.
const BUILD_ID = new Date().toISOString();

export default defineConfig({
  base: BASE,
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __BUILD_ID__: JSON.stringify(BUILD_ID) },
  build: {
    target: ['es2020', 'safari15'],
    chunkSizeWarningLimit: 1600,
    assetsInlineLimit: 0
  },
  plugins: [
    preact(),
    {
      name: 'version-json',
      // Fuori dalla precache: l'app lo chiede sempre alla rete.
      generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_ID, version: pkg.version }) }); }
    },
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt',
      injectRegister: false,
      manifestFilename: 'manifest.webmanifest',
      manifest: {
        id: BASE,
        name: 'Marrakech: il nostro viaggio',
        short_name: 'Marrakech',
        description: 'Posti, programma, regali e documenti del viaggio. Funziona anche offline.',
        lang: 'it',
        dir: 'ltr',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F1F2EE',
        theme_color: '#F1F2EE',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      injectManifest: {
        globPatterns: ['**/*.{js,mjs,css,html,woff2,png,svg,ico,webmanifest,wasm,pfb,ttf}', 'data/*.json'],
        // La mappa offline si scarica a parte, solo se l'utente la apre (src/lib/mapdata.ts).
        globIgnores: ['map/**'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024
      },
      devOptions: { enabled: false }
    })
  ]
});
