// Puts the photos' files back from the unpacked archives of the owner's Google Drive into a PocketBase whose records are already there (spec 13 § 10; the option --photos of scripts/pb-restore.mjs).
// A file goes back under the key its records name, into the same project (`<project id>/<key>.jpg` of the archive), so the phones find it as before; the small picture is made anew by MuPDF.
// A key that is on the server is skipped, so a stopped run is simply started again. A photo no record names, or whose records say the file was erased, is not loaded. Needs the npm package `mupdf`
// (it is in nas-jobs.zip). The month of a restored file is the month of the restore: the next night puts them all into that month's archive, the older archives stay as they are.
//
// Contents:
// - readPhotoFolder(dir) — every `<project>/<key>.jpg` under a folder, at any depth
// - restorePhotos({ client, dir, mupdf, log }) — { written, there, unnamed, failed, absent }
import fs from 'node:fs';
import path from 'node:path';
import { photoJpeg } from '../src/tohnit/photojpeg.js';
import { quote } from '../src/domain/pbread.js';

const SMALL_SIDE = 320;   // as the phone makes it (src/app/photo.js)
const KEY = /^[A-Za-z0-9_-]{8,64}$/;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** → Map(project id → Map(key → path)); the archives may lie unpacked side by side, each in its own folder */
export function readPhotoFolder(dir) {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new Error(`Папка с фото не найдена: ${dir}`);
  const out = new Map();
  for (const d of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!d.isFile() || !/\.jpg$/i.test(d.name)) continue;
    const key = d.name.slice(0, -4); const pid = path.basename(d.parentPath || d.path);
    if (!KEY.test(key)) continue;
    if (!out.has(pid)) out.set(pid, new Map());
    out.get(pid).set(key, path.join(d.parentPath || d.path, d.name));
  }
  if (!out.size) throw new Error(`В папке нет фото вида «проект/ключ.jpg» (архивы надо распаковать): ${dir}`);
  return out;
}

async function create(client, { project, key, by, full, small }) {
  const form = new FormData();
  form.set('project', project); form.set('key', key); if (by) form.set('by', by);
  form.set('full', new Blob([full], { type: 'image/jpeg' }), 'photo.jpg'); form.set('small', new Blob([small], { type: 'image/jpeg' }), 'photo.jpg');
  for (let tries = 0; ; tries++) {
    const r = await fetch(`${client.url}/api/collections/files/records`, { method: 'POST', headers: { Authorization: client.token }, body: form });
    const text = await r.text(); if (r.ok) return;
    if (r.status === 429 && tries < 30) { await sleep(2000); continue; }
    throw new Error(`HTTP ${r.status} ${text.slice(0, 200)}`);
  }
}

/** client — createPocketBaseClient() of a superuser. `absent` — photos the records name that neither the server nor the archives have */
export async function restorePhotos({ client, dir, mupdf, log = console.log }) {
  const archive = readPhotoFolder(dir); const n = { written: 0, there: 0, unnamed: 0, failed: 0, absent: 0 };
  const projects = new Map((await client.listAll('projects', '', { fields: 'id,key,updated' })).map((r) => [r.key, r.id]));
  for (const pid of archive.keys()) if (!projects.has(pid)) { n.unnamed += archive.get(pid).size; log(`  проекта ${pid} на сервере нет: пропущено фото ${archive.get(pid).size}`); }
  for (const [pid, id] of projects) {
    const records = (await client.listAll('records', `project = ${quote(id)} && coll = "photos"`, { fields: 'id,key,data,updated' })).map((r) => r.data || {});
    const wanted = new Map(); records.filter((r) => r.file && !r.gone).forEach((r) => wanted.set(r.file, wanted.get(r.file) || r.createdBy || ''));
    const there = new Set((await client.listAll('files', `project = ${quote(id)}`, { fields: 'id,key,updated' })).map((r) => r.key));
    const own = archive.get(pid) || new Map();
    n.unnamed += [...own.keys()].filter((k) => !wanted.has(k)).length;
    let done = 0;
    for (const [key, by] of wanted) {
      if (there.has(key)) { n.there += 1; continue; }
      if (!own.has(key)) { n.absent += 1; continue; }
      try {
        const full = fs.readFileSync(own.get(key));
        await create(client, { project: id, key, by, full, small: photoJpeg(mupdf, full, [], SMALL_SIDE) });
        n.written += 1; done += 1; if (done % 50 === 0) log(`  ${pid}: ${done}`);
      } catch (e) { n.failed += 1; log(`  ✗ фото ${pid}/${key}: ${e.message}`); }
    }
  }
  log(`Фото: записано ${n.written}, уже были ${n.there}, не записано из-за ошибок ${n.failed}, нет в архивах ${n.absent}, в архивах лишних (без записи в проекте) ${n.unnamed}`);
  return n;
}
