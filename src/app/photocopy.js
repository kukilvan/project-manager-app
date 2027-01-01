// Makes the empty files for the copy of photos on Google Drive: «Фото 2027-01.zip» and so on in «Менеджер проектов → Копия фото», shared with the server for writing (spec 13 § 10, ADR 0027).
// The administrator's button on «Фото проекта» (views/photos.js) makes them; later shell.js adds the months that are missing, silently, whenever Google's permission is there anyway. The night fills them
// (scripts/photo-copy.mjs). Which months and what the screen says: src/domain/photocopy.js. Drive goes through google.js and drivefolders.js.
import { toast } from './ui.js';
import { state, getRepo, currentProject } from './store.js';
import { getToken, realApi, clearToken, storedTokenValid } from './google.js';
import { photoArchives } from './drivefolders.js';
import { isPoolAdmin } from './pool.js';
import { archiveName, filesMade, needFiles } from '../domain/index.js';
import { info, warn } from '../log.js';

const mem = () => new URLSearchParams(location.search).get('mem');
const all = () => state.projects.filter((p) => !p.deleted);
// the night writes its Google address into every project; a project made today does not have it yet
const serverOf = (p) => p?.serverEmail || all().find((x) => x.serverEmail)?.serverEmail || '';
export const photoFilesMade = (p = currentProject()) => filesMade(all(), serverOf(p));
/** The months to make now, [] when there is nothing to do, or null when this person or this copy of the app cannot make them */
export function photoFilesNeeded(p = currentProject()) {
  if (!getRepo()?.files || !isPoolAdmin() || !p || !serverOf(p)) return null;
  return needFiles(photoFilesMade(p), all(), Date.now());
}

async function make(p, months, token) {
  const names = months.map(archiveName); const server = serverOf(p); let made = names.length;
  if (mem()) (window.__gcalls ||= []).push(['photoArchives', names, server]);
  else {
    const api = realApi(token);
    // sharing again with the same address changes nothing
    made = await photoArchives(api.req, names, (id) => api.share(id, server));
  }
  getRepo().saveProject(p.id, { photoFiles: { until: months.at(-1), server, at: new Date().toISOString() } });
  info(`Копия фото: файлы на Диске заведены до ${months.at(-1)}, новых ${made}`);
}

let busy = false;
/** The button: asks Google for the permission when needed (on the iPhone the page leaves and comes back to this action) */
export async function makePhotoFiles(retried = false) {
  const p = currentProject(); const months = photoFilesNeeded(p);
  if (busy || !months) return; if (!months.length) { toast('Файлы для копии на Диске уже заведены'); return; }
  busy = true;
  try {
    toast('Завожу файлы на Диске…');
    await make(p, months, mem() ? '' : await getToken('photofiles'));
    toast('Файлы заведены. Фото попадут в них ночью.');
  } catch (e) {
    if (e.status === 401 && retried !== true) { clearToken(); busy = false; return makePhotoFiles(true); }
    warn('Копия фото: файлы не заведены', e.message); toast(`Не получилось: ${e.message || e}`);
  } finally { busy = false; }
}

let tried = '';
/** Quietly: the next month's file, or files somebody deleted. Only after the button was pressed once and with Google's permission already given; one try per start for the same months */
export async function ensurePhotoFiles() {
  const p = currentProject();
  if (busy || !storedTokenValid() || !photoFilesMade(p)) return;
  const months = photoFilesNeeded(p); const key = (months || []).join();
  if (!key || key === tried) return; tried = key; busy = true;
  try { await make(p, months, await getToken('photofiles')); } catch (e) { warn('Копия фото: файлы не добавлены', e.message); } finally { busy = false; }
}
