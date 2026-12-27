// The problem list of the management folder: every open problem of a project made into the input of the Hebrew PDF, and the fingerprint that says whether the file must be made anew (spec 13 § 6).
// Pure: the drawing files, their rooms and the photos are asked of the caller. Used by src/app/views/managersfolder.js («🔄 Обновить всё сейчас») and by the night job (scripts/server-tables-lib.mjs),
// so both make the same file; the cards are problemcards.js, their words problemfile.js, the file itself src/tohnit/problempdf.js.
//
// Contents:
// - PROBLEMS_FILE — the name of the file in the folder
// - folderProblems(ctx, project) → { rows, drawings, used, heights } — what the file is made of
// - folderHash(list, …) — the fingerprint; folderInput(list, …) — the input of problemPdf()
import { problemRows } from './problemlist.js';
import { problemCards, pageHeights, pageKey, markKey, drawingOf } from './problemcards.js';
import { problemFile, filePhotos, photoSide } from './problemfile.js';
import { sortedDrawings } from './plan.js';
import { israelNow } from './urgent.js';
import { hashOf } from './managers.js';

export const PROBLEMS_FILE = 'תקלות פתוחות.pdf';
// +1 when the look of the file changes, so the files in the folders are made anew
const LOOK = 2;

/** drawings — all of the project, used — those with a listed point */
export function folderProblems(ctx, project) {
  const rows = problemRows(ctx); const drawings = sortedDrawings(project?.drawings);
  const used = [...new Set(rows.map((r) => drawingOf(r.point, drawings)).filter(Boolean))];
  return { rows, drawings, used, heights: pageHeights([...ctx.points.values()], drawings) };
}

// the type icons the file draws beside points added on site: type → { png, w, h }
function iconsOf(cards, project) {
  const all = project?.typeIcons || {};
  return Object.fromEntries(cards.flatMap((c) => c.frames).filter((f) => all[f.icon]?.png).map((f) => [f.icon, all[f.icon]]));
}

/**
 * The same hash — the file in the folder is still right. It needs no drawing file and no photo: the rooms follow from the files of the drawings and the places of the points, and a photo from its key and its arrows, which are in it.
 * While there are open problems it holds Israel's day, because «לפני N ימים» grows by itself; an empty list is not made again every night.
 */
export function folderHash({ rows, drawings, used, heights }, { ctx, project, now }) {
  const cards = problemCards(rows, { ctx, drawings, heights });
  const data = { ...problemFile(cards, { ctx, project, now }), updated: '' };
  const places = rows.map(({ point: p }) => [p.id,
    p.pos ? [p.pos.sheet, p.pos.page || 0, p.pos.x, p.pos.y, p.pos.w || 0, p.pos.h || 0] : null,
    p.piece?.box ? [p.piece.sheet, p.piece.page || 0, ...p.piece.box] : null]);
  const files = used.map((d) => [d.id, d.name, d.addedAt || '', d.size || 0, d.fileId || '']);
  const icons = Object.entries(iconsOf(cards, project)).map(([type, ic]) => [type, ic.png, ic.w || 0, ic.h || 0]);
  return hashOf([LOOK, rows.length ? israelNow(now).day : '', data, places, files, icons]);
}

/**
 * The input of problemPdf(). bytesOf(drawing) → its PDF, or null: its cards then have no picture. roomsOf(drawing, bytes, page, height, marks) → the rooms of the marks, in their order;
 * when it fails the cards of that page get fixed pieces and onError(drawing, error) is told. The drawings are taken one after another.
 * photoOf({ id, file, arrows }, side) → the photo as src/tohnit/photojpeg.js makes it, or null: it has not reached the server yet, so the file goes without it. One after another too.
 */
export async function folderInput({ rows, drawings, used, heights }, { ctx, project, now, bytesOf, roomsOf, photoOf = async () => null, onError = () => {} }) {
  const files = {}; const rooms = new Map();   // `page key|mark key` → room
  for (const d of used) {
    const bytes = await bytesOf(d); if (!bytes) continue;
    files[d.id] = bytes;
    const pages = new Map();   // page → mark key → place
    rows.forEach(({ point }) => {
      if (drawingOf(point, drawings) !== d) return;
      const page = point.pos.page || 0; const marks = pages.get(page) || pages.set(page, new Map()).get(page); marks.set(markKey(point.pos), point.pos);
    });
    for (const [page, marks] of pages) {
      try {
        const found = await roomsOf(d, bytes, page, heights.get(pageKey(d, page)), [...marks.values()]);
        [...marks.keys()].forEach((key, i) => rooms.set(`${pageKey(d, page)}|${key}`, found[i]));
      } catch (e) { onError(d, e); }
    }
  }
  const roomOf = (point, d) => rooms.get(`${pageKey(d, point.pos.page)}|${markKey(point.pos)}`) || null;
  const cards = problemCards(rows, { ctx, drawings, heights, roomOf });
  const file = problemFile(cards, { ctx, project, now }); const photos = filePhotos(file); const pictures = {};
  for (const p of photos) { const bytes = await photoOf(p, photoSide(photos.length)); if (bytes) pictures[p.id] = bytes; }
  return { ...file, files, pictures, icons: iconsOf(cards, project) };
}
