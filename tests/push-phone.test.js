// Checks this phone's side of the reminders (src/app/pb/push.js, spec 12 § 3.1, § 3.2) on a made-up browser and server: the permission, the repair at a start, a changed key,
// language or person, seven days, no network, «Проверить уведомление» with a forgotten phone, sign-out; and the notification script src/push-sw.js in a made-up service worker.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

globalThis.window ??= { addEventListener() {} };   // src/log.js
const { createPush } = await import('../src/app/pb/push.js');

const DAY = 86400000;
function phone({ permission = 'default', answer = 'granted', supported = true, saved = null } = {}) {
  const p = { calls: [], net: true, key: 'K1', uid: 'u1', lang: 'ru', now: 1000 * DAY, sub: null, made: 0, saved, permission, badge: 5, known: new Set(), test: [201] };
  const device = {
    supported: () => supported, permission: () => p.permission, ask: async () => { p.permission = p.permission === 'default' ? answer : p.permission; return p.permission; },
    current: async () => p.sub,
    subscribe: async (key) => { const endpoint = `e${++p.made}`; p.sub = { endpoint, key, p256dh: 'p', auth: 'a', unsubscribe: async () => { p.sub = null; } }; return p.sub; },
    clearBadge: () => { p.badge = 0; }, read: () => p.saved, write: (v) => { p.saved = v; },
  };
  const call = async (method, path, body) => {
    if (!p.net) throw Object.assign(new Error('offline'), { status: 0 });
    p.calls.push([method, path.replace('/api/pm/push', ''), body]);
    if (method === 'GET') return { key: p.key };
    if (path.endsWith('/test')) { if (!p.known.has(body.endpoint)) throw Object.assign(new Error('404'), { status: 404 }); return { status: p.test.length > 1 ? p.test.shift() : p.test[0] }; }
    if (path.endsWith('/off')) p.known.delete(body.endpoint); else p.known.add(body.endpoint);
    return { ok: true };
  };
  p.start = () => { p.push = createPush({ call, uid: () => p.uid, lang: () => p.lang, device, now: () => p.now }); return p.push; };
  p.sent = () => p.calls.filter(([m, path]) => m === 'POST' && path === '').map(([, , b]) => b);
  p.start();
  return p;
}

test('the first 🔔: the permission, the subscription, the server knows the phone', async () => {
  const p = phone(); assert.equal(p.push.state(), 'off');
  assert.equal(await p.push.enable(), 'on');
  assert.deepEqual(p.sent(), [{ endpoint: 'e1', p256dh: 'p', auth: 'a', lang: 'ru', was: undefined }]);
  assert.deepEqual(p.saved, { uid: 'u1', endpoint: 'e1', key: 'K1', lang: 'ru', at: p.now });
});

test('refused, refused earlier, a browser without push: nothing is asked of the server', async () => {
  const no = phone({ answer: 'denied' }); assert.equal(await no.push.enable(), 'denied'); assert.equal(no.push.state(), 'denied');
  const closed = phone({ answer: 'default' }); assert.equal(await closed.push.enable(), 'denied'); assert.equal(closed.push.state(), 'off');
  const tab = phone({ supported: false }); assert.equal(await tab.push.enable(), 'none'); assert.equal(tab.push.state(), 'none');
  for (const p of [no, closed, tab]) { await p.push.repair(); assert.deepEqual([p.calls, p.saved], [[], null]); }
});

test('no network: the phone waits and is subscribed at the next start', async () => {
  const p = phone(); p.net = false;
  assert.equal(await p.push.enable(), 'waiting'); assert.equal(p.sub, null);
  p.net = true; p.start(); assert.equal(await p.push.repair(), true); assert.equal(p.push.state(), 'on'); assert.equal(p.sent().length, 1);
});

test('a start: nothing new — nothing is sent; a lost subscription, a new key, language, person or seven days — the server is told', async () => {
  const p = phone(); await p.push.enable();
  const start = async (change) => { p.calls.length = 0; change?.(); p.start(); await p.push.repair(); return p.sent().map((b) => [b.endpoint, b.was, b.lang]); };
  assert.deepEqual(await start(), []);
  assert.deepEqual(await start(() => { p.sub = null; }), [['e2', 'e1', 'ru']], 'the service worker was removed');
  assert.deepEqual(await start(() => { p.key = 'K2'; }), [['e3', 'e2', 'ru']], 'the server has a new key'); assert.equal(p.sub.key, 'K2');
  assert.deepEqual(await start(() => { p.lang = 'he'; }), [['e3', undefined, 'he']]);
  assert.deepEqual(await start(() => { p.uid = 'u2'; }), [['e3', undefined, 'he']]); assert.equal(p.saved.uid, 'u2');
  assert.deepEqual(await start(() => { p.now += 7 * DAY - 1; }), []);
  assert.deepEqual(await start(() => { p.now += 1; }), [['e3', undefined, 'he']]);
  assert.deepEqual(await start(() => { p.permission = 'denied'; p.sub = null; }), []);
});

test('somebody who never asked for a reminder is not subscribed, though the phone would allow it', async () => {
  const p = phone({ permission: 'granted' }); await p.push.repair();
  assert.deepEqual([p.calls, p.push.state()], [[], 'off']);
});

test('«Проверить уведомление»: the answer; a phone the server forgot; one the push service forgot; no network', async () => {
  const p = phone(); await p.push.enable();
  assert.deepEqual(await p.push.test(), { status: 201 });
  p.known.clear(); assert.deepEqual(await p.push.test(), { status: 201 }); assert.equal(p.sub.endpoint, 'e1', 'the same subscription, sent again');
  p.test = [410, 201]; assert.deepEqual(await p.push.test(), { status: 201 }); assert.equal(p.sub.endpoint, 'e2', 'a new one');
  p.test = [403]; assert.deepEqual(await p.push.test(), { status: 403 });
  p.net = false; assert.equal(await p.push.test(), null);
});

test('sign-out: the server forgets the phone, the number leaves the icon; offline the subscription goes all the same', async () => {
  const p = phone(); await p.push.enable(); await p.push.signOut();
  assert.deepEqual([p.known.size, p.sub, p.saved, p.badge, p.push.state()], [0, null, null, 0, 'off']);
  const q = phone(); await q.push.enable(); q.net = false; await q.push.signOut();
  assert.deepEqual([q.sub, q.saved, q.badge], [null, null, 0]);
});

// ---------- the service worker ----------

function worker({ windows = [] } = {}) {
  const w = { on: {}, shown: [], badge: null, opened: [] };
  const self = {
    addEventListener: (name, fn) => { w.on[name] = fn; }, location: { origin: 'https://pm.test' },
    registration: { showNotification: async (title, o) => { w.shown.push({ title, ...o }); } },
    navigator: { setAppBadge: async (n) => { w.badge = n; } },
    clients: { matchAll: async () => windows, openWindow: async (u) => { w.opened.push(u); } },
  };
  vm.runInNewContext(fs.readFileSync(new URL('../src/push-sw.js', import.meta.url), 'utf8'), { self, URL });
  w.fire = async (name, event) => { let job; w.on[name]({ ...event, waitUntil: (p) => { job = p; } }); await job; };
  return w;
}

test('a push shows its notification and sets the number; one that cannot be read shows «Срочные дела»', async () => {
  const w = worker();
  const n = { title: 'Срочное дело', body: 'x — сегодня', lang: 'ru', dir: 'ltr', tag: 'urgent', navigate: 'https://pm.test/?open=urgent', app_badge: '2' };
  await w.fire('push', { data: { json: () => ({ web_push: 8030, notification: n }) } });
  assert.deepEqual([w.shown[0].title, w.shown[0].body, w.shown[0].tag, w.shown[0].data.navigate, w.badge], ['Срочное дело', 'x — сегодня', 'urgent', n.navigate, 2]);
  await w.fire('push', { data: null }); await w.fire('push', { data: { json: () => { throw new Error('bad'); } } });
  assert.deepEqual(w.shown.slice(1).map((s) => s.title), ['Срочные дела', 'Срочные дела']); assert.equal(w.badge, 2, 'without a number the icon stays');
});

test('a tap: the open app comes forward, otherwise the app is opened at the to-dos', async () => {
  const notification = { close() { this.closed = true; }, data: { navigate: '/?open=urgent' } };
  const w = worker(); await w.fire('notificationclick', { notification });
  assert.deepEqual(w.opened, ['https://pm.test/?open=urgent']); assert.ok(notification.closed);
  const did = []; const open = worker({ windows: [{ postMessage: (m) => did.push(m.type), focus: async () => did.push('focus') }] });
  await open.fire('notificationclick', { notification }); assert.deepEqual([did, open.opened], [['pm-open-urgent', 'focus'], []]);
});
