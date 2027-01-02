// Vite build configuration: the GitHub Pages base path, the PWA plugin (service worker and web manifest) and the Russian, English and Hebrew manifests.
// Defines __VERSION__ (from package.json) and __BUILD__ (build time) for the app; `worker.format` is `es` for the drawing-parsing worker.
// The NAS build (scripts/build-nas.mjs) sets VITE_BASE=/ and VITE_BACKEND=pocketbase; import.meta.env.VITE_BACKEND is always defined, so isPocketBase() folds to a constant.
// Both builds also write build.json next to index.html (what the build is), read from the NAS by tools/nas-live.mjs (ADR 0022).
// The NAS build's service worker also imports src/push-sw.js, the notifications of the reminders (spec 12 § 3.2).
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const VERSION = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version;

// The build time (UTC), computed once: `__BUILD__` (the menu line «🔄 Обновить приложение») and build.json carry the same string.
// PM_BUILD_STAMP and PM_BUILD_COMMIT replace stamp and commit: tools/same-code.mjs needs two builds with equal bytes.
const STAMP = process.env.PM_BUILD_STAMP || new Date().toISOString().slice(0, 16).replace('T', ' ');

function gitHead() {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: fileURLToPath(new URL('.', import.meta.url)), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch { return ''; }
}
const COMMIT = process.env.PM_BUILD_COMMIT || process.env.GITHUB_SHA || gitHead();

// The app is published on GitHub Pages at /project-manager-app/; the NAS build at /
const BASE = process.env.VITE_BASE || '/project-manager-app/';
const BACKEND = process.env.VITE_BACKEND || '';
const NAME = 'Менеджер проектов';
const MANIFEST = {
  name: NAME,
  short_name: 'Проекты',
  description: `${NAME}: точки, работы и ежедневные отчёты монтажника слаботочных систем`,
  lang: 'ru',
  start_url: BASE,
  scope: BASE,
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#0f172a',
  theme_color: '#0f172a',
  icons: [
    { src: 'icon-192-v2.png', sizes: '192x192', type: 'image/png' },
    { src: 'icon-512-v2.png', sizes: '512x512', type: 'image/png' },
    { src: 'icon-512-v2.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
// The same manifest in English and Hebrew: the home-screen icon name follows the app language (src/i18n/index.js switches the link)
const LANG_MANIFESTS = {
  en: { name: 'Project Manager', short_name: 'Projects', description: 'Project Manager: points, works and daily reports for low-voltage installers', lang: 'en' },
  he: { name: 'מנהל פרויקטים', short_name: 'פרויקטים', description: 'מנהל פרויקטים: נקודות, עבודות ודוחות יומיים למתקיני מערכות מתח נמוך', lang: 'he', dir: 'rtl' },
};
const langManifests = () => ({
  name: 'lang-manifests',
  generateBundle() {
    for (const [l, over] of Object.entries(LANG_MANIFESTS)) {
      this.emitFile({ type: 'asset', fileName: `manifest-${l}.webmanifest`, source: JSON.stringify({ ...MANIFEST, ...over }) });
    }
  },
});

// build.json: not precached (workbox's globPatterns has no `json`, and must stay so), so it always comes from the server
const buildInfo = () => ({
  name: 'build-info',
  generateBundle() {
    const info = { app: 'pm', version: VERSION, build: STAMP, commit: COMMIT, backend: BACKEND === 'pocketbase' ? 'pocketbase' : 'firebase' };
    this.emitFile({ type: 'asset', fileName: 'build.json', source: JSON.stringify(info) });
  },
});

// push-sw.js next to the service worker, NAS build only. The hash in its address: PocketBase sends no Cache-Control, and a browser may keep an imported script
const PUSH_SW = BACKEND === 'pocketbase' ? readFileSync(new URL('./src/push-sw.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n') : null;
const pushWorker = () => ({ name: 'push-worker', generateBundle() { if (PUSH_SW) this.emitFile({ type: 'asset', fileName: 'push-sw.js', source: PUSH_SW }); } });
const PUSH_SW_URL = PUSH_SW && `${BASE}push-sw.js?v=${createHash('sha256').update(PUSH_SW).digest('hex').slice(0, 12)}`;

export default defineConfig({
  base: BASE,
  define: {
    __VERSION__: JSON.stringify(VERSION),
    __BUILD__: JSON.stringify(STAMP),
    // a string literal in every build, '' on GitHub Pages: the PocketBase branches and chunks drop out of that build
    'import.meta.env.VITE_BACKEND': JSON.stringify(BACKEND),
  },
  build: { target: 'es2022', sourcemap: false },
  worker: { format: 'es' },  // drawing parsing (mupdf) runs in a background thread
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico,webmanifest}'],
        // the app's main chunk (code and both dictionaries) passed workbox's default of 2 MiB; a file over the limit fails the build
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: BASE + 'index.html',
        // never answer these with the app: Firebase/Google (`__/`), and on the NAS copy PocketBase's API with its OAuth redirect page (`api/`) and dashboard (`_/`), spec 4 § 3.9
        // nor `live`: the live page has a build and a service worker of its own (vite.live.config.js, spec 14 § 6.1)
        navigateFallbackDenylist: [/^\/__\//, new RegExp(`^${BASE}__/`), new RegExp(`^${BASE}api/`), new RegExp(`^${BASE}_/`), new RegExp(`^${BASE}live(/|$)`)],
        cleanupOutdatedCaches: true,
        ...(PUSH_SW ? { importScripts: [PUSH_SW_URL] } : {}),
        globIgnores: ['**/mupdf*', 'push-sw.js', 'live/**'],  // the PDF reader module (≈10 MB) is fetched at the first drawing parse, not at install
        runtimeCaching: [{ urlPattern: /mupdf.*\.(?:wasm|js)$/, handler: 'CacheFirst', options: { cacheName: 'mupdf', expiration: { maxEntries: 6 } } }],
      },
      manifest: MANIFEST,
    }),
    langManifests(),
    buildInfo(),
    pushWorker(),
  ],
});
