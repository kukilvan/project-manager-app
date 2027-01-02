// Checks the build of the live page (vite.live.config.js, spec 14 § 6.1, § 7.3): its files and its closed, neutral index.html; the service worker in a small browser of its own; the app's service worker that leaves /live/ alone;
// no page in the Pages build. Offline: Vite builds into temporary folders.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); const run = promisify(execFile);
const dirs = []; after(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
async function build(args = [], env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-live-build-')); dirs.push(dir);
  await run(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', dir, '--emptyOutDir', '--logLevel', 'error', ...args], { cwd: ROOT, env: { ...process.env, VITE_BASE: '', VITE_BACKEND: '', ...env } });
  const files = []; (function scan(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) scan(p); else files.push(path.relative(dir, p).split(path.sep).join('/')); } })(dir);
  return { dir, files, read: (f) => fs.readFileSync(path.join(dir, f), 'utf8') };
}
const live = () => build(['--config', path.join(ROOT, 'vite.live.config.js')]);
// four builds side by side, shared by the tests
const BUILDS = { live: live(), again: live(), nas: build([], { VITE_BASE: '/', VITE_BACKEND: 'pocketbase' }), pages: build() }; Object.values(BUILDS).forEach((p) => p.catch(() => {}));   // a failure is told by the test that awaits it

// The service worker with caches, clients and a network of its own
function worker(source, serve) {
  const store = new Map(); const on = {}; const fetched = []; const said = [];
  const pathOf = (r) => new URL(typeof r === 'string' ? r : r.url, 'https://nas.example').pathname;
  const cache = (name) => { if (!store.has(name)) store.set(name, new Map()); const m = store.get(name); return { match: async (r) => m.get(pathOf(r))?.clone(), put: async (r, v) => { m.set(pathOf(r), v); } }; };
  const caches = { open: async (n) => cache(n), keys: async () => [...store.keys()], delete: async (n) => store.delete(n), match: async (r) => { for (const m of store.values()) if (m.has(pathOf(r))) return m.get(pathOf(r)).clone(); return undefined; } };
  class Req { constructor(url, o) { this.url = url; this.cache = o?.cache; } }
  const self = { addEventListener: (n, f) => { on[n] = f; }, skipWaiting: async () => { said.push('skipWaiting'); }, clients: { claim: async () => { said.push('claim'); } }, location: { origin: 'https://nas.example' } };
  vm.runInNewContext(source, { self, caches, URL, Request: Req, Promise, Error, fetch: async (r) => { const p = pathOf(r); fetched.push([p, r.cache]); return serve(p); } });
  const fire = async (name) => { let p; on[name]({ waitUntil: (x) => { p = x; } }); await p; };
  const ask = async (p, { mode = 'no-cors', method = 'GET' } = {}) => { let r; on.fetch({ request: { url: new URL(p, 'https://nas.example').href, mode, method }, respondWith: (x) => { r = x; } }); return r ? r.then((v) => v.text()) : null; };
  return { store, fetched, said, fire, ask };
}
const TYPES = { js: 'text/javascript', css: 'text/css', png: 'image/png', html: 'text/html; charset=utf-8' };
// What PocketBase answers: a file of the page, and the app's index.html for a file that is not there
const server = (b, gone = []) => (p) => {
  const f = p.replace(/^\/live\//, '') || 'index.html'; const there = p.startsWith('/live/') && b.files.includes(f) && !gone.includes(f);
  return new Response(there ? fs.readFileSync(path.join(b.dir, f)) : '<html>the app</html>', { headers: { 'Content-Type': there ? TYPES[f.split('.').pop()] : TYPES.html } });
};

test('the page: one script, one style, the icon and the worker, no manifest; neutral and closed to scripts of others and to robots', async () => {
  const b = await BUILDS.live; const html = b.read('index.html'); const kinds = b.files.map((f) => f.replace(/-[\w-]{8}\./, '.')).sort();
  assert.deepEqual(kinds, ['assets/index.js', 'assets/style.css', 'index.html', 'live-180.png', 'sw.js']);
  for (const part of ["default-src 'self'", "img-src 'self' blob: data:", "object-src 'none'", "base-uri 'none'"]) assert.ok(html.includes(part), part);
  assert.match(html, /name="robots" content="noindex/); assert.match(html, /name="referrer" content="no-referrer"/); assert.match(html, /<title>תוכנית הפרויקט · План объекта · Site plan<\/title>/); assert.ok(!/manifest|<script>|Менеджер|http:|https:/.test(html)); assert.ok(html.includes('href="/live/live-180.png"') && html.includes('src="/live/assets/'));
  assert.ok(html.indexOf('Content-Security-Policy') < html.indexOf('<script'), 'the policy stands before the script');
  const size = fs.statSync(path.join(b.dir, b.files.find((f) => f.endsWith('.js') && f !== 'sw.js'))).size; assert.ok(size < 60000, `the script has ${size} bytes: something of the app got in`);
  assert.equal((await BUILDS.again).read('sw.js'), b.read('sw.js'), 'the same page — the same worker, so phones do not take it again');
});

test('the worker: keeps the files of the page under a name Workbox does not take for its own, answers without a network, never touches /api/ and the app', async () => {
  const b = await BUILDS.live; const source = b.read('sw.js'); assert.ok(!source.includes('__LIVE_')); let online = true; const files = server(b); const w = worker(source, (p) => { if (!online) throw new TypeError('offline'); return files(p); });
  await w.fire('install'); await w.fire('activate'); const [name] = w.store.keys(); assert.match(name, /^pm-live-shell-[0-9a-f]{12}$/); assert.ok(!name.includes('-precache-'));
  assert.deepEqual([...w.store.get(name).keys()].sort(), ['/live/', ...b.files.filter((f) => !['index.html', 'sw.js'].includes(f)).map((f) => `/live/${f}`)].sort()); assert.ok(w.fetched.every(([, c]) => c === 'reload')); assert.deepEqual(w.said, ['skipWaiting', 'claim']);
  online = false; for (const p of ['/live/', '/live/?x=1', '/live/anything']) assert.equal(await w.ask(p, { mode: 'navigate' }), b.read('index.html'), p);
  for (const f of b.files.filter((x) => x.startsWith('assets/'))) assert.equal(await w.ask(`/live/${f}`), b.read(f));
  for (const p of ['/api/pm/live', '/api/pm/live/file/dw_1', '/', '/sw.js', '/livestock', 'https://other.example/live/']) assert.equal(await w.ask(p), null, p); assert.equal(await w.ask('/live/', { method: 'POST' }), null);
});

test('the worker: a set of files of two builds is not kept; of older builds the last one stays for a page that is just being opened', async () => {
  const b = await BUILDS.live; const js = b.files.find((f) => f.startsWith('assets/') && f.endsWith('.js')); const source = b.read('sw.js');
  for (const gone of [[js], ['index.html'], ['live-180.png']]) await assert.rejects(worker(source, server(b, gone)).fire('install'), undefined, gone[0]);
  const files = server(b); const other = (p) => (p === '/live/' ? new Response(b.read('index.html').replace(js, 'assets/index-newer000.js'), { headers: { 'Content-Type': TYPES.html } }) : files(p)); await assert.rejects(worker(source, other).fire('install'), /another build/);
  const w = worker(source, files); for (const n of ['workbox-precache-v2-https://nas.example/', 'pm-live-shell-one', 'pm-live-shell-two', 'mupdf']) w.store.set(n, new Map([['/live/assets/index-old00000.js', new Response(n)]])); await w.fire('install'); await w.fire('activate');
  const left = [...w.store.keys()]; assert.deepEqual(left.slice(0, 3), ['workbox-precache-v2-https://nas.example/', 'pm-live-shell-two', 'mupdf']); assert.equal(left.length, 4);
});

test('the app beside it: its worker neither keeps nor answers /live/, and the Pages build has no page', async () => {
  const nas = await BUILDS.nas; const deny = /denylist:\[(.*?)\]\}/.exec(nas.read('sw.js'))[1].split(/,(?=\/\^)/).map((r) => vm.runInNewContext(r)); const denied = (p) => deny.some((re) => re.test(p));
  for (const p of ['/live', '/live/', '/live/anything', '/api/pm/live', '/_/']) assert.ok(denied(p), p); for (const p of ['/', '/?open=urgent', '/livestock']) assert.ok(!denied(p), p); assert.ok(!/["/]live\//.test(nas.read('sw.js')));
  const pages = await BUILDS.pages; assert.deepEqual(pages.files.filter((f) => /^live/.test(f)), []); assert.ok(!pages.files.some((f) => f.endsWith('.js') && pages.read(f).includes('pm-live-shell')));
});
