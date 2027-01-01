// Server-side logic of the nightly auto-update of the management sheets, the rack table, the «PDF с номерами» drawings and the problem list of the management folder.
// It makes no network calls itself: Drive and Sheets go through the `api` object and the project data through a job source (scripts/fs-source.mjs, scripts/pb-source.mjs),
// so tests can check it. `shared` — the pool's shared lists read once per run (ADR 0016). Called by server-tables.mjs (runTables) and the job sources (the list patches);
// uses src/domain, src/app/managers.js, src/app/racktablecore.js and src/tohnit/ (numbered.js, rooms.js, photojpeg.js, problempdf.js).
import { buildContext, tablesOf, numberedInput, numberedHash, nightlyOn, rowLinks, withRowLinks, managerExtra, folderProblems, folderHash, folderInput, drawingPhotos, drawingPictures, photosExtra, photosWanted } from '../src/domain/index.js';
import { numberedPdf } from '../src/tohnit/numbered.js';
import { prepareRooms, roomOf } from '../src/tohnit/rooms.js';
import { problemPdf } from '../src/tohnit/problempdf.js';
import { photoJpeg } from '../src/tohnit/photojpeg.js';
import { syncTable } from '../src/app/managers.js';
import { syncRackTable, rackAuto } from '../src/app/racktablecore.js';
import { isDeleted } from './server-backup-lib.mjs';

const memberKey = (email) => String(email).toLowerCase().replace(/\./g, '_');
// The author's name by uid (as in the app): the member's name or their e-mail
export function nameByUid(p, uid) {
  if (!uid) return '';
  const i = (p.memberUids || []).indexOf(uid);
  const email = i >= 0 ? (p.memberEmails || [])[i] : (p.removedMembers || {})[uid];
  return email ? (p.memberNames?.[memberKey(email)] || email) : '';
}

// Which tables to update at night: those with a file and the checkbox on (the main one is on by default)
export const autoTables = (project) => tablesOf(project).filter((t) => t.fileId && nightlyOn(t));

// Updates the tables of one project. Returns { patches: {tableId: fields}, report: [lines] }
export async function updateProjectTables(api, project, data, now = new Date(), shared = {}) {
  const ctx = buildContext({ ...data, projects: [project], shared });
  const patches = {}; const report = [];
  for (const table of autoTables(project)) {
    try {
      const r = await syncTable(api, project, ctx, table, { uid: '__server', nameOf: (u) => nameByUid(project, u), noCreate: true, now });
      const { by, ...rest } = r.patch; void by;
      patches[table.id] = { ...rest, serverAt: now.toISOString(), serverError: '' };
      report.push(`${table.name}: ${r.changed ? `обновлена (точек ${r.rep.pointCount})` : 'без изменений'}`);
    } catch (e) {
      patches[table.id] = { serverAt: now.toISOString(), serverError: String(e.message || e).slice(0, 300) };
      report.push(`${table.name}: ОШИБКА ${e.message}`);
    }
  }
  return { patches, report };
}

// The racks and labels table for management: updated when something changed. → { patch|null, report }
export async function updateProjectRackTable(api, project, data, now = new Date(), shared = {}) {
  if (!rackAuto(project)) return { patch: null, report: [] };
  const ctx = buildContext({ ...data, projects: [project], shared });
  try {
    const r = await syncRackTable(api, project, ctx, { uid: '__server', noCreate: true });
    const { by, ...rest } = r.patch; void by;
    return { patch: { ...rest, serverAt: now.toISOString(), serverError: '' }, report: [`шкафы и шилют: ${r.changed ? 'обновлена' : 'без изменений'}`] };
  } catch (e) {
    return { patch: { serverAt: now.toISOString(), serverError: String(e.message || e).slice(0, 300) }, report: [`шкафы и шилют: ОШИБКА ${e.message}`] };
  }
}

// «PDF с номерами» on Drive: the drawings the app has already uploaded (numberedFileId) and shared with the server.
// Rebuilt only when something changed (a fingerprint). api: download(fileId) → bytes, upload(fileId, bytes). photoFile(key) → the bytes of a photo or null, as for the problem list.
// The photos (ADR 0032) go into the owner's own files and, with the box «Фото на чертежах», into the management copies. They are fetched one at a time and only when a fingerprint asks for them; a missing one is a line in the log.
export async function updateProjectNumbered(api, mupdf, project, data, now = new Date(), shared = {}, photoFile = async () => null) {
  const ctx = buildContext({ ...data, projects: [project], shared });
  const icons = project.typeIcons || {}; const patches = {}; const mgrPatches = {}; const report = [];
  const typeNames = Object.fromEntries([...ctx.types.values()].map((t) => [t.id, t.nameHe || t.id]));
  const updated = now.toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', dateStyle: 'short', timeStyle: 'short' });
  const srcCache = new Map(); const src = async (id) => { if (!srcCache.has(id)) srcCache.set(id, await api.download(id)); return srcCache.get(id); };
  // your «Чертежи с номерами» and the copies in the folder «Для руководства» (own title, legend language)
  const jobs = [];
  for (const d of (project.drawings || []).filter((x) => !x.deleted && x.fileId)) {
    if (d.numberedFileId) jobs.push({ d, fileId: d.numberedFileId, old: d.numberedHash, title: d.title || d.name, lang: 'ru', what: 'PDF с номерами', put: (pt) => { patches[d.id] = pt.ok ? { numberedHash: pt.hash, numberedAt: pt.at, numberedError: '', numberedLost: pt.lost } : { numberedError: pt.error, numberedTried: pt.at }; } });
    const md = project.managers?.drawings?.[d.id];
    if (md?.on && md.fileId) jobs.push({ d, fileId: md.fileId, old: md.hash, title: (md.name || '').trim() || (d.title || d.name).replace(/\.pdf$/i, ''), lang: md.lang || 'ru', manager: true, what: 'для руководства', put: (pt) => { mgrPatches[d.id] = pt.ok ? { hash: pt.hash, at: pt.at, error: '', lost: pt.lost } : { error: pt.error }; } });
  }
  const links = jobs.some((j) => j.manager) ? rowLinks(project, ctx) : null; // the management copies open the rows of the main sheet
  // the small pictures of one drawing, for its own file and its copy
  let ready = { id: '' };
  const picturesOf = async (d, photos) => {
    if (ready.id === d.id) return ready;
    ready = { id: d.id, ...await drawingPictures(photos, async (p, side) => {
      try { const full = await photoFile(p.file); return full && photoJpeg(mupdf, full, p.arrows, side); } catch (e) { report.push(`${d.title || d.name}: фото не прочитано (${e.message})`); return null; }
    }) };
    return ready;
  };
  for (const j of jobs) {
    try {
      const points = numberedInput(ctx.points.values(), ctx, j.d); const input = j.manager ? withRowLinks(points, links) : points;
      const photos = j.manager && !project.managers.photos ? null : drawingPhotos(ctx, j.d); const count = photos?.pictures.length || 0;
      const hashOf = (lost) => numberedHash(input, { ...j.d, title: j.title }, icons, photosExtra(j.manager ? managerExtra(input, j.lang) : j.lang, photos, lost));  // the same as in the app
      let hash = hashOf([]); let bytes = {}; let lost = [];
      // a file made without some photos has another fingerprint: it is looked for them again, and made anew only when one has come
      if (hash !== j.old && count) { ({ bytes, lost } = await picturesOf(j.d, photos)); if (lost.length) hash = hashOf(lost); }
      if (lost.length) report.push(`${j.title} (${j.what}): без фото, которых нет на сервере: ${lost.length}`);
      if (hash === j.old) { report.push(`${j.title} (${j.what}): без изменений`); continue; }
      const out = numberedPdf(mupdf, await src(j.d.fileId), input, { title: j.title, icons, hidden: j.d.hidden || [], lang: j.lang, typeNames, updated, flat: !!j.manager, photos: photos && { ...photos, bytes } });
      await api.upload(j.fileId, out);
      j.put({ ok: true, hash, at: now.toISOString(), lost: lost.length });
      report.push(`${j.title} (${j.what}): обновлён (точек ${input.length}${count ? `, фото ${count - lost.length}` : ''})`);
    } catch (e) {
      j.put({ ok: false, error: String(e.message || e).slice(0, 300), at: now.toISOString() });
      report.push(`${j.title} (${j.what}): ОШИБКА — ${e.message}`);
    }
  }
  return { patches, mgrPatches, report };
}
// Whether the night makes the problem list of the management folder: the box is on and the app has made the file (a service account cannot make files on the owner's Drive)
export const problemsOn = (project) => !!(project.managers?.problems?.on && project.managers.problems.fileId);

// «תקלות פתוחות.pdf» of the management folder (spec 13 § 6): made anew when its fingerprint changed, so every night while problems are open. → { patch of managers.problems|null, report }.
// loadMupdf() → MuPDF, called only when the file is made; photoFile(key) → the bytes of a photo or null (a source without a file store has none). A photo that is not there does not stop the file: it goes without it and the log says so
export async function updateProjectProblems(api, loadMupdf, project, data, now = new Date(), shared = {}, photoFile = async () => null) {
  if (!problemsOn(project)) return { patch: null, report: [] };
  const m = project.managers.problems; const what = 'список проблем (PDF)';
  try {
    const ctx = buildContext({ ...data, projects: [project], shared }); const at = now.getTime();
    const list = folderProblems(ctx, project); const hash = folderHash(list, { ctx, project, now: at });
    if (hash === m.hash) return { patch: m.error ? { error: '' } : null, report: [`${what}: без изменений`] };
    if (!(await api.fileInfo(m.fileId))) throw new Error('файла нет на Диске или он не открыт серверу — нажмите «🔄 Обновить всё сейчас» в «Для руководства»');
    const mupdf = await loadMupdf(); const notes = []; const rooms = new Map(); let photos = 0; let lost = 0;   // rooms — page → its rooms
    const input = await folderInput(list, { ctx, project, now: at,
      bytesOf: async (d) => (d.fileId ? api.download(d.fileId) : null),   // a drawing never sent to Drive: its cards say so
      roomsOf: async (d, bytes, page, height, marks) => {
        const key = `${d.id}|${page}`; if (!rooms.has(key)) rooms.set(key, prepareRooms(mupdf, bytes, page, height));
        return marks.map((pos) => roomOf(rooms.get(key), pos));
      },
      photoOf: async (p, side) => {   // one at a time: only the small picture for the file is kept
        photos += 1; let bytes = null;
        try { const full = await photoFile(p.file); bytes = full && photoJpeg(mupdf, full, p.arrows, side); } catch (e) { notes.push(`${what}: фото не прочитано (${e.message})`); }
        if (!bytes) lost += 1;
        return bytes;
      },
      onError: (d, e) => notes.push(`${what}: комнаты чертежа «${d.title || d.name}» не найдены (${e.message})`) });
    await api.upload(m.fileId, problemPdf(mupdf, input));
    if (lost) notes.push(`${what}: без фото, которых нет на сервере: ${lost}`);
    list.used.filter((d) => !input.files[d.id]).forEach((d) => notes.push(`${what}: чертёж «${d.title || d.name}» не на Диске, карточки без картинок`));
    return { patch: { hash, at: now.toISOString(), error: '' }, report: [`${what}: обновлён (проблем ${list.rows.length}${photos ? `, фото ${photos - lost}` : ''})`, ...notes] };
  } catch (e) {
    return { patch: { error: String(e.message || e).slice(0, 300) }, report: [`${what}: ОШИБКА — ${e.message}`] };
  }
}

export const applyManagerPatches = (project, patches) => { const m = project.managers || {}; const ds = { ...(m.drawings || {}) }; Object.entries(patches).forEach(([id, pt]) => { ds[id] = { ...(ds[id] || {}), ...pt }; }); return { ...m, drawings: ds }; };
export const applyDrawingPatches = (project, patches) => (project.drawings || []).map((d) => (patches[d.id] ? { ...d, ...patches[d.id] } : d));

// Applies the patches to the fresh version of the table list (the app may have changed it while the job ran)
export const applyPatches = (project, patches) => tablesOf(project).map((t) => (patches[t.id] ? { ...t, ...patches[t.id] } : t));

// ---------- the night run over a job source (scripts/fs-source.mjs or scripts/pb-source.mjs) ----------
// the tables need `problemMarks` (red rows, the «Проблема» column) with `contacts` (who has to solve each problem) and `cableFaults` (its lines in that column; a point with an open fault is faulty) but not the change history (history), to-dos or notes: those are not read, to save the read quota
export const NEED = ['points', 'days', 'entries', 'journal', 'catalog', 'types', 'cables', 'devices', 'configs', 'units', 'culprits', 'delayReasons', 'cabinetSettings', 'problemMarks', 'cableFaults', 'contacts'];
// shared lists of the pool read once per run (ADR 0016); a missing collection is empty, so the sheets show names from the old project lists
export const SHARED = ['delayReasons', 'problems', 'roles'];

// Every active project: «PDF с номерами», the problem list, the rack table, the management sheets; the results written back into the project through the source.
// A project where nothing changed is read only for its problem list, when that box is on, and for a new photo of its drawings; the sheets are not touched then.
// api: Drive and Sheets (server-tables.mjs); serverEmail: the Google service account the app shares the table files with; loadMupdf() → MuPDF, loaded
// only when a drawing needs it. Returns the number of failures (each printed as a GitHub annotation).
export async function runTables(source, api, { now = new Date(), full = false, serverEmail = '', loadMupdf, log = console.log } = {}) {
  let failed = 0; let mupdf = null;
  // errors are printed as GitHub annotations (visible in the run summary and through the API)
  const fail = (m, e) => { log(`::error::${m}: ${String(e?.stack || e).replace(/\n/g, ' | ')}`); failed += 1; };
  const say = (project, report) => report.forEach((l) => log(l.includes('ОШИБКА') ? `::warning::${project.name}: ${l}` : `  - ${l}`));
  try {
    // Whether to read the project at all: if nothing changed since the last successful update and there are no errors, skip it
    // (one «anything changed» query per collection instead of reading every document). Every 3 days a full update runs, for reliability.
    const changedSince = async (id, p) => {
      const since = p.serverTablesAt ? Date.parse(p.serverTablesAt) : 0;
      if (full || !since || now - since > 3 * 864e5) return true;
      if (Number(p.updatedAt) > since - 60e3) return true;
      if ((p.tables || []).some((t) => t.serverError) || p.rackTable?.serverError || (p.drawings || []).some((d) => d.numberedError)) return true;
      if (Object.values(p.managers?.drawings || {}).some((m) => m?.error)) return true;
      // a fixed Hebrew name in a shared list reaches the sheets the same night
      return source.changedSince(id, NEED, SHARED, since - 30 * 60e3);
    };
    const shared = {};
    for (const kind of SHARED) shared[kind] = await source.readPool(kind);
    for (const id of await source.projectIds()) {
      const head = (await source.head(id)) || {};
      if (isDeleted(head) || head.archived) continue;
      const changed = await changedSince(id, head);
      // a new photo changes the drawings that carry photos, and nothing else; a photo that was missing last time may have reached the server without any record changing
      const since = head.serverTablesAt ? Date.parse(head.serverTablesAt) : 0; const wanted = !!source.photoFile && photosWanted(head);
      const newPhotos = wanted && !changed && ((head.drawings || []).some((d) => d.numberedLost) || Object.values(head.managers?.drawings || {}).some((m) => m?.lost) || await source.changedSince(id, ['photos'], [], since - 30 * 60e3));
      if (!changed && !newPhotos && !problemsOn(head)) { log(`  - ${head.name}: без изменений с прошлого раза — пропущен`); continue; }
      // the photos are read for the problem list and the drawings, where there is a file store; a new one alone does not touch the sheets, so they are not in NEED
      const { project, data } = await source.readProject(id, source.photoFile && (wanted || problemsOn(head)) ? [...NEED, 'photos'] : NEED);
      if (isDeleted(project) || project.archived) continue; // archived projects are not updated
      // the problem list of the management folder has its own fingerprint and its own result
      const problemList = async () => {
        const { patch, report } = await updateProjectProblems(api, async () => (mupdf ??= await loadMupdf()), project, data, now, shared, source.photoFile);
        if (patch) await source.setProject(id, { managers: { problems: patch } });
        say(project, report);
      };
      // «PDF с номерами» on Drive
      const drawingFiles = async () => {
        if (!(project.drawings || []).some((d) => (d.numberedFileId || project.managers?.drawings?.[d.id]?.fileId) && !d.deleted)) return;
        mupdf ??= await loadMupdf();
        const { patches, mgrPatches, report } = await updateProjectNumbered(api, mupdf, project, data, now, shared, source.photoFile);
        if (Object.keys(patches).length || Object.keys(mgrPatches).length) await source.patchProject(id, { drawings: patches, managers: mgrPatches });
        say(project, report);
      };
      // nothing else changed: the sheets are not touched, their stamps and `serverTablesAt` stay
      if (!changed) { log(`  - ${head.name}: без изменений с прошлого раза, только ${[newPhotos && 'фото на чертежах', problemsOn(head) && 'список проблем'].filter(Boolean).join(' и ')}`); if (newPhotos) await drawingFiles(); await problemList(); continue; }
      // the server's address goes into the project: the app will share the table files with it
      await source.setProject(id, { serverEmail });
      await drawingFiles();
      await problemList();
      // the racks and labels table for management
      {
        const { patch, report } = await updateProjectRackTable(api, project, data, now, shared);
        if (patch) await source.patchProject(id, { rackTable: patch });
        say(project, report);
      }
      if (!autoTables(project).length) { await source.setProject(id, { serverTablesAt: now.toISOString() }); log(`${project.name}: нет таблиц для автообновления`); continue; }
      const { patches, report } = await updateProjectTables(api, project, data, now, shared);
      await source.patchProject(id, { tables: patches });
      await source.setProject(id, { serverTablesAt: now.toISOString() });
      log(`${project.name}:`);
      say(project, report);
    }
  } catch (e) { fail('Общий сбой', e); }
  return failed;
}

export { isDeleted };
