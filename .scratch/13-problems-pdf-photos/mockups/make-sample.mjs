// Builds problem-list-sample.pdf next to this file: a sample of the Hebrew list of problems (idea 024) on a made-up plan, no real data.
// Cards with a piece of the plan, the full plan with red frames on the listed points only, links from a card to its place and back.
// Run in the repo folder after `npm ci`: node .scratch/13-problems-pdf-photos/mockups/make-sample.mjs
import fs from 'node:fs';
import * as mupdf from 'mupdf';
import { visualOrder } from '../../../src/tohnit/legendhe.js';
import { HE_FONT_B64 } from '../../../src/tohnit/hefont.js';

const OUT = new URL('problem-list-sample.pdf', import.meta.url);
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
// ---- problems
// the newest on top (the owner's order)
const items = [
  { p: P[2], type: 'בקר', rack: 'FC', text: 'כבל: כבל פגום', who: 'חשמלאי', added: '23.12.2026', days: 1, clip: [X(16) - 14, 30 + 8 * M - 34, X(23) + 14, 30 + 14 * M + 14] },
  { p: P[1], type: 'מצלמה', rack: 'FA', text: 'גישה: תקרה סגורה', who: 'קבלן ראשי', added: '19.12.2026', days: 5, clip: [X(11.4), 30 + 3.6 * M, X(18.4), 30 + 10.4 * M] },
  { p: P[0], type: 'דלת', rack: 'FA', text: 'מגנט חיווי: הדלתות לא קדוחות', who: 'אלומיניום', added: '12.12.2026', days: 12, clip: [X(5) - 14, 30 - 14, X(11) + 14, 30 + 6 * M + 34] },
];
const red = [0.9, 0.05, 0.1]; const blue = [0.04, 0.33, 0.75];
const W = 595; const H = 842; const buf = new mupdf.Buffer(); const wr = new mupdf.DocumentWriter(buf, 'pdf', '');
const widthOf = (vis, s) => vis.reduce((a, ch) => { const f = HE.test(ch) ? fHe : fLat; return a + f.advanceGlyph(f.encodeCharacter(ch.codePointAt(0)), 0) * s; }, 0);
function text(dev, s, right, y, size, color = [0.1, 0.1, 0.12]) { const vis = visualOrder(s); let x = right - widthOf(vis, size); const x0 = x; const t = new mupdf.Text(); for (const ch of vis) { const f = HE.test(ch) ? fHe : fLat; t.showString(f, [size, 0, 0, -size, x, y], ch); x += f.advanceGlyph(f.encodeCharacter(ch.codePointAt(0)), 0) * size; } dev.fillText(t, I, RGB, color, 1); return [x0, y - size, right, y + size * 0.3]; }
const stroke = (dev, r, color, w) => { const p = new mupdf.Path(); p.rect(...r); dev.strokePath(p, new mupdf.StrokeState({ lineCap: "Butt", lineJoin: "Miter", lineWidth: w, miterLimit: 10, dashPhase: 0, dashPattern: [] }), I, RGB, color, 1); };
const fill = (dev, r, color) => { const p = new mupdf.Path(); p.rect(...r); dev.fillPath(p, false, I, RGB, color, 1); };
const links = [];
{ const dev = wr.beginPage([0, 0, W, H]);
  text(dev, 'תקלות פתוחות: 3', W - 36, 52, 22); text(dev, 'פרויקט לדוגמה', W - 36, 74, 12, [0.35, 0.35, 0.4]); text(dev, 'עודכן: 24.12.2026', W - 36, 91, 10, [0.45, 0.45, 0.5]);
  items.forEach((it, i) => { const top = 112 + i * 236; const card = [30, top, W - 30, top + 222]; stroke(dev, card, [0.82, 0.82, 0.86], 0.8);
    const [a, b, d, e] = it.clip; const pic = [42, top + 12, 330, top + 210]; const k = Math.min((pic[2] - pic[0]) / (d - a), (pic[3] - pic[1]) / (e - b)); const pw = (d - a) * k; const ph = (e - b) * k; const px = pic[0] + (pic[2] - pic[0] - pw) / 2; const py = pic[1] + (pic[3] - pic[1] - ph) / 2;
    const z = 3 * k; const pm = new mupdf.Pixmap(RGB, [0, 0, Math.round(pw * 3), Math.round(ph * 3)], false); pm.clear(255); const dd = new mupdf.DrawDevice(I, pm); plan.run(dd, [z, 0, 0, z, -a * z, -b * z]); dd.close();
    dev.fillImage(new mupdf.Image(pm), [pw, 0, 0, ph, px, py], 1); stroke(dev, [px, py, px + pw, py + ph], [0.7, 0.7, 0.74], 0.6);
    const bx = box(it.p); stroke(dev, [px + (bx[0] - a) * k, py + (bx[1] - b) * k, px + (bx[2] - a) * k, py + (bx[3] - b) * k], red, 2);
    const rr = W - 44; text(dev, `${i + 1}. ${it.p[0]}`, rr, top + 34, 17); text(dev, `${it.type} · ארון ${it.rack}`, rr, top + 56, 12, [0.35, 0.35, 0.4]);
    const [head, tail] = it.text.split(': '); text(dev, head, rr, top + 88, 14, red); text(dev, tail, rr, top + 108, 14); text(dev, `לטיפול: ${it.who}`, rr, top + 136, 11, [0.3, 0.3, 0.35]); text(dev, `נוסף: ${it.added}, ${it.days === 1 ? 'לפני יום' : `לפני ${it.days} ימים`}`, rr, top + 153, 11, [0.3, 0.3, 0.35]);
    const l = text(dev, 'הצג בתוכנית המלאה', rr, top + 194, 13, blue); fill(dev, [l[0], l[3] - 1.5, l[2], l[3] - 0.7], blue);
    links.push({ from: 0, r: [l[0] - 6, l[1] - 6, l[2] + 6, l[3] + 6], i, kind: 'XYZ' }, { from: 0, r: [px, py, px + pw, py + ph], i, kind: 'FitR' }); it.card = card; });
  wr.endPage(); }
{ const top = 44; const dev = wr.beginPage([0, 0, PW, PH + top]); plan.run(dev, [1, 0, 0, 1, 0, top]);
  text(dev, 'תוכנית מלאה: רק הנקודות מהרשימה מסומנות', PW - 30, 28, 15); const l = text(dev, 'חזרה לרשימה', 130, 28, 13, blue); fill(dev, [l[0], l[3] - 1.5, l[2], l[3] - 0.7], blue); links.push({ from: 1, r: [l[0] - 6, l[1] - 6, l[2] + 6, l[3] + 6], back: 0 });
  items.forEach((it, i) => { const b = box(it.p); const r = [b[0], b[1] + top, b[2], b[3] + top]; it.on = r; stroke(dev, r, red, 2.4); fill(dev, [r[2] + 2, r[1] - 3, r[2] + 16, r[1] + 11], red); text(dev, String(i + 1), r[2] + 12, r[1] + 8, 11, [1, 1, 1]); links.push({ from: 1, r: [r[0] - 6, r[1] - 6, r[2] + 18, r[3] + 6], back: i }); });
  wr.endPage(); }
wr.close();
const doc = mupdf.Document.openDocument(buf.asUint8Array().slice(), 'application/pdf').asPDF();
for (const k of links) { const page = doc.loadPage(k.from); let dest;
  if (k.back !== undefined) dest = { type: 'XYZ', chapter: 0, page: 0, x: 0, y: Math.max(0, items[k.back].card[1] - 10), width: 0, height: 0, zoom: 0 };
  else { const o = items[k.i].on; const cx = (o[0] + o[2]) / 2; const cy = (o[1] + o[3]) / 2; dest = k.kind === 'XYZ' ? { type: 'XYZ', chapter: 0, page: 1, x: Math.max(0, cx - 110), y: Math.max(0, cy - 120), width: 0, height: 0, zoom: 200 } : { type: 'FitR', chapter: 0, page: 1, x: Math.max(0, cx - 130), y: Math.max(0, cy - 100), width: 260, height: 200, zoom: 0 }; }
  page.createLink(k.r, doc.formatLinkURI(dest)); }
fs.writeFileSync(OUT, doc.saveToBuffer('compress').asUint8Array());
// read it back: every link and where it leads
const made = mupdf.Document.openDocument(fs.readFileSync(OUT), 'application/pdf').asPDF();
for (let p = 0; p < made.countPages(); p++) for (const l of made.loadPage(p).getLinks()) console.log(`page ${p + 1} -> page ${made.resolveLink(l) + 1}: ${l.getURI()}`);
