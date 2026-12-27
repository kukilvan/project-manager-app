// The Hebrew PDF of open problems (spec 13 § 4): a card per place with a piece of the drawing and the photos, then the customer's own pages with the same numbered frames, linked there and back.
// Takes the plain data of src/domain/problemfile.js and the bytes of the drawings; the lines are drawn by hebrew.js, the photos come ready from photojpeg.js, the numbers and names stand where problemcards.js puts them, as in the preview.
// Works on the MuPDF module passed in: the worker's command `problems`, later the night job.
//
// Contents:
// - problemPdf(mupdf, input) → the bytes of the file
// - linesOf(), photoRows(), layout() — the lines and the photos of a card and which part of a card stands on which page
// - drawMarks() — frames, numbers, the icons and names the drawing does not have: on a picture and on the full plan
// - addLayers(), buildPlan() — the customer's page with its layers, enlarged, and the marks over it
import { drawHe, wrapHe, widthHe } from './hebrew.js';
import { numberSpots, tagSpots } from '../domain/problemcards.js';

const W = 595; const H = 842; const TOP = 36; const BOTTOM = H - 32;
const CARD = { x0: 30, x1: W - 30, pad: 12, gap: 10 }; const RIGHT = CARD.x1 - 14; const LEFT = CARD.x0 + CARD.pad;
const PIC = { w: 290, h: 210, caption: 7, px: 3, jpeg: 80 };   // the largest picture and caption in it, pt; pixels per pt
// the photos under the picture, two in a row: a cell, the box of a photo that lies (an upright one has it turned), under it the numbers of its points
const PHOTO = { cell: 140, long: 140, short: 105, gap: 10, below: 8, badge: 6, step: 15 };
// The full plan. The viewer of the iPhone does not carry out the zoom a link asks for: it keeps the zoom of the screen and puts the named place into the top left corner. So no zoom is asked for;
// the plan itself is enlarged until a sheet as wide as a card holds `heights` caption heights, and the named place stands `dx`, `dy` before the mark. That is a third of a screen that shows a card at its full width, the middle
// of one zoomed in one and a half times, and still on the screen at three times: the more a person has zoomed in before the tap, the farther the mark goes to the right and down. The white margins let a mark at the edge of the drawing stand there too; `most` — PDF allows sheets up to 14,400
const PLAN = { heights: 36, dx: 190, dy: 330, mx: 300, my: 480, most: 13000 };
const LINK = 'הצג בתוכנית המלאה'; const MORE = 'המשך'; const LINK_H = 22;
const RED = [0.88, 0.07, 0.14]; const BLUE = [0.04, 0.33, 0.75]; const GREY = [0.35, 0.35, 0.4]; const INK = [0.1, 0.1, 0.12]; const WHITE = [1, 1, 1];

// ---------- drawing ----------
function painter(mupdf) {
  const I = mupdf.Matrix.identity; const RGB = mupdf.ColorSpace.DeviceRGB;
  const rect = ([x0, y0, x1, y1]) => { const p = new mupdf.Path(); p.rect(x0, y0, x1, y1); return p; };
  const fill = (dev, box, color) => { const p = rect(box); dev.fillPath(p, false, I, RGB, color, 1); p.destroy(); };
  const stroke = (dev, box, color, lineWidth) => {
    const p = rect(box); const s = new mupdf.StrokeState({ lineCap: 'Butt', lineJoin: 'Miter', lineWidth, miterLimit: 10, dashPhase: 0, dashPattern: [] });
    dev.strokePath(p, s, I, RGB, color, 1); p.destroy(); s.destroy();
  };
  const text = (dev, s, o) => drawHe(mupdf, dev, s, o);
  const under = (dev, box) => fill(dev, [box[0], box[3] - 1.4, box[2], box[3] - 0.7], BLUE);
  function badge(dev, n, x, y, r) {
    const k = 0.5523 * r; const p = new mupdf.Path();
    p.moveTo(x + r, y); p.curveTo(x + r, y + k, x + k, y + r, x, y + r); p.curveTo(x - k, y + r, x - r, y + k, x - r, y); p.curveTo(x - r, y - k, x - k, y - r, x, y - r); p.curveTo(x + k, y - r, x + r, y - k, x + r, y); p.closePath();
    dev.fillPath(p, false, I, RGB, RED, 1); p.destroy();
    const s = String(n); const size = r * [1.4, 1.15, 0.9][Math.min(s.length, 3) - 1];
    text(dev, s, { right: x + widthHe(mupdf, s, size) / 2, y: y + size * 0.36, size, color: WHITE });
  }
  return { rect, fill, stroke, text, under, badge, clip: (dev, box) => { const p = rect(box); dev.clipPath(p, false, I); p.destroy(); } };
}

/**
 * The marks of a card on its picture or of all cards on the full plan. at(x, y) — a place of the drawing on the page, k — pt per unit of the drawing;
 * clip — what of the drawing is shown; icons — type → { image, w, h }
 */
function drawMarks(mupdf, dev, pen, frames, { at, k, clip, height, icons, line }) {
  const pad = 1.5; const radius = Math.max(1.1 * height, 6.5 / k);
  const boxes = frames.map((f) => ({ box: [f.box[0] - pad, f.box[1] - pad, f.box[2] + pad, f.box[3] + pad] }));
  frames.forEach((f) => { const ic = f.icon && icons.get(f.icon); if (ic) dev.fillImage(ic.image, [ic.w * k, 0, 0, ic.h * k, ...at(f.x - ic.w / 2, f.y - ic.h / 2)], 1); });
  boxes.forEach(({ box }) => pen.stroke(dev, [...at(box[0], box[1]), ...at(box[2], box[3])], RED, line));
  const spots = numberSpots(boxes, clip, radius);
  const size = Math.max(height * k, 7); const row = size * 1.2; const gap = size * 0.3;
  const sizes = frames.map(({ tag }) => (tag.length ? [(Math.max(...tag.map((t) => widthHe(mupdf, t, size))) + 2 * gap) / k, (tag.length * row + gap) / k] : null));
  tagSpots(boxes, sizes, spots, clip, radius).forEach((spot, i) => {
    if (!spot) return;
    const [x, y] = at(...spot); const box = [x, y, x + sizes[i][0] * k, y + sizes[i][1] * k];
    pen.fill(dev, box, WHITE); pen.stroke(dev, box, RED, line / 2);
    frames[i].tag.forEach((t, n) => pen.text(dev, t, { right: x + gap + widthHe(mupdf, t, size), y: y + gap / 2 + row * (n + 0.5) + size * 0.36, size, color: INK }));
  });
  spots.forEach((spot, i) => { if (spot) pen.badge(dev, frames[i].n, ...at(...spot), radius * k); });
  // what a finger may tap: the frame with its number
  return boxes.map(({ box: b }, i) => (spots[i] ? [Math.min(b[0], spots[i][0] - radius), Math.min(b[1], spots[i][1] - radius), Math.max(b[2], spots[i][0] + radius), Math.max(b[3], spots[i][1] + radius)] : b));
}

// ---------- the lines of a card ----------
// { h, s, size, color, n?, phone?, group?, head?, keep? }; head — the problem, named again when its points go on in the next card; keep — the line does not stay at the end of a page without what follows
function linesOf(mupdf, card, width, note) {
  const wrap = (s, size, w = width) => wrapHe(mupdf, s, size, w); const out = [];
  wrap(card.room, 14).forEach((s) => out.push({ s, size: 14, h: 20, color: INK, keep: true }));
  if (note) wrap(note, 11).forEach((s) => out.push({ s, size: 11, h: 18, color: GREY, keep: true }));
  card.groups.forEach((g, group) => {
    const add = (line) => out.push({ group, ...line });
    wrap(g.problem, 13).forEach((s) => add({ s, size: 13, h: 18, color: RED, head: true, keep: true }));
    g.points.forEach((p) => wrap(p.text, 11.5, p.n ? width - 19 : width).forEach((s, i) => add({ s, size: 11.5, h: 17, color: INK, in: p.n ? 19 : 0, n: i ? null : p.n })));
    if (g.solver) {
      const own = wrap(['לטיפול:', g.solver.text].filter(Boolean).join(' '), 11); const { phone, call } = g.solver;
      own.forEach((s) => add({ s, size: 11, h: 16, color: INK }));
      if (phone) {
        const last = out[out.length - 1]; const free = width - widthHe(mupdf, last.s, 11) - 6;
        if (widthHe(mupdf, phone, 11) <= free) Object.assign(last, { phone, call }); else add({ s: '', size: 11, h: 16, color: INK, phone, call });
      }
    }
    if (g.added) out.slice(-3).forEach((l) => { if (l.group === group) l.keep = true; });   // the date stays with its problem
    if (g.added) wrap(g.added, 10).forEach((s) => add({ s, size: 10, h: 15, color: GREY }));
    if (out.length) { out[out.length - 1].h += 8; }
  });
  return out;
}
const heightOf = (lines) => lines.reduce((n, l) => n + l.h, 0);

/** The photos of a card, two in a row → [{ h, cells: [{ image, w, h, ns, names: [lines] }] }]; a photo whose picture is not at hand is left out */
function photoRows(mupdf, card, images) {
  const cells = card.photos.filter((p) => images.has(p.id)).map((p) => {
    const image = images.get(p.id); const [iw, ih] = [image.getWidth(), image.getHeight()]; const [bw, bh] = iw >= ih ? [PHOTO.long, PHOTO.short] : [PHOTO.short, PHOTO.long]; const s = Math.min(bw / iw, bh / ih);
    const names = p.names.length ? wrapHe(mupdf, p.names.join(', '), 9, PHOTO.cell) : []; const perRow = Math.floor(PHOTO.cell / PHOTO.step);
    return { image, w: iw * s, h: ih * s, ns: p.ns, names, below: 4 + Math.ceil(p.ns.length / perRow) * PHOTO.step + names.length * 12 };
  });
  const rows = []; for (let i = 0; i < cells.length; i += 2) { const two = cells.slice(i, i + 2); rows.push({ cells: two, h: Math.max(...two.map((c) => c.h + c.below)) + PHOTO.below }); }
  return rows;
}
const rowsHeight = (rows) => rows.reduce((n, r) => n + r.h, 0);

/** Which part of which card stands where → pages of parts [{ card, lines, rows, y, h, first }]; a card that does not fit goes on in the next one with «המשך», its lines and its photos each from where they stopped */
function layout(cards, firstTop) {
  const pages = [[]]; let y = firstTop;
  const next = () => { pages.push([]); y = TOP; };
  // the left side: the picture and the photos under it; the right side: the lines and the link
  const picHeight = (c, first) => (first && c.pic ? c.pic.h : 0);
  const leftHeight = (c, rows, first) => { const pic = picHeight(c, first); return pic || rows.length ? 2 * CARD.pad + pic + (pic && rows.length ? PHOTO.gap : 0) + rowsHeight(rows) : 0; };
  const partHeight = (c, lines, rows, first) => Math.max(leftHeight(c, rows, first), CARD.pad + 6 + heightOf(lines) + (c.pic ? LINK_H : 4));
  const put = (c, lines, rows, first) => { const h = partHeight(c, lines, rows, first); pages[pages.length - 1].push({ card: c, lines, rows, y, h, first }); y += h + CARD.gap; };
  for (const c of cards) {
    let { lines, rows } = c; let first = true;
    for (;;) {
      if (y + partHeight(c, lines, rows, first) <= BOTTOM) { put(c, lines, rows, first); break; }
      const fresh = y === TOP;
      if (!fresh && TOP + partHeight(c, lines, rows, first) <= BOTTOM) { next(); continue; }
      // longer than a page: as many lines and photos as fit here, but not a card of two lines at the end of a page
      const space = BOTTOM - y; let n = 0; let h = partHeight(c, [], [], false);
      while (n < lines.length && h + lines[n].h <= space) { h += lines[n].h; n += 1; }
      if (n < lines.length) while (n > 0 && lines[n - 1].keep) n -= 1;
      if (!fresh && ((n < lines.length && n < 6) || leftHeight(c, rows.slice(0, 1), first) > space)) { next(); continue; }
      n = Math.max(1, n);
      let m = 0; while (m < rows.length && leftHeight(c, rows.slice(0, m + 1), first) <= space) m += 1;
      if (fresh && !m && n >= lines.length) m = 1;   // something goes on with every page
      const rest = lines.slice(n); put(c, lines.slice(0, n), rows.slice(0, m), first); next(); first = false; rows = rows.slice(m);
      const again = rest.length && rest[0].group === lines[n - 1].group ? c.lines.filter((l) => l.group === rest[0].group && l.head) : [];   // the problem is named once more
      lines = [{ s: [c.room, MORE].filter(Boolean).join(' · '), size: 14, h: 20, color: INK, keep: true }, ...again, ...rest];
    }
  }
  return pages;
}

// ---------- the full plan ----------
const array = (doc, dict, key) => { const a = dict.get(key); if (!a.isNull()) return a; const made = doc.newArray(); dict.put(key, made); return dict.get(key); };
const each = (a, fn) => { if (a.isArray()) for (let i = 0; i < a.length; i++) fn(a.get(i)); };
/** The layers of a drawing go into the file as the drawing keeps them: those it switches off stay off, also when two drawings come together */
function addLayers(out, src, map) {
  const from = src.getTrailer().get('Root', 'OCProperties'); if (from.isNull()) return;
  const root = out.getTrailer().get('Root'); if (root.get('OCProperties').isNull()) root.put('OCProperties', { OCGs: [], D: { Order: [], OFF: [] } });
  const to = root.get('OCProperties'); const all = array(out, to, 'OCGs'); const D = to.get('D'); const d = from.get('D');
  const copy = (list, key) => each(list, (o) => array(out, D, key).push(map.graftObject(o)));
  each(from.get('OCGs'), (o) => all.push(map.graftObject(o)));
  if (d.isNull()) return;
  copy(d.get('Order'), 'Order'); copy(d.get('AS'), 'AS'); copy(d.get('RBGroups'), 'RBGroups'); copy(d.get('Locked'), 'Locked');
  if (d.get('BaseState').isName() && d.get('BaseState').asName() === 'OFF') {   // «all off but these»: in a shared file it is said layer by layer
    const on = new Set(); each(d.get('ON'), (o) => on.add(o.asIndirect()));
    each(from.get('OCGs'), (o) => { if (!on.has(o.asIndirect())) array(out, D, 'OFF').push(map.graftObject(o)); });
  } else copy(d.get('OFF'), 'OFF');
}
/**
 * Makes the page of a full plan: the customer's page, enlarged, with white margins and the marks over it (they were drawn as a page of the file, `marks`). Both become objects laid on an upright page,
 * so a turned page, its own origin and its patterns stay right. k — how much it is enlarged; size — of the customer's page as it is seen
 */
function buildPlan(mupdf, out, plan, marks, { k, size: [, , w, h] }) {
  const M = mupdf.Matrix; const page = out.loadPage(plan); const seen = page.getTransform(); const obj = page.getObject();   // seen — from the page as it is written to the page as it is seen, y down
  const parts = []; const old = obj.get('Contents');
  if (old.isArray()) each(old, (c) => parts.push(c.readStream().asUint8Array().slice())); else if (!old.isNull()) parts.push(old.readStream().asUint8Array().slice());
  const drawing = new Uint8Array(parts.reduce((n, c) => n + c.length + 1, 0)).fill(10); let at = 0; parts.forEach((c) => { drawing.set(c, at); at += c.length + 1; });
  const form = (stream, box, resources, group) => out.addStream(stream, { Type: out.newName('XObject'), Subtype: out.newName('Form'), BBox: box, Resources: resources.isNull() ? {} : resources, ...(group.isNull() ? {} : { Group: group }) });
  const from = form(drawing, mupdf.Rect.transform([0, 0, w, h], M.invert(seen)), obj.get('Resources'), obj.get('Group'));
  const over = form(marks.get('Contents').readStream(), [0, 0, w, h], marks.get('Resources'), marks.get('Group'));
  const paper = [k, 0, 0, -k, PLAN.mx, PLAN.my + h * k]; const cm = (m) => `${m.map((v) => +v.toFixed(5)).join(' ')} cm`;   // from the page as it is seen to the sheet
  ['CropBox', 'BleedBox', 'TrimBox', 'ArtBox', 'UserUnit', 'Group'].forEach((key) => obj.delete(key));
  obj.put('Rotate', 0); obj.put('MediaBox', [0, 0, w * k + 2 * PLAN.mx, h * k + 2 * PLAN.my]);
  obj.put('Resources', { XObject: { PMPlan: from, PMMarks: over } });
  obj.put('Contents', out.addStream(`q ${cm(M.concat(seen, paper))} /PMPlan Do Q\nq ${cm(M.concat([1, 0, 0, -1, 0, h], paper))} /PMMarks Do Q\n`, {}));
}

/**
 * input — the data of problemFile() with files: { drawing id → bytes }, icons: { type → { png: data URL, w, h } } and pictures: { photo id → JPEG of photojpeg.js }.
 * A drawing without its bytes: its cards say so and have no picture. A photo without its picture is left out.
 * → the PDF (Uint8Array)
 */
export function problemPdf(mupdf, input) {
  const pen = painter(mupdf); const { cards } = input;
  // the drawings: opened once, a page is kept as a list of its strokes for all its pictures
  const docs = new Map(); const lists = new Map();
  for (const id of new Set(cards.map((c) => c.drawing).filter(Boolean))) {
    const bytes = input.files?.[id]; if (!bytes) continue;
    const doc = mupdf.Document.openDocument(bytes, 'application/pdf').asPDF();
    // notes a person left on the drawing are seen in the app; a page is copied without them, so they are drawn into it
    if (doc && Array.from({ length: doc.countPages() }, (_, i) => doc.findPage(i).get('Annots')).some((a) => a.isArray() && a.length)) doc.bake(true, true);
    if (doc) docs.set(id, doc);
  }
  const keyOf = (c) => `${c.drawing}|${c.page}`;
  const seen = (c) => !!c.clip && docs.has(c.drawing) && c.page < docs.get(c.drawing).countPages();
  const listOf = (c) => lists.get(keyOf(c)) || lists.set(keyOf(c), docs.get(c.drawing).loadPage(c.page).toDisplayList()).get(keyOf(c));
  const icons = new Map(Object.entries(input.icons || {}).flatMap(([type, ic]) => {
    try { return [[type, { image: new mupdf.Image(Uint8Array.from(atob(String(ic.png).split(',')[1] || ''), (ch) => ch.charCodeAt(0))), w: ic.w || 12, h: ic.h || 12 }]]; } catch { return []; }
  }));

  const images = new Map(Object.entries(input.pictures || {}).flatMap(([id, bytes]) => { try { return bytes ? [[id, new mupdf.Image(bytes)]] : []; } catch { return []; } }));

  // ---- where everything stands ----
  const items = cards.map((c) => {
    let pic = null;
    if (seen(c)) { const [x0, y0, x1, y1] = c.clip; const k = Math.min(PIC.w / (x1 - x0), PIC.h / (y1 - y0), PIC.caption / (c.height || 6)); pic = { k, w: (x1 - x0) * k, h: (y1 - y0) * k }; }
    const note = pic ? '' : c.drawing ? 'התוכנית לא נטענה' : 'אין מיקום בתוכנית';
    const rows = photoRows(mupdf, c, images); const side = Math.max(pic ? pic.w : 0, rows.length ? (rows[0].cells.length > 1 ? 2 * PHOTO.cell + PHOTO.gap : PHOTO.cell) : 0);   // side — the width of the left side
    return { ...c, pic, rows, side, lines: linesOf(mupdf, c, RIGHT - LEFT - (side ? side + 18 : 0), note) };
  });
  const plans = [...new Map(items.filter((c) => c.pic).map((c) => [keyOf(c), { key: keyOf(c), drawing: c.drawing, page: c.page, height: c.height }])).values()];
  const head = [];
  const headLine = (s, size, h, color) => wrapHe(mupdf, s, size, RIGHT - LEFT).forEach((t) => head.push({ s: t, size, h, color }));
  headLine(input.title, 22, 24, INK); headLine(input.project, 12, 17, GREY); headLine(input.solver, 12, 17, INK); headLine(input.updated, 10, 15, GREY);
  if (plans.length) headLine('לחיצה על תמונה פותחת את התוכנית המלאה, לחיצה על מסגרת בתוכנית מחזירה לכאן', 9, 14, GREY);
  const pages = layout(items, 28 + heightOf(head) + 10); const total = pages.length + plans.length;

  // ---- the pages ----
  const buf = new mupdf.Buffer(); const writer = new mupdf.DocumentWriter(buf, 'pdf', '');
  const links = []; const starts = new Map();   // [page, box, { card } or { frame } or { uri }]; card → where it begins
  pages.forEach((parts, page) => {
    const dev = writer.beginPage([0, 0, W, H]);
    if (!page) { let y = 28; head.forEach((l) => { y += l.h; pen.text(dev, l.s, { right: CARD.x1, y, size: l.size, color: l.color }); }); }
    parts.forEach(({ card, lines, rows, y, h, first }) => {
      pen.stroke(dev, [CARD.x0, y, CARD.x1, y + h], [0.82, 0.82, 0.86], 0.8);
      if (first) starts.set(card, { page, y });
      if (first && card.pic) {
        const { k, w, h: ph } = card.pic; const [cx, cy] = card.clip; const x = LEFT; const top = y + CARD.pad; const z = k * PIC.px; const box = [x, top, x + w, top + ph];
        const pix = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, Math.round(w * PIC.px), Math.round(ph * PIC.px)], false); pix.clear(255);
        const draw = new mupdf.DrawDevice(mupdf.Matrix.identity, pix); listOf(card).run(draw, [z, 0, 0, z, -cx * z, -cy * z]); draw.close();
        const image = new mupdf.Image(pix.asJPEG(PIC.jpeg)); dev.fillImage(image, [w, 0, 0, ph, x, top], 1); image.destroy(); draw.destroy(); pix.destroy();
        pen.clip(dev, box);
        drawMarks(mupdf, dev, pen, card.frames, { at: (px, py) => [x + (px - cx) * k, top + (py - cy) * k], k, clip: card.clip, height: card.height, icons, line: 1.6 });
        dev.popClip(); pen.stroke(dev, box, [0.7, 0.7, 0.74], 0.6);
        links.push([page, box, { frame: card.frames[0], plan: keyOf(card) }]);
      }
      let py = y + CARD.pad + (first && card.pic ? card.pic.h + PHOTO.gap : 0);
      rows.forEach((row) => {
        row.cells.forEach((p, i) => {   // the first photo stands on the right
          const mid = LEFT + card.side - PHOTO.cell / 2 - i * (PHOTO.cell + PHOTO.gap); dev.fillImage(p.image, [p.w, 0, 0, p.h, mid - p.w / 2, py], 1); pen.stroke(dev, [mid - p.w / 2, py, mid + p.w / 2, py + p.h], [0.7, 0.7, 0.74], 0.6);
          const perRow = Math.floor(PHOTO.cell / PHOTO.step); let ty = py + p.h + 4;
          for (let k = 0; k < p.ns.length; k += perRow) { const part = p.ns.slice(k, k + perRow); part.forEach((n, j) => pen.badge(dev, n, mid + ((part.length - 1) / 2 - j) * PHOTO.step, ty + PHOTO.badge, PHOTO.badge)); ty += PHOTO.step; }
          p.names.forEach((s) => { pen.text(dev, s, { right: mid + widthHe(mupdf, s, 9) / 2, y: ty + 8, size: 9, color: GREY }); ty += 12; });
        });
        py += row.h;
      });
      let ly = y + CARD.pad + 2;
      lines.forEach((l) => {
        const base = ly + l.size * 1.1; const right = RIGHT - (l.in || 0);
        if (l.n) pen.badge(dev, l.n, RIGHT - 7, base - 4, 7);
        const [left] = l.s ? pen.text(dev, l.s, { right, y: base, size: l.size, color: l.color }) : [right + 6];
        if (l.phone) { const b = pen.text(dev, l.phone, { right: left - 6, y: base, size: l.size, color: BLUE, ltr: true }); pen.under(dev, b); links.push([page, [b[0] - 4, b[1] - 3, b[2] + 4, b[3] + 3], { uri: `tel:${l.call}` }]); }
        ly += l.h;
      });
      if (card.pic) { const b = pen.text(dev, LINK, { right: RIGHT, y: y + h - 11, size: 11, color: BLUE }); pen.under(dev, b); links.push([page, [b[0] - 6, b[1] - 4, b[2] + 6, b[3] + 5], { frame: card.frames[0], plan: keyOf(card) }]); }
    });
    const n = `עמוד ${page + 1} מתוך ${total}`; pen.text(dev, n, { right: (W + widthHe(mupdf, n, 9)) / 2, y: H - 14, size: 9, color: GREY });
    writer.endPage();
  });
  // the marks of the full plans are drawn as pages of their own, so they share the fonts of the file
  plans.forEach((p, i) => {
    const [x0, y0, x1, y1] = docs.get(p.drawing).loadPage(p.page).getBounds(); const clip = [0, 0, x1 - x0, y1 - y0];
    const own = items.filter((c) => c.pic && keyOf(c) === p.key); const frames = own.flatMap((c) => c.frames);
    const dev = writer.beginPage(clip);
    p.taps = drawMarks(mupdf, dev, pen, frames, { at: (x, y) => [x, y], k: 1, clip, height: p.height, icons, line: Math.max(1, 0.28 * p.height) });
    p.size = clip; p.k = Math.min(W / (PLAN.heights * p.height), PLAN.most / Math.max(clip[2], clip[3])); p.at = pages.length + i; writer.endPage();
    p.on = (x, y) => [x * p.k + PLAN.mx, y * p.k + PLAN.my];   // a place of the drawing on the sheet
    own.forEach((card) => card.frames.forEach((f) => { const t = p.taps[frames.indexOf(f)]; links.push([p.at, [...p.on(t[0], t[1]), ...p.on(t[2], t[3])], { card }]); }));
  });
  writer.close();

  // ---- the plans and the links ----
  const out = mupdf.Document.openDocument(buf.asUint8Array().slice(), 'application/pdf').asPDF(); buf.destroy();
  const marks = plans.map((p) => out.findPage(p.at)); plans.forEach(() => out.deletePage(pages.length));
  const maps = new Map();
  plans.forEach((p, i) => {
    const src = docs.get(p.drawing); let map = maps.get(p.drawing);
    if (!map) { map = out.newGraftMap(); maps.set(p.drawing, map); map.graftPage(-1, src, p.page); addLayers(out, src, map); } else map.graftPage(-1, src, p.page);
    buildPlan(mupdf, out, p.at, marks[i], p);
  });
  const planAt = new Map(plans.map((p) => [p.key, p])); const loaded = new Map(); const pageOf = (i) => loaded.get(i) || loaded.set(i, out.loadPage(i)).get(i);
  const go = (page, x, y) => out.formatLinkURI({ type: 'XYZ', chapter: 0, page, x, y, width: 0, height: 0, zoom: 0 });   // zoom 0 — as it is on the screen
  links.forEach(([page, box, to]) => {
    let uri = to.uri;
    if (to.card) uri = go(starts.get(to.card).page, 0, Math.max(0, starts.get(to.card).y - 10));
    if (to.frame) { const p = planAt.get(to.plan); const [x, y] = p.on(to.frame.x, to.frame.y); uri = go(p.at, x - PLAN.dx, y - PLAN.dy); }
    pageOf(page).createLink(box, uri);
  });
  out.setMetaData('info:Title', input.title);
  const bytes = out.saveToBuffer('garbage,compress').asUint8Array().slice();   // a copy: the view dies when MuPDF's memory grows
  lists.forEach((l) => l.destroy()); docs.forEach((d) => d.destroy()); icons.forEach((ic) => ic.image.destroy()); images.forEach((im) => im.destroy()); out.destroy();
  return bytes;
}
