// What the live page asks the server and how an answer is understood: the extract and the files it names, with the key of the link in a header (spec 14 § 4.1, § 6.2, ADR 0036).
// Only an answer that is surely ours may say that a link is dead: a page of Cloudflare, an older server or a hotel's Wi-Fi counts as «no connection», and nothing is erased because of it.
//
// Contents:
// - KNOWN_V — the format of the extract this build can read (LIVE_V of src/domain/liveextract.js)
// - keyOf(hash) — the key of an address
// - answerOf(response, text) — { kind: 'data' | 'same' | 'unknown' | 'dead' | 'notReady' | 'offline', … }
// - createAsk({ fetchFn }) → ask(key, { have, open })
// - createTake({ fetchFn }) → take(key, name, { small, onPart, signal }) — one file

export const KNOWN_V = 1;
export const ASK_TIMEOUT_MS = 30000;

/** «#<key>» or «#<key>.me» → { key, own }; what a chat may have glued to the end is left out. No key at all — null; something that cannot be one — { key: '' } */
export function keyOf(hash) {
  const text = String(hash || '').replace(/^#/, '');
  if (!text) return null;
  const m = /^([A-Za-z0-9]{22})(\.me(?![A-Za-z0-9]))?(?![A-Za-z0-9])/.exec(text);
  return m ? { key: m[1], own: !!m[2] } : { key: '', own: false };
}

const json = (text) => { try { return JSON.parse(text); } catch { return null; } };

/** response — { status, headers }; date — the server's clock, so that an old page is not taken for a fresh one on a phone whose clock is wrong */
export function answerOf({ status, headers }, text = '') {
  const tag = headers.get('X-Live-Tag') || ''; const at = Number(headers.get('X-Live-At')) || 0; const date = Date.parse(headers.get('Date') || '') || 0;
  if (status === 204 && tag) return { kind: 'same', tag, at, date };
  const body = status === 200 || status === 404 || status === 503 ? json(text) : null;
  if (status === 200 && tag && Number.isInteger(body?.v)) return body.v === KNOWN_V ? { kind: 'data', extract: body, tag, at, date } : { kind: 'unknown', v: body.v };
  if (status === 404 && body?.code === 'no_page') return { kind: 'dead' };
  if (status === 503 && body?.code === 'not_ready') return { kind: 'notReady' };
  return { kind: 'offline' };
}

/** have — the fingerprint of what the page shows; open — the page has just been opened by a visitor. Never throws */
export const createAsk = ({ fetchFn = (...a) => fetch(...a), timeoutMs = ASK_TIMEOUT_MS } = {}) => async (key, { have = '', open = false } = {}) => {
  const stop = new AbortController(); const timer = setTimeout(() => stop.abort(), timeoutMs);
  try {
    const headers = { 'X-Live-Key': key, ...(have ? { 'X-Live-Have': have } : {}), ...(open ? { 'X-Live-Open': '1' } : {}) };
    const r = await fetchFn('/api/pm/live', { headers, cache: 'no-store', signal: stop.signal });
    return answerOf(r, r.status === 204 ? '' : await r.text());
  } catch { return { kind: 'offline' }; } finally { clearTimeout(timer); }
};

export const QUIET_MS = 30000;   // a file of several MB may come slowly for minutes, but not stand still

/** → take(key, name, { small — the small picture of a photo, onPart(bytes), signal }) → { kind: 'file', bytes } | 'busy' — too many requests | 'missing' — no such file (yet) | 'dead' | 'offline'. Never throws */
export const createTake = ({ fetchFn = (...a) => fetch(...a), quietMs = QUIET_MS } = {}) => async (key, name, { small = false, onPart = () => {}, signal } = {}) => {
  const stop = new AbortController(); let timer = 0;
  const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), quietMs); };
  const give = () => stop.abort(); signal?.addEventListener('abort', give); alive();
  try {
    const r = await fetchFn(`/api/pm/live/file/${encodeURIComponent(name)}${small ? '?small=1' : ''}`, { headers: { 'X-Live-Key': key }, cache: 'no-store', signal: stop.signal });
    if (r.status === 429) return { kind: 'busy' };
    if (r.status === 404) { const code = json(await r.text())?.code; return { kind: code === 'no_page' ? 'dead' : code === 'no_file' ? 'missing' : 'offline' }; }
    if (r.status !== 200) return { kind: 'offline' };
    if (!r.body?.getReader) return { kind: 'file', bytes: await r.arrayBuffer() };
    const reader = r.body.getReader(); const parts = []; let size = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; alive(); parts.push(value); size += value.length; onPart(size); }
    const all = new Uint8Array(size); let at = 0; parts.forEach((p) => { all.set(p, at); at += p.length; });
    return { kind: 'file', bytes: all.buffer };
  } catch { return { kind: 'offline' }; } finally { clearTimeout(timer); signal?.removeEventListener('abort', give); }
};
