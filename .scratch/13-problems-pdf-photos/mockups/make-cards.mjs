// Builds problem-cards-under.pdf and problem-cards-beside.pdf next to this file: two layouts of the Hebrew list of problems (stage 13) on a made-up plan, no real data.
// One card per place: a piece of the plan with a numbered red frame per point, then every problem of the place with the numbers of its points. The full plan has the same numbers.
// Run in the repo folder after `npm ci`: node .scratch/13-problems-pdf-photos/mockups/make-cards.mjs
import fs from 'node:fs';
import * as mupdf from 'mupdf';
import { visualOrder } from '../../../src/tohnit/legendhe.js';
import { HE_FONT_B64 } from '../../../src/tohnit/hefont.js';

const HE = /[֐-׿]/; const fHe = new mupdf.Font('NotoSansHebrew', Buffer.from(HE_FONT_B64, 'base64')); const fLat = new mupdf.Font('Helvetica'); const RGB = mupdf.ColorSpace.DeviceRGB; const I = mupdf.Matrix.identity;
const M = 28.35;
// ---- a made-up floor: rooms on both sides of a corridor
const PW = 30 * M + 60; const PH = 14 * M + 60; const c = []; const X = (x) => 30 + x * M; const Y = (y) => PH - 30 - y * M;   // meters from the top-left
const line = (a, b, d, e, w = 2.2, g = 0.15) => c.push(`${g} G ${w} w ${X(a).toFixed(1)} ${Y(b).toFixed(1)} m ${X(d).toFixed(1)} ${Y(e).toFixed(1)} l S`);
const rect = (a, b, w, h) => c.push(`0.65 G 0.5 w ${X(a).toFixed(1)} ${Y(b + h).toFixed(1)} ${(w * M).toFixed(1)} ${(h * M).toFixed(1)} re S`);
const cap = (t, x, y, s = 9) => c.push(`BT 0.25 g /F1 ${s} Tf ${(X(x)).toFixed(1)} ${(Y(y)).toFixed(1)} Td (${t}) Tj ET`);
line(0, 0, 30, 0); line(0, 14, 30, 14); line(0, 0, 0, 14); line(30, 0, 30, 14);
const xs = [0, 5, 11, 16, 23, 30]; let room = 101;
for (const [y0, y1, wall, dir] of [[0, 6, 6, -1], [8, 14, 8, 1]]) {
  for (const x of xs.slice(1, -1)) line(x, y0, x, y1);
  for (let i = 0; i < xs.length - 1; i++) { const d = xs[i] + 1.3; line(xs[i], wall, d, wall); line(d + 0.9, wall, xs[i + 1], wall); line(d, wall, d, wall + dir * 0.9, 0.6, 0.5); cap(`R-${room++}`, xs[i] + (xs[i + 1] - xs[i]) / 2 - 0.5, y0 + 3.2, 8); rect(xs[i] + 2.8, dir < 0 ? 0.7 : 11.9, 1.6, 0.8); rect(xs[i] + 3.2, dir < 0 ? 1.6 : 11.2, 0.6, 0.6); }
}
const P = [ // label, x, y (m), type
  ['FA/D-03', 6.4, 6.05], ['FA/C-12', 14.4, 7], ['FC/B05-06', 20.2, 9.3], ['FA/C-11', 8.5, 0.6], ['FA/C-13', 26.2, 0.6], ['FC/B07-08', 27, 9.4], ['FA/D-04', 12.4, 6.05], ['FA/W-02', 3, 7],
];
P.forEach(([t, x, y]) => cap(t, x, y, 8));
const content = c.join('\n'); const objs = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PW} ${PH}]/Resources<</Font<</F1 5 0 R>>>>/Contents 4 0 R>>`, `<</Length ${content.length}>>\nstream\n${content}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
let pdf = '%PDF-1.4\n'; const off = []; objs.forEach((b, i) => { off.push(pdf.length); pdf += `${i + 1} 0 obj\n${b}\nendobj\n`; });
const xr = pdf.length; pdf += `xref\n0 6\n0000000000 65535 f \n${off.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`;
const planDoc = mupdf.Document.openDocument(Buffer.from(pdf), 'application/pdf'); const plan = planDoc.loadPage(0);
const box = ([t, x, y]) => { const w = t.length * 8 * 0.56; const X0 = X(x); const Y1 = 30 + y * M; return [X0 - 3, Y1 - 9, X0 + w + 3, Y1 + 4]; }; // page units, y down
// ---- places, the newest on top; n — the number of a point in the whole file
const clipOf = (x0, x1, up) => (up ? [X(x0) - 14, 30 - 14, X(x1) + 14, 30 + 6 * M + 34] : [X(x0) - 14, 30 + 8 * M - 34, X(x1) + 14, 30 + 14 * M + 14]);
const T = { D: 'דלת', C: 'מצלמה', B: 'בקר' };
const places = [
  { room: 'R-102', clip: clipOf(5, 11, true), pts: [{ n: 1, p: P[0], t: T.D }, { n: 2, p: P[3], t: T.C }], photo: true, probs: [
    { head: 'תשתית: אין צינור', of: [1, 2], role: 'חשמלאי', name: 'משה', tel: '050-000-0002', added: '23.12.2026', days: 'לפני יום' },
    { head: 'מגנט חיווי: הדלתות לא קדוחות', of: [1], role: 'אלומיניום', name: 'יוסי', tel: '050-000-0004', added: '12.12.2026', days: 'לפני 12 ימים' }] },
  { room: 'R-109', clip: clipOf(16, 23, false), pts: [{ n: 3, p: P[2], t: T.B }], probs: [
    { head: 'כבל: כבל פגום', of: [3], role: 'חשמלאי', name: 'משה', tel: '050-000-0002', added: '19.12.2026', days: 'לפני 5 ימים' }] },
  { clip: [X(11.4), 30 + 3.6 * M, X(18.4), 30 + 10.4 * M], pts: [{ n: 4, p: P[1], t: T.C }], probs: [
    { head: 'גישה: תקרה סגורה', of: [4], added: '14.12.2026', days: 'לפני 10 ימים' }] },
];
const all = places.flatMap((pl, i) => pl.pts.map((q) => ({ ...q, place: i }))); const byN = new Map(all.map((q) => [q.n, q]));
const red = [0.9, 0.05, 0.1]; const blue = [0.04, 0.33, 0.75]; const grey = [0.35, 0.35, 0.4]; const ink = [0.1, 0.1, 0.12];
const widthOf = (vis, s) => vis.reduce((a, ch) => { const f = HE.test(ch) ? fHe : fLat; return a + f.advanceGlyph(f.encodeCharacter(ch.codePointAt(0)), 0) * s; }, 0);
function text(dev, s, right, y, size, color = ink) { const vis = visualOrder(s); let x = right - widthOf(vis, size); const x0 = x; const t = new mupdf.Text(); for (const ch of vis) { const f = HE.test(ch) ? fHe : fLat; t.showString(f, [size, 0, 0, -size, x, y], ch); x += f.advanceGlyph(f.encodeCharacter(ch.codePointAt(0)), 0) * size; } dev.fillText(t, I, RGB, color, 1); return [x0, y - size, right, y + size * 0.3]; }
const stroke = (dev, r, color, w) => { const p = new mupdf.Path(); p.rect(...r); dev.strokePath(p, new mupdf.StrokeState({ lineCap: 'Butt', lineJoin: 'Miter', lineWidth: w, miterLimit: 10, dashPhase: 0, dashPattern: [] }), I, RGB, color, 1); };
const fill = (dev, r, color) => { const p = new mupdf.Path(); p.rect(...r); dev.fillPath(p, false, I, RGB, color, 1); };
const under = (dev, l) => fill(dev, [l[0], l[3] - 1.4, l[2], l[3] - 0.7], blue);
function badge(dev, n, cx, cy, r) { const k = 0.5523 * r; const p = new mupdf.Path(); p.moveTo(cx + r, cy); p.curveTo(cx + r, cy + k, cx + k, cy + r, cx, cy + r); p.curveTo(cx - k, cy + r, cx - r, cy + k, cx - r, cy); p.curveTo(cx - r, cy - k, cx - k, cy - r, cx, cy - r); p.curveTo(cx + k, cy - r, cx + r, cy - k, cx + r, cy); p.closePath(); dev.fillPath(p, false, I, RGB, red, 1);
  const s = String(n); const size = r * 1.45; const w = widthOf([...s], size); text(dev, s, cx + w / 2, cy + size * 0.36, size, [1, 1, 1]); }
const mark = (dev, r, n, w, b) => { stroke(dev, r, red, w); badge(dev, n, r[2] + b * 0.6, r[1] - b * 0.6, b); };
// a made-up photo: a wall, a door, a red arrow with a light edge
function photo(dev, x, y, w, h) { fill(dev, [x, y, x + w, y + h], [0.78, 0.77, 0.73]); fill(dev, [x, y + h * 0.86, x + w, y + h], [0.55, 0.53, 0.5]); fill(dev, [x + w * 0.36, y + h * 0.16, x + w * 0.7, y + h * 0.86], [0.42, 0.33, 0.26]);
  const a = (c, g) => { const p = new mupdf.Path(); const tx = x + w * 0.5; const ty = y + h * 0.2; const pts = [[0, 0], [-15 - g, 5 + g], [-12, 11 + g], [-38 - g, 31 + g], [-33, 36 + g * 2], [-7 + g, 16 + g], [-3 + g, 22 + g]]; pts.forEach(([dx, dy], i) => (i ? p.lineTo(tx + dx, ty + dy) : p.moveTo(tx + g, ty - g))); p.closePath(); dev.fillPath(p, false, I, RGB, c, 1); }; a([1, 1, 1], 1.6); a(red, 0); }
const W = 595; const H = 842;
function build(layout) {
  const beside = layout === 'beside'; const buf = new mupdf.Buffer(); const wr = new mupdf.DocumentWriter(buf, 'pdf', ''); const links = []; const cards = []; let dev = null; let pageNo = -1; let y = 0;
  const next = () => { if (dev) wr.endPage(); dev = wr.beginPage([0, 0, W, H]); pageNo += 1; y = 36; };
  next(); text(dev, 'תקלות פתוחות: 5', W - 36, 52, 22); text(dev, 'פרויקט לדוגמה', W - 36, 74, 12, grey); text(dev, 'עודכן: 24.12.2026', W - 36, 91, 10, grey); y = 108;
  const probH = (pr) => 18 + pr.of.length * 18 + (pr.role ? 16 : 0) + 24;
  places.forEach((pl, i) => {
    const [a, b, d, e] = pl.clip; const maxW = beside ? 280 : 320; const maxH = beside ? 210 : 205; const k = Math.min(maxW / (d - a), maxH / (e - b)); const pw = (d - a) * k; const ph = (e - b) * k;
    const th = pl.probs.reduce((s, pr) => s + probH(pr), 0) + 22; const picH = beside && pl.photo ? ph + 128 : ph; const cols = !beside && pl.probs.length > 1;
    const colH = cols ? Math.max(...pl.probs.map(probH)) + 22 : th; const rh = pl.room ? 22 : 0; const ch = beside ? Math.max(picH, th + rh) + 24 : ph + colH + rh + 28;
    if (y + ch > H - 24) next();
    const card = [30, y, W - 30, y + ch]; stroke(dev, card, [0.82, 0.82, 0.86], 0.8); cards.push({ page: pageNo, y });
    const px = beside ? 42 : W - 42 - pw; const py = y + 12; const z = 3 * k;
    const pm = new mupdf.Pixmap(RGB, [0, 0, Math.round(pw * 3), Math.round(ph * 3)], false); pm.clear(255); const dd = new mupdf.DrawDevice(I, pm); plan.run(dd, [z, 0, 0, z, -a * z, -b * z]); dd.close();
    dev.fillImage(new mupdf.Image(pm), [pw, 0, 0, ph, px, py], 1); stroke(dev, [px, py, px + pw, py + ph], [0.7, 0.7, 0.74], 0.6);
    pl.pts.forEach((q) => { const c0 = box(q.p); mark(dev, [px + (c0[0] - a) * k, py + (c0[1] - b) * k, px + (c0[2] - a) * k, py + (c0[3] - b) * k], q.n, 2, 8); });
    if (pl.photo) { const pr = beside ? [px, py + ph + 10, 150, 112] : [42, py, px - 54, Math.min(ph, 150)]; photo(dev, ...pr); badge(dev, 1, pr[0] + pr[2] - 12, pr[1] + 12, 8); }
    links.push({ from: pageNo, r: [px, py, px + pw, py + ph], n: pl.pts[0].n });
    let ty = beside ? y + 30 : py + ph + 24; if (pl.room) { text(dev, `חדר ${pl.room}`, W - 44, ty, 15); ty += rh; }
    pl.probs.forEach((pr, c) => { const right = cols ? W - 44 - c * 262 : W - 44; let yy = cols ? py + ph + 24 + rh : ty;
      text(dev, pr.head, right, yy, 13.5, red); yy += 19;
      for (const n of pr.of) { const q = byN.get(n); badge(dev, n, right - 7, yy - 4, 7); text(dev, `${q.p[0]} · ${q.t}`, right - 20, yy, 12); yy += 18; }
      if (pr.role) { const l = text(dev, `לטיפול: ${pr.role}, ${pr.name}`, right, yy, 11, ink); const w = widthOf([...pr.tel], 11); const t = text(dev, pr.tel, l[0] - 8, yy, 11, blue); under(dev, t); links.push({ from: pageNo, r: [t[0] - 4, t[1] - 5, t[0] + w + 4, t[3] + 5], uri: `tel:${pr.tel.replace(/-/g, '')}` }); yy += 16; }
      text(dev, `נוסף: ${pr.added}, ${pr.days}`, right, yy, 10.5, grey); yy += 24; if (!cols) ty = yy; });
    const l = text(dev, 'הצג בתוכנית המלאה', beside ? W - 44 : 140, y + ch - 12, 12, blue); under(dev, l); links.push({ from: pageNo, r: [l[0] - 6, l[1] - 6, l[2] + 6, l[3] + 6], n: pl.pts[0].n });
    y += ch + 12;
  });
  wr.endPage(); const full = pageNo + 1; const top = 44; dev = wr.beginPage([0, 0, PW, PH + top]); plan.run(dev, [1, 0, 0, 1, 0, top]); text(dev, 'תוכנית מלאה: רק הנקודות מהרשימה מסומנות', PW - 30, 28, 15);
  all.forEach((q) => { const c0 = box(q.p); q.on = [c0[0], c0[1] + top, c0[2], c0[3] + top]; mark(dev, q.on, q.n, 2.4, 9); links.push({ from: full, r: [q.on[0] - 6, q.on[1] - 14, q.on[2] + 18, q.on[3] + 6], back: q.place }); });
  wr.endPage(); wr.close();
  const doc = mupdf.Document.openDocument(buf.asUint8Array().slice(), 'application/pdf').asPDF();
  for (const k of links) { const page = doc.loadPage(k.from); if (k.uri) { page.createLink(k.r, k.uri); continue; }
    if (k.back !== undefined) { page.createLink(k.r, doc.formatLinkURI({ type: 'XYZ', chapter: 0, page: cards[k.back].page, x: 0, y: Math.max(0, cards[k.back].y - 10), width: 0, height: 0, zoom: 0 })); continue; }
    const o = byN.get(k.n).on; page.createLink(k.r, doc.formatLinkURI({ type: 'XYZ', chapter: 0, page: full, x: Math.max(0, (o[0] + o[2]) / 2 - 110), y: Math.max(0, (o[1] + o[3]) / 2 - 120), width: 0, height: 0, zoom: 200 })); }
  fs.writeFileSync(new URL(`problem-cards-${layout}.pdf`, import.meta.url), doc.saveToBuffer('compress').asUint8Array());
  // read it back
  const made = mupdf.Document.openDocument(fs.readFileSync(new URL(`problem-cards-${layout}.pdf`, import.meta.url)), 'application/pdf').asPDF(); let n = 0; for (let p = 0; p < made.countPages(); p++) n += made.loadPage(p).getLinks().length;
  console.log(layout, 'pages', made.countPages(), 'links', n);
  if (process.argv[2]) for (let p = 0; p < made.countPages(); p++) fs.writeFileSync(`${process.argv[2]}/${layout}-${p + 1}.png`, made.loadPage(p).toPixmap(mupdf.Matrix.scale(1.3, 1.3), RGB, false).asPNG());
}
build('under'); build('beside');
