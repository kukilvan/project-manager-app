// The photos in «PDF с номерами» (idea 033, ADR 0032): the cameras on the drawing and a page per photo at the end of the file, linked there and back.
// Takes the plain data of src/domain/drawingphotos.js with the bytes of photojpeg.js; called by numbered.js, which draws the marks the cameras stand beside. Works on the MuPDF module passed in.
// Google Drive's viewer follows a link that is a GoTo action and, on a computer, not one that is a plain destination (tried by the owner, 2027-01-01): createLink() writes actions.
//
// Contents:
// - openPhotos(mupdf, photos, pages) — the cameras and pictures that can be shown, or null
// - placeCameras(set, marks) — where the cameras of a page stand: as on the screen of the app, photoplaces.js
// - drawCamera(page, camera) — the annotation of a camera; numbered.js draws it into the page
// - addPhotoPages(mupdf, doc, set) — the pages; linkPhotos(doc, set, done) — the links, after everything else
import { layoutCameras } from '../domain/photoplaces.js';
import { drawHe, wrapHe, widthHe } from './hebrew.js';

const BACK = 'חזרה לתוכנית';
const W = 420; const PAD = 14; const PHOTO = { w: W - 2 * PAD, h: 520 };   // a photo about three screens wide at the zoom a camera is tapped at: viewers that keep the zoom show a part worth seeing
const ROW = 20;             // a line of links above the photo
const BEFORE = [70, 110];   // the link back names a place this far before the camera: a viewer puts it into its top left corner
const REACH = 2;            // a finger beside the camera still means it
const INK = [0.1, 0.1, 0.12]; const RED = [0.88, 0.07, 0.14]; const GREY = [0.35, 0.35, 0.4]; const BLUE = [0.04, 0.33, 0.75];

/** photos — of drawingPhotos() with bytes: { id → JPEG }; pages — of the drawing. A camera without a picture at hand is left out, and so is a picture without a camera */
export function openPhotos(mupdf, photos, pages) {
  const images = new Map();
  (photos?.pictures || []).forEach(({ id }) => { const b = photos.bytes?.[id]; try { if (b) images.set(id, new mupdf.Image(b)); } catch { /* not a picture */ } });
  const cameras = (photos?.cameras || []).filter((c) => c.page < pages).map((c) => ({ ...c, pictures: c.pictures.filter((id) => images.has(id)) })).filter((c) => c.pictures.length);
  if (!cameras.length) return null;
  const pictures = photos.pictures.map((p) => ({ ...p, image: images.get(p.id), cameras: cameras.filter((c) => c.pictures.includes(p.id)) })).filter((p) => p.cameras.length);
  return { cameras, pictures, close: () => images.forEach((im) => im.destroy()) };
}

// ---------- on the drawing ----------
/** page — its number; marks — Map(`page|x|y` → [x0, y0, x1, y1]) of the frames and circles on it. Every camera gets its `box`. → the boxes */
export function placeCameras(set, page, marks) {
  const own = set.cameras.filter((c) => c.page === page); if (!own.length) return [];
  const byMark = new Map(own.filter((c) => c.kind === 'point').map((c) => [`${c.page}|${Math.round(c.x)}|${Math.round(c.y)}`, c]));
  const list = layoutCameras({ s: 1, places: own.filter((c) => c.kind === 'place'), marks: [...marks].map(([key, box]) => ({ box, camera: byMark.get(key), photos: byMark.get(key)?.pictures || [] })) });
  return list.map(({ kind, item, box }) => { (kind === 'place' ? item : item.camera).box = box; return box; });
}

const num = (v) => +v.toFixed(3);
const roundRect = (x, y, w, h, r) => { const k = 0.4477 * r; const a = (...v) => v.map(num).join(' ');
  return `${a(x + r, y)} m ${a(x + w - r, y)} l ${a(x + w - k, y, x + w, y + k, x + w, y + r)} c ${a(x + w, y + h - r)} l ${a(x + w, y + h - k, x + w - k, y + h, x + w - r, y + h)} c `
    + `${a(x + r, y + h)} l ${a(x + k, y + h, x, y + h - k, x, y + h - r)} c ${a(x, y + r)} l ${a(x, y + k, x + k, y, x + r, y)} c h`; };
const circle = (x, y, r) => roundRect(x - r, y - r, 2 * r, 2 * r, r);
// the camera of the app (drawCameras of src/app/views/plandraw.js): violet on a free place, pale by a point
const VIOLET = '0.427 0.157 0.851 rg'; const PALE = '0.867 0.839 0.996 rg'; const WHITE = '1 1 1 rg';
const LOOK = { place: { edge: WHITE, body: VIOLET, lens: WHITE, dot: VIOLET }, point: { edge: VIOLET, body: PALE, lens: VIOLET, dot: PALE } };
const EDGE = 1;
// A page that is turned turns what is drawn on it: the picture is turned the other way
const UPRIGHT = { 0: [1, 0, 0, 1, 0, 0], 90: [0, 1, -1, 0, 0, 0], 180: [-1, 0, 0, -1, 0, 0], 270: [0, -1, 1, 0, 0, 0] };

/** → the annotation */
export function drawCamera(page, { kind, box: [x0, y0, x1, y1] }) {
  const w = x1 - x0; const h = y1 - y0; const look = LOOK[kind]; const body = h * 0.84; const lens = body / 2;   // from the bottom up
  const shape = (pad) => `${roundRect(-pad, -pad, w + 2 * pad, body + 2 * pad, w * 0.16 + pad)} f ${roundRect(w * 0.3 - pad, h * 0.7 - pad, w * 0.4 + 2 * pad, h * 0.3 + 2 * pad, w * 0.06 + pad)} f`;
  const ops = [look.edge, shape(EDGE), look.body, shape(0), look.lens, `${circle(w / 2, lens, body * 0.3)} f`, look.dot, `${circle(w / 2, lens, body * 0.15)} f`].join('\n');
  const a = page.createAnnotation('Stamp'); a.setRect([x0 - EDGE, y0 - EDGE, x1 + EDGE, y1 + EDGE]);
  const turned = page.getObject().getInheritable('Rotate'); const by = turned.isNull() ? 0 : ((turned.asNumber() % 360) + 360) % 360;
  a.setAppearance('N', null, UPRIGHT[by] || UPRIGHT[0], [-EDGE, -EDGE, w + EDGE, h + EDGE], {}, ops);
  return a;
}

// ---------- the pages ----------
// The words of a picture: whose it is, the problems, the date and which one of its camera it is
function captionOf(mupdf, p) {
  const only = p.cameras.length === 1 ? p.cameras[0].pictures : []; const nth = only.length > 1 ? `תמונה ${only.indexOf(p.id) + 1} מתוך ${only.length}` : '';
  const wrap = (s, size, h, color) => wrapHe(mupdf, s, size, PHOTO.w).map((t) => ({ s: t, size, h, color }));
  return [...wrap(p.names.join(', '), 13, 18, INK), ...p.problems.flatMap((s) => wrap(s, 12, 17, RED)), ...wrap([p.date, nth].filter(Boolean).join(' · '), 10, 15, GREY)];
}

/** Puts the pages at the end of the file: the links back in the upper left corner, the photo, its words */
export function addPhotoPages(mupdf, doc, set) {
  set.first = doc.countPages();
  const buf = new mupdf.Buffer(); const writer = new mupdf.DocumentWriter(buf, 'pdf', ''); const I = mupdf.Matrix.identity;
  set.pictures.forEach((p) => {
    const iw = p.image.getWidth(); const ih = p.image.getHeight(); const s = Math.min(PHOTO.w / iw, PHOTO.h / ih); const w = iw * s; const h = ih * s;
    const words = captionOf(mupdf, p); const top = 8 + p.cameras.length * ROW + 4;
    const dev = writer.beginPage([0, 0, W, Math.ceil(top + h + 8 + words.reduce((n, l) => n + l.h, 0) + 10)]);
    p.back = p.cameras.map((camera, i) => {
      const text = p.cameras.length > 1 ? `${BACK}: ${camera.names.length ? camera.names.join(', ') : camera.key.startsWith('place') ? 'מקום' : ''}` : BACK; const line = wrapHe(mupdf, text, 13, PHOTO.w)[0];
      const width = widthHe(mupdf, line, 13); const y = 8 + i * ROW; drawHe(mupdf, dev, line, { right: PAD + width, y: y + 14, size: 13, color: BLUE });
      const u = new mupdf.Path(); u.rect(PAD, y + 16.5, PAD + width, y + 17.3); dev.fillPath(u, false, I, mupdf.ColorSpace.DeviceRGB, BLUE, 1); u.destroy();
      return { camera, box: [0, i ? y : 0, PAD + width + 12, y + ROW] };
    });
    dev.fillImage(p.image, [w, 0, 0, h, (W - w) / 2, top], 1);
    let y = top + h + 8; words.forEach((l) => { y += l.h; drawHe(mupdf, dev, l.s, { right: W - PAD, y: y - 4, size: l.size, color: l.color }); });
    writer.endPage();
  });
  writer.close();
  const pages = mupdf.Document.openDocument(buf.asUint8Array().slice(), 'application/pdf').asPDF(); buf.destroy();
  const map = doc.newGraftMap(); set.pictures.forEach((p, i) => map.graftPage(-1, pages, i));   // one map: the pages share their fonts
  pages.destroy();
}

/** The links there and back. They come after every other link of the page, so the camera wins over the row of its point. done(link, camera) — puts the link into the layer of the cameras */
export function linkPhotos(doc, set, done) {
  const go = (page, x, y) => doc.formatLinkURI({ type: 'XYZ', chapter: 0, page, x, y, width: 0, height: 0, zoom: 0 });   // zoom 0 — as it is on the screen
  const pages = new Map(); const pageOf = (i) => pages.get(i) || pages.set(i, doc.loadPage(i)).get(i);
  const at = new Map(set.pictures.map((p, i) => [p.id, set.first + i]));
  set.cameras.forEach((c) => {
    const page = pageOf(c.page); const [x0, y0, x1, y1] = c.box; page.createLink([x0 - REACH, y0 - REACH, x1 + REACH, y1 + REACH], go(at.get(c.pictures[0]), 0, 0));
    const all = page.getObject().get('Annots'); done(all.get(all.length - 1));
  });
  set.pictures.forEach((p) => p.back.forEach(({ camera: c, box }) => pageOf(at.get(p.id)).createLink(box, go(c.page, Math.max(0, (c.box[0] + c.box[2]) / 2 - BEFORE[0]), Math.max(0, (c.box[1] + c.box[3]) / 2 - BEFORE[1])))));
}
