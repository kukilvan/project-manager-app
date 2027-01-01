// A large file sent to Google Drive in parts: the resumable upload of the Drive API into a file that is already there, going on after a cut from the byte Google has (spec 13 § 10).
// Drive's guide «Upload file data»: PATCH …/upload/…?uploadType=resumable opens a session (its address in Location), PUT sends parts of a multiple of 256 KB with Content-Range;
// 308 means «go on», its Range header names the bytes that have arrived; after a 5xx or a cut an empty PUT «bytes */<size>» asks for them; another 4xx means the session is over and a new
// one starts from the beginning. One part is in memory at a time. Used by scripts/photo-copy.mjs; makes no sign-in itself, the caller gives the access token. Checked by tests/photocopy.test.js on a fake Drive.
import fs from 'node:fs';
import { retrying, DRIVE_RETRY_WAITS } from './drive-backup-lib.mjs';

export const PART = 8 * 1024 * 1024;
const PART_TIME = 5 * 60e3;   // a part that takes longer counts as cut
const SESSIONS = 3;           // the upload starts anew at most twice
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// An error of Google's with its answer's status, or `network`; `code` is what photoCopy.error keeps (src/domain/photocopy.js)
export function driveError(step, { status, text = '', cause }) {
  const e = new Error(status ? `${step}: HTTP ${status} ${text}`.trim() : `${step}: нет связи с Google, ${cause?.cause?.code || cause?.message || cause}`);
  e.code = status ? `http ${status}` : 'network'; e.status = status;
  return e;
}
const textOf = async (r) => { try { return (await r.text()).slice(0, 300); } catch { return ''; } };
// Google failed on its side or asks to slow down: the same request may pass a moment later
export const passing = (status, text) => status >= 500 || status === 429 || (status === 403 && /rateLimitExceeded/i.test(text));

/**
 * Replaces the contents of the Drive file `id` with the file at `path`. token — () → an access token; part — bytes sent at once; waits — the pauses after failures in a row: when they are used up, the error stays.
 * A part that arrives starts the count anew. onNote(text) hears every repeat. → the size Google reports; another size than the file's is an error.
 */
export async function uploadResumable({ token, id, path, type = 'application/zip', fetch: plain = fetch, part = PART, waits = DRIVE_RETRY_WAITS, onNote = () => {} }) {
  const total = fs.statSync(path).size; const fd = fs.openSync(path, 'r');
  const auth = async () => ({ Authorization: `Bearer ${await token()}` });
  const open = async () => {
    let r;
    try {
      r = await retrying(plain, waits, (what) => onNote(`начало загрузки: ${what}, повтор`))(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=resumable&fields=id,size`, {
        method: 'PATCH', headers: { ...await auth(), 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': type, 'X-Upload-Content-Length': String(total) }, body: '{}' });
    } catch (e) { throw driveError('начало загрузки', { cause: e }); }
    if (!r.ok) throw driveError('начало загрузки', { status: r.status, text: await textOf(r) });
    const address = r.headers.get('location'); if (!address) throw new Error('начало загрузки: Google не дал адрес');
    return address;
  };
  // redirect: 308 is Google's «go on» here, not a redirect to follow
  const put = async (address, range, body) => plain(address, { method: 'PUT', redirect: 'manual', headers: { ...await auth(), 'Content-Range': range }, body, signal: AbortSignal.timeout(PART_TIME) });
  const arrived = (r) => { const m = /bytes=0-(\d+)/.exec(r.headers.get('range') || ''); return m ? Number(m[1]) + 1 : 0; };
  try {
    for (let session = 1; ; session++) {
      const address = await open(); let at = 0; let failed = 0; let ask = false; let over = null;
      while (!over) {
        let r; let error;
        try {
          if (ask) r = await put(address, `bytes */${total}`, Buffer.alloc(0));
          else {
            const size = Math.min(part, total - at); const body = Buffer.alloc(size);
            for (let n = 0; n < size;) { const got = fs.readSync(fd, body, n, size - n, at + n); if (!got) throw Object.assign(new Error('файл архива стал короче'), { local: true }); n += got; }
            r = await put(address, `bytes ${at}-${at + size - 1}/${total}`, body);
          }
        } catch (e) { if (e.local) throw e; error = driveError('загрузка', { cause: e }); }
        if (r && (r.status === 200 || r.status === 201)) {
          // the answer itself may be cut: then the session is asked again and says the same
          let json = null; try { json = await r.json(); } catch (e) { error = driveError('загрузка', { cause: e }); }
          if (json) {
            if (json.size !== undefined && Number(json.size) !== total) throw new Error(`загрузка: на Диске ${json.size} байт вместо ${total}`);
            return total;
          }
        } else if (r && r.status === 308) {
          const now = arrived(r); await textOf(r);
          // after a question the bytes Google names are right, even fewer; a part that brought nothing new is a failure, or the loop would never end
          if (now > at || ask) { if (now > at) failed = 0; at = now; ask = false; if (at < total) continue; }
          error = new Error('загрузка: Google не принимает следующую часть'); error.code = 'http 308';
        } else if (r) {
          const text = await textOf(r); error = driveError('загрузка', { status: r.status, text });
          if (!passing(r.status, text)) { over = error; continue; }
        }
        if (failed >= waits.length) throw error;
        onNote(`${error.message.slice(0, 120)}; принято ${Math.round(at / 1048576)} из ${Math.round(total / 1048576)} МБ, повтор`);
        await sleep(waits[failed]); failed += 1; ask = true;
      }
      if (session >= SESSIONS) throw over;
      onNote(`${over.message.slice(0, 120)}; начинаю загрузку заново`);
    }
  } finally { fs.closeSync(fd); }
}
