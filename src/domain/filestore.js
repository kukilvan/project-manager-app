// Rules of the phone's file store on the NAS copy: what an answer to a sent file means, and which pictures and originals leave the phone when they are old or take too much room (spec 13 § 7.3).
// Pure; src/app/pb/files.js runs them. A row: { key, pid, uid, state: 'wait' | 'here' | 'refused', full, small, at, used } — full and small are bytes on this phone, 0 when the picture is not here.
export const ROOM = { full: 200 * 1024 * 1024, small: 60 * 1024 * 1024 };
export const ORIGINALS = { bytes: 500 * 1024 * 1024, ms: 7 * 86400000 };   // the untouched shots for «💾 В галерею» (idea 033)
export const FILE_TIMEOUT_MS = 120000;

/**
 * res: { status, body } or { network: true } → { kind, code }: 'here', 'refused' (for good), 'expired' (waits for a sign-in), 'server-older' (waits), 'retry'.
 * A 403 or 404 without our code does not come from the route: an older server, or something in between, so the photo is not given up.
 */
export function fileAnswer(res) {
  const s = res?.status; const code = res?.body && typeof res.body === 'object' && typeof res.body.code === 'string' ? res.body.code : '';
  if (!s || res.network) return { kind: 'retry', code: 'network' };
  if (s >= 200 && s < 300) return res.body?.ok ? { kind: 'here', code: '' } : { kind: 'retry', code: String(s) };   // a page of somebody else's network is not an answer
  if (s === 401) return { kind: 'expired', code: '401' };
  if (s === 404 && !code) return { kind: 'server-older', code: '404' };
  if (s === 413 || s === 422 || ((s === 403 || s === 404) && code)) return { kind: 'refused', code: code || String(s) };
  return { kind: 'retry', code: code || String(s) };
}

/** The originals to remove, as keys: those over 7 days old, then the oldest until the rest fits. rows: { key, bytes, at } */
export function oldOriginals(rows, now, limits = ORIGINALS) {
  let total = rows.reduce((n, r) => n + r.bytes, 0);
  return [...rows].sort((a, b) => a.at - b.at).filter((r) => (now - r.at > limits.ms || total > limits.bytes) && ((total -= r.bytes), true)).map((r) => r.key);
}

/** The pictures to remove so that the rest fits: [{ key, part }], those not looked at longest first; a photo that has not reached the server never goes */
export function overRoom(rows, limits = ROOM) {
  const old = rows.filter((r) => r.state === 'here').sort((a, b) => (a.used || 0) - (b.used || 0));
  return ['full', 'small'].flatMap((part) => {
    let over = rows.reduce((n, r) => n + (r[part] || 0), 0) - limits[part];
    return old.filter((r) => r[part] && over > 0 && ((over -= r[part]), true)).map((r) => ({ key: r.key, part }));
  });
}
