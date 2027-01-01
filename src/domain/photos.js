// Photos of problems and points (spec 13 § 7.1, § 8; ADR 0030): which photos a problem and a point show, the records of new photos, the points sharing a file, what a missing photo says.
// Pure; reached through src/domain/index.js. A photo is a record of the project subcollection `photos` ({ file, pointId, markId, place, w, h, size, takenAt, arrows, gone }) and a file under the key `file`;
// one file may serve several records. A photo of a place of the plan has `place` and no point (photoplaces.js). `ctx.photosByPoint` is built by context.js; the files themselves are src/app/pb/files.js.
import { isOpenMark, openCopies } from './problems.js';

/** In the order they were taken */
export const sortPhotos = (list) => [...list].sort((a, b) => (a.takenAt || 0) - (b.takenAt || 0) || (a.createdAt || 0) - (b.createdAt || 0) || (a.id < b.id ? -1 : 1));
/** `gone` — the night job has erased the file: such a record is shown nowhere */
export const isShownPhoto = (p) => !!p && !p.deleted && !p.gone;

/** A photo of a free place of a drawing: `place` and no point (idea 033) */
export const isPlacePhoto = (p) => !p.pointId && !!p.place?.id;

const ofPoint = (id, ctx) => ctx.photosByPoint?.get(id) || [];
/** The photos of a point itself, those of its problems left out */
export const photosOfPoint = (point, ctx) => ofPoint(point.id, ctx).filter((p) => !p.markId);
/** The photos of a problem: of an open one those of all its open duplicates (two phones may have marked it twice), of a solved one its own */
export function photosOfMark(mark, ctx) {
  const ids = new Set(isOpenMark(mark) ? openCopies(mark, ctx).map((m) => m.id) : [mark.id]);
  return ofPoint(mark.pointId, ctx).filter((p) => ids.has(p.markId));
}

/** Records of new photos. shots: [{ file, w, h, size, takenAt }]; targets: [{ pointId, markId }] — several points marked at once share the file, a record for each; or [{ place }] — a place of the plan */
export const photoOps = (shots, targets) => shots.flatMap(({ file, w, h, size, takenAt }) => targets.map(({ pointId = null, markId = null, place = null }) => (
  { coll: 'photos', data: { file, pointId, markId, ...(place ? { place } : {}), w, h, size, takenAt, arrows: [] } })));

/** The other records shown with the file of this one: deleting it leaves the file to them */
export const sameFile = (photo, photos) => (photos || []).filter((p) => p.id !== photo.id && p.file === photo.file && isShownPhoto(p));

const LOST_AFTER = 7 * 86400000;
/** What stands in place of a picture that is not here. state — of the file store: 'absent' (the server does not have it yet), 'offline', or anything else → '' */
export function missingText(photo, state, now = Date.now()) {
  if (state === 'offline') return 'нет сети';
  if (state !== 'absent') return '';
  return now - (photo.createdAt || 0) > LOST_AFTER ? 'Файл так и не пришёл' : `Ещё не пришло с телефона ${photo.createdByName || '—'}`;
}
