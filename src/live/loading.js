// Loads the files of an open live page to the phone, so that it works without a network: the drawing packs, the sheet on the screen first, one request at a time (spec 14 § 7.2).
// Runs again after every answer of the server; what is kept is not asked for again, what the extract no longer names is erased. The photos come with ticket 14.4.
// Where the browser keeps nothing, or has no room, the files stay in memory while the page is open. The store (keep.js), the request (server.js) and the timers are given, so tests/live-page.test.js runs it whole.
//
// Contents:
// - packsOf(extract) — the sheets with their packs
// - loadLine(state) — what the line under the top says
// - createLoader({ key, keep, take, … }) → { state, run, first, get, stop }

export const TRIES = 3;
export const AGAIN_MS = 2000;      // between the tries of one file
export const BUSY_MS = 15000;      // the server said «too many requests»
export const DONE_MS = 4000;       // how long «all downloaded» stands

/** → [{ drawing, name, size }], name null — the job has not made it yet; drawing — its number in the extract */
export const packsOf = (extract) => extract.drawings.flatMap((d, drawing) => d.pages.map((p) => ({ drawing, name: p.pack || null, size: p.size || 0 })));

/** → null — no line; { id: 'drawings', done, total, part: 0 … 1 }; { id: 'all' } */
export function loadLine({ phase, done, total, part }) {
  if (phase === 'loading') return { id: 'drawings', done, total, part };
  return phase === 'all' ? { id: 'all' } : null;
}

/**
 * good(bytes) — whether a file is whole; offline() → whether the page itself will open without a network (the service worker); onFile(name) — a file is here; onChange() — the state changed.
 * state: { phase: 'idle' | 'loading' | 'all', done, total — drawings, part — of their bytes }
 */
export function createLoader({ key, keep, take, good = () => true, offline = async () => true, onFile = () => {}, onChange = () => {}, timers = { set: (f, ms) => setTimeout(f, ms), clear: (t) => clearTimeout(t) } }) {
  let state = { phase: 'idle', done: 0, total: 0, part: 0 }; let stopped = false; let working = false; let first = '';
  let sheets = []; let here = new Set(); let tries = new Map(); const memory = new Map();   // memory — the files the phone did not keep
  const abort = new AbortController(); let allTimer = null;
  const set = (next) => { state = { ...state, ...next }; onChange(); };
  const pause = (ms) => new Promise((done) => { timers.set(done, ms); });

  function count(extra = 0) {
    const drawings = new Map(); let got = 0; let all = 0;
    sheets.filter((s) => s.name).forEach((s) => { const ok = here.has(s.name); drawings.set(s.drawing, drawings.get(s.drawing) !== false && ok); all += s.size || 1; if (ok) got += s.size || 1; });
    return { done: [...drawings.values()].filter(Boolean).length, total: drawings.size, part: all ? Math.min(1, (got + extra) / all) : 0 };
  }
  const next = () => {
    const left = sheets.filter((s) => s.name && !here.has(s.name) && (tries.get(s.name) || 0) < TRIES);
    return left.find((s) => s.name === first) || left[0];
  };

  async function fetchOne({ name, size }) {
    let shown = 0;
    const a = await take(key, name, { signal: abort.signal, onPart: (n) => { if (!stopped && n - shown > 100000) { shown = n; set(count(Math.min(n, size || n))); } } });
    if (stopped) return;
    if (a.kind === 'dead') { stop(); return; }   // the session finds it out by itself and erases everything
    if (a.kind === 'busy') { await pause(BUSY_MS); return; }
    if (a.kind === 'file' && good(a.bytes)) {
      if (!sheets.some((s) => s.name === name)) return;   // a new extract came meanwhile, without this file
      if (!(await keep.putFile(key, name, a.bytes))) memory.set(name, a.bytes);
      if (stopped) return;
      here.add(name); set(count()); onFile(name); return;
    }
    const n = a.kind === 'missing' ? TRIES : (tries.get(name) || 0) + 1; tries.set(name, n);   // a file that is not there will not come in two seconds
    if (n < TRIES) await pause(AGAIN_MS);
  }

  async function work() {
    working = true; let loaded = false;
    for (let s = next(); s && !stopped; s = next()) { loaded = true; if (state.phase !== 'loading') { timers.clear(allTimer); set({ phase: 'loading', ...count() }); } await fetchOne(s); }
    working = false; if (stopped || !loaded) return;
    const whole = sheets.every((s) => s.name && here.has(s.name)) && !memory.size;
    if (whole && await offline()) {
      if (stopped || working) return;
      set({ phase: 'all', ...count() }); allTimer = timers.set(() => { if (!stopped && state.phase === 'all') set({ phase: 'idle' }); }, DONE_MS);
    } else if (!stopped && !working) set({ phase: 'idle', ...count() });
  }

  function stop() { stopped = true; abort.abort(); memory.clear(); }
  return {
    get state() { return state; },
    get stopped() { return stopped; },
    /** The extract the server has just confirmed */
    async run(extract) {
      const wanted = packsOf(extract); const names = new Set(wanted.map((s) => s.name).filter(Boolean)); const kept = await keep.names(key); if (stopped) return;
      sheets = wanted; tries = new Map(); [...memory.keys()].forEach((n) => { if (!names.has(n)) memory.delete(n); });
      here = new Set([...kept, ...memory.keys()].filter((n) => names.has(n)));
      const old = kept.filter((n) => !names.has(n)); if (old.length) await keep.dropFiles(key, old);
      if (!stopped && !working) await work();
    },
    /** The pack of the sheet on the screen: it goes before the others */
    first(name) { first = name || ''; },
    /** The bytes of a file that is here, else null */
    get: async (name) => memory.get(name) || keep.file(key, name),
    stop,
  };
}
