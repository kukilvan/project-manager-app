// Photos on the plan (idea 033): the places of a drawing and their photos, the photos a camera by a point stands for, where the cameras are drawn and what a tap hits.
// Pure; reached through src/domain/index.js, used by src/app/views/planmodal.js, photoview.js and planversion.js. A photo of a place is a record of `photos` without a point, with
// `place: { id, pos, movedAt }`: the photos of one camera share `place.id`, `pos` has the shape of a point's, and the camera stands at the `pos` with the latest `movedAt`.
//
// Contents:
// - photosPlace(photos), placesOn(ctx, drawing), photosOfPlace(id, ctx), placeNow(place, ctx), isOnSheet(pos), placeTitle(photo, drawings)
// - cameraPhotos(points, ctx) — the photos behind the camera of a mark: of the points themselves and of their open problems
// - layoutCameras(), cameraAt(), boxGap() — where the cameras stand on the screen and which one a tap means
// - placeMove() — the writes of a camera dragged to another place of its sheet
// - movePlaces() — the writes that take the places along to a new version of the drawing
import { isPlacePhoto, sortPhotos } from './photos.js';
import { isOpenMark } from './problems.js';
import { onDrawing } from './plan.js';
import { movePos } from './sheetfit.js';

// ---------- places ----------
const movedAt = (p) => Number(p.place.movedAt) || 0;
/** Where the camera of these photos stands: the last move wins, whoever made it; every phone must choose the same one, so ties go by the id */
export const photosPlace = (photos) => [...photos].sort((a, b) => movedAt(b) - movedAt(a) || (a.id < b.id ? -1 : 1))[0]?.place || null;
/** A place beyond the edge of its sheet has no camera (a new version of the drawing may be cut smaller); its photos stay in «Фото проекта» */
export const isOnSheet = ({ x, y, pw, ph }) => !(pw > 0 && ph > 0) || (x >= 0 && y >= 0 && x <= pw && y <= ph);
export const photosOfPlace = (id, ctx) => ctx.photosByPlace?.get(id) || [];
/** The places with a camera on a drawing → [{ id, pos, movedAt, photos }] */
export const placesOn = (ctx, drawing) => [...(ctx.photosByPlace || new Map()).values()].map((photos) => ({ ...photosPlace(photos), photos })).filter((p) => onDrawing(p, drawing) && isOnSheet(p.pos));
/** The place as it is at the moment: another phone may have moved it while the photo was being taken */
export const placeNow = (place, ctx) => photosPlace(photosOfPlace(place.id, ctx)) || place;
/** The name of the drawing a photo of a place is on; a drawing taken out of the project is known by its file */
export function placeTitle(photo, drawings) {
  const d = (drawings || []).find((x) => !x.deleted && onDrawing({ pos: photo.place.pos }, x));
  return d?.title || d?.name || photo.place.pos?.sheet || '';
}

// ---------- the camera by a point ----------
/** points — those of one mark. A photo that several of them share is there once; the photos of solved problems are not */
export function cameraPhotos(points, ctx) {
  const files = new Set();
  return sortPhotos(points.flatMap((p) => {
    const open = new Set((ctx.marksByPoint?.get(p.id) || []).filter(isOpenMark).map((m) => m.id));
    return (ctx.photosByPoint?.get(p.id) || []).filter((x) => !x.markId || open.has(x.markId));
  })).filter((x) => !files.has(x.file) && files.add(x.file));
}

// ---------- on the screen, in px ----------
const WIDE = { place: [20, 30, 10], point: [15, 22, 7.5] };   // the smallest and the largest width, and how it grows with the zoom
const HEIGHT = 0.8;
const CLOSE_UP = 0.6;    // from this zoom on every point with photos has its camera (the tags of points begin there too)
const REACH = 12;        // a finger this near to a camera still means it
const boxAt = (x, y, w, h) => [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
const meet = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
/** How far a place of the screen is from a box [x0, y0, x1, y1], 0 — inside */
export const boxGap = (b, x, y) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3]));

/**
 * Where the cameras are drawn. s — the zoom; places — [{ id, x, y, … }], a camera stands right on its place; marks — every mark on the screen: [{ box, points, photos }], `photos` empty — no camera.
 * A camera of a mark stands at a free corner of it; on the whole sheet it is left out when every corner would cover a neighbour.
 * → [{ kind: 'place' | 'point', item, x, y, w, h, box }], in the order of drawing
 */
export function layoutCameras({ s, places, marks }) {
  const sizeOf = (kind) => { const [min, max, k] = WIDE[kind]; const w = Math.round(Math.min(max, Math.max(min, k * s))); return [w, Math.round(w * HEIGHT)]; };
  const camera = (kind, item, x, y) => { const [w, h] = sizeOf(kind); return { kind, item, x, y, w, h, box: boxAt(x, y, w, h) }; };
  const own = places.map((p) => camera('place', p, p.x, p.y)); const out = [];
  const [w, h] = sizeOf('point');
  marks.filter((m) => m.photos.length).forEach((m) => {
    const [x0, y0, x1, y1] = m.box; const right = x1 + w / 2 + 1; const left = x0 - w / 2 - 1; const top = y0 - h * 0.2; const bottom = y1 + h * 0.2; const mid = (x0 + x1) / 2;
    const spots = [[right, top], [left, top], [right, bottom], [left, bottom], [mid, y0 - h / 2 - 1], [mid, y1 + h / 2 + 1]].map(([x, y]) => camera('point', m, x, y));
    const free = spots.find((c) => !marks.some((o) => o !== m && meet(c.box, o.box)) && ![...own, ...out].some((o) => meet(c.box, o.box)));
    if (free || s > CLOSE_UP) out.push(free || spots[0]);
  });
  return [...own, ...out];
}

/** The camera a tap means, or null. markGap — how far the tap is from the mark it would hit otherwise: the nearer of the two wins, and a camera lies on top */
export function cameraAt(cameras, x, y, markGap = Infinity) {
  let best = null; let least = Math.min(REACH, markGap);
  cameras.forEach((c) => { const gap = boxGap(c.box, x, y); if (gap <= least) { best = c; least = gap; } });
  return best;
}

// ---------- a camera moved by a finger ----------
/**
 * The camera of `place` (as it is on the screen) is put at x, y of its sheet. photos — every photo record of the project: the deleted ones of the place move too, so that they
 * come back to it. → { place, ops }: the place with its new position and the writes of one save. The move is later than every one known here, whatever the clock of this phone says.
 */
export function placeMove(photos, place, x, y, now) {
  const list = photos.filter((p) => isPlacePhoto(p) && !p.gone && p.place.id === place.id);
  const moved = { id: place.id, pos: { ...place.pos, x: +x.toFixed(1), y: +y.toFixed(1) }, movedAt: Math.max(now, ...list.map((p) => movedAt(p) + 1)) };
  return { place: moved, ops: list.map((p) => ({ coll: 'photos', id: p.id, data: { place: moved } })) };
}

// ---------- a new version of the drawing ----------
/**
 * photos — every photo record of the project: the deleted ones of a place move too, so that they come back to the right sheet. fits — page of the old sheet → the fit (sheetfit.js).
 * → { ops, moved, off }: the writes, how many places with a photo moved and how many of them are beyond the edge of the new sheet. A page without a fit keeps its places on the old drawing.
 */
export function movePlaces(photos, drawing, fits, sheet, now) {
  const groups = new Map(); photos.filter((p) => isPlacePhoto(p) && !p.gone).forEach((p) => groups.set(p.place.id, [...(groups.get(p.place.id) || []), p]));
  const out = { ops: [], moved: 0, off: 0 };
  groups.forEach((list, id) => {
    const at = photosPlace(list); const fit = onDrawing(at, drawing) && fits.get(at.pos.page || 0); if (!fit) return;
    const pos = movePos(at.pos, fit, sheet, fit.newPage);
    out.ops.push(...list.map((p) => ({ coll: 'photos', id: p.id, data: { place: { id, pos, movedAt: now } } })));
    if (list.every((p) => p.deleted)) return;
    out.moved++; if (!isOnSheet(pos)) out.off++;
  });
  return out;
}
