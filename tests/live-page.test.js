// Checks what the live page does with its link (spec 14 § 6.2, § 7.1): the key in the address, each answer of the server with what is seen and what is erased, when it asks again, the store it keeps and a browser that refuses one,
// the time line, «Готовность» against the bars of the app, the loading of the files (their order, tries, what is erased, no room), the other kept links and the hints, the marks of «План» against the plan of the app; and the walk over the imports of src/live/, which may take nothing of the app's data (coding standard 19).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
import { keyOf, answerOf, createAsk, createTake, KNOWN_V } from '../src/live/server.js';
import { createSession, freshness, ASK_MS, SOON_MS, STALE_MS } from '../src/live/session.js';
import { askOthers, keptLinks, KEEP_MS } from '../src/live/others.js';
import { hintOf } from '../src/live/hint.js';
import { openKeep } from '../src/live/keep.js';
import { progressOf } from '../src/live/progress.js';
import { createLoader, loadLine, packsOf, smallOf, TRIES, AGAIN_MS, BUSY_MS, DONE_MS } from '../src/live/loading.js';
import { sheetsOf, marksOf, placesOf } from '../src/live/plan.js';
import { ageOf, cardOf, filesOf, markShots, placeOf, placeShots, problemRows, rowOf } from '../src/live/points.js';
import { isPhoto } from '../src/live/photos.js';
import { firstTab } from '../src/live/view.js';
import { drawMarks } from '../src/app/views/markdraw.js';
import { LIVE_V, liveExtract } from '../src/domain/liveextract.js';
import { liveAddress, liveState, LIVE_LATE_MS } from '../src/domain/livecard.js';
import { buildContext, problemRows as appRows, cameraPhotos, placesOn, readinessByCabinet, markColor, needsTag, onDrawing, composedTypes, POINT_TYPES, DEVICES, CATALOG, CABLES } from '../src/domain/index.js';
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
  const seen = []; const take = (make, more) => createTake({ fetchFn: async (url, o) => { seen.push([url, o.headers]); return make(); } })(KEY, 'dw_1', { onPart: (n) => seen.push(n), ...more });
  const a = await take(() => new Response(new Uint8Array([1, 2, 3]))); assert.equal(a.kind, 'file'); assert.deepEqual([...new Uint8Array(a.bytes)], [1, 2, 3]); assert.deepEqual(seen, [['/api/pm/live/file/dw_1', { 'X-Live-Key': KEY }], 3]);
  seen.length = 0; await take(() => new Response('x'), { small: true }); assert.equal(seen[0][0], '/api/pm/live/file/dw_1?small=1');
  for (const [status, body, kind] of [[404, '{"code":"no_file"}', 'missing'], [404, '{"code":"no_page"}', 'dead'], [404, '<html>', 'offline'], [429, '', 'busy'], [502, '<html>', 'offline']]) assert.deepEqual(await take(() => new Response(body, { status })), { kind }, `${status} ${body}`);
  assert.deepEqual(await take(() => { throw new TypeError('Failed to fetch'); }), { kind: 'offline' });
  const still = createTake({ quietMs: 5, fetchFn: (_u, o) => new Promise((_, no) => { o.signal.addEventListener('abort', () => no(new Error('aborted'))); }) }); assert.deepEqual(await still(KEY, 'x'), { kind: 'offline' });
});

const tick = () => new Promise((r) => { setTimeout(r, 0); });
const drawings = (...list) => ({ points: [], places: [], drawings: list.map((packs, i) => ({ id: `D${i}`, name: `d${i}`, pages: packs.map((pack, page) => ({ page, w: 1, h: 1, pack, size: pack ? 100 : 0 })) })) });
// A loader with a store and a server of its own: answers[name] — what the server says, one after another, the last one stays, a small photo is «small:<name>»; weight — bytes of a full photo; onAsk(id) — a question begins
function loading({ answers = {}, kept = [], room = true, offline = async () => true, weight = 4, onAsk = () => {}, more = {} } = {}) {
  const store = new Map(kept.map((n) => [n, new ArrayBuffer(/^ph/.test(n) ? weight : 1)])); const asked = []; const pauses = []; const lines = []; const files = []; let most = 0; let now = 0;
  const keep = { names: async () => [...store.keys()], file: async (_k, n) => store.get(n) || null, putFile: async (_k, n, b) => { if (room) store.set(n, b); return room; }, dropFiles: async (_k, names) => names.forEach((n) => store.delete(n)) };
  const take = async (key, file, { small }) => { const name = small ? smallOf(file) : file; asked.push(name); onAsk(name); now += 1; most = Math.max(most, now); await tick(); now -= 1; const list = answers[name]; const a = !list ? 'file' : list.length > 1 ? list.shift() : list[0]; return a === 'file' ? { kind: 'file', bytes: new ArrayBuffer(/^ph/.test(name) ? weight : 4) } : { kind: a }; };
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

// A page with photos: of open problems of three points, of a point and of a place; the newest problem is P2's
const shot = (file, day) => ({ file, w: 4, h: 3, day });
const PHOTOS = (more = {}) => ({
  ...drawings(['dw_a']), places: [{ drawing: 0, page: 0, x: 1, y: 1, photos: [shot('ph_place', '2027-01-02')] }], ...more,
  points: [{ id: 'P1', label: 'C1', problems: [{ id: 'm1', kind: 0, since: '2026-12-20', photos: [shot('ph_old', '2026-12-20'), shot('ph_both', '2026-12-29')] }], photos: [shot('ph_point', '2026-12-31')] },
    { id: 'P2', label: 'C2', problems: [{ id: 'm2', kind: 0, since: '2027-01-01', photos: [shot('ph_new', '2027-01-01'), shot('ph_both', '2026-12-29')] }] }, { id: 'P3', label: 'C3' }],
});
test('the order of the photos: all small ones, those of the newest problems first; full ones only of open problems, the newest photo first; each file once', () => {
  assert.deepEqual(filesOf(PHOTOS()), { small: ['ph_new', 'ph_both', 'ph_old', 'ph_point', 'ph_place'], full: ['ph_new', 'ph_both', 'ph_old'] });
});
const smalls = filesOf(PHOTOS()).small.map(smallOf);
test('loading the photos: after the drawings, two at a time, small before full; the line counts them; then «all downloaded», and nothing is asked for twice', async () => {
  const x = loading(); await x.loader.run(PHOTOS()); assert.equal(x.asked[0], 'dw_a'); assert.deepEqual(x.asked.slice(1, 6), smalls); assert.deepEqual(x.asked.slice(6), ['ph_new', 'ph_both', 'ph_old']); assert.equal(x.most(), 2);
  assert.deepEqual([...x.store.keys()].sort(), ['dw_a', ...smalls, 'ph_new', 'ph_both', 'ph_old'].sort()); assert.deepEqual([...new Set(x.lines)], ['0/1', '1/1', '0/5', '1/5', '2/5', '3/5', '4/5', '5/5', 'all']);
  const { length } = x.lines; await x.loader.run(PHOTOS()); assert.equal(x.asked.length, 9); assert.equal(x.lines.length, length);
  assert.deepEqual([loadLine({ phase: 'loading', what: 'photos', done: 1, total: 5, part: 0.5 }).id, loadLine({ phase: 'loading', what: 'drawings', done: 0, total: 1, part: 0 }).id], ['photos', 'drawings']);
});
test('loading the photos: full ones until 40 MB, from the newest on; a newer one pushes the oldest out; «save data» and a phone without room — none', async () => {
  const x = loading({ weight: 15, more: { most: 20 } }); await x.loader.run(PHOTOS()); assert.deepEqual([...x.store.keys()].filter((n) => /^ph/.test(n)).sort(), ['ph_both', 'ph_new'], 'the second one passes the limit, the third is not kept'); assert.equal(x.lines.at(-1), 'all');
  // the page is opened again: what is kept is weighed, not loaded
  const again = loading({ weight: 15, kept: [...x.store.keys()], more: { most: 20 } }); await again.loader.run(PHOTOS()); assert.deepEqual(again.asked, []);
  const fresh = PHOTOS(); fresh.points[2].problems = [{ id: 'm3', kind: 0, since: '2027-01-02', photos: [shot('ph_last', '2027-01-02')] }]; await again.loader.run(fresh); assert.deepEqual(again.asked, [smallOf('ph_last'), 'ph_last']);
  assert.deepEqual([...again.store.keys()].filter((n) => /^ph/.test(n)).sort(), ['ph_last', 'ph_new'], 'ph_both has left'); again.asked.length = 0; await again.loader.run(fresh); assert.deepEqual(again.asked, [], 'and is not loaded again');
  const save = loading({ more: { saveData: () => true } }); await save.loader.run(PHOTOS()); assert.deepEqual(save.asked, ['dw_a', ...smalls]); assert.equal(save.lines.at(-1), 'all');
  const full = loading({ room: false }); await full.loader.run(PHOTOS()); assert.deepEqual(full.asked, ['dw_a', ...smalls]); assert.ok(!full.lines.includes('all')); assert.equal((await full.loader.get(smallOf('ph_new'))).byteLength, 4);
});
test('a photo that has not come from its phone: no obstacle for «all downloaded», asked for once after every answer and without a line; it comes later by itself', async () => {
  const answers = { [smallOf('ph_new')]: ['missing', 'missing', 'file'] }; const x = loading({ answers }); await x.loader.run(PHOTOS()); assert.equal(x.asked.filter((n) => /ph_new/.test(n)).length, 1, 'the full one is not asked for'); assert.equal(x.lines.at(-1), 'all'); assert.ok(x.lines.includes('4/4'));
  const { length } = x.lines; x.asked.length = 0; await x.loader.run(PHOTOS()); assert.deepEqual(x.asked, [smallOf('ph_new')]); assert.equal(x.lines.length, length);
  await x.loader.run(PHOTOS()); assert.ok(x.files.includes(smallOf('ph_new')) && x.store.has('ph_new'));
});
test('a photo on the screen does not wait for its turn: asked for beside the drawing, kept when it belongs to the page; a full one of a point stays in memory; what could not come is named', async () => {
  let x; const got = []; x = loading({ onAsk: (n) => { if (n === 'dw_a') got.push(x.loader.photo('ph_place', true), x.loader.photo('ph_point', false)); } }); await x.loader.run(PHOTOS());
  for (const a of await Promise.all(got)) assert.equal(a.bytes.byteLength, 4); assert.deepEqual(x.asked.slice(0, 2), ['dw_a', smallOf('ph_place')]); assert.equal(x.asked.filter((n) => n === 'ph_point').length, 1); assert.equal(x.asked.filter((n) => n === smallOf('ph_place')).length, 1); assert.ok(x.store.has(smallOf('ph_place')) && !x.store.has('ph_point'));
  const { length } = x.asked; await x.loader.photo('ph_point', false); await x.loader.photo('ph_new', false); assert.equal(x.asked.length, length, 'from memory, from the phone');
  const no = loading({ answers: { ph_point: ['missing'], ph_x: ['offline'] } }); assert.deepEqual(await no.loader.photo('ph_point', false), { lost: 'missing' }); assert.deepEqual(await no.loader.photo('ph_x', false), { lost: 'offline' }); no.loader.stop(); assert.deepEqual(await no.loader.photo('ph_y', false), { lost: 'offline' });
  assert.ok(isPhoto(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]).buffer)); for (const bad of ['<html>', '', 'x']) assert.ok(!isPhoto(new TextEncoder().encode(bad).buffer));
});

// ---------- the card and «Проблемы» ----------
const CARD = {
  types: [['Камера', 'מצלמה', 'Camera']], works: [['Протяжка', 'השחלה', 'Pull'], ['Хивут', 'חיווט', 'Termination'], ['Установка', 'התקנה', 'Installation']], kinds: [['Потолок', 'תקרה', 'Ceiling']], roles: [['Электрик', 'חשמלאי', 'Electrician']],
  drawings: [{ id: 'D', name: 'קומה 0', pages: [{ page: 0 }] }], marks: [{ drawing: 0, page: 0, x: 5, y: 6, points: [1, 0] }], places: [{ drawing: 0, page: 0, x: 1, y: 2, photos: [shot('ph_p', '2027-01-02')] }],
  points: [
    { id: 'A', label: 'C1', type: 0, rack: 'FC', floor: '0', status: ['pullPart', 1, 2], kind: 'problem', color: '#ff1744', works: [[0, 1, 2], [1, 1, 1], [2, 0, 1]], photos: [shot('ph_a', '2026-12-30')], problems: [
      { id: 'm1', kind: 0, text: '<b>התקרה</b> & סגורה', role: 0, name: 'Моше', nameHe: 'משה', phone: '050-123 45 67', call: '+972501234567', since: '2026-12-28', photos: [shot('ph_m', '2026-12-28'), shot('ph_a', '2026-12-30')] },
      { id: 'm2', kind: 0, desc: ['Закрыт', 'סגור', 'Closed'], role: 0, since: '2027-01-02' }, { id: 'm3', kind: 0, name: 'Моше', since: '2027-01-01' }, { id: 'm4', kind: 0 }] },
    { id: 'B', label: 'C2', status: ['ready'], kind: 'ready', color: '#1b5e20' }, { id: 'C', label: 'C3', status: ['new'], kind: 'new', color: '#9e9e9e', problems: [{ id: 'm5', kind: 0, since: '2027-01-02' }] }],
};
test('the card: type, rack, floor, status; each problem with who solves it, the age and a number only when it can be called; works with what is done; what is empty is empty', () => {
  const c = cardOf(CARD, 0, 'ru', '2027-01-02'); assert.deepEqual([c.label, c.type, c.rack, c.floor, c.status, c.placed, c.ready], ['C1', 'Камера', 'FC', '0', 'протянуто 1 из 2', true, false]);
  assert.deepEqual(c.works, { done: 1, total: 3, list: [{ name: 'Протяжка', done: false, part: [1, 2] }, { name: 'Хивут', done: true, part: null }, { name: 'Установка', done: false, part: null }] });
  assert.deepEqual(c.problems.map((m) => m.solver), [{ who: 'Электрик, Моше', phone: '050-123 45 67', call: '+972501234567' }, { who: 'Электрик', phone: '', call: '' }, { who: 'Моше', phone: '', call: '' }, null]);
  assert.deepEqual(c.problems.map((m) => m.text), ['<b>התקרה</b> & סגורה', 'Закрыт', '', '']); assert.deepEqual(c.problems.map((m) => m.age), [{ age: '5 дней', since: '28.12.2026' }, { age: 'сегодня', since: '' }, { age: '1 день', since: '' }, null]);
  assert.deepEqual(c.problems[0].shots[0], { photo: shot('ph_m', '2026-12-28'), label: 'C1', problem: 'Потолок · <b>התקרה</b> & סגורה' }); assert.deepEqual(c.shots, [{ photo: shot('ph_a', '2026-12-30'), label: 'C1', problem: '' }]);
  const he = cardOf(CARD, 0, 'he', '2027-01-02'); assert.equal(he.problems[0].solver.who, 'חשמלאי, משה'); assert.equal(he.problems[2].solver.who, 'Моше', 'a name without Hebrew as it was typed'); assert.equal(he.problems[0].age.age, '5 ימים');
  const bare = cardOf(CARD, 2, 'en', '2027-01-02'); assert.deepEqual([bare.type, bare.rack, bare.floor, bare.status, bare.placed, bare.works, bare.shots], ['', '', '', 'new', false, null, []]); assert.ok(cardOf(CARD, 1, 'ru', '2027-01-02').ready);
  assert.deepEqual(ageOf('2027-01-05', '2027-01-02', 'ru'), { age: 'сегодня', since: '' }, 'the clock of this phone is behind');
});
test('«Проблемы»: a row per open problem, in the order and the number of «Открытые проблемы» of the app; a place only where there is one; without drawings the page opens on it', () => {
  const r = problemRows(CARD); assert.deepEqual(r.map((x) => x.problem.id), ['m2', 'm5', 'm3', 'm1', 'm4']); const v = rowOf(CARD, r[3], 'ru', '2027-01-02'); assert.deepEqual([v.label, v.type, v.drawing, v.kind, v.shots.length], ['C1', 'Камера', 'קומה 0', 'Потолок', 2]); assert.equal(rowOf(CARD, r[1], 'ru', '2027-01-02').drawing, ''); assert.equal(placeOf(CARD, 2), null);
  const plan = testPlanData(); const day = 86400000; const mark = (id, pointId, at, more = {}) => ({ id, pointId, problemId: 'pr_cable', descId: null, text: id, markedAt: at, createdAt: at, solvedAt: null, ...more });
  const marks = [mark('a', 'FA_C_01', T0 - day), mark('b', 'FA_C_02', T0), mark('c', 'FB_K_01', T0 - 5 * day), mark('d', 'FA_C_01', T0 - 2 * day), mark('s', 'FA_C_03', T0, { solvedAt: T0 })];
  const ctx = buildContext({ points: plan.points, journal: plan.journal, problemMarks: marks, cableFaults: plan.faults, configs: plan.configs, types: composedTypes(POINT_TYPES), devices: DEVICES, catalog: CATALOG, cables: CABLES });
  const { extract: made } = liveExtract(ctx, { id: 'p', name: 'Склад', drawings: [], managers: {} }); assert.equal(appRows(ctx).length, 4); assert.deepEqual(problemRows(made).map((x) => x.problem.id), appRows(ctx).map((x) => x.key));
  assert.deepEqual([firstTab(made), firstTab(CARD)], ['problems', 'plan']);
});
test('the cameras: behind the camera of a mark and of a place stand the photos of the app, each file once', () => {
  assert.deepEqual(markShots(CARD, [1, 0], 'ru').map((s) => [s.photo.file, s.problem]), [['ph_m', 'Потолок · <b>התקרה</b> & סגורה'], ['ph_a', '']]); assert.deepEqual(markShots(CARD, [1], 'ru'), []);
  const plan = testPlanData(); const AT = Date.parse('2026-12-20T09:00:00Z'); const photo = (id, more) => ({ id, file: `ph_${id}`, pointId: null, markId: null, w: 4, h: 3, takenAt: AT + id.charCodeAt(0) * 86400000, createdAt: AT, arrows: [], ...more }); const pos = plan.points.find((p) => p.id === 'FA_C_01').pos;
  const photos = [photo('a', { pointId: 'FA_C_01' }), photo('b', { pointId: 'FA_C_01', markId: 'm' }), photo('c', { pointId: 'FA_C_01', markId: 's' }), photo('d', { place: { id: 'pl', pos: { ...pos, x: 300, y: 200 }, movedAt: 1 } })]; const mark = (id, more) => ({ id, pointId: 'FA_C_01', problemId: 'pr_cable', text: 'x', markedAt: AT, createdAt: AT, solvedAt: null, ...more });
  const ctx = buildContext({ points: plan.points, journal: plan.journal, problemMarks: [mark('m'), mark('s', { solvedAt: AT })], photos, configs: plan.configs, types: composedTypes(POINT_TYPES), devices: DEVICES, catalog: CATALOG, cables: CABLES });
  const drawing = { ...plan.drawing, fileId: 'F' }; const { extract: made } = liveExtract(ctx, { id: 'p', name: 'Склад', drawings: [drawing], managers: { drawings: { DR_test: { on: true } } } }); const [sheet] = sheetsOf(made); const n = made.points.findIndex((p) => p.id === 'FA_C_01');
  assert.deepEqual(markShots(made, [n], 'ru').map((s) => s.photo.file), cameraPhotos([ctx.points.get('FA_C_01')], ctx).map((p) => p.file)); assert.equal(markShots(made, [n], 'ru').length, 2);
  assert.deepEqual(placesOf(made, sheet).map((p) => [p.x, p.y, placeShots(p).map((s) => s.photo.file)]), placesOn(ctx, drawing).map((p) => [p.pos.x, p.pos.y, p.photos.map((f) => f.file)])); assert.deepEqual(placesOf(made, { drawing: 1, page: 0 }), []);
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

// ---------- several links, the hints, room on the phone ----------
const DAY = 24 * 60 * MIN; const OTHER = 'o'.repeat(22); const THIRD = 't'.repeat(22);
const link = (key, opened, tag = `tag-${key[0]}`) => ({ key, extract: extract(key[0]), tag, at: T0, opened });
const holding = async (...rows) => { const keep = memory(); for (const r of rows) await keep.putLink(r); return keep; };

test('the kept links: the last opened first; one not opened for 60 days is erased, but not the one being opened now', async () => {
  const rows = [link(KEY, T0 - KEEP_MS - 1), link(OTHER, T0 - KEEP_MS), link(THIRD, T0 - DAY)];
  const a = await holding(...rows); assert.deepEqual((await keptLinks(a, { now: T0 })).map((r) => r.key), [THIRD, OTHER]); assert.deepEqual([...a.rows.keys()], [OTHER, THIRD]);
  const b = await holding(...rows); assert.deepEqual((await keptLinks(b, { except: KEY, now: T0 })).map((r) => r.key), [THIRD, OTHER, KEY]); assert.equal(b.rows.size, 3);
  assert.deepEqual(await keptLinks(memory(), { now: T0 }), []);
});
test('the other links are asked with what is kept of them; only our own «no page» erases one, and no opening is reported', async () => {
  const keep = await holding(link(KEY, T0), link(OTHER, T0), link(THIRD, T0)); const asked = [];
  const answers = { [OTHER]: { kind: 'dead' }, [THIRD]: { kind: 'offline' } };
  const ask = async (key, o) => { asked.push([key, o]); return answers[key]; };
  assert.equal(await askOthers(keep, ask, { except: KEY }), 1); assert.deepEqual(asked, [[OTHER, { have: 'tag-o' }], [THIRD, { have: 'tag-t' }]]); assert.deepEqual([...keep.rows.keys()], [KEY, THIRD]);
  for (const kind of ['same', 'data', 'unknown', 'notReady']) { assert.equal(await askOthers(keep, async () => ({ kind }), { except: KEY }), 0, kind); assert.equal(keep.rows.size, 2); }
  asked.length = 0; assert.equal(await askOthers(keep, ask, { stopped: () => true }), 0); assert.deepEqual(asked, [], 'another link was opened meanwhile');
});
test('the session says once in an opening that the server answers: not without a network, and also when its own link is dead', async () => {
  let n = 0; const onReached = () => { n += 1; };
  const x = open({ answers: [{ kind: 'offline' }, DATA(), SAME(T0)], onReached }); await x.session.start(); assert.equal(n, 0); await x.tick(); await x.tick(); assert.equal(n, 1);
  const y = open({ answers: [{ kind: 'dead' }], onReached }); await y.session.start(); assert.equal(n, 2);
});
test('the hint: how to put the page on the home screen of a phone; in a browser that keeps nothing — to open it in a real one; never on a computer, from an icon or from the app', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'; const android = 'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 Chrome/130 Mobile';
  const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15';
  assert.equal(hintOf({ ua: iphone, touch: 5 }), 'homeIphone'); assert.equal(hintOf({ ua: android, touch: 5 }), 'homeAndroid'); assert.equal(hintOf({ ua: ipad, touch: 5 }), 'homeIphone'); assert.equal(hintOf({ ua: ipad, touch: 0 }), null, 'a Mac');
  for (const ua of [iphone, android]) assert.equal(hintOf({ ua, noOffline: true }), 'inBrowser');
  for (const not of [{ standalone: true }, { pc: true }, { fromApp: true }, { closed: true }]) { assert.equal(hintOf({ ua: iphone, ...not }), null); assert.equal(hintOf({ ua: android, noOffline: true, ...not }), null); }
  assert.equal(hintOf({ ua: 'Mozilla/5.0 (Windows NT 10.0) Chrome/130', noOffline: true }), null); assert.equal(hintOf(), null);
});
test('no room on the phone: the line says so and stays, the page shows what it has; a browser that keeps nothing at all is not called full', async () => {
  const noRoom = () => loadLine({ phase: 'idle', what: 'drawings', done: 0, total: 0, part: 0, full: true });
  assert.deepEqual(noRoom(), { id: 'noRoom' }); assert.equal(loadLine({ phase: 'loading', what: 'drawings', done: 0, total: 1, part: 0, full: true }).id, 'drawings', 'while it loads — how far it is');
  const x = loading({ room: false }); await x.loader.run(drawings(['dw_a'], ['dw_b'])); assert.deepEqual(loadLine(x.loader.state), { id: 'noRoom' }); assert.ok(!x.lines.includes('all')); assert.equal((await x.loader.get('dw_b')).byteLength, 4);
  const none = createLoader({ key: KEY, keep: await openKeep({ idb: null }), take: async () => ({ kind: 'file', bytes: new ArrayBuffer(4) }) }); await none.run(drawings(['dw_a'])); assert.equal(loadLine(none.state), null); assert.equal((await none.get('dw_a')).byteLength, 4);
});
