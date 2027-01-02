// What the live page keeps on the phone: IndexedDB `pm-live` with the links that were opened and what they showed, and the settings of the page (spec 14 § 7.1).
// Nothing else is used: the page stands on the app's address, where a sign-in is kept, so it never touches the browser's other storage (coding standard 19).
// A browser that refuses a store (a private window) gets one that keeps nothing: the page works, and asks the server every time.
// Stores: `links` — by key { key, extract, tag, at, opened }; `meta` — by name: `lang`, `own` (this is a device of the owner, whose openings are not reported).

const DB = 'pm-live';
const VERSION = 1;
const STORES = ['links', 'meta'];
const OPEN_MS = 4000;   // Safari may leave the first question to IndexedDB without an answer

const NOTHING = { kept: false, links: async () => [], link: async () => null, putLink: async () => false, dropLink: async () => false, get: async () => undefined, put: async () => false };

function openDb(idb, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    const r = idb.open(DB, VERSION);
    r.onupgradeneeded = () => STORES.filter((s) => !r.result.objectStoreNames.contains(s)).forEach((s) => r.result.createObjectStore(s));
    r.onsuccess = () => {
      clearTimeout(timer);
      r.result.onversionchange = () => r.result.close();   // a later build in another tab may change the stores
      resolve(r.result);
    };
    r.onerror = () => { clearTimeout(timer); reject(r.error); };
  });
}

/** → { kept, links(), link(key), putLink(row), dropLink(key), get(name), put(name, value) }; no call of it ever throws, a write answers whether it was kept */
export async function openKeep({ idb, openMs = OPEN_MS } = {}) {
  let db;
  try { db = await openDb(idb === undefined ? globalThis.indexedDB : idb, openMs); } catch { return NOTHING; }
  const run = (store, mode, fn, or) => new Promise((resolve) => {
    try {
      const tx = db.transaction(store, mode); const r = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(mode === 'readonly' ? r.result ?? or : true);
      tx.onabort = tx.onerror = () => resolve(or);
    } catch { resolve(or); }
  });
  return {
    kept: true,
    links: () => run('links', 'readonly', (s) => s.getAll(), []),
    link: (key) => run('links', 'readonly', (s) => s.get(key), null),
    putLink: (row) => run('links', 'readwrite', (s) => s.put(row, row.key), false),
    dropLink: (key) => run('links', 'readwrite', (s) => s.delete(key), false),
    get: (name) => run('meta', 'readonly', (s) => s.get(name), undefined),
    put: (name, value) => run('meta', 'readwrite', (s) => s.put(value, name), false),
  };
}
