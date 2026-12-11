// The Drive copy of the server backup: which folder is the newest, its zip without a `zip` program, and the upload into the owner's Drive file.
// The upload replaces the contents of the file «Автокопия данных.zip» through the Drive API. The owner created the file and shared it with the service
// account for writing (the service account cannot create files in someone else's Drive: it has no storage of its own). A file still under an old name is
// renamed by the first upload into it, so nobody renames it by hand; nothing on the Drive is ever deleted here. Drive keeps earlier versions itself
// (about 30 days). Each request is repeated after a growing pause when Google fails on its side (5xx, 429) or the network does, as Google advises:
// one such answer no longer fails the whole backup (the NAS night of 2026-12-09). Used by server-drive-backup.mjs (GitHub Actions) and nas-jobs.mjs
// (the NAS, spec 4 § 5.1); it makes no sign-in itself: the caller gives the access token.
import fs from 'node:fs';
import path from 'node:path';
import { zip, filesOf } from './zip-lib.mjs';

// No period in the name: the NAS copies every night, the GitHub workflow every 2 days (spec 5 § 4)
export const DRIVE_FILE_NAME = 'Автокопия данных.zip';
// Names the file had before: found and renamed to the new one
export const OLD_DRIVE_FILE_NAMES = ['Автокопия данных (обновляется каждые 2 дня).zip'];

// The newest backup folder (2026-10-10_0830) in `root`, or undefined
export const newestBackup = (root) => fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && /^\d{4}-\d{2}-\d{2}_\d{4}$/.test(d.name)).map((d) => d.name).sort().at(-1);

// A zip of one backup folder, the folder itself inside (as `zip -r <folder>` makes it)
export const zipBackup = (root, folder) => zip(filesOf(path.join(root, folder), `${folder}/`));

// Pauses before the repeats of a request Google failed on its side: three repeats, about 1.5 minutes in all
export const DRIVE_RETRY_WAITS = [5e3, 20e3, 60e3];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// `get` with repeats: after each pause of `waits` the request goes again while the answer is 5xx or 429 or the network throws; then the last answer
// (or error) goes to the caller. `onRetry(what, attempt)` hears each repeat, `what` being «HTTP 500» or the network error's code.
export function retrying(get, waits = DRIVE_RETRY_WAITS, onRetry = () => {}, wait = sleep) {
  return async (url, options) => {
    for (let i = 0; ; i++) {
      let r, err;
      try { r = await get(url, options); } catch (e) { err = e; }
      if (r && r.status < 500 && r.status !== 429) return r;
      if (i >= waits.length) { if (err) throw err; return r; }
      onRetry(err ? (err.cause?.code || err.message) : `HTTP ${r.status}`, i + 2);
      await wait(waits[i]);
    }
  };
}

// Replaces the Drive file's contents with `bytes`, describes which copy is inside and renames a file of an old name. Returns { name, notes }: the name the
// file has now and lines for the caller's log (GitHub annotations), a repeat of a request among them. Throws with a one-line reason when the copy did
// not get to the Drive; a rename or description refused or cut off by the network is a warning, not a failure. `waits`: the pauses of `retrying`
// (tests give zeros).
export async function uploadDriveBackup({ token, bytes, folder, fetch: plain = fetch, waits = DRIVE_RETRY_WAITS }) {
  const H = { Authorization: `Bearer ${token}` };
  const notes = [];
  // one request of `step` with repeats; a failure that stays (an answer or the network) names the number of tries
  const call = async (step, url, options) => {
    let tries = 1;
    const send = retrying(plain, waits, (what, n) => { tries = n; notes.push(`::notice::Google ответил ${what} (${step}), повтор: попытка ${n} из ${waits.length + 1}`); });
    const left = () => (tries > 1 ? ` (попыток: ${tries})` : '');
    let r;
    try { r = await send(url, options); } catch (e) { throw new Error(`${step}: нет связи с Google, ${e.cause?.code || e.message}${left()}`); }
    r.tries = left();
    return r;
  };
  const names = [DRIVE_FILE_NAME, ...OLD_DRIVE_FILE_NAMES];
  const q = encodeURIComponent(`(${names.map((n) => `name = '${n}'`).join(' or ')}) and trashed = false`);
  const list = await call('поиск файла', `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&orderBy=${encodeURIComponent('modifiedTime desc')}&supportsAllDrives=true&includeItemsFromAllDrives=true`, { headers: H });
  if (!list.ok) throw new Error(`поиск файла: HTTP ${list.status} ${await list.text()}${list.tries}`);
  const files = (await list.json()).files || []; // newest first
  const old = files.find((f) => OLD_DRIVE_FILE_NAMES.includes(f.name));
  const file = files.find((f) => f.name === DRIVE_FILE_NAME) || old;
  if (!file) throw new Error(`на Диске нет файла «${DRIVE_FILE_NAME}», открытого сервисному аккаунту на запись. Создайте его в папке «Менеджер проектов» и дайте доступ «Редактор» сервисному аккаунту`);
  const up = await call('загрузка', `https://www.googleapis.com/upload/drive/v3/files/${file.id}?uploadType=media&fields=id,size`, { method: 'PATCH', headers: { ...H, 'Content-Type': 'application/zip' }, body: bytes });
  if (!up.ok) throw new Error(`загрузка: HTTP ${up.status} ${await up.text()}${up.tries}`);
  const rename = file === old;
  // The copy is on the Drive now: from here a failure, of the network too (review 5, F1), is a warning and the run does not fail
  let meta;
  try {
    meta = await call('описание файла', `https://www.googleapis.com/drive/v3/files/${file.id}`, { method: 'PATCH', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ description: `Копия ${folder} (UTC). Внутри — папка автокопии, как в репозитории polevoy-backups. Как восстановить — ВОССТАНОВЛЕНИЕ.md`, ...(rename ? { name: DRIVE_FILE_NAME } : {}) }) });
  } catch { meta = { ok: false, status: 'нет связи' }; }
  const why = typeof meta.status === 'number' ? `HTTP ${meta.status}` : meta.status;
  if (rename && meta.ok) notes.push(`::notice::Файл на Диске переименован: «${file.name}» → «${DRIVE_FILE_NAME}»`);
  if (rename && !meta.ok) notes.push(`::warning::Файл на Диске не переименован (${why}): копия записана в «${file.name}», следующей ночью попробую снова`);
  if (!rename && !meta.ok) notes.push(`::warning::Описание файла на Диске не обновлено (${why})`);
  if (!rename && old) notes.push(`::notice::На Диске есть и старый файл «${old.name}»: копия пишется в «${DRIVE_FILE_NAME}». Старый можно удалить вручную`);
  return { name: rename && !meta.ok ? file.name : DRIVE_FILE_NAME, notes };
}
