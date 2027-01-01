// Photos in the PDF of a drawing (idea 033, ADR 0032): the cameras of its places, points and open problems with the pictures behind them, and what they add to the fingerprint of the file.
// Pure; reached through src/domain/index.js, so the app (src/app/views/plannumbers.js) and the night job (scripts/server-tables-lib.mjs) make one file; the pages are drawn by src/tohnit/photopages.js.
// Which photos a camera stands for is the rule of the plan on the screen (photoplaces.js): the photos of solved problems are not there.
//
// Contents:
// - drawingPhotos(ctx, drawing) → { cameras, pictures } — plain data for numberedPdf()
// - drawingPictures(photos, photoOf) — the pictures made ready one after another, and those that are not at hand
// - photosExtra(extra, photos, lost) — the `extra` argument of numberedHash with the photos in it
// - photosWanted(project) — whether any file the night refreshes carries photos
import { comparePoints } from './points.js';
import { onDrawing } from './plan.js';
import { markName, markDesc, plainText } from './problems.js';
import { placesOn, cameraPhotos } from './photoplaces.js';
import { pictureId, photoSide, dayHe } from './problemfile.js';
import { photoArrows } from './arrows.js';
import { israelNow } from './urgent.js';

// The look of the photos in the file: a new value makes the drawings with photos anew, the others stay
const PHOTOS_V = 1;
const PLACE = 'מקום בתוכנית';
const markKey = (pos) => `${pos.page || 0}|${Math.round(pos.x)}|${Math.round(pos.y)}`;   // as in plan.js and numbered.js
const order = (a, b) => (a.page - b.page) || (Math.round(a.y) - Math.round(b.y)) || (Math.round(a.x) - Math.round(b.x)) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

/**
 * → { cameras: [{ key, kind: 'place' | 'point', page, x, y, names: [labels], pictures: [ids] }], from the top of each page down;
 *     pictures: [{ id, file, arrows, names: [Hebrew], problems: [Hebrew], date: '01.01.2027' }] }, in the order of the cameras, each once: a picture of several points has all their names
 */
export function drawingPhotos(ctx, d) {
  const cameras = []; const shots = new Map();   // camera key → [{ photo, names, problems }]
  const add = (camera, list) => { if (!list.length) return; cameras.push(camera); shots.set(camera.key, list); };
  placesOn(ctx, d).forEach((p) => add({ key: `place ${p.id}`, kind: 'place', page: p.pos.page || 0, x: p.pos.x, y: p.pos.y, names: [] }, p.photos.map((photo) => ({ photo, names: [PLACE], problems: [] }))));

  const marks = new Map();
  [...ctx.points.values()].filter((p) => onDrawing(p, d)).forEach((p) => { const k = markKey(p.pos); marks.set(k, [...(marks.get(k) || []), p]); });
  marks.forEach((points, k) => {
    points.sort((a, b) => comparePoints(a, b) || (a.id < b.id ? -1 : 1));
    const of = points.map((p) => [p, cameraPhotos([p], ctx)]); const { page = 0, x, y } = points[0].pos;
    add({ key: `point ${k}`, kind: 'point', page: page || 0, x, y, names: points.map((p) => p.label) }, cameraPhotos(points, ctx).map((photo) => {
      const same = of.flatMap(([p, list]) => list.filter((o) => o.file === photo.file).map((o) => [p, o]));
      const marked = same.flatMap(([p, o]) => (ctx.marksByPoint?.get(p.id) || []).filter((m) => m.id === o.markId));
      return { photo, names: same.map(([p]) => p.label), problems: marked.map((m) => [markName(m, ctx, 'he'), markDesc(m, ctx, 'he')].map(plainText).filter(Boolean).join(': ')) };
    }));
  });

  cameras.sort(order);
  const pictures = new Map(); const join = (a, b) => [...new Set([...a, ...b])].filter(Boolean);
  cameras.forEach((camera) => {
    camera.pictures = shots.get(camera.key).map(({ photo, names, problems }) => {
      const id = pictureId(photo); const at = pictures.get(id); const taken = photo.takenAt || photo.createdAt;
      if (at) { at.names = join(at.names, names); at.problems = join(at.problems, problems); } else pictures.set(id, { id, file: photo.file, arrows: photoArrows(photo), names: join([], names), problems: join([], problems), date: taken ? dayHe(israelNow(taken).day) : '' });
      return id;
    });
  });
  return { cameras, pictures: [...pictures.values()] };
}

/**
 * photoOf({ id, file, arrows }, side, i) → the picture as src/tohnit/photojpeg.js makes it, or null: it is not here. Only the small pictures are kept, the full ones are taken one after another.
 * → { bytes: { id → JPEG }, lost: [ids] }
 */
export async function drawingPictures({ pictures }, photoOf) {
  const side = photoSide(pictures.length); const bytes = {}; const lost = [];
  for (const [i, p] of pictures.entries()) { const made = await photoOf(p, side, i); if (made) bytes[p.id] = made; else lost.push(p.id); }
  return { bytes, lost };
}

/** lost — the pictures the file was made without: it is another file than the one with them. A drawing without photos keeps the fingerprint it had before there were any */
export function photosExtra(extra, photos, lost = []) {
  if (!photos?.cameras.length) return extra;
  return `${extra}|photos${PHOTOS_V}|${JSON.stringify([photos.cameras.map((c) => [c.kind, c.page, Math.round(c.x), Math.round(c.y), c.names, c.pictures]),
    photos.pictures.map((p) => [p.id, p.names, p.problems, p.date]), [...lost].sort()])}`;
}

/** The owner's own «PDF с номерами» always have the photos, the copies of the management folder only with the box «Фото на чертежах» */
export const photosWanted = (project) => (project?.drawings || []).some((d) => !d.deleted && d.fileId
  && (d.numberedFileId || (project.managers?.photos && project.managers.drawings?.[d.id]?.on && project.managers.drawings[d.id].fileId)));
