// «Фото проекта» (spec 13 § 9): one row per photo file with its points and problem, the three reasons a photo can go, the space taken, the deleted ones of 30 days and what both buttons write.
// Pure; reached through src/domain/index.js, used by src/app/views/photos.js. A file may serve several records (photos.js); when the night erases one is photocleanup.js.
//
// Contents:
// - photoFiles(data, ctx, now) — the rows of the live photos; shownFiles(rows, on) — what the pressed buttons leave; totalSize(rows), sizeText(bytes), SPACE_WARN
// - deletedPhotos(data, ctx, now) — the rows that can still be returned
// - deletePhotoOps(), returnPhotoOps()
import { isShownPhoto, isPlacePhoto, sortPhotos } from './photos.js';
import { isOpenMark } from './problems.js';
import { comparePoints } from './points.js';
import { RETURN_DAYS } from './photocleanup.js';

const DAY = 86400000;
const OLD_DAYS = 30;
/** From this much on the screen asks to delete what is not needed (spec 13 § 7.5) */
export const SPACE_WARN = 2.5 * 1024 ** 3;

const momentOf = (r) => r.takenAt || r.createdAt || 0;

// What the records of one file say together → the parts of a row
function rowOf(records, data, ctx, marks) {
  const own = sortPhotos(records);
  const living = own.filter((r) => ctx.points.has(r.pointId));
  const all = new Map((data.points || []).map((p) => [p.id, p]));
  const points = [...new Set((living.length ? living : own).map((r) => r.pointId))].map((id) => ctx.points.get(id) || all.get(id)).filter(Boolean).sort(comparePoints);
  const ms = own.map((r) => (r.markId ? marks.get(r.markId) : null));
  const open = ms.find((m) => isOpenMark(m)); const solved = ms.find((m) => m && !m.deleted && m.solvedAt);
  const onPlan = own.every(isPlacePhoto);
  const kind = onPlan ? 'place' : own.every((r) => !r.markId) ? 'point' : open ? 'open' : solved ? 'solved' : 'lost';   // lost — the problem itself was deleted
  return {
    file: own[0].file, records: own, photo: living[0] || own[0], points, kind, mark: open || solved || ms.find(Boolean) || null,
    at: Math.max(...own.map(momentOf)), size: Math.max(0, ...own.map((r) => Number(r.size) || 0)),
    solved: ms.every((m) => !!m && !m.deleted && !!m.solvedAt), pointGone: !onPlan && !living.length,
  };
}
const grouped = (list, keyOf) => { const by = new Map(); list.forEach((r) => by.set(keyOf(r), [...(by.get(keyOf(r)) || []), r])); return [...by.entries()]; };
const newestFirst = (a, b) => b.at - a.at || (a.file < b.file ? -1 : 1);
const marksById = (data) => new Map((data.problemMarks || []).map((m) => [m.id, m]));

/**
 * The photos of the project, one row per file, the newest on top. data — the project's records (`photos`, `problemMarks`, `points`, deleted ones too).
 * → [{ file, records, photo, points, kind: 'open'|'solved'|'point'|'lost'|'place', mark, at, size, solved, old, pointGone }]; solved and pointGone hold only when they hold for every record of the file.
 * A photo of a free place of the plan ('place') has no points and never had one: it is not «Точка удалена».
 */
export function photoFiles(data, ctx, now = Date.now()) {
  const marks = marksById(data);
  return grouped((data.photos || []).filter(isShownPhoto), (r) => r.file)
    .map(([, records]) => { const row = rowOf(records, data, ctx, marks); return { ...row, old: now - row.at > OLD_DAYS * DAY }; })
    .sort(newestFirst);
}

/** on — a set of 'solved', 'old', 'gone'. The pressed buttons add up: a photo stays when any of them holds for it; none pressed — all */
export const shownFiles = (rows, on) => (on.size ? rows.filter((r) => (on.has('solved') && r.solved) || (on.has('old') && r.old) || (on.has('gone') && r.pointGone)) : rows);
export const totalSize = (rows) => rows.reduce((n, r) => n + r.size, 0);

const oneDecimal = (n) => String(n < 10 ? Math.round(n * 10) / 10 : Math.round(n)).replace('.', ',');
/** «410 КБ», «1,6 МБ», «86 МБ», «2,6 ГБ» */
export function sizeText(bytes) {
  if (bytes < 1024 * 1024) return `${bytes ? Math.max(1, Math.round(bytes / 1024)) : 0} КБ`;
  return bytes < 1024 ** 3 ? `${oneDecimal(bytes / 1024 ** 2)} МБ` : `${oneDecimal(bytes / 1024 ** 3)} ГБ`;
}

/**
 * What can still be returned: a row per file and deletion (the records one tap removed), the latest deletion first, each with `left` — the days it can still be returned.
 * A photo taken off one point while others keep the file is a row of its own.
 */
export function deletedPhotos(data, ctx, now = Date.now()) {
  const marks = marksById(data);
  const gone = (data.photos || []).filter((r) => r.deleted === true && !r.gone && Number(r.deletedAt) > 0 && now - r.deletedAt < RETURN_DAYS * DAY);
  return grouped(gone, (r) => `${r.file}|${r.deletedAt}`)
    .map(([key, records]) => ({ ...rowOf(records, data, ctx, marks), key, deletedAt: records[0].deletedAt, left: Math.max(1, Math.ceil((records[0].deletedAt + RETURN_DAYS * DAY - now) / DAY)) }))
    .sort((a, b) => b.deletedAt - a.deletedAt || newestFirst(a, b));
}

/** Every record of the chosen files, all with one time, so that they return together. by — { uid, name } */
export const deletePhotoOps = (rows, by, now) => rows.flatMap((row) => row.records.map((r) => (
  { coll: 'photos', id: r.id, action: 'delete', data: { deleted: true, deletedAt: now, deletedBy: by.uid, deletedByName: by.name } })));
export const returnPhotoOps = (row) => row.records.map((r) => (
  { coll: 'photos', id: r.id, action: 'restore', data: { deleted: false, deletedAt: null, deletedBy: null, deletedByName: null } }));
