// Checks the phone's file store (src/app/pb/files.js, src/domain/filestore.js; spec 13 § 7.3) over a fake IndexedDB, clock and network: what every answer of the server does to a photo,
// a cut in the middle, a restart, another person on the phone, the write queue first, five photos added at once without a network, room on the phone, a full phone, reading and what a missing picture says,
// and the originals for «💾 В галерею»: kept, dropped after 7 days and over the limit, never sent, never at the cost of a waiting photo, in a database of their own.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { addEventListener() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { openFiles } = await import('../src/app/pb/files.js');
const { fileAnswer, overRoom, oldOriginals, ORIGINALS } = await import('../src/domain/filestore.js');

// ---------- fakes ----------
const tick = () => new Promise((r) => setImmediate(r));
const calm = async (n = 25) => { for (let i = 0; i < n; i++) await tick(); };

// IndexedDB as files.js uses it: a transaction is written whole at its end or not at all. `limit` — bytes of pictures the «phone» takes, over all its databases
function fakeIdb({ limit = Infinity } = {}) {
  const dbs = new Map(); const idb = { limit, dbs };
  const answer = (value) => { const r = {}; setImmediate(() => { r.result = value; r.onsuccess?.(); }); return r; };
  const held = (pics) => [...pics.values()].reduce((n, b) => n + b.byteLength, 0);
  const database = (stores) => ({
    createObjectStore() {},
    transaction() {
      const ops = []; const tx = { objectStore: (s) => ({
        getAll: () => answer([...stores[s].values()].map((v) => structuredClone(v))), get: (k) => answer(structuredClone(stores[s].get(k))),
        put: (v, k) => { ops.push([s, k, structuredClone(v)]); }, delete: (k) => { ops.push([s, k]); },
      }), abort() {} };
      setImmediate(() => {
        const next = { rows: new Map(stores.rows), pics: new Map(stores.pics) }; ops.forEach(([s, k, v]) => (v === undefined ? next[s].delete(k) : next[s].set(k, v)));
        const size = held(next.pics) + [...dbs.values()].filter((d) => d !== stores).reduce((n, d) => n + held(d.pics), 0);
        if (size > idb.limit && ops.some(([s, , v]) => s === 'pics' && v)) { tx.error = Object.assign(new Error('full'), { name: 'QuotaExceededError' }); tx.onabort?.(); return; }
        Object.assign(stores, next); tx.oncomplete?.();
      });
      return tx;
    },
  });
  const named = (name) => { if (!dbs.has(name)) dbs.set(name, { rows: new Map(), pics: new Map() }); return dbs.get(name); };
  idb.stores = named('pm-files'); idb.shots = named('pm-originals');
  idb.open = (name, version) => { const r = {}; setImmediate(() => { const d = named(name); r.result = database(d); (idb.versions ??= {})[name] = version; if (!d.made) { d.made = true; r.onupgradeneeded?.(); } r.onsuccess(); }); return r; };
  return idb;
}
function fakeTimers() {
  let id = 0; const list = new Map();
  return {
    setTimeout(f, ms) { list.set(++id, { f, ms }); return id; }, clearTimeout(t) { list.delete(t); },
    waits: () => [...list.values()].map((x) => x.ms),
    async run() { const all = [...list.values()]; list.clear(); all.forEach((x) => x.f()); await calm(); },
  };
}
const OK = { status: 200, body: { ok: true } };
const respond = (a) => { if (a === 'network') throw new TypeError('Failed to fetch'); return { status: a.status, headers: new Map(Object.entries(a.headers || {})), json: async () => { if (a.body === undefined) throw new SyntaxError('html'); return a.body; }, arrayBuffer: async () => a.buf }; };
const picture = (size = 100, fill = 1) => new Blob([new Uint8Array(size).fill(fill)], { type: 'image/jpeg' });
const shot = (size = 100) => ({ full: picture(size), small: picture(10, 2) });

async function phone({ idb = fakeIdb(), uid = 'u1', answer = () => OK, limits, originalLimits } = {}) {
  const s = { idb, timers: fakeTimers(), sent: [], got: [], online: true, queue: 0, expired: false, time: 1000, answer };
  s.files = await openFiles({
    uid: () => uid, token: () => 'tok', idb, timers: s.timers, limits, originalLimits, now: () => s.time, online: () => s.online, queueEmpty: () => !s.queue, isExpired: () => s.expired, onExpired: () => { s.expired = true; },
    fetchFn: async (url, init) => {
      if (init.method !== 'POST') { s.got.push(url); return respond(s.answer(url)); }
      const call = { url, auth: init.headers.Authorization, key: init.body.get('key'), pid: init.body.get('pid'), full: init.body.get('full').size, small: init.body.get('small').size }; s.sent.push(call);
      return respond(s.answer(call, s.sent.length));
    },
  });
  return s;
}

// ---------- the answers ----------
test('answers: what the server says and what it means for the photo', () => {
  const kind = (status, body) => fileAnswer({ status, body }).kind;
  assert.equal(kind(200, { ok: true }), 'here'); assert.equal(kind(200, { ok: true, there: true }), 'here');
  assert.equal(kind(200, null), 'retry', 'the page of a hotel network'); assert.equal(kind(401, { status: 401 }), 'expired');
  assert.equal(kind(404, { status: 404, message: 'not found' }), 'server-older'); assert.equal(kind(404, { code: 'no_project' }), 'refused');
  assert.equal(kind(403, { code: 'forbidden' }), 'refused'); assert.equal(kind(403, null), 'retry', 'a block page in between is not our refusal');
  assert.equal(kind(413, null), 'refused'); assert.equal(kind(422, { code: 'invalid' }), 'refused');
  [429, 500, 502, 503, 530].forEach((s) => assert.equal(kind(s, null), 'retry')); assert.equal(fileAnswer({ network: true }).kind, 'retry');
});

test('a photo goes out with its key, project and both pictures; «⬆» counts it until then', async () => {
  const s = await phone(); let seen = 0; s.files.onChange(() => { seen++; });
  const key = await s.files.add('p1', shot(300));
  assert.match(key, /^ph_[a-z0-9]{16}$/); assert.equal(s.files.waiting(), 1); assert.equal(s.files.state(key), 'wait'); assert.equal(s.sent.length, 0, 'the records go first');
  await s.timers.run();
  assert.deepEqual(s.sent, [{ url: '/api/pm/file', auth: 'tok', key, pid: 'p1', full: 300, small: 10 }]);
  assert.equal(s.files.waiting(), 0); assert.equal(s.files.state(key), 'here'); assert.ok(seen >= 2);
  assert.equal((await s.files.get(key)).size, 300); assert.equal((await s.files.get(key, { small: true })).size, 10); assert.equal(s.got.length, 0, 'nothing is read from the server');
});

test('no answer, 429, 5xx: again after 2, 5, 10, 30, 60 s with the same key; then the steps begin anew', async () => {
  const answers = ['network', { status: 503 }, { status: 429 }, { status: 500, body: { code: 'server' } }, 'network', 'network'];
  const s = await phone({ answer: (_, n) => answers[n - 1] || OK }); const key = await s.files.add('p1', shot());
  const waits = []; for (let i = 0; i < 6; i++) { await s.timers.run(); waits.push(...s.timers.waits()); }
  assert.deepEqual(waits, [2000, 5000, 10000, 30000, 60000, 60000]); assert.equal(s.files.waiting(), 1);
  await s.timers.run(); assert.equal(s.files.state(key), 'here'); assert.deepEqual([...new Set(s.sent.map((c) => c.key))], [key]);
});

test('401 waits for a sign-in; an older server is asked again in a minute; both keep the photo', async () => {
  let a = { status: 401, body: {} }; const s = await phone({ answer: () => a }); await s.files.add('p1', shot()); await s.timers.run();
  assert.equal(s.expired, true); assert.deepEqual(s.timers.waits(), []); s.files.kick(); await s.timers.run(); assert.equal(s.sent.length, 1, 'nothing goes without a sign-in');
  s.expired = false; a = { status: 404, body: { message: 'Not found.' } }; s.files.kick(); await s.timers.run(); assert.deepEqual(s.timers.waits(), [60000]); assert.equal(s.files.waiting(), 1);
  a = OK; await s.timers.run(); assert.equal(s.files.waiting(), 0);
});

test('403, 404 no_project, 413, 422: refused for good, still shown on this phone, gone when its photo is deleted; the others go on', async () => {
  for (const bad of [{ status: 403, body: { code: 'forbidden' } }, { status: 404, body: { code: 'no_project' } }, { status: 413 }, { status: 422, body: { code: 'invalid' } }]) {
    const s = await phone({ answer: (c) => (c.pid === 'bad' ? bad : OK) }); const key = await s.files.add('bad', shot()); const good = await s.files.add('p1', shot());
    await s.timers.run(); await s.timers.run();
    assert.equal(s.files.state(key), 'refused'); assert.equal(s.files.state(good), 'here'); assert.equal(s.files.waiting(), 0); assert.ok(await s.files.get(key)); assert.equal(s.sent.length, 2);
    await s.files.drop(good); assert.equal(s.files.state(good), 'here', 'only a refused one is dropped'); await s.files.drop(key); assert.equal(s.idb.stores.pics.has(`${key}|full`), false); assert.equal(s.idb.stores.rows.has(key), false);
  }
});

test('a photo that does not go lets the others pass', async () => {
  let stuck; const s = await phone({ answer: (c) => (c.key === stuck ? 'network' : OK) }); stuck = await s.files.add('p1', shot()); s.time++; await s.files.add('p1', shot()); s.time++; await s.files.add('p1', shot());
  for (let i = 0; i < 4; i++) await s.timers.run();
  assert.equal(s.files.waiting(), 1); assert.equal(s.files.state(stuck), 'wait');
});

// ---------- the order, the restart, people ----------
test('the write queue goes first: no file while something of this person waits there', async () => {
  const s = await phone(); s.queue = 2; await s.files.add('p1', shot()); await s.timers.run(); assert.equal(s.sent.length, 0);
  s.queue = 0; s.files.kick(); await s.timers.run(); assert.equal(s.sent.length, 1);
});

test('five photos at once without a network: all wait, then go one after another, each once', async () => {
  const s = await phone(); s.online = false; const keys = await Promise.all([1, 2, 3, 4, 5].map((n) => s.files.add('p1', shot(100 + n))));
  await s.timers.run(); assert.equal(s.files.waiting(), 5); assert.equal(s.sent.length, 0); assert.equal(new Set(keys).size, 5);
  s.online = true; s.files.kick(); s.files.kick(); for (let i = 0; i < 7; i++) await s.timers.run();
  assert.deepEqual(s.sent.map((c) => c.key).sort(), [...keys].sort()); assert.equal(s.files.waiting(), 0);
});

test('cut in the middle and closed: after a restart the same key goes again and the server says it is there', async () => {
  const idb = fakeIdb(); const a = await phone({ idb, answer: () => 'network' }); const key = await a.files.add('p1', shot(222)); await a.timers.run(); assert.equal(a.sent.length, 1);
  const b = await phone({ idb, answer: () => ({ status: 200, body: { ok: true, there: true } }) }); assert.equal(b.files.waiting(), 1); b.files.start(null, null); await b.timers.run();
  assert.deepEqual(b.sent.map((c) => [c.key, c.full]), [[key, 222]]); assert.equal(b.files.state(key), 'here');
  const c = await phone({ idb }); assert.equal(c.files.waiting(), 0); c.files.start(null, null); await c.timers.run(); assert.equal(c.sent.length, 0);
});

test('another person on the phone: the photos of the first wait for them', async () => {
  const idb = fakeIdb(); const a = await phone({ idb }); a.online = false; await a.files.add('p1', shot());
  const b = await phone({ idb, uid: 'u2' }); b.files.start(null, null); await b.timers.run();
  assert.equal(b.files.waiting(), 0); assert.equal(b.files.waiting('u1'), 1); assert.equal(b.sent.length, 0);
  const again = await phone({ idb }); again.files.start(null, null); await again.timers.run(); assert.equal(again.sent.length, 1);
});

// ---------- room ----------
test('room: over the limit the pictures not looked at longest go, large and small apart, never a waiting or refused one', () => {
  const row = (key, state, full, small, used) => ({ key, state, full, small, used });
  const rows = [row('a', 'here', 50, 5, 1), row('b', 'wait', 90, 5, 0), row('c', 'here', 50, 5, 3), row('d', 'here', 50, 5, 2), row('e', 'refused', 10, 5, 0)];
  assert.deepEqual(overRoom(rows, { full: 200, small: 100 }), [{ key: 'a', part: 'full' }]);
  assert.deepEqual(overRoom(rows, { full: 150, small: 20 }), [{ key: 'a', part: 'full' }, { key: 'd', part: 'full' }, { key: 'a', part: 'small' }]);
  assert.deepEqual(overRoom(rows, { full: 1000, small: 1000 }), []); assert.equal(overRoom(rows, { full: 0, small: 0 }).some((x) => 'be'.includes(x.key)), false);
});

test('room on the phone: a photo that went out may leave it, its small picture stays; it comes back from the server', async () => {
  const s = await phone({ limits: { full: 250, small: 1000 } }); const first = await s.files.add('p1', shot(200)); await s.timers.run(); s.time += 5; const second = await s.files.add('p1', shot(200)); await s.timers.run();
  assert.equal(s.idb.stores.pics.has(`${first}|full`), false); assert.equal(s.idb.stores.pics.has(`${second}|full`), true);
  s.answer = () => ({ status: 200, headers: { 'content-type': 'image/jpeg' }, buf: new ArrayBuffer(200) });
  assert.equal((await s.files.get(first, { small: true })).size, 10); assert.equal(s.got.length, 0); assert.equal((await s.files.get(first)).size, 200); assert.deepEqual(s.got, [`/api/pm/file/${first}`]);
});

test('a full phone: the large pictures the server has make room; when that is not enough the photo is not kept', async () => {
  const idb = fakeIdb({ limit: 500 }); const s = await phone({ idb }); const old = await s.files.add('p1', shot(400)); await s.timers.run();
  const next = await s.files.add('p1', shot(400)); assert.equal(s.files.state(next), 'wait'); assert.equal(idb.stores.pics.has(`${old}|full`), false);
  await assert.rejects(s.files.add('p1', shot(400)), { name: 'QuotaExceededError' }); assert.equal(s.files.waiting(), 1);
});

// ---------- reading ----------
test('reading: asked once for two places, kept, then shown without a network; both sizes apart', async () => {
  const jpg = (n) => ({ status: 200, headers: { 'content-type': 'image/jpeg' }, buf: new ArrayBuffer(n) });
  const s = await phone({ answer: (url) => (url.endsWith('small=1') ? jpg(10) : jpg(300)) });
  const [a, b, c] = await Promise.all([s.files.get('ph_x', { small: true }), s.files.get('ph_x', { small: true }), s.files.get('ph_x')]);
  assert.deepEqual([a.size, b.size, c.size, a.type], [10, 10, 300, 'image/jpeg']); assert.equal(s.got.length, 2); await calm();
  const next = await phone({ idb: s.idb }); next.online = false; assert.equal((await next.files.get('ph_x')).size, 300); assert.equal((await next.files.get('ph_x', { small: true })).size, 10); assert.equal(next.files.waiting(), 0);
});

test('a missing picture: no network, not there yet, a sign-in page instead of a picture', async () => {
  const s = await phone({ answer: () => ({ status: 404, body: { code: 'no_file' } }) }); assert.equal(await s.files.get('ph_x', { small: true }), null); assert.equal(s.files.state('ph_x'), 'absent');
  s.online = false; assert.equal(await s.files.get('ph_x'), null); assert.equal(s.files.state('ph_x'), 'offline');
  s.online = true; s.answer = () => ({ status: 200, headers: { 'content-type': 'text/html' }, buf: new ArrayBuffer(5) }); assert.equal(await s.files.get('ph_x'), null); assert.equal(s.files.state('ph_x'), 'offline');
  s.answer = () => ({ status: 200, headers: { 'content-type': 'image/jpeg' }, buf: new ArrayBuffer(5) }); assert.ok(await s.files.get('ph_x')); assert.equal(s.files.state('ph_x'), 'here');
});

// ---------- the originals ----------
const original = (size = 1000, type = 'image/jpeg') => new Blob([new Uint8Array(size).fill(7)], { type });

test('originals: over 7 days old first, then the oldest until the rest fits 500 MB', () => {
  const day = 86400000; const row = (key, bytes, at) => ({ key, bytes, at });
  assert.deepEqual(ORIGINALS, { bytes: 500 * 1024 * 1024, ms: 7 * day });
  const rows = [row('new', 100, 9 * day), row('week', 100, 3 * day), row('old', 100, 2 * day - 1)];
  assert.deepEqual(oldOriginals(rows, 9 * day, { bytes: 1000, ms: 7 * day }), ['old']);
  assert.deepEqual(oldOriginals(rows, 9 * day, { bytes: 150, ms: 7 * day }), ['old', 'week']);
  assert.deepEqual(oldOriginals(rows, 9 * day, { bytes: 1000, ms: 100 * day }), []);
});

test('the original is kept untouched beside the photo and never sent', async () => {
  const s = await phone(); const key = await s.files.add('p1', { ...shot(300), original: original(5000, 'image/heic') }); await s.timers.run();
  assert.deepEqual(s.sent.map((c) => [c.full, c.small]), [[300, 10]]);
  const got = await s.files.original(key); assert.equal(got.size, 5000); assert.equal(got.type, 'image/heic');
  assert.equal(await s.files.original('ph_other'), null, 'a photo of another phone');
  const next = await phone({ idb: s.idb }); assert.equal((await next.files.original(key)).size, 5000, 'after a restart');
});

test('originals leave after 7 days and over the limit; the photo stays', async () => {
  const s = await phone({ originalLimits: { bytes: 2500, ms: 7 * 86400000 } });
  const a = await s.files.add('p1', { ...shot(), original: original() }); s.time += 10; const b = await s.files.add('p1', { ...shot(), original: original() }); s.time += 10;
  const c = await s.files.add('p1', { ...shot(), original: original() });
  assert.equal(await s.files.original(a), null, 'the oldest made room'); assert.ok(await s.files.original(b)); assert.ok(await s.files.original(c));
  const big = await s.files.add('p1', { ...shot(), original: original(3000) }); assert.equal(await s.files.original(big), null); assert.ok(await s.files.original(b), 'one too large for the limit drops nothing');
  s.time += 7 * 86400000 + 1; assert.equal(await s.files.original(b), null); assert.equal(s.idb.shots.pics.size, 0); assert.equal(s.idb.shots.rows.size, 0);
  assert.equal(s.files.waiting(), 4); assert.ok(await s.files.get(a));
});

test('no room for an original: the photo is kept without it; a waiting photo comes before the originals', async () => {
  const idb = fakeIdb({ limit: 1000 }); const s = await phone({ idb }); s.online = false;
  const first = await s.files.add('p1', { ...shot(200), original: original(2000) }); assert.equal(s.files.state(first), 'wait'); assert.equal(await s.files.original(first), null);
  const second = await s.files.add('p1', { ...shot(200), original: original(500) }); assert.ok(await s.files.original(second));
  const third = await s.files.add('p1', shot(300)); assert.equal(s.files.state(third), 'wait'); assert.equal(await s.files.original(second), null, 'gave way'); assert.equal(s.files.waiting(), 3);
  assert.equal((await s.files.get(second)).size, 200);
});

test('the originals have their own database: photos that waited from the build before are sent', async () => {
  const idb = fakeIdb(); const before = await phone({ idb }); before.online = false; const key = await before.files.add('p1', shot(222)); idb.dbs.get('pm-originals').made = false;
  const after = await phone({ idb }); after.files.start(null, null); await after.timers.run();
  assert.deepEqual(idb.versions, { 'pm-files': 1, 'pm-originals': 1 }); assert.deepEqual(after.sent.map((c) => [c.key, c.full]), [[key, 222]]); assert.equal(await after.files.original(key), null);
});

test('without IndexedDB the photos live in memory and still go out', async () => {
  const s = await phone({ idb: { open() { const r = {}; setImmediate(() => { r.error = new Error('denied'); r.onerror(); }); return r; } } }); await s.files.add('p1', shot()); await s.timers.run(); assert.equal(s.sent.length, 1); assert.equal(s.files.waiting(), 0);
});
