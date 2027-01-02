// Loads the files of an open live page to the phone, so that it works without a network: the drawing packs, the small photos, the full photos of open problems (spec 14 § 7.2).
// The sheet on the screen comes first; of the full photos the newest ones, up to 40 MB.
// Packs come one at a time, photos two at a time; a picture somebody is looking at does not wait for its turn. Runs again after every answer of the server; what is kept is not asked for again, what the extract no longer names is erased.
// Where the browser keeps nothing, or has no room, the packs and the small photos stay in memory while the page is open. The store (keep.js), the request (server.js) and the timers are given, so tests/live-page.test.js runs it whole.
//
// Contents:
// - packsOf(extract) — the sheets with their packs; smallOf(file) — the name a small photo is kept under (a full one: its own)
// - loadLine(state) — what the line under the top says
// - createLoader({ key, keep, take, … }) → { state, run, first, get, photo, stop }
import { filesOf } from './points.js';

export const TRIES = 3;
export const AGAIN_MS = 2000;      // between the tries of one file
export const BUSY_MS = 15000;      // the server said «too many requests»
export const DONE_MS = 4000;       // how long «all downloaded» stands
export const FULL_BYTES = 40 * 1024 * 1024;   // full photos kept for use without a network
const SEEN = 6;                    // full photos opened by a tap that stay in memory

/** → [{ drawing, name, size }], name null — the job has not made it yet; drawing — its number in the extract */
export const packsOf = (extract) => extract.drawings.flatMap((d, drawing) => d.pages.map((p) => ({ drawing, name: p.pack || null, size: p.size || 0 })));
export const smallOf = (file) => `small:${file}`;
const photoItem = (file, small) => ({ id: small ? smallOf(file) : file, name: file, kind: small ? 'small' : 'full' });

/** → null — no line; { id: 'drawings' | 'photos', done, total, part: 0 … 1 }; { id: 'noRoom' }; { id: 'all' } */
export function loadLine({ phase, what, done, total, part, full }) {
  if (phase === 'loading') return { id: what, done, total, part };
  if (full) return { id: 'noRoom' };
  return phase === 'all' ? { id: 'all' } : null;
}

/**
 * good(bytes, kind) — whether a file is whole, kind: 'pack' | 'small' | 'full'; offline() → whether the page itself will open without a network (the service worker); saveData() — the phone is asked to spare the network: no full photos;
 * onFile(id) — a file is here; onChange() — the state changed.
 * state: { phase: 'idle' | 'loading' | 'all', what: 'drawings' | 'photos', done, total — of them, part — how much of the line is filled, full — the phone has no room for a file }
 */
export function createLoader({ key, keep, take, good = () => true, offline = async () => true, saveData = () => false, most = FULL_BYTES, onFile = () => {}, onChange = () => {}, timers = { set: (f, ms) => setTimeout(f, ms), clear: (t) => clearTimeout(t) } }) {
  let state = { phase: 'idle', what: 'drawings', done: 0, total: 0, part: 0, full: false }; let stopped = false; let working = false; let first = '';
  let sheets = []; let packs = []; let smalls = []; let fulls = []; let names = new Set();   // what the extract names, in the order of loading; names — all of it
  let here = new Set(); let tries = new Map(); let room = keep.kept !== false;
  const memory = new Map(); const seen = new Map();   // the files the phone did not keep; the last full photos opened by a tap
  const sizes = new Map(); const absent = new Set();  // bytes of the full photos that are here; what the server does not have yet
  const going = new Map(); const abort = new AbortController(); let allTimer = null;
  const set = (next) => { state = { ...state, ...next }; onChange(); };
  const pause = (ms) => new Promise((done) => { timers.set(done, ms); });

  // ---- what is wanted ----
  const open = (i) => !here.has(i.id) && !going.has(i.id) && (tries.get(i.id) || 0) < TRIES;
  const packLeft = () => packs.some((p) => !here.has(p.id) && (tries.get(p.id) || 0) < TRIES);
  // the full photos from the newest on, until so many bytes are here
  function enough() {
    if (!room || saveData()) return [];
    const out = []; let sum = 0;
    for (const f of fulls) { if (sum >= most) break; out.push(f); if (here.has(f.id)) sum += sizes.get(f.id) || 0; }
    return out;
  }
  const waits = (i) => absent.has(i.id);   // asked for once more after every answer of the server, but quietly and last
  function next() {
    const pack = packs.filter(open); if (pack.length) return pack.find((p) => p.id === first) || pack[0];
    const small = smalls.filter(open); const full = enough().filter((f) => open(f) && !absent.has(smallOf(f.id)));
    return small.find((i) => !waits(i)) || full.find((i) => !waits(i)) || small[0] || full[0] || null;
  }

  // ---- the line ----
  function count(what, extra = 0) {
    if (what === 'photos') {
      const list = smalls.filter((i) => !waits(i)); const full = new Set(enough().filter((f) => !waits(f)).map((f) => f.id)); const whole = (i) => here.has(i.id) && (!full.has(i.name) || here.has(i.name));
      const all = list.length + full.size; const got = list.filter((i) => here.has(i.id)).length + [...full].filter((id) => here.has(id)).length;
      return { what, done: list.filter(whole).length, total: list.length, part: all ? got / all : 0 };
    }
    const drawings = new Map(); let got = 0; let all = 0;
    packs.forEach((s) => { const ok = here.has(s.id); drawings.set(s.drawing, drawings.get(s.drawing) !== false && ok); all += s.size || 1; if (ok) got += s.size || 1; });
    return { what, done: [...drawings.values()].filter(Boolean).length, total: drawings.size, part: all ? Math.min(1, (got + extra) / all) : 0 };
  }

  // ---- one file ----
  async function bring(item, onPart) {
    const had = seen.get(item.id); const a = had ? { kind: 'file', bytes: had } : await take(key, item.name, { small: item.kind === 'small', signal: abort.signal, onPart });
    if (stopped) return { kind: 'offline' };
    if (a.kind === 'dead') { stop(); return a; }   // the session finds it out by itself and erases everything
    if (a.kind === 'missing') absent.add(item.id);
    if (a.kind !== 'file') return a;
    if (!good(a.bytes, item.kind)) return { kind: 'offline' };
    absent.delete(item.id);
    if (item.kind === 'full' && !enough().some((f) => f.id === item.id)) { remember(item.id, a.bytes); return a; }   // opened by a tap
    if (!names.has(item.id)) return a;   // a new extract came meanwhile, without this file
    if (!(await keep.putFile(key, item.id, a.bytes))) {
      // a browser that keeps nothing at all is not a full phone
      room = false; if (keep.kept !== false && !stopped) set({ full: true });
      if (item.kind === 'full') { remember(item.id, a.bytes); return a; } memory.set(item.id, a.bytes);
    }
    if (stopped) return a;
    if (item.kind === 'full') sizes.set(item.id, a.bytes.byteLength);
    seen.delete(item.id); here.add(item.id); onFile(item.id); return a;
  }
  function remember(id, bytes) { seen.delete(id); seen.set(id, bytes); if (seen.size > SEEN) seen.delete(seen.keys().next().value); }
  // one request for a file, whoever asks for it
  function request(item, onPart = () => {}) {
    if (!going.has(item.id)) going.set(item.id, bring(item, onPart).finally(() => going.delete(item.id)));
    return going.get(item.id);
  }

  // ---- everything, by turn ----
  async function fetchOne(item) {
    const pack = item.kind === 'pack'; const what = pack ? 'drawings' : 'photos'; let shown = 0;
    const a = await request(item, pack ? (n) => { if (!stopped && n - shown > 100000) { shown = n; set(count(what, Math.min(n, item.size || n))); } } : undefined);
    if (stopped) return;
    if (a.kind === 'busy') { await pause(BUSY_MS); return; }
    if (a.kind === 'file') { if (state.phase === 'loading') set(count(what)); return; }
    const n = a.kind === 'missing' ? TRIES : (tries.get(item.id) || 0) + 1; tries.set(item.id, n);   // a file that is not there will not come in two seconds
    if (n < TRIES) await pause(AGAIN_MS);
  }
  async function work() {
    working = true; let loud = false; let helper = null;
    // the second one is there for the photos only
    const lane = async (second) => {
      for (let i = next(); i && !stopped && !(second && packLeft()); i = next()) {
        if (!waits(i)) { loud = true; timers.clear(allTimer); const what = i.kind === 'pack' ? 'drawings' : 'photos'; if (state.phase !== 'loading' || state.what !== what) set({ phase: 'loading', ...count(what) }); }
        const one = fetchOne(i);
        if (!second && i.kind !== 'pack' && !helper) helper = lane(true).finally(() => { helper = null; });
        await one;
      }
    };
    do { await lane(false); await helper; } while (!stopped && next());
    working = false; if (stopped) return;
    await trim(); if (stopped || working || !loud) return;
    const whole = sheets.every((s) => s.name && here.has(s.name)) && [...smalls, ...enough()].every((i) => here.has(i.id) || waits(i) || waits({ id: smallOf(i.id) })) && !memory.size && room;
    if (whole && await offline()) {
      if (stopped || working) return;
      set({ phase: 'all' }); allTimer = timers.set(() => { if (!stopped && state.phase === 'all') set({ phase: 'idle' }); }, DONE_MS);
    } else if (!stopped && !working) set({ phase: 'idle' });
  }
  // full photos that newer ones have pushed over the limit
  async function trim() {
    if (!room || saveData()) return;
    const mine = new Set(enough().map((f) => f.id)); const over = fulls.map((f) => f.id).filter((id) => here.has(id) && !mine.has(id)); if (!over.length) return;
    over.forEach((id) => { here.delete(id); sizes.delete(id); }); await keep.dropFiles(key, over);
  }

  // ---- what is looked at now: the last one asked for goes first, beside the others ----
  const asked = []; let hurrying = false;
  async function hurry() {
    if (hurrying) return;
    hurrying = true;
    while (asked.length) { const { item, done } = asked.pop(); const a = stopped ? { kind: 'offline' } : await request(item); done(a.kind === 'file' ? { bytes: a.bytes } : { lost: a.kind === 'missing' ? 'missing' : 'offline' }); }
    hurrying = false;
  }

  function stop() { stopped = true; abort.abort(); memory.clear(); seen.clear(); }
  const get = async (id) => memory.get(id) || seen.get(id) || keep.file(key, id);
  return {
    get state() { return state; },
    get stopped() { return stopped; },
    /** The extract the server has just confirmed */
    async run(extract) {
      const wanted = packsOf(extract); const files = filesOf(extract); const kept = await keep.names(key); if (stopped) return;
      sheets = wanted; packs = wanted.filter((s) => s.name).map((s) => ({ ...s, id: s.name, kind: 'pack' })); smalls = files.small.map((f) => photoItem(f, true)); fulls = files.full.map((f) => photoItem(f, false));
      names = new Set([...packs, ...smalls, ...fulls].map((i) => i.id)); tries = new Map();
      [memory, sizes].forEach((m) => [...m.keys()].forEach((n) => { if (!names.has(n)) m.delete(n); })); [...absent].forEach((n) => { if (!names.has(n)) absent.delete(n); });
      here = new Set([...kept, ...memory.keys()].filter((n) => names.has(n)));
      const old = kept.filter((n) => !names.has(n)); if (old.length) await keep.dropFiles(key, old);
      // how much is kept already; only when something is still to come, and once in an opened page
      if (fulls.some((f) => !here.has(f.id))) for (const { id } of fulls) { if (stopped) return; if (here.has(id) && !sizes.has(id)) sizes.set(id, (await keep.file(key, id))?.byteLength || 0); }
      if (!stopped && !working) await work();
    },
    /** The pack of the sheet on the screen: it goes before the others */
    first(name) { first = name || ''; },
    /** The bytes of a file that is here, else null */
    get,
    /** A photo that is on the screen now → { bytes } or { lost: 'missing' — the server does not have it yet | 'offline' } */
    async photo(file, small) {
      const item = photoItem(file, small); const bytes = await get(item.id); if (bytes) return { bytes };
      if (stopped) return { lost: 'offline' };
      return new Promise((done) => { asked.push({ item, done }); hurry(); });
    },
    stop,
  };
}
