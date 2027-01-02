// The service worker of the live page: keeps the page's own files, so that it opens without a network, and nothing else (spec 14 § 7.3, D6).
// Written by hand, not by Workbox, and its cache has a name Workbox does not take for its own: the app's worker erases old caches «…-precache-…» of its address, and /live/ stands inside that address.
// The data of the page is not here but in IndexedDB (keep.js): requests to /api/ are never touched. vite.live.config.js writes the file into the build with the two constants filled in.
/* global self, caches */
const BUILD = '__LIVE_BUILD__';
const FILES = ['__LIVE_FILES__'];   // the first one is the page itself, the second its script

const PREFIX = 'pm-live-shell-';
const CACHE = PREFIX + BUILD;
const SCOPE = '/live/';
const PAGE = FILES[0];

// A file that is gone is answered by PocketBase with the app's index.html, so what came is looked at: a mixed set of two builds must not be kept. The next opening tries again
async function take(cache, file) {
  const r = await fetch(new Request(file, { cache: 'reload' }));
  const html = /text\/html/.test(r.headers.get('Content-Type') || '');
  if (!r.ok || r.redirected || html !== (file === PAGE)) throw new Error(`${file}: ${r.status}`);
  if (html && !(await r.clone().text()).includes(FILES[1])) throw new Error('the page of another build');
  await cache.put(file, r);
}
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => take(c, f)))).then(() => self.skipWaiting()));
});

// The build before this one stays: a page that is just being opened from it may still ask for its script
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((all) => Promise.all(all.filter((n) => n.startsWith(PREFIX) && n !== CACHE).slice(0, -1).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

async function kept(path) {
  const own = await (await caches.open(CACHE)).match(path);
  return own || caches.match(path);
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE)) return;
  const path = e.request.mode === 'navigate' ? PAGE : url.pathname;
  e.respondWith(kept(path).then((r) => r || fetch(e.request)));
});
