// The night copy of photos on the owner's Google Drive (spec 13 § 10, ADR 0027): one archive per month, made and sent only when the month's photos changed, and `photoCopy` in every project with photos.
// Step of the job `backup` (scripts/nas-jobs.mjs) after the zip of the data. An archive «Фото 2027-01.zip» holds `<project id>/<key>.jpg`, full pictures only, the month by the file's `created` (UTC).
// The app makes the empty files (src/app/photocopy.js); what is inside is known by the fingerprint and the size in the file's description, written after the contents, so a stopped night is
// repeated, never skipped. One photo and one part of the upload are in memory at a time; the archive lies in PM_STATE while it is sent. A month without photos on the server is left alone:
// after a disaster its archive may be the only copy. Nothing on the Drive is ever deleted. Rules: src/domain/photocopy.js.
//
// Contents:
// - fingerprint(files) — of a month's keys
// - openPhotoDrive({ token }) — find(names), send(file, path, description)
// - runPhotoCopy(source, { dir, openDrive, now, log }) — the whole step; throws when an archive could not be renewed, after all the others and the projects' states
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { zipFile } from './zip-lib.mjs';
import { retrying, DRIVE_RETRY_WAITS } from './drive-backup-lib.mjs';
import { uploadResumable, driveError } from './drive-resumable.mjs';
import { isDeleted } from './server-backup-lib.mjs';
import { monthOf, archiveName, copyState, COPY_ERRORS } from '../src/domain/photocopy.js';

const entry = (f) => `${f.pid}/${f.key}.jpg`;
const byEntry = (a, b) => (entry(a) < entry(b) ? -1 : 1);
export const fingerprint = (files) => crypto.createHash('sha256').update(files.map(entry).sort().join('\n')).digest('hex').slice(0, 32);
const MARK = /Отпечаток: ([0-9a-f]{32}), байт: (\d+)/;
const describe = (month, n, mark, size, now) => `Фото за ${month}: ${n}. Копия ${now.toISOString().slice(0, 16).replace('T', ' ')} UTC. Внутри — папка проекта и файлы фото. Как вернуть — ВОССТАНОВЛЕНИЕ.md, § 6. Отпечаток: ${mark}, байт: ${size}`;
// the keys a Drive file says it holds, believed only while the file has the size it had then
const inside = (file) => { const m = MARK.exec(file.description || ''); return m && Number(file.size) === Number(m[2]) ? m[1] : ''; };
const codeOf = (e) => (/^(http \d+|network)$/.test(e.code) ? e.code : COPY_ERRORS.other);
const mb = (n) => `${(n / 1048576).toFixed(1).replace('.', ',')} МБ`;

const API = 'https://www.googleapis.com/drive/v3/files';
const NAMES = 20;   // file names in one search

// Google Drive as this step needs it. token: () → an access token of the service account
export function openPhotoDrive({ token, fetch: plain = fetch, waits = DRIVE_RETRY_WAITS, part, onNote = () => {} }) {
  const call = async (what, url, options = {}) => {
    let r;
    try { r = await retrying(plain, waits, (why) => onNote(`${what}: ${why}, повтор`))(url, { ...options, headers: { Authorization: `Bearer ${await token()}`, ...options.headers } }); } catch (e) { throw driveError(what, { cause: e }); }
    if (!r.ok) throw driveError(what, { status: r.status, text: (await r.text()).slice(0, 300) });
    return r.json();
  };
  return {
    /** → Map(name → [{ id, name, size, description }], the lately changed first) of the files this account sees */
    async find(names) {
      const out = new Map(names.map((n) => [n, []]));
      for (let i = 0; i < names.length; i += NAMES) {
        const q = `(${names.slice(i, i + NAMES).map((n) => `name = '${n}'`).join(' or ')}) and trashed = false`;
        const r = await call('поиск файлов', `${API}?q=${encodeURIComponent(q)}&fields=${encodeURIComponent('files(id,name,size,description)')}&orderBy=${encodeURIComponent('modifiedTime desc')}&pageSize=1000`);
        (r.files || []).forEach((f) => out.get(f.name)?.push(f));
      }
      return out;
    },
    /** Replaces the contents, then the description; a description that did not pass is a note: the archive goes again next night */
    async send(file, from, description) {
      await uploadResumable({ token, id: file.id, path: from, fetch: plain, waits, onNote, ...(part ? { part } : {}) });
      try {
        await call('описание файла', `${API}/${file.id}?fields=id`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ description }) });
      } catch (e) { onNote(`${e.message.slice(0, 120)}: следующей ночью архив отправится ещё раз`); }
    },
  };
}

// The archive of one month written to `file`. → { has: Set of keys in it, kept: its files, size }; a photo without a file on the server is left out
async function pack(source, files, file) {
  const out = zipFile(file); const kept = [];
  try {
    for (const f of [...files].sort(byEntry)) {
      const bytes = await source.photoFile(f.key);
      if (bytes?.length) { out.add(entry(f), bytes); kept.push(f); }
    }
    return { has: new Set(kept.map((f) => f.key)), kept, size: out.finish() };
  } finally { out.close(); }
}

/**
 * dir — a folder of its own for the archive being sent, emptied before and after; openDrive — () → openPhotoDrive(…), a failure of it is the failure of every month.
 * A month without a file on the Drive is a warning, an archive that was not renewed an error, thrown at the end. → { months, sent, photos }
 */
export async function runPhotoCopy(source, { dir, openDrive, now = new Date(), log = console.log }) {
  const total = { months: 0, sent: 0, photos: 0 };
  if (!source.photoFiles) return total;
  const projects = []; const months = new Map();
  for (const id of await source.projectIds()) {
    const files = (await source.photoFiles(id)).map((f) => ({ ...f, pid: id })); const head = await source.head(id);
    projects.push({ id, files, head });
    // a deleted project's photos stay in the archives while the server has them
    files.forEach((f) => { const m = monthOf(f.created); months.set(m, [...(months.get(m) || []), f]); });
    total.photos += files.length;
  }
  const names = [...months.keys()].sort(); total.months = names.length;
  const results = new Map(); const failed = [];
  if (names.length) {
    fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    try {
      let drive; let found;
      try { drive = await openDrive(); found = await drive.find(names.map(archiveName)); } catch (e) { names.forEach((m) => results.set(m, { ok: false, error: codeOf(e) })); failed.push(e.message); }
      for (const month of found ? names : []) {
        const name = archiveName(month); const files = months.get(month); const all = found.get(name); const mark = fingerprint(files);
        if (!all.length) { results.set(month, { ok: false, noFile: true }); log(`::warning::Фото за ${month} (${files.length}): на Диске нет файла «${name}». Заведите файлы в приложении: «Ещё» → «Фото проекта»`); continue; }
        const same = all.find((f) => inside(f) === mark);
        if (same) { results.set(month, { ok: true, has: new Set(files.map((f) => f.key)) }); continue; }
        const at = path.join(dir, `${month}.zip`);
        try {
          const made = await pack(source, files, at); const lost = files.length - made.kept.length; const print = fingerprint(made.kept);
          if (lost) log(`::warning::Фото за ${month}: не прочитано файлов на сервере — ${lost}`);
          // with a lost file the month never equals its keys: what is on the Drive already is not sent again
          if (made.kept.length && !all.some((f) => inside(f) === print)) {
            await drive.send(all[0], at, describe(month, made.kept.length, print, made.size, now)); total.sent += 1;
            log(`::notice::Фото за ${month}: ${made.kept.length}, ${mb(made.size)} — отправлены на Google Диск`);
          }
          results.set(month, { ok: true, has: made.has });
        } catch (e) { results.set(month, { ok: false, error: codeOf(e) }); failed.push(`${month}: ${e.message}`); }
        fs.rmSync(at, { force: true });
      }
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
  for (const p of projects) {
    // a project whose last photo was erased says so once more; one that never had photos keeps silent
    if (!p.head || isDeleted(p.head) || !(p.files.length || p.head.photoCopy?.files || p.head.photoCopy?.missing)) continue;
    await source.setProject(p.id, { photoCopy: copyState(p.head.photoCopy, p.files, results, now.getTime()) });
  }
  log(`::notice::Фото на Диске: месяцев ${total.months}, отправлено архивов ${total.sent}, фото всего ${total.photos}`);
  if (failed.length) throw new Error(failed.length > 1 ? `${failed[0]} (и ещё ошибок: ${failed.length - 1})` : failed[0]);
  return total;
}
