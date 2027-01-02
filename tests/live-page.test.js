// Checks what the live page does with its link (spec 14 § 6.2, § 7.1): the key in the address, each answer of the server with what is seen and what is erased, when it asks again, the store it keeps and a browser that refuses one,
// the time line, «Готовность» against the bars of the app, the loading of the files (their order, tries, what is erased), the marks of «План» against the plan of the app; and the walk over the imports of src/live/, which may take nothing of the app's data (coding standard 19).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
import { keyOf, answerOf, createAsk, createTake, KNOWN_V } from '../src/live/server.js';
import { createSession, freshness, ASK_MS, SOON_MS, STALE_MS } from '../src/live/session.js';
import { openKeep } from '../src/live/keep.js';
import { progressOf } from '../src/live/progress.js';
import { createLoader, loadLine, packsOf, TRIES, AGAIN_MS, BUSY_MS, DONE_MS } from '../src/live/loading.js';
import { sheetsOf, marksOf } from '../src/live/plan.js';
import { drawMarks } from '../src/app/views/markdraw.js';
import { LIVE_V, liveExtract } from '../src/domain/liveextract.js';
import { liveAddress, liveState, LIVE_LATE_MS } from '../src/domain/livecard.js';
import { buildContext, readinessByCabinet, markColor, needsTag, onDrawing, composedTypes, POINT_TYPES, DEVICES, CATALOG, CABLES } from '../src/domain/index.js';
import { testPlanData } from '../src/domain/testplan.js';

// src/log.js listens to the window's errors
globalThis.window ??= { addEventListener() {} };
const { createLiveLink } = await import('../src/app/pb/livelink.js');

const KEY = 'Ab1'.repeat(7) + 'x'; const T0 = Date.parse('2027-01-02T12:10:00Z');   // 14:10 in Israel
const MIN = 60000;
const extract = (name = 'Склад') => ({ v: KNOWN_V, name: { ru: name, he: 'מחסן' }, types: [], points: [] });

test('the key of an address: with and without «.me», with what a chat glued to it; something else is no key', () => {
  assert.deepEqual(keyOf(`#${KEY}`), { key: KEY, own: false }); assert.deepEqual(keyOf(`#${KEY}.me`), { key: KEY, own: true });
  for (const tail of ['.', ')', '%20', '?utm=1', '.men']) assert.deepEqual(keyOf(`#${KEY}${tail}`), { key: KEY, own: false }, tail);
  for (const none of ['', '#', undefined]) assert.equal(keyOf(none), null);
  for (const bad of ['#short', `#${KEY}z`, `#${KEY.slice(1)}`, `#.me`, `#-${KEY}`]) assert.deepEqual(keyOf(bad), { key: '', own: false }, bad);
  const address = liveAddress('https://nas.example', KEY); assert.equal(address, `https://nas.example/live/#${KEY}`);
  assert.deepEqual(keyOf(new URL(address).hash), { key: KEY, own: false }); assert.deepEqual(keyOf(new URL(liveAddress('https://nas.example', KEY, { own: true })).hash), { key: KEY, own: true });
});

// ---------- the answers ----------
const H = (more = {}) => new Headers({ 'X-Live-Tag': 'tag1', 'X-Live-At': String(T0), Date: new Date(T0 + 5000).toUTCString(), ...more });
test('an answer: only our own «no page» is a dead link; a page of somebody else, an older server and an error are «no connection»', () => {
  assert.equal(KNOWN_V, LIVE_V, 'the page reads the extract the job makes');
  assert.deepEqual(answerOf({ status: 200, headers: H() }, JSON.stringify(extract())), { kind: 'data', extract: extract(), tag: 'tag1', at: T0, date: T0 + 5000 });
  assert.deepEqual(answerOf({ status: 204, headers: H() }), { kind: 'same', tag: 'tag1', at: T0, date: T0 + 5000 });
  assert.deepEqual(answerOf({ status: 200, headers: H() }, '{"v":99}'), { kind: 'unknown', v: 99 });
  assert.deepEqual(answerOf({ status: 404, headers: new Headers() }, '{"status":404,"code":"no_page"}'), { kind: 'dead' });
  assert.deepEqual(answerOf({ status: 503, headers: new Headers() }, '{"status":503,"code":"not_ready"}'), { kind: 'notReady' });
  const none = new Headers();
  for (const [status, headers, text] of [[404, none, '{"message":"The requested resource wasn\'t found."}'], [404, none, '<html>'], [429, none, '{}'], [500, none, ''], [502, none, '<html>cloudflare'], [503, none, '<html>'], [204, none, ''],
    [200, none, '<html>the app</html>'], [200, none, JSON.stringify(extract())], [200, H(), '<html>'], [200, H(), 'null'], [403, none, '{"code":"no_page"}']]) assert.deepEqual(answerOf({ status, headers }, text), { kind: 'offline' }, `${status} ${text}`);
});
test('the question: the key in a header and never in the address, what is known, the opening; a fall of the network is an answer too', async () => {
  const seen = []; const ask = createAsk({ fetchFn: async (url, o) => { seen.push([url, o.headers]); assert.equal(o.cache, 'no-store'); return new Response(null, { status: 204, headers: H() }); } });
  assert.equal((await ask(KEY, { have: 'tag1' })).kind, 'same'); await ask(KEY, { open: true });
  assert.deepEqual(seen, [['/api/pm/live', { 'X-Live-Key': KEY, 'X-Live-Have': 'tag1' }], ['/api/pm/live', { 'X-Live-Key': KEY, 'X-Live-Open': '1' }]]);
  assert.deepEqual(await createAsk({ fetchFn: async () => { throw new TypeError('Failed to fetch'); } })(KEY), { kind: 'offline' });
  const slow = createAsk({ timeoutMs: 5, fetchFn: (_u, o) => new Promise((_, no) => { o.signal.addEventListener('abort', () => no(new Error('aborted'))); }) }); assert.deepEqual(await slow(KEY), { kind: 'offline' });
});

// ---------- the link that is open ----------
function memory() {
  const links = new Map(); const meta = new Map();
  return { rows: links, links: async () => [...links.values()], link: async (k) => links.get(k) || null, putLink: async (r) => { links.set(r.key, structuredClone(r)); return true; }, dropLink: async (k) => links.delete(k), get: async (k) => meta.get(k), put: async (k, v) => meta.set(k, v) };
}
function open({ answers, keep = memory(), ...more }) {
  const asked = []; const seen = []; const timers = []; const clock = { now: T0, visible: true };
  const session = createSession({
    key: KEY, keep, now: () => clock.now, visible: () => clock.visible, onChange: (s) => seen.push(s.phase + (s.offline ? ' offline' : '') + (s.behind ? ' behind' : '')),
    ask: async (key, o) => { asked.push({ key, ...o }); return answers.length > 1 ? answers.shift() : answers[0]; }, timers: { set: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clear: () => {} }, ...more,
  });
  return { session, asked, seen, timers, clock, keep, tick: async () => { timers.at(-1).f(); await new Promise((r) => setTimeout(r, 0)); } };
}
const DATA = (name, tag = 'tag1', at = T0) => ({ kind: 'data', extract: extract(name), tag, at, date: T0 }); const SAME = (at) => ({ kind: 'same', tag: 'tag1', at, date: T0 });

test('a first visit: the data, kept; then every two minutes what is known is named; the same data brings only its time', async () => {
  const x = open({ answers: [DATA('Склад'), SAME(T0 + MIN)] }); await x.session.start();
  assert.deepEqual(x.seen, ['data']); assert.deepEqual(x.asked, [{ key: KEY, have: '', open: true }]); assert.equal(x.timers.at(-1).ms, ASK_MS);
  assert.deepEqual(x.keep.rows.get(KEY), { key: KEY, extract: extract('Склад'), tag: 'tag1', at: T0, opened: T0 });
  await x.tick(); assert.deepEqual(x.asked[1], { key: KEY, have: 'tag1', open: false }, 'an opening is told once'); assert.equal(x.session.state.at, T0 + MIN); assert.equal(x.session.state.extract.name.ru, 'Склад'); assert.equal(x.keep.rows.get(KEY).at, T0 + MIN);
});
test('a later visit shows what is kept before the server answers', async () => {
  const keep = memory(); await keep.putLink({ key: KEY, extract: extract('Старое'), tag: 'old', at: T0 - 60 * MIN, opened: 1 });
  const x = open({ keep, answers: [DATA('Новое')] }); const names = []; const on = createSession({ key: KEY, keep, ask: async () => DATA('Новое'), now: () => T0, onChange: (s) => names.push(s.extract.name.ru), timers: { set: () => 1, clear: () => {} } });
  await on.start(); assert.deepEqual(names, ['Старое', 'Новое']);
  await keep.putLink({ key: KEY, extract: { v: KNOWN_V + 1 }, tag: 'other', at: T0, opened: 1 }); await x.session.start(); assert.equal(x.asked[0].have, '', 'an extract of another format is not shown, and a whole one is asked for');
});
test('no connection, a busy server: what is kept stays with its time, nothing is erased; with nothing kept — «the server does not answer»', async () => {
  const x = open({ answers: [DATA(), { kind: 'offline' }, SAME(T0)] }); await x.session.start(); await x.tick();
  assert.deepEqual(x.seen, ['data', 'data offline']); assert.equal(x.keep.rows.size, 1); await x.tick(); assert.equal(x.session.state.offline, false);
  const y = open({ answers: [{ kind: 'offline' }, { kind: 'offline' }, DATA()] }); await y.session.start(); assert.deepEqual(y.seen, ['noServer']); assert.equal(y.timers.at(-1).ms, SOON_MS); assert.equal(y.keep.rows.size, 0);
  await y.tick(); await y.tick(); assert.deepEqual(y.seen, ['noServer', 'data']); assert.deepEqual(y.asked.map((a) => a.open), [true, true, true], 'the opening is told with the first answer that came');
});
test('a dead link: everything of it is erased, the other links stay, a later «no connection» does not hide it; switched on again it comes back', async () => {
  const keep = memory(); await keep.putLink({ key: 'other', extract: extract('Другой') });
  const x = open({ keep, answers: [DATA(), { kind: 'dead' }, { kind: 'offline' }, DATA()] }); await x.session.start(); await x.tick();
  assert.equal(x.session.state.phase, 'dead'); assert.equal(x.session.state.extract, undefined); assert.deepEqual([...keep.rows.keys()], ['other']);
  await x.tick(); assert.equal(x.session.state.phase, 'dead'); await x.tick(); assert.equal(x.session.state.phase, 'data'); assert.equal(x.asked.at(-1).have, '');
});
test('a page that is not made yet is asked for every half a minute', async () => {
  const x = open({ answers: [{ kind: 'notReady' }, { kind: 'offline' }, DATA()] }); await x.session.start(); assert.deepEqual([x.session.state.phase, x.timers.at(-1).ms], ['notReady', SOON_MS]);
  await x.tick(); assert.equal(x.session.state.phase, 'notReady'); await x.tick(); assert.equal(x.session.state.phase, 'data'); assert.deepEqual(x.asked.map((a) => a.open), [true, false, false]);
  const y = open({ answers: [DATA(), { kind: 'notReady' }] }); await y.session.start(); await y.tick(); assert.deepEqual(y.seen, ['data', 'data behind'], 'what is there is not taken away');
});
test('an extract of a format this build does not know: the page starts anew once, then shows what it had', async () => {
  const tried = []; let again = true; const restart = async (v) => { tried.push(v); return again; };
  const x = open({ answers: [DATA(), { kind: 'unknown', v: 9 }], restart }); await x.session.start(); await x.tick(); assert.deepEqual(tried, [9]); const { length } = x.timers; await x.session.wake(); assert.equal(x.asked.length, 2, 'it waits for the start'); assert.equal(x.timers.length, length);
  again = false; const y = open({ answers: [DATA(), { kind: 'unknown', v: 9 }], restart }); await y.session.start(); await y.tick(); assert.deepEqual(y.seen, ['data', 'data behind']); assert.equal(y.keep.rows.size, 1);
  const z = open({ answers: [{ kind: 'unknown', v: 9 }], restart }); await z.session.start(); assert.equal(z.session.state.phase, 'notReady');
});
test('a hidden page does not ask; on return it does, and one question at a time; a link that was left is not written any more', async () => {
  const x = open({ answers: [DATA()] }); await x.session.start(); x.clock.visible = false; await x.tick(); assert.equal(x.asked.length, 1); x.clock.visible = true; await Promise.all([x.session.wake(), x.session.wake()]); assert.equal(x.asked.length, 2);
  let answer; const keep = memory(); const y = createSession({ key: KEY, keep, ask: () => new Promise((r) => { answer = r; }), timers: { set: () => assert.fail('no timer'), clear: () => {} } }); const going = y.start(); await new Promise((r) => setTimeout(r, 0)); y.stop(); answer(DATA()); await going; assert.equal(keep.rows.size, 0);
});
test('a device of the owner does not report its openings', async () => {
  const x = open({ answers: [DATA()], own: true }); await x.session.start(); assert.equal(x.asked[0].open, false);
});

test('the time line: fresh, of another day, old after half an hour, without a connection; the clock of the phone may be wrong', () => {
  const line = (s, now) => Object.values(freshness(s, now)).join(' ');
  assert.equal(line({ at: T0 }, T0 + 5 * MIN), 'updated true 14:10 02.01'); assert.equal(line({ at: T0 }, T0 + STALE_MS), 'updated true 14:10 02.01'); assert.equal(line({ at: T0 }, T0 + STALE_MS + 1), 'data true 14:10 02.01');
  assert.equal(line({ at: T0, offline: true }, T0), 'offline true 14:10 02.01'); assert.equal(line({ at: T0, behind: true }, T0), 'data true 14:10 02.01'); assert.equal(line({ at: T0 }, T0 + 24 * 60 * MIN), 'data false 14:10 02.01');
  const midnight = Date.parse('2027-01-01T21:55:00Z'); assert.equal(line({ at: midnight }, midnight + 10 * MIN), 'updated false 23:55 01.01', 'five to midnight, looked at ten minutes later');
  assert.equal(line({ at: T0, skew: 5 * 60 * MIN }, T0 - 5 * 60 * MIN), 'updated true 14:10 02.01', 'a phone five hours behind');
});

// ---------- the store ----------
test('a browser without a store, one that throws, refuses or never answers: nothing is kept and nothing breaks', async () => {
  const refusing = { open: () => { const r = {}; setTimeout(() => { r.error = new Error('denied'); r.onerror(); }); return r; } };
  for (const idb of [null, { open() { throw new Error('SecurityError'); } }, refusing, { open: () => ({}) }]) {
    const k = await openKeep({ idb, openMs: 20 }); assert.equal(k.kept, false); assert.deepEqual(await k.links(), []); assert.equal(await k.link(KEY), null); assert.equal(await k.putLink({ key: KEY }), false); assert.equal(await k.dropLink(KEY), false); assert.deepEqual([await k.names(KEY), await k.file(KEY, 'dw_1'), await k.putFile(KEY, 'dw_1', new ArrayBuffer(1)), await k.dropFiles(KEY, ['dw_1'])], [[], null, false, false]); assert.equal(await k.put('lang', 'he'), false); assert.equal(await k.get('lang'), undefined);
    const x = open({ keep: k, answers: [DATA(), { kind: 'offline' }] }); await x.session.start(); await x.tick(); assert.deepEqual(x.seen, ['data', 'data offline']);
  }
  const broken = { open: () => { const r = { result: { transaction() { throw new Error('the database is closing'); } } }; setTimeout(() => r.onsuccess()); return r; } };
  const k = await openKeep({ idb: broken }); assert.deepEqual([await k.links(), await k.link(KEY), await k.putLink({ key: KEY })], [[], null, false]);
});

// ---------- the files ----------
test('a question for a file: what came, the server’s own «no such file», a dead link, too many requests; a page of somebody else is no file', async () => {
  const seen = []; const take = (make) => createTake({ fetchFn: async (url, o) => { seen.push([url, o.headers]); return make(); } })(KEY, 'dw_1', { onPart: (n) => seen.push(n) });
  const a = await take(() => new Response(new Uint8Array([1, 2, 3]))); assert.equal(a.kind, 'file'); assert.deepEqual([...new Uint8Array(a.bytes)], [1, 2, 3]); assert.deepEqual(seen, [['/api/pm/live/file/dw_1', { 'X-Live-Key': KEY }], 3]);
  for (const [status, body, kind] of [[404, '{"code":"no_file"}', 'missing'], [404, '{"code":"no_page"}', 'dead'], [404, '<html>', 'offline'], [429, '', 'busy'], [502, '<html>', 'offline']]) assert.deepEqual(await take(() => new Response(body, { status })), { kind }, `${status} ${body}`);
  assert.deepEqual(await take(() => { throw new TypeError('Failed to fetch'); }), { kind: 'offline' });
  const still = createTake({ quietMs: 5, fetchFn: (_u, o) => new Promise((_, no) => { o.signal.addEventListener('abort', () => no(new Error('aborted'))); }) }); assert.deepEqual(await still(KEY, 'x'), { kind: 'offline' });
});

const tick = () => new Promise((r) => { setTimeout(r, 0); });
const drawings = (...list) => ({ drawings: list.map((packs, i) => ({ id: `D${i}`, name: `d${i}`, pages: packs.map((pack, page) => ({ page, w: 1, h: 1, pack, size: pack ? 100 : 0 })) })) });
// A loader with a store and a server of its own: answers[name] — what the server says, one after another, the last one stays; at once — whether pauses pass by themselves
function loading({ answers = {}, kept = [], room = true, offline = async () => true, more = {} } = {}) {
  const store = new Map(kept.map((n) => [n, new ArrayBuffer(1)])); const asked = []; const pauses = []; const lines = []; const files = []; let most = 0; let now = 0;
  const keep = { names: async () => [...store.keys()], file: async (_k, n) => store.get(n) || null, putFile: async (_k, n, b) => { if (room) store.set(n, b); return room; }, dropFiles: async (_k, names) => names.forEach((n) => store.delete(n)) };
  const take = async (key, name) => { asked.push(name); now += 1; most = Math.max(most, now); await tick(); now -= 1; const list = answers[name]; const a = !list ? 'file' : list.length > 1 ? list.shift() : list[0]; return a === 'file' ? { kind: 'file', bytes: new ArrayBuffer(4) } : { kind: a }; };
  const loader = createLoader({ key: KEY, keep, take, offline, onFile: (n) => files.push(n), onChange: () => { const l = loadLine(loader.state); lines.push(l ? (l.id === 'all' ? 'all' : `${l.done}/${l.total}`) : '-'); }, timers: { set: (f, ms) => { pauses.push(ms); return ms === DONE_MS ? 0 : setTimeout(f, 0); }, clear: () => {} }, ...more });
  return { loader, store, asked, pauses, lines, files, most: () => most };
}

test('loading: the sheet on the screen first, one request at a time, a line with the drawings that are whole, then «all downloaded»', async () => {
  const x = loading(); x.loader.first('dw_c'); await x.loader.run(drawings(['dw_a', 'dw_b'], ['dw_c']));
  assert.deepEqual(x.asked, ['dw_c', 'dw_a', 'dw_b']); assert.equal(x.most(), 1); assert.deepEqual(x.files, x.asked); assert.deepEqual([...new Set(x.lines)], ['0/2', '1/2', '2/2', 'all']); assert.deepEqual([...x.store.keys()].sort(), ['dw_a', 'dw_b', 'dw_c']); assert.ok(x.pauses.includes(DONE_MS));
  const { length } = x.lines; await x.loader.run(drawings(['dw_a', 'dw_b'], ['dw_c'])); assert.equal(x.asked.length, 3, 'nothing is asked for twice'); assert.equal(x.lines.length, length, 'and no line');
  // another sheet is chosen while the first one is on its way
  const y = loading(); const going = y.loader.run(drawings(['dw_a'], ['dw_b'], ['dw_c'])); await tick(); y.loader.first('dw_c'); await going; assert.deepEqual(y.asked, ['dw_a', 'dw_c', 'dw_b']);
  assert.deepEqual(packsOf(drawings(['dw_a', null])), [{ drawing: 0, name: 'dw_a', size: 100 }, { drawing: 0, name: null, size: 0 }]);
});

test('loading: a file that fails is tried three times and then left till the next answer of the server; too many requests — a pause and no try lost; a file that is not there is not asked for again', async () => {
  const x = loading({ answers: { dw_a: ['offline'], dw_b: ['busy', 'busy', 'busy', 'busy', 'file'] } }); await x.loader.run(drawings(['dw_a'], ['dw_b']));
  assert.equal(x.asked.filter((n) => n === 'dw_a').length, TRIES); assert.equal(x.pauses.filter((ms) => ms === AGAIN_MS).length, TRIES - 1); assert.equal(x.pauses.filter((ms) => ms === BUSY_MS).length, 4); assert.ok(x.store.has('dw_b')); assert.equal(x.lines.at(-1), '-', 'the line does not stand still'); assert.ok(!x.lines.includes('all'));
  x.asked.length = 0; await x.loader.run(drawings(['dw_a'], ['dw_b'])); assert.deepEqual(x.asked, ['dw_a', 'dw_a', 'dw_a']);
  const y = loading({ answers: { dw_a: ['missing'] } }); await y.loader.run(drawings(['dw_a'])); assert.deepEqual(y.asked, ['dw_a']);
  const bad = loading({ more: { good: () => false } }); await bad.loader.run(drawings(['dw_a'])); assert.equal(bad.asked.length, TRIES); assert.equal(bad.store.size, 0, 'a cut file is not kept');
});

test('loading: «all downloaded» only when it is so: not with a drawing that is being prepared, without a service worker, or without room', async () => {
  const wait = loading(); await wait.loader.run(drawings(['dw_a'], [null])); assert.deepEqual([...new Set(wait.lines)], ['0/1', '1/1', '-']);
  const none = loading({ offline: async () => false }); await none.loader.run(drawings(['dw_a'])); assert.ok(!none.lines.includes('all')); assert.equal(none.lines.at(-1), '-');
  const full = loading({ room: false }); await full.loader.run(drawings(['dw_a'])); assert.ok(!full.lines.includes('all')); assert.equal((await full.loader.get('dw_a')).byteLength, 4, 'the page shows it while it is open'); await full.loader.run(drawings(['dw_a'])); assert.equal(full.asked.length, 1);
});

test('loading: what the new extract does not name is erased; an extract that comes meanwhile is the one that counts; a stopped loader keeps nothing more', async () => {
  const x = loading({ kept: ['dw_old', 'dw_a'] }); await x.loader.run(drawings(['dw_a'])); assert.deepEqual([...x.store.keys()], ['dw_a']); assert.deepEqual([x.asked, x.lines], [[], []]);
  const y = loading(); const going = y.loader.run(drawings(['dw_a'], ['dw_b'])); await tick(); await y.loader.run(drawings(['dw_c'])); await going; assert.deepEqual([...y.store.keys()], ['dw_c']);
  const z = loading(); const last = z.loader.run(drawings(['dw_a'], ['dw_b'])); await tick(); z.loader.stop(); await last; assert.equal(z.store.size, 0); assert.ok(z.asked.length <= 1); await z.loader.run(drawings(['dw_b'])); assert.ok(z.asked.length <= 1);
  const dead = loading({ answers: { dw_a: ['dead'] } }); await dead.loader.run(drawings(['dw_a'], ['dw_b'])); assert.deepEqual([dead.asked, dead.loader.stopped], [['dw_a'], true]);
});

test('the session gives the files their turn only after an answer of the server, once the link is kept', async () => {
  const keep = memory(); await keep.putLink({ key: KEY, extract: extract('Старое'), tag: 'old', at: T0, opened: 1 }); const fresh = [];
  const x = open({ keep, answers: [{ kind: 'offline' }, DATA('Новое'), SAME(T0), { kind: 'dead' }], onFresh: (e) => fresh.push([e.name.ru, keep.rows.get(KEY).tag]) });
  await x.session.start(); assert.deepEqual(fresh, []); await x.tick(); await x.tick(); await x.tick(); assert.deepEqual(fresh, [['Новое', 'tag1'], ['Новое', 'tag1']]);
});

// ---------- «План» ----------
// What is drawn on a canvas, line by line
function recorder() {
  const calls = []; const g = { measureText: (t) => ({ width: String(t).length * 7 }) };
  for (const name of ['beginPath', 'rect', 'arc', 'stroke', 'fill', 'moveTo', 'lineTo', 'fillRect', 'strokeRect', 'fillText', 'drawImage']) g[name] = (...a) => calls.push([name, ...a.map((v) => (typeof v === 'number' ? Math.round(v) : typeof v === 'object' ? 'image' : v)), ...(/^stroke|rect|arc/.test(name) ? [g.strokeStyle, g.lineWidth] : [])]);
  return { g, calls };
}
test('«План»: the marks stand where the plan of the app has them, with the same colors, thickness, tags and icons', () => {
  const plan = testPlanData(); const png = 'data:image/png;base64,AAAA'; const ctx = buildContext({ points: plan.points, journal: plan.journal, problemMarks: plan.marks, cableFaults: plan.faults, configs: plan.configs, types: composedTypes(POINT_TYPES), devices: DEVICES, catalog: CATALOG, cables: CABLES });
  const one = plan.points.find((p) => p.label === 'FA/C-05'); Object.assign(one.pos, { w: 10, h: 10, icon: true });   // a point added on site: its type's icon, a circle and a tag
  const project = { id: 'p', name: 'Склад', drawings: [{ ...plan.drawing, fileId: 'F' }], managers: { drawings: { DR_test: { on: true } } }, typeIcons: { [one.typeId]: { png, w: 9, h: 9 } } };
  const { extract: made } = liveExtract(ctx, project); const [sheet] = sheetsOf(made); assert.deepEqual([sheet.id, sheet.name, sheet.number, sheet.pack], ['DR_test|0', 'Test drawing', 0, null]);
  const groups = new Map(); [...ctx.points.values()].filter((p) => onDrawing(p, plan.drawing)).forEach((p) => { const k = `${Math.round(p.pos.x)}|${Math.round(p.pos.y)}`; groups.set(k, [...(groups.get(k) || []), p]); });
  const app = [...groups.values()].map((grp) => ({ width: 1, ...markColor(grp, ctx), pull: undefined, pos: grp[0].pos, on: true, labels: grp.map((p) => p.label), tag: needsTag(grp), icons: grp.filter((p) => p.pos.icon).map((p) => ({ key: p.typeId, png, w: 9, h: 9, pos: p.pos })) }));
  const mine = marksOf(made, sheet); assert.equal(mine.length, app.length); assert.ok(mine.some((m) => m.tag) && mine.some((m) => !m.tag) && mine.some((m) => m.width > 1) && mine.some((m) => m.icons.length));
  globalThis.Image ??= class { constructor() { this.complete = true; this.naturalWidth = 9; } };
  for (const s of [0.4, 2.5]) {
    const api = { view: { s }, toScr: (x, y) => [x * s, y * s] }; const draw = (marks) => { const { g, calls } = recorder(); drawMarks(g, api, marks, { lineK: 0.75 }); return calls; };
    const key = (c) => JSON.stringify(c); const a = draw(app); assert.ok(a.length >= app.length * 3); assert.deepEqual(draw(mine).map(key).sort(), a.map(key).sort(), `zoom ${s}`);
  }
});
test('«План»: a tab per page of a drawing, numbered when there are several; each has its own marks', () => {
  const made = { icons: [], points: [{ label: 'C1' }, { label: 'C2' }], drawings: [{ id: 'A', name: 'קומה 0', pages: [{ page: 0, w: 5, h: 5, pack: 'dw_1' }, { page: 2, w: 5, h: 5, pack: null }] }, { id: 'B', name: 'Крыша', pages: [{ page: 0, w: 5, h: 5, pack: null }] }],
    marks: [{ drawing: 0, page: 2, x: 1, y: 1, w: 0, h: 0, color: '#1b5e20', full: true, points: [1, 0] }, { drawing: 1, page: 0, x: 1, y: 1, w: 9, h: 3, color: '#9e9e9e', points: [0] }] };
  const list = sheetsOf(made); assert.deepEqual(list.map((s) => [s.id, s.number, s.pack]), [['A|0', 1, 'dw_1'], ['A|2', 3, null], ['B|0', 0, null]]); assert.deepEqual(list.map((s) => marksOf(made, s).map((m) => m.labels)), [[], [['C2', 'C1']], [['C1']]]);
});

// ---------- «Готовность» ----------
test('«Готовность»: the racks, their order and numbers are those of «Проект» in the app; the types by their name in each language, without a rack and a type named apart', () => {
  const plan = testPlanData(); const points = [...plan.points, { ...plan.points[0], id: 'bare', label: 'X-1', cabinet: '', typeId: '' }, { ...plan.points[0], id: 'ten', label: 'X-2', cabinet: 'R10' }, { ...plan.points[0], id: 'two', label: 'X-3', cabinet: 'R2' }];
  const ctx = buildContext({ points, journal: plan.journal, problemMarks: plan.marks, cableFaults: plan.faults, configs: plan.configs, types: composedTypes(POINT_TYPES), devices: DEVICES, catalog: CATALOG, cables: CABLES });
  const { extract: made } = liveExtract(ctx, { id: 'p', name: 'Склад', drawings: [], managers: {} }); const app = readinessByCabinet(ctx);
  const p = progressOf(made, 'ru'); assert.deepEqual(p.racks.map((r) => [r.name, r.done, r.total]), app.map((r) => [r.cabinet, r.done, r.total]));
  assert.ok(p.done > 0 && p.done < p.total); assert.equal(p.total, points.length); assert.equal(p.types.reduce((n, t) => n + t.total, 0), points.length); assert.equal(p.types.at(-1).name, '', 'without a type — the last');
  for (const [i, lang] of ['ru', 'he', 'en'].entries()) { const names = progressOf(made, lang).types.map((t) => t.name).filter(Boolean); assert.deepEqual([...names].sort(), made.types.map((t) => t[i]).sort()); assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b, lang, { numeric: true }))); }
  assert.deepEqual(progressOf({ types: [], points: [] }, 'ru'), { done: 0, total: 0, racks: [], types: [] });
});

// ---------- the card of the app ----------
test('the card: off, waiting for the first data, with data, late; after a pause the old time is no failure', () => {
  const on = { on: true, key: KEY, onAt: T0, opened: 0, checkedAt: 0, drawings: [] }; const at = (more, now) => liveState({ ...on, ...more }, now);
  for (const off of [null, { on: false }, { ...on, on: false }]) assert.deepEqual(liveState(off, T0), { state: 'off' });
  assert.deepEqual(at({}, T0 + 10 * MIN), { state: 'waiting', since: T0, drawings: 0, opened: 0 }); assert.equal(at({}, T0 + LIVE_LATE_MS + 1).state, 'late'); assert.equal(at({}, T0 + LIVE_LATE_MS + 1).since, T0);
  const data = { checkedAt: T0 + 5 * MIN, opened: T0 + 6 * MIN, drawings: [{}, {}] }; assert.deepEqual(at(data, T0 + 7 * MIN), { state: 'data', since: T0 + 5 * MIN, drawings: 2, opened: T0 + 6 * MIN }); assert.equal(at(data, T0 + 36 * MIN).state, 'late');
  assert.equal(at({ checkedAt: T0 - 24 * 60 * MIN }, T0 + MIN).state, 'waiting'); assert.equal(at({ checkedAt: T0 - MIN }, T0 + MIN).state, 'data');
});
test('the link of the app: the routes of the members, no connection and an older server told apart', async () => {
  const calls = []; const fail = (status) => createLiveLink({ call: async () => { throw Object.assign(new Error('x'), { status }); } });
  const link = createLiveLink({ call: async (...a) => { calls.push(a); return { on: false }; } }); assert.deepEqual(await link.get('p 1'), { kind: 'ok', answer: { on: false } }); await link.change('p', 'new');
  assert.deepEqual(calls, [['GET', '/api/pm/live-link/p%201', undefined], ['POST', '/api/pm/live-link/p', { do: 'new' }]]);
  for (const [status, kind] of [[0, 'offline'], [401, 'offline'], [500, 'offline'], [404, 'older']]) assert.deepEqual(await fail(status).get('p'), { kind }, String(status));
});

// ---------- what the page is made of ----------
test('the page takes nothing of the app’s data, sign-in, log or translations, and puts no markup on the screen', () => {
  const ROOT = fileURLToPath(new URL('..', import.meta.url)); const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
  const own = fs.readdirSync(path.join(ROOT, 'src/live')).filter((f) => f.endsWith('.js')).map((f) => path.join(ROOT, 'src/live', f)); const queue = [...own]; const seen = new Set(); const outside = [];
  while (queue.length) {
    const file = queue.shift(); if (seen.has(file)) continue; seen.add(file);
    const add = (spec) => { if (spec.startsWith('.')) { if (spec.endsWith('.js')) queue.push(path.resolve(path.dirname(file), spec)); } else outside.push(spec); };
    walk.simple(acorn.parse(fs.readFileSync(file, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' }), {
      ImportDeclaration: (n) => add(n.source.value), ExportNamedDeclaration: (n) => n.source && add(n.source.value), ExportAllDeclaration: (n) => add(n.source.value), ImportExpression: (n) => assert.fail(`${rel(file)}: nothing is loaded later by parts (${n.source.value})`),
    });
  }
  const files = [...seen].map(rel); assert.ok(files.includes('src/app/ui.js') && files.includes('src/live/main.js')); assert.deepEqual(outside, []);
  const ALLOWED = [/^src\/live\//, /^src\/domain\//, /^src\/app\/ui\.js$/, /^src\/app\/views\/(planview|markdraw)\.js$/, /^src\/app\/arrowdraw\.js$/];
  assert.deepEqual(files.filter((f) => !ALLOWED.some((re) => re.test(f))), []);
  for (const f of files) {
    const names = []; walk.simple(acorn.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' }), { Identifier: (n) => names.push(n.name), MemberExpression: (n) => names.push(n.property.name) });
    for (const bad of ['localStorage', 'sessionStorage', 'innerHTML', 'outerHTML', 'insertAdjacentHTML', 'cookie']) assert.ok(!names.includes(bad), `${f}: ${bad}`);
  }
});
