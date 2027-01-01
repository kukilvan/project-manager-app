// The phone's side of the file store on the NAS copy: photos kept in IndexedDB `pm-files`, sent one by one after the write queue, fetched from the server when not here (spec 13 § 7.3, ADR 0030).
// A database of its own beside `pm-pb`: an older build could not open that one after its version went up. Two stores: `rows` (what is known of a file, read into memory at the start) and `pics` (the pictures, read one at a time).
// A third database, `pm-originals`, holds the untouched shots of this phone for «💾 В галерею» (7 days, 500 MB, never sent: they hold the place and the camera data). Apart, so that `pm-files` keeps its version and an older build still opens it after a rollback.
// Rules are pure in src/domain/filestore.js; the server side is pb/pb_hooks/pm/files.js. Created by src/app/pbstart.js, reached by the screens as `repo.files`; src/app/memfiles.js is its stand-in for `?mem=1`.
import { fileAnswer, overRoom, oldOriginals, ROOM, ORIGINALS, FILE_TIMEOUT_MS } from '../../domain/filestore.js';
import { backoffDelay, BACKOFF_MS, SEND_DELAY_MS } from '../../domain/pbqueue.js';
import { newId } from '../repo.js';
import { info, warn, error } from '../../log.js';

const DB_NAME = 'pm-files';
const ORIGINALS_DB = 'pm-originals';
const TOUCH_MS = 10 * 60000;   // «looked at» is written no more often than this
const GET_TIMEOUT_MS = 30000;
const JPEG = 'image/jpeg';

// ---------- where the files lie ----------
// write([[store, key, value | undefined]]) — all or nothing, resolves when it is really on the disk
function idbDisk(db) {
  const ask = (store, fn) => new Promise((res, rej) => { const r = fn(db.transaction(store, 'readonly').objectStore(store)); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return {
    rows: () => ask('rows', (s) => s.getAll()),
    row: (key) => ask('rows', (s) => s.get(key)),
    pic: (id) => ask('pics', (s) => s.get(id)),
    write: (list) => new Promise((res, rej) => {
      const tx = db.transaction(['rows', 'pics'], 'readwrite');
      tx.oncomplete = () => res(); tx.onabort = () => rej(tx.error || new Error('aborted'));
      try { list.forEach(([s, k, v]) => { const st = tx.objectStore(s); if (v === undefined) st.delete(k); else st.put(v, k); }); } catch (e) { rej(e); try { tx.abort(); } catch { /* over already */ } }
    }),
  };
}
function memoryDisk() {
  const m = { rows: new Map(), pics: new Map() };
  return { rows: async () => [...m.rows.values()], row: async (k) => m.rows.get(k), pic: async (k) => m.pics.get(k), write: async (list) => list.forEach(([s, k, v]) => (v === undefined ? m[s].delete(k) : m[s].set(k, v))) };
}
const openDb = (idb, name) => new Promise((res, rej) => {
  const r = idb.open(name, 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('rows'); r.result.createObjectStore('pics'); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});

/**
 * opts: { uid(), token(), queueEmpty() — nothing of this person waits in the write queue, isExpired(), onExpired(), and for the tests idb, fetchFn, online(), now(), timers, limits, originalLimits }.
 * → { add, get, original, state, waiting, drop, onChange, kick, start }
 */
export async function openFiles(opts) {
  const {
    uid, token = () => '', queueEmpty = () => true, isExpired = () => false, onExpired = () => {}, idb = globalThis.indexedDB, fetchFn = (...a) => globalThis.fetch(...a),
    online = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false), now = () => Date.now(), limits = ROOM, originalLimits = ORIGINALS,
    timers = { setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (t) => clearTimeout(t) },
  } = opts;
  let disk = memoryDisk(); const index = new Map();   // key → row
  if (idb) {
    try { disk = idbDisk(await openDb(idb, DB_NAME)); (await disk.rows()).forEach((r) => index.set(r.key, r)); } catch (e) { index.clear(); disk = memoryDisk(); warn(`Файлы: IndexedDB не открылась (${e?.message || e}), фото только в памяти`); }
  }
  let shots = null;   // the disk of the originals: rows { key, bytes, type, at }, pics — the bytes. Without it no original is kept: half a gigabyte is not held in memory
  if (idb) { try { shots = idbDisk(await openDb(idb, ORIGINALS_DB)); } catch (e) { warn(`Файлы: база оригиналов не открылась (${e?.message || e})`); } }
  const missing = new Map();   // key → 'absent' | 'offline': why the last look for it found nothing
  const listeners = new Set();
  const changed = () => listeners.forEach((fn) => { try { fn(); } catch (e) { error('Файлы: подписчик', e); } });
  const waitingRows = (who = uid()) => [...index.values()].filter((r) => r.state === 'wait' && r.uid === who);
  info(`Файлы: на телефоне ${index.size}, ждут отправки ${waitingRows().length}`);

  // ---------- room ----------
  async function remove(list) {
    if (!list.length) return;
    const touched = new Map();
    list.forEach(({ key, part }) => touched.set(key, { ...(touched.get(key) || index.get(key)), [part]: 0 }));
    touched.forEach((r, key) => { if (r.full || r.small) index.set(key, r); else index.delete(key); });
    await disk.write([...list.map(({ key, part }) => ['pics', `${key}|${part}`, undefined]), ...[...touched.keys()].map((key) => ['rows', key, index.get(key)])]);
  }
  const trim = () => remove(overRoom([...index.values()], limits)).catch((e) => warn(`Файлы: место не освобождено (${e?.message || e})`));

  // ---------- the originals ----------
  // their rows are read each time: they are few and small, and another window of the app writes them too
  const forget = (keys) => (shots && keys.length ? shots.write(keys.flatMap((k) => [['rows', k, undefined], ['pics', k, undefined]])) : Promise.resolve());
  const sweep = async () => { if (shots) await forget(oldOriginals(await shots.rows(), now(), originalLimits)); };
  const sweepQuietly = () => sweep().catch((e) => warn(`Файлы: старые оригиналы не убраны (${e?.message || e})`));
  async function keepOriginal(key, blob) {
    if (!shots || !blob || blob.size > originalLimits.bytes) return;
    try {
      const buf = await blob.arrayBuffer(); const row = { key, bytes: buf.byteLength, type: blob.type || JPEG, at: now() };
      await forget(oldOriginals([...await shots.rows(), row], now(), originalLimits));
      await shots.write([['pics', key, buf], ['rows', key, row]]);
    } catch (e) { warn(`Файлы: оригинал не сохранён (${e?.name || ''} ${e?.message || e})`); }   // the photo is kept without it
  }

  // ---------- sending ----------
  let busy = false; let again = false; let timer = null; let due = Infinity; let failures = 0;
  const tries = new Map();   // a file that did not go lets the others go first
  function kick(delay = 0) {
    const at = now() + delay;
    if (timer && at >= due) return;
    if (timer) timers.clearTimeout(timer);
    due = at; timer = timers.setTimeout(() => { timer = null; due = Infinity; run(); }, delay);
  }
  async function request(url, init, ms) {
    const ctl = new AbortController(); const t = timers.setTimeout(() => ctl.abort(), ms);
    try { return await init(ctl.signal, url); } catch { return { network: true }; } finally { timers.clearTimeout(t); }
  }
  const head = () => (token() ? { Authorization: token() } : {});
  const post = (row, full, small) => request('/api/pm/file', async (signal, url) => {
    const body = new FormData(); body.set('key', row.key); body.set('pid', row.pid);
    body.set('full', new Blob([full], { type: JPEG }), 'full.jpg'); body.set('small', new Blob([small], { type: JPEG }), 'small.jpg');
    const r = await fetchFn(url, { method: 'POST', headers: head(), body, signal });
    return { status: r.status, body: await r.json().catch(() => null) };
  }, FILE_TIMEOUT_MS);
  async function settle(key, state) {
    const row = { ...index.get(key), state }; index.set(key, row); tries.delete(key);
    await disk.write([['rows', key, row]]).catch((e) => warn(`Файлы: состояние не записано (${e?.message || e})`));   // sent again after a restart, harmlessly
  }
  async function run() {
    if (busy) { again = true; return; }
    if (isExpired() || !online() || !queueEmpty()) return;
    const row = waitingRows().sort((a, b) => (tries.get(a.key) || 0) - (tries.get(b.key) || 0) || a.at - b.at)[0];
    if (!row) return;
    busy = true; let wait = null;
    try {
      const [full, small] = await Promise.all(['full', 'small'].map((part) => disk.pic(`${row.key}|${part}`)));
      if (!full || !small) {   // another window of the app has sent it and made room, or the phone lost it
        const fresh = await disk.row(row.key);
        if (fresh && fresh.state !== 'wait') index.set(row.key, fresh); else { warn('Файлы: фото потеряно на телефоне'); await settle(row.key, 'refused'); }
        wait = 0;
      } else {
        const res = await post(row, full, small); const { kind, code } = fileAnswer(res);
        if (kind === 'here') { failures = 0; await settle(row.key, 'here'); info(`Файлы: фото отправлено, осталось ${waitingRows().length}`); wait = 0; trim(); }
        if (kind === 'refused') { failures = 0; await settle(row.key, 'refused'); warn(`Файлы: сервер не принял фото (${code}${res.body?.message ? `: ${res.body.message}` : ''})`); wait = 0; }
        if (kind === 'expired') { warn('Файлы: вход истёк (401), отправка ждёт входа'); onExpired(); }
        if (kind === 'server-older') { warn('Файлы: сервер ещё не принимает фото, отправка ждёт'); wait = BACKOFF_MS[BACKOFF_MS.length - 1]; }
        if (kind === 'retry') { failures++; tries.set(row.key, (tries.get(row.key) || 0) + 1); wait = backoffDelay(failures); info(`Файлы: нет ответа (${code}), повтор через ${wait / 1000} с`); }
      }
    } catch (e) { failures++; wait = backoffDelay(failures); warn(`Файлы: отправка не удалась (${e?.message || e})`); }
    busy = false; changed();
    if (wait !== null) kick(wait);
    if (again) { again = false; kick(0); }
  }

  // ---------- reading ----------
  const loading = new Map();   // picture id → its promise: a list and a card may ask for the same one
  async function download(key, part) {
    if (!online()) { missing.set(key, 'offline'); return null; }
    const res = await request(`/api/pm/file/${encodeURIComponent(key)}${part === 'small' ? '?small=1' : ''}`, async (signal, url) => {
      const r = await fetchFn(url, { headers: head(), signal, cache: 'no-store' });   // kept here, not once more by the browser
      return r.status === 200 && String(r.headers.get('content-type')).startsWith(JPEG) ? { status: 200, buf: await r.arrayBuffer() } : { status: r.status, body: await r.json().catch(() => null) };
    }, GET_TIMEOUT_MS);
    if (!res.buf) {
      if (res.status === 401) onExpired();
      missing.set(key, res.status === 404 ? 'absent' : 'offline'); return null;
    }
    missing.delete(key);
    // both pictures of a photo may come at once: the row is changed before the disk is waited for
    const row = { key, pid: '', uid: uid(), state: 'here', full: 0, small: 0, at: now(), ...index.get(key), [part]: res.buf.byteLength, used: now() };
    index.set(key, row);
    try { await disk.write([['pics', `${key}|${part}`, res.buf], ['rows', key, row]]); trim(); } catch { index.set(key, { ...index.get(key), [part]: 0 }); /* no room: it is shown all the same */ }
    return new Blob([res.buf], { type: JPEG });
  }
  async function look(key, part) {
    const row = index.get(key);
    if (row?.[part]) {
      const buf = await disk.pic(`${key}|${part}`).catch(() => null);
      if (buf) {
        if (now() - (row.used || 0) > TOUCH_MS) { const r = { ...index.get(key), used: now() }; index.set(key, r); disk.write([['rows', key, r]]).catch(() => {}); }
        return new Blob([buf], { type: JPEG });
      }
    }
    return download(key, part);
  }

  return {
    /** Keeps a photo on the phone and sends it when it can → its key. Rejects when the phone has no room; full, small — JPEG blobs, original — the chosen file, kept if there is room */
    async add(pid, { full, small, original }) {
      const key = `ph_${newId(16)}`; const [f, s] = await Promise.all([full.arrayBuffer(), small.arrayBuffer()]);
      const row = { key, pid, uid: uid(), state: 'wait', full: f.byteLength, small: s.byteLength, at: now(), used: now() };
      const put = () => disk.write([['pics', `${key}|full`, f], ['pics', `${key}|small`, s], ['rows', key, row]]);
      try { await put(); } catch (e) {
        warn(`Файлы: фото не записано (${e?.name || e}), освобождаю место`);
        await remove(overRoom([...index.values()], { full: 0, small: Infinity }));   // the large pictures the server has
        try { await put(); } catch {
          if (shots) await forget((await shots.rows()).map((r) => r.key));   // a photo that waits comes before any original
          await put();
        }
      }
      index.set(key, row); await keepOriginal(key, original); changed(); kick(SEND_DELAY_MS); trim();
      return key;
    },
    /** A picture (a Blob), or null: state(key) then says why */
    get(key, { small = false } = {}) {
      const part = small ? 'small' : 'full'; const id = `${key}|${part}`;
      if (!loading.has(id)) loading.set(id, look(key, part).finally(() => loading.delete(id)));
      return loading.get(id);
    },
    /** The untouched shot as a Blob, or null: added on another phone, over 7 days ago, or there was no room */
    async original(key) {
      if (!shots) return null;
      const row = await shots.row(key).catch(() => null); if (!row) return null;
      if (now() - row.at > originalLimits.ms) { await sweepQuietly(); return null; }
      const buf = await shots.pic(key).catch(() => null);
      return buf ? new Blob([buf], { type: row.type }) : null;
    },
    /** 'wait' — not on the server yet, 'refused', 'absent' — the server does not have it, 'offline', 'here', '' — not looked for yet */
    state(key) { const s = index.get(key)?.state; return s === 'wait' || s === 'refused' ? s : missing.get(key) || s || ''; },
    waiting: (who) => waitingRows(who).length,
    /** A refused photo the person has deleted: it is nowhere else, so nothing is left to keep */
    async drop(key) { if (index.get(key)?.state === 'refused') { await remove(['full', 'small'].map((part) => ({ key, part }))); await forget([key]); changed(); } },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    kick,
    start(win = globalThis.window, doc = globalThis.document) {
      win?.addEventListener?.('online', () => { missing.clear(); changed(); kick(0); });
      doc?.addEventListener?.('visibilitychange', () => { if (doc.visibilityState === 'visible') { sweepQuietly(); kick(0); } });
      sweepQuietly(); kick(0);
    },
  };
}
