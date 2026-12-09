// The Drive copy of the server backup: which folder is the newest, its zip without a `zip` program, and the upload into the owner's Drive file.
// The upload replaces the contents of the file «Автокопия данных.zip» through the Drive API. The owner created the file and shared it with the service
// account for writing (the service account cannot create files in someone else's Drive: it has no storage of its own). A file still under an old name is
// renamed by the first upload into it, so nobody renames it by hand; nothing on the Drive is ever deleted here. Drive keeps earlier versions itself
// (about 30 days). Used by server-drive-backup.mjs (GitHub Actions) and nas-jobs.mjs (the NAS, spec 4 § 5.1); it makes no sign-in itself: the caller
// gives the access token.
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

// Replaces the Drive file's contents with `bytes`, describes which copy is inside and renames a file of an old name. Returns { name, notes }: the name the
// file has now and lines for the caller's log (GitHub annotations). Throws with a one-line reason when the copy did not get to the Drive; a refused
// rename or description is a warning, not a failure.
export async function uploadDriveBackup({ token, bytes, folder, fetch: get = fetch }) {
  const H = { Authorization: `Bearer ${token}` };
  const names = [DRIVE_FILE_NAME, ...OLD_DRIVE_FILE_NAMES];
  const q = encodeURIComponent(`(${names.map((n) => `name = '${n}'`).join(' or ')}) and trashed = false`);
  const list = await get(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&orderBy=${encodeURIComponent('modifiedTime desc')}&supportsAllDrives=true&includeItemsFromAllDrives=true`, { headers: H });
  if (!list.ok) throw new Error(`поиск файла: HTTP ${list.status} ${await list.text()}`);
  const files = (await list.json()).files || []; // newest first
  const old = files.find((f) => OLD_DRIVE_FILE_NAMES.includes(f.name));
  const file = files.find((f) => f.name === DRIVE_FILE_NAME) || old;
  if (!file) throw new Error(`на Диске нет файла «${DRIVE_FILE_NAME}», открытого сервисному аккаунту на запись. Создайте его в папке «Менеджер проектов» и дайте доступ «Редактор» сервисному аккаунту`);
  const up = await get(`https://www.googleapis.com/upload/drive/v3/files/${file.id}?uploadType=media&fields=id,size`, { method: 'PATCH', headers: { ...H, 'Content-Type': 'application/zip' }, body: bytes });
  if (!up.ok) throw new Error(`загрузка: HTTP ${up.status} ${await up.text()}`);
  const rename = file === old;
  const meta = await get(`https://www.googleapis.com/drive/v3/files/${file.id}`, { method: 'PATCH', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ description: `Копия ${folder} (UTC). Внутри — папка автокопии, как в репозитории polevoy-backups. Как восстановить — ВОССТАНОВЛЕНИЕ.md`, ...(rename ? { name: DRIVE_FILE_NAME } : {}) }) });
  const notes = [];
  if (rename && meta.ok) notes.push(`::notice::Файл на Диске переименован: «${file.name}» → «${DRIVE_FILE_NAME}»`);
  if (rename && !meta.ok) notes.push(`::warning::Файл на Диске не переименован (HTTP ${meta.status}): копия записана в «${file.name}», следующей ночью попробую снова`);
  if (!rename && !meta.ok) notes.push(`::warning::Описание файла на Диске не обновлено (HTTP ${meta.status})`);
  if (!rename && old) notes.push(`::notice::На Диске есть и старый файл «${old.name}»: копия пишется в «${DRIVE_FILE_NAME}». Старый можно удалить вручную`);
  return { name: rename && !meta.ok ? file.name : DRIVE_FILE_NAME, notes };
}
