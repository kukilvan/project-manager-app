// Builds «PDF с номерами»: the drawing PDF marked like the plan in the app, with a legend page at the end (in Russian or in Hebrew through legendhe.js).
// Captions on the drawing get a frame in the point's color (planColor of plan.js: brown — pulled, yellow → green by the works after the pull; thicker for a finished point; no pull circles here) and icons get a circle; a tag of its own (framed, white background) is placed where it does not cover icons, frames or other captions.
// Several points on one mark share one tag («TV13-14» or stacked). Hidden items are painted over in white. The PDF marks are split into layers «Номера: <тип>»,
// so a viewer can keep only the needed ones. With `flat` (the management copies) the marks are drawn into the page and a mark and its tag open the point's row (`url`, src/domain/rowlinks.js).
// The photos of the drawing (photopages.js): cameras drawn into the page, on the layer «Фото», and a page per photo after the legend; without photos the file is as it was. Works on MuPDF objects passed in by the caller (worker.js and scripts/server-tables-lib.mjs); uses src/domain/points.js and plan.js.
import { combineLabels } from '../domain/points.js';
import { PLAN_LEGEND, FULL_WIDTH } from '../domain/plan.js';
import { legendPdfHe } from './legendhe.js';
import { openPhotos, placeCameras, drawCamera, addPhotoPages, linkPhotos } from './photopages.js';

export const TYPE_COLORS = ['#e0007a', '#0a84ff', '#ff9f0a', '#30a14e', '#bf5af2', '#ff453a', '#0fb5ae', '#8e6c00', '#5856d6', '#c2185b'];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(String(hex || '#9e9e9e').slice(i, i + 2), 16) / 255);
const isText = (pos) => { const w = pos.w || 0; const h = pos.h || 0; return w && h && Math.max(w, h) / Math.min(w, h) > 1.6; };
const CAMERA = rgb('#6d28d9');   // as the cameras of photopages.js
// the legend lines of the PDF: the plan's, without the line about the cable circles (the PDF has none)
const LEGEND = PLAN_LEGEND.filter((x) => !x.circles);
// the frame of a caption or the box of a circle
const markRect = (q) => { const [w, h] = isText(q) ? [q.w / 2, q.h / 2] : Array(2).fill(Math.max(q.w || 8, q.h || 8) / 2); return [q.x - w - 1.2, q.y - h - 1.2, q.x + w + 1.2, q.y + h + 1.2]; };
const keyOf = (p) => `${p.pos.page || 0}|${Math.round(p.pos.x)}|${Math.round(p.pos.y)}`;

/** Layout of the tags (PDF sheet units): tags [{x,y,r,lines}] → [{tag, box:[x0,y0,x1,y1]}]. A pure function, checked by a test. */
export function layoutTags(tags, { circles = [], frames = [], fs = 6 } = {}) {
  const placed = [...frames]; const out = []; const padX = 1.5; const lh = fs * 1.2;
  const hitsBox = (b) => placed.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
  const hitsCircle = (b) => circles.some(([cx, cy, cr]) => { const dx = Math.max(b[0] - cx, 0, cx - b[2]); const dy = Math.max(b[1] - cy, 0, cy - b[3]); return dx * dx + dy * dy < cr * cr; });
  for (const t of [...tags].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const w = Math.max(...t.lines.map((l) => l.length)) * fs * 0.58 + 2 * padX; const hh = t.lines.length * lh + 1.5; const gap = 1.2; const r = t.r;
    const opts = [[t.x + r + gap, t.y - r - hh + 2], [t.x + r + gap, t.y - hh / 2], [t.x + r + gap, t.y + r - 2], [t.x - w / 2, t.y - r - hh - gap], [t.x - w / 2, t.y + r + gap],
      [t.x - r - gap - w, t.y - r - hh + 2], [t.x - r - gap - w, t.y - hh / 2], [t.x - r - gap - w, t.y + r - 2],
      [t.x + r + gap, t.y - r - 2 * hh], [t.x - w / 2, t.y + r + gap + hh], [t.x - w / 2, t.y - r - 2 * hh - gap], [t.x + r + gap, t.y + r + hh],
      [t.x + r + 3 * gap + w / 2, t.y - r - 2 * hh], [t.x - r - 3 * gap - 1.5 * w, t.y + r + hh]];
    const box = ([x0, y0]) => [x0, y0, x0 + w, y0 + hh];
    const best = opts.map(box).find((b) => !hitsBox(b) && !hitsCircle(b)) || opts.map(box).find((b) => !hitsCircle(b)) || box(opts[0]);
    placed.push(best); out.push({ tag: t, box: best });
  }
  return out;
}

// Draws our annotations into the page content; the drawing's own ones stay annotations. own — how many annotations each page had before ours.
// An annotation over a link swallows the click in Edge and hangs a comment icon over the mark; drawn into the page it does neither.
const OWN_KEY = 'PZOwnAnnots';
function flattenMarks(doc, own) {
  const objs = own.map((_, i) => doc.findPage(i));
  objs.forEach((page, i) => {
    const all = page.get('Annots'); if (all.isNull()) return;
    const mine = doc.newArray(); const theirs = doc.newArray();
    for (let k = 0; k < all.length; k++) (k < own[i] ? theirs : mine).push(all.get(k));
    for (let k = 0; k < mine.length; k++) { const a = mine.get(k); const oc = a.get('OC'); const ap = a.get('AP', 'N'); if (!oc.isNull() && ap.isStream()) ap.put('OC', oc); } // the layer moves to what stays on the page
    if (theirs.length) page.put(OWN_KEY, theirs);
    page.put('Annots', mine);
  });
  doc.bake(true, false);
  objs.forEach((page) => {
    const theirs = page.get(OWN_KEY);
    if (theirs.isNull()) page.delete('Annots'); else { page.put('Annots', theirs); page.delete(OWN_KEY); }
  });
}

/** mupdf is the module; data is the PDF; points are [{ label, typeId, pos, color?, full?, url? }] (full — a finished point, thicker frame; url — opened by a click, only with flat); hidden is [{pos}]; photos — of drawingPhotos() with bytes: { id → JPEG } → Uint8Array */
export function numberedPdf(mupdf, data, points, { title = '', icons = {}, hidden = [], fs = 7, lang = 'ru', typeNames = {}, updated = '', flat = false, photos = null } = {}) {
  const doc = mupdf.Document.openDocument(data, 'application/pdf').asPDF();
  const types = [...new Set(points.map((p) => p.typeId))].sort((a, b) => a.localeCompare(b, 'ru'));
  const typeColor = (t) => rgb(TYPE_COLORS[types.indexOf(t) % TYPE_COLORS.length]);
  const colorOf = (p) => (p.color ? rgb(p.color) : typeColor(p.typeId));
  // layers: «Номера: <тип>», «Добавлено на объекте» (icons of points that are not on the drawing), «Скрытое»
  let order = null; let ocgs = null;
  try {
    const root = doc.getTrailer().get('Root'); let ocp = root.get('OCProperties'); if (ocp.isNull()) { ocp = doc.newDictionary(); root.put('OCProperties', ocp); }
    ocgs = ocp.get('OCGs'); if (ocgs.isNull()) { ocgs = doc.newArray(); ocp.put('OCGs', ocgs); }
    let D = ocp.get('D'); if (D.isNull()) { D = doc.newDictionary(); ocp.put('D', D); }
    order = D.get('Order'); if (order.isNull()) { order = doc.newArray(); D.put('Order', order); }
  } catch { /* no layers: just the marks */}
  const layers = new Map();
  const layer = (name) => { if (!ocgs) return null; if (!layers.has(name)) { const o = doc.newDictionary(); o.put('Type', doc.newName('OCG')); o.put('Name', doc.newString(name)); const ref = doc.addObject(o); ocgs.push(ref); order.push(ref); layers.set(name, ref); } return layers.get(name); };
  const inLayer = (a, name) => { const ref = layer(name); if (ref) try { a.getObject().put('OC', ref); } catch { /* ok */ } };
  const b64 = (s) => { const bin = atob(String(s).split(',')[1] || ''); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const imgs = new Map();
  const stampOf = (t) => { if (!icons[t]) return null; if (!imgs.has(t)) { try { imgs.set(t, new mupdf.Image(b64(icons[t].png))); } catch { imgs.set(t, null); } } return imgs.get(t); };
  const pages = new Map(); const pageOf = (pi) => { if (!pages.has(pi)) pages.set(pi, doc.loadPage(pi)); return pages.get(pi); };
  const n = doc.countPages(); const shots = openPhotos(mupdf, photos, n);
  const own = flat || shots ? Array.from({ length: n }, (_, i) => { const a = doc.findPage(i).get('Annots'); return a.isNull() ? 0 : a.length; }) : [];
  const markLinks = []; const tagLinks = []; // [page, rectangle, url, layer]
  const PHOTO_LAYER = 'Фото';
  const camerasOn = (pi) => { shots.cameras.filter((c) => c.page === pi).forEach((c) => inLayer(drawCamera(pageOf(pi), c), PHOTO_LAYER)); };
  // the pages of the photos stand after the legend. A copy: the buffer is a view into MuPDF's memory and dies when that memory grows
  const save = () => {
    if (shots) { pages.clear(); addPhotoPages(mupdf, doc, shots); linkPhotos(doc, shots, (link) => { const ref = layer(PHOTO_LAYER); if (ref) link.put('OC', ref); }); shots.close(); }
    return doc.saveToBuffer('compress').asUint8Array().slice();
  };

  // hidden items are painted white
  for (const m of hidden) {
    const pi = m.pos?.page || 0; if (!m.pos || pi >= n) continue; const q = m.pos;
    const a = pageOf(pi).createAnnotation('Square'); a.setRect([q.x - (q.w || 8) / 2 - 1.5, q.y - (q.h || 8) / 2 - 1.5, q.x + (q.w || 8) / 2 + 1.5, q.y + (q.h || 8) / 2 + 1.5]);
    a.setColor([1, 1, 1]); a.setInteriorColor([1, 1, 1]); a.setBorderWidth(0.5); a.update(); inLayer(a, 'Скрытое');
  }
  // marks by group (one mark is one frame/circle and one tag)
  const groups = new Map();
  for (const p of points) { if (!p.pos || (p.pos.page || 0) >= n) continue; const k = keyOf(p); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  const perPage = new Map();
  // the cameras stand first, and the tags make room for them
  const cameraBoxes = new Map();
  if (shots) {
    for (let pi = 0; pi < n; pi++) {
      const marks = new Map(); groups.forEach((g, k) => { const q = g[0].pos; if ((q.page || 0) === pi) marks.set(k, markRect(q)); });
      cameraBoxes.set(pi, placeCameras(shots, pi, marks));
    }
    // in a file with annotations the cameras are drawn into the page all the same: an annotation would swallow the click of the link over it. The white patches go first, or they would cover a camera
    if (!flat) { for (let pi = 0; pi < n; pi++) camerasOn(pi); pages.clear(); flattenMarks(doc, own); }
  }
  for (const g of groups.values()) {
    const p = g[0]; const pi = p.pos.page || 0; const page = pageOf(pi); const c = colorOf(p); const q = p.pos; const lyr = `Номера: ${p.typeId}`; const url = g.find((x) => x.url)?.url; const wm = p.full ? FULL_WIDTH : 1;
    if (!perPage.has(pi)) perPage.set(pi, { tags: [], circles: [], frames: [...(cameraBoxes.get(pi) || [])] });
    const pp = perPage.get(pi); const lines = combineLabels(g.map((x) => x.label));
    const img = q.icon ? stampOf(p.typeId) : null;
    if (img) { const iw = icons[p.typeId].w || 12; const ih = icons[p.typeId].h || 12; const st = page.createAnnotation('Stamp'); st.setRect([q.x - iw / 2, q.y - ih / 2, q.x + iw / 2, q.y + ih / 2]); st.setStampImage(img); st.setContents(`${lines.join(', ')} — ${p.typeId} (добавлено на объекте)`); st.update(); inLayer(st, 'Добавлено на объекте'); }
    if (isText(q)) {
      const r = markRect(q);
      const a = page.createAnnotation('Square'); a.setRect(r); a.setColor(c); a.setBorderWidth(wm); a.setContents(`${lines.join(', ')} — ${p.typeId}`); a.update(); inLayer(a, lyr);
      pp.frames.push(r); if (url) markLinks.push([pi, r, url, lyr]);
      if (g.length > 1 || (q.text && q.text !== p.label)) pp.tags.push({ x: q.x, y: q.y, r: Math.max(q.w, q.h) / 2 + 1.5, lines, c, lyr, wm, url });
    } else {
      const rr = Math.max(q.w || 8, q.h || 8) / 2 + 1.2;
      const a = page.createAnnotation('Circle'); a.setRect(markRect(q)); a.setColor(c); a.setBorderWidth(wm); a.setContents(`${lines.join(', ')} — ${p.typeId}`); a.update(); inLayer(a, lyr);
      pp.circles.push([q.x, q.y, rr]); pp.tags.push({ x: q.x, y: q.y, r: rr, lines, c, lyr, wm, url });
      if (url) markLinks.push([pi, markRect(q), url, lyr]);
    }
  }
  // tags go on top of everything
  for (const [pi, pp] of perPage) {
    const page = pageOf(pi);
    for (const { tag: t, box: b } of layoutTags(pp.tags, { circles: pp.circles, frames: pp.frames, fs })) {
      const cx = Math.max(b[0], Math.min(t.x, b[2])); const cy = Math.max(b[1], Math.min(t.y, b[3]));
      if (Math.hypot(cx - t.x, cy - t.y) > t.r + 2.5) { const ln = page.createAnnotation('Line'); ln.setLine([t.x, t.y], [cx, cy]); ln.setColor(t.c); ln.setBorderWidth(0.5); ln.update(); inLayer(ln, t.lyr); }
      const sq = page.createAnnotation('Square'); sq.setRect(b); sq.setColor(t.c); sq.setInteriorColor([1, 1, 1]); sq.setBorderWidth(0.8 * t.wm); sq.update(); inLayer(sq, t.lyr);
      const ft = page.createAnnotation('FreeText'); ft.setRect([b[0] + 0.5, b[1] + 0.5, b[2] - 0.2, b[3] - 0.2]); ft.setContents(t.lines.join('\n'));
      ft.setDefaultAppearance('Helv', fs, [0, 0, 0]); ft.setBorderWidth(0); ft.update(); inLayer(ft, t.lyr);
      if (t.url) tagLinks.push([pi, b, t.url, t.lyr]);
    }
  }
  if (flat) {
    if (shots) for (let pi = 0; pi < n; pi++) camerasOn(pi);   // over the tags, as their links are
    pages.clear(); flattenMarks(doc, own);
    // the tags' links come last: where a tag lies over a neighbor's mark the tag is on top, for the eye and for the click
    for (const [pi, r, url, lyr] of [...markLinks, ...tagLinks]) {
      const page = pageOf(pi); page.createLink(r, url);
      const ref = layer(lyr); const all = page.getObject().get('Annots'); if (ref) all.get(all.length - 1).put('OC', ref);
    }
  }
  // the Hebrew legend: separate pages with the embedded font
  if (lang === 'he') {
    const L = [{ text: `מקרא: ${title}`, size: 16 }];
    if (updated) L.push({ text: `עודכן: ${updated}`, size: 10, color: [0.3, 0.3, 0.3] });
    if (flat && points.some((p) => p.url)) L.push({ text: 'לחצו על נקודה כדי לראות את הנקודה בטבלה', size: 12, color: [0.04, 0.33, 0.7] });
    if (shots) L.push({ text: 'לחצו על סמל המצלמה הסגול כדי לראות את התמונות', size: 12, color: CAMERA });
    L.push({ text: 'צבע המסגרת = השחלה ועבודות אחריה', size: 10, color: [0.3, 0.3, 0.3] });
    LEGEND.forEach((x) => L.push({ text: x.he, size: 10, swatch: rgb(x.color) }));
    for (const t of types) {
      const ls = points.filter((p) => p.typeId === t).map((p) => p.label);
      L.push({ text: `${typeNames[t] || t} ${ls.length}`, size: 12, color: typeColor(t) });
      let cur = '';
      for (const l of ls) { const nxt = cur ? `${cur}, ${l}` : l; if (nxt.length * 9 * 0.55 > 842 - 60) { L.push({ text: cur, size: 9, color: [0.2, 0.2, 0.2] }); cur = l; } else cur = nxt; }
      if (cur) L.push({ text: cur, size: 9, color: [0.2, 0.2, 0.2] });
    }
    const leg = mupdf.Document.openDocument(legendPdfHe(mupdf, L), 'application/pdf').asPDF();
    for (let i = 0; i < leg.countPages(); i++) doc.graftPage(-1, leg, i);
    return save();
  }
  // the legend: progress colors and points by type
  const W = 842; const H = 595; const lines = [];
  lines.push([`Легенда номеров${title ? ` - ${title}` : ''}`, 14, [0, 0, 0]]);
  // the annotation font prints «≈» only in a line with Cyrillic, and never «—», «…» or «■»: plain dashes and dots, each line in its color
  lines.push(['Цвет рамки - протяжка и работы после неё: новая, померяно, протянута, работы после протяжки (от жёлтого к зелёному), готово, проблема / неисправна', 9, [0.3, 0.3, 0.3]]);
  LEGEND.forEach((x) => lines.push([`${x.ru}${x.gradient ? ' (от жёлтого к зелёному)' : ''}${x.thick ? ' (толстая рамка)' : ''}`, 9, rgb(x.color)]));
  if (shots) lines.push(['Фиолетовый значок фотоаппарата - нажмите на него, чтобы открыть фото', 9, CAMERA]);
  for (const t of types) {
    const ls = points.filter((p) => p.typeId === t).map((p) => p.label);
    lines.push([`${t}: ${ls.length}`, 11, typeColor(t)]);
    let cur = '';
    for (const l of ls) { const nxt = cur ? `${cur}, ${l}` : l; if (nxt.length * 9 * 0.55 > W - 60) { lines.push([cur, 9, [0.2, 0.2, 0.2]]); cur = l; } else cur = nxt; }
    if (cur) lines.push([cur, 9, [0.2, 0.2, 0.2]]);
  }
  let lp = null; let y = 0;
  for (const [text, size, c] of lines) {
    if (!lp || y + size * 1.6 > H - 30) { const obj = doc.addPage([0, 0, W, H], 0, doc.addObject(doc.newDictionary()), ''); doc.insertPage(-1, obj); lp = doc.loadPage(doc.countPages() - 1); y = 30; }
    const a = lp.createAnnotation('FreeText'); a.setRect([30, y, W - 30, y + size * 1.4]); a.setContents(text); a.setDefaultAppearance('Helv', size, c); a.setBorderWidth(0); a.update();
    y += size * 1.6;
  }
  return save();
}
