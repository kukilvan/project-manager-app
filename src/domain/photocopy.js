// The copy of photos on Google Drive (spec 13 § 10): the months and names of the archives, what the night writes about the copy, its line on «Фото проекта», the numbers for «Проверка копий».
// Pure; reached through src/domain/index.js. The archives are made by scripts/photo-copy.mjs, their empty files by src/app/photocopy.js: a service account cannot make files on the owner's Drive (ADR 0027).
//
// A project keeps two fields:
// - photoCopy, written by the night job: { at — the last night every photo of the project was on the Drive, run — the last night that looked, files — photos in the copy, missing — photos not in it,
//   months — months whose archive has no file on the Drive, error — '' or a code of COPY_ERRORS }
// - photoFiles, written by the app: { until — the last month with a file, server — whom the files are shared with, at }; the files serve all projects, so any project's field speaks for all
//
// Contents:
// - monthOf(ms), archiveName(month), monthsToMake(now, known)
// - copyState(before, files, results, now) — one project's photoCopy after a night
// - copySummary(projects) — `photos` of «ИТОГ.json»
// - filesMade(projects, server), needFiles(made, projects, server, now) — whether the app has files to make
// - copyLine(project, made, now) — the line on the screen
const DAY = 86400000;
/** Photos came to the app in this month; no archive is older */
export const FIRST_MONTH = '2026-12';
export const MONTHS_AHEAD = 11;
/** The copy may be this many days behind before the screen and the weekly check say so */
export const COPY_DAYS = 3;
/** Codes of `photoCopy.error`; `http 403` and the like carry Google's answer */
export const COPY_ERRORS = { network: 'network', files: 'files', other: 'other' };

/** The month of a file by the server's clock (UTC): '2027-01' */
export const monthOf = (ms) => new Date(ms).toISOString().slice(0, 7);
export const archiveName = (month) => `Фото ${month}.zip`;
const shift = (month, n) => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };

/** Every month from the first one (or an older one the server asks for) to eleven months ahead */
export function monthsToMake(now, known = []) {
  const last = shift(monthOf(now), MONTHS_AHEAD); const out = [];
  for (let m = [FIRST_MONTH, ...known].sort()[0]; m <= last; m = shift(m, 1)) out.push(m);
  return out;
}

/**
 * before — the project's photoCopy of the night before (or nothing), files — [{ key, created }] of its file store,
 * results — Map(month → { ok, has: Set of keys in the archive } or { noFile } or { ok: false, error }); months without a result were not reached.
 */
export function copyState(before, files, results, now) {
  const was = Date.parse(before?.at) || 0; const months = new Set(); let missing = 0; let error = '';
  files.forEach((f) => {
    const month = monthOf(f.created); const r = results.get(month) || { ok: false, error: COPY_ERRORS.other };
    // the archive that could not be renewed still holds what the last whole copy had
    const there = r.ok ? r.has.has(f.key) : !r.noFile && f.created < was;
    if (!there) missing += 1;
    if (r.noFile) months.add(month);
    else if (!r.ok) error ||= r.error;
    else if (!there) error ||= COPY_ERRORS.files;   // the archive went without this photo: its file could not be read
  });
  const run = new Date(now).toISOString();
  return { at: missing || error || months.size ? before?.at || null : run, run, files: files.length - missing, missing, months: [...months].sort(), error };
}

/**
 * projects — [{ files: [{ created }], copy: photoCopy }] → { files, copied, at, since }: the oldest `at` of the projects with photos, or null when one has no whole copy yet;
 * `since` is then the age of its oldest photo.
 */
export function copySummary(projects) {
  const out = { files: 0, copied: 0, at: null, since: null }; const ats = []; const waits = [];
  projects.filter((p) => p.files.length).forEach(({ files, copy }) => {
    out.files += files.length; out.copied += Math.min(files.length, copy?.files || 0);
    if (copy?.at) ats.push(copy.at); else waits.push(Math.min(...files.map((f) => f.created)));
  });
  if (waits.length) out.since = new Date(Math.min(...waits)).toISOString();
  else out.at = ats.sort()[0] || null;
  return out;
}

// ---------- the app ----------
/** The newest word of any project about the files shared with this server, or null */
export const filesMade = (projects, server) => projects.map((p) => p.photoFiles).filter((f) => f?.until && f.server === server).sort((a, b) => (a.until < b.until ? 1 : a.until > b.until ? -1 : String(b.at).localeCompare(String(a.at))))[0] || null;
// months the night found without a file after the files were made: somebody deleted them
const lostMonths = (project, made) => ((project.photoCopy?.months || []).length && (!made || Date.parse(project.photoCopy.run) > Date.parse(made.at)) ? project.photoCopy.months : []);

/** The months to make now: all of them when nothing is made yet, something is lost, or a new month has come; [] — nothing to do */
export function needFiles(made, projects, now) {
  const lost = projects.flatMap((p) => lostMonths(p, made)); const all = monthsToMake(now, lost);
  return !made || lost.length || made.until < all.at(-1) ? all : [];
}

const dayText = (iso) => { const d = new Date(iso); const two = (n) => String(n).padStart(2, '0'); return `${two(d.getDate())}.${two(d.getMonth() + 1)}`; };
function errorText(code) {
  if (code === COPY_ERRORS.network) return 'нет связи с Google';
  if (code === COPY_ERRORS.files) return 'не все фото прочитались на сервере';
  const http = /^http (\d+)$/.exec(code);
  return http ? `Google ответил ошибкой ${http[1]}` : 'сбой на сервере';
}

/** → { ok, parts: lines to show one after another }, or null when there is nothing to say. made — filesMade() */
export function copyLine(project, made, now) {
  const c = project.photoCopy; const bad = (...parts) => ({ ok: false, parts });
  const none = '⚠ Копии на Диске нет: не заведены файлы'; const soon = { ok: true, parts: ['Файлы для копии на Диске заведены, фото попадут в них ночью'] };
  if (!c?.run) return made ? soon : bad(none);
  const last = c.at ? [`Последняя полная копия: ${dayText(c.at)}`] : [];
  if (c.error) return bad(`⚠ Копия на Диске не обновилась: ${errorText(c.error)}`, ...last);
  if (c.months?.length) return lostMonths(project, made).length ? bad(...(c.files ? [`⚠ Не все фото в копии на Диске: не заведены файлы (${c.months.join(', ')})`, ...last] : [none])) : soon;
  if (now - Date.parse(c.run) > COPY_DAYS * DAY) return bad(`⚠ Копия на Диске не обновлялась с ${dayText(c.run)}`);
  if (!c.files) return null;
  return { ok: true, parts: [`Копия на Диске: ${dayText(c.at || c.run)}, все ${c.files}`] };
}
