// The file store of the test mode `?mem=1`: photos live in memory and are «sent» at once; with `&memFiles=wait` they stay waiting, so «⬆ N» and the marks on the photos can be looked at.
// The same methods as src/app/pb/files.js, which the GitHub Pages build does not contain. Browser checks set another state with `window.__pzTest.getRepo().files.setState(key, 'refused')`, and take the originals away with `.forgetOriginals()`.
import { newId } from './repo.js';

export function createMemFiles({ wait = false } = {}) {
  const files = new Map(); const listeners = new Set(); const changed = () => listeners.forEach((fn) => fn());
  return {
    async add(pid, { full, small, original = null }) { const key = `ph_${newId(16)}`; files.set(key, { full, small, original, state: wait ? 'wait' : 'here' }); changed(); return key; },
    async original(key) { return files.get(key)?.original || null; },
    forgetOriginals() { files.forEach((f) => { f.original = null; }); },
    async get(key, { small = false } = {}) { const f = files.get(key); return f && !['absent', 'offline'].includes(f.state) ? f[small ? 'small' : 'full'] : null; },
    state: (key) => files.get(key)?.state || 'absent',
    setState(key, state) { files.get(key).state = state; changed(); },
    waiting: () => [...files.values()].filter((f) => f.state === 'wait').length,
    async drop(key) { files.delete(key); changed(); },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    kick() {}, start() {},
  };
}
