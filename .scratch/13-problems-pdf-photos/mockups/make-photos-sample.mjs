// Builds photos-in-drawing-sample.pdf next to this file: the trial of ticket 13.14, which links inside a PDF Google Drive's viewer follows. A made-up plan, no real data.
// Four cameras: 1 — GoTo action with a place, 2 — plain destination, 3 — named destination, 4 — a web address (the control). Beside each camera the number of its page; the photo pages are bookmarks too.
// Run in the repo folder after `npm ci`: node .scratch/13-problems-pdf-photos/mockups/make-photos-sample.mjs
import fs from 'node:fs';
import * as mupdf from 'mupdf';
import { testPlanPdf } from '../../../src/domain/testplan.js';
import { drawHe } from '../../../src/tohnit/hebrew.js';

const RGB = mupdf.ColorSpace.DeviceRGB; const I = mupdf.Matrix.identity; const VIOLET = [0.43, 0.16, 0.85]; const WHITE = [1, 1, 1]; const BLUE = [0.04, 0.33, 0.75];
const W = 595; const H = 842; const CAMS = [[1, 90, 90], [2, 250, 90], [3, 400, 300], [4, 250, 300]];
const box = (dev, [a, b, c, d], color) => { const p = new mupdf.Path(); p.rect(a, b, c, d); dev.fillPath(p, false, I, RGB, color, 1); };
const text = (dev, s, x, y, size, color) => { const f = new mupdf.Font('Helvetica-Bold'); const t = new mupdf.Text(); t.showString(f, [size, 0, 0, -size, x, y], s); dev.fillText(t, I, RGB, color, 1); };
const camera = (dev, x, y, w) => { const h = w * 0.8; box(dev, [x - w / 2 - 1.5, y - h / 2 - 1.5, x + w / 2 + 1.5, y + h / 2 + 1.5], WHITE); box(dev, [x - w / 2, y - h * 0.34, x + w / 2, y + h / 2], VIOLET); box(dev, [x - w * 0.2, y - h / 2, x + w * 0.2, y], VIOLET); box(dev, [x - w * 0.15, y - w * 0.07, x + w * 0.15, y + w * 0.2], WHITE); };

const plan = mupdf.Document.openDocument(testPlanPdf(), 'application/pdf'); const buf = new mupdf.Buffer(); const out = new mupdf.DocumentWriter(buf, 'pdf', '');
{ const dev = out.beginPage([0, 0, 600, 400]); plan.loadPage(0).run(dev, I); CAMS.forEach(([n, x, y]) => { camera(dev, x, y, 24); text(dev, n < 4 ? `${n}` : 'WEB 4', x + 16, y + 5, 14, VIOLET); }); out.endPage(); }
CAMS.slice(0, 3).forEach(([n]) => {
  const dev = out.beginPage([0, 0, W, H]); box(dev, [60, 90, 535, 446], [[0.55, 0.7, 0.85], [0.8, 0.65, 0.5], [0.6, 0.78, 0.6]][n - 1]); text(dev, `PHOTO ${n}`, 190, 290, 52, WHITE);
  drawHe(mupdf, dev, `מקום בתוכנית · 01.01.2027`, { right: 535, y: 470, size: 12, color: [0.1, 0.1, 0.12] }); drawHe(mupdf, dev, 'חזרה לתוכנית', { right: 535, y: 60, size: 18, color: BLUE }); out.endPage();
});
out.close();
const doc = mupdf.Document.openDocument(buf.asUint8Array().slice(), 'application/pdf').asPDF(); const root = doc.getTrailer().get('Root'); const names = [];
const link = (from, rect, kind, to, h, x, y) => {
  const page = doc.loadPage(from); page.createLink(rect, 'https://www.google.com/'); const all = page.getObject().get('Annots'); const a = all.get(all.length - 1); if (kind === 4) return;
  const dest = doc.newArray(); dest.push(doc.findPage(to)); dest.push(doc.newName('XYZ')); [x, h - y, 0].forEach((v) => dest.push(v)); a.delete('A');
  if (kind === 1) a.put('A', { S: doc.newName('GoTo'), D: dest }); if (kind === 2) a.put('Dest', dest);
  if (kind === 3) { const name = `p${from}-${to}`; names.push([name, dest]); a.put('A', { S: doc.newName('GoTo'), D: doc.newString(name) }); }
};
CAMS.forEach(([n, x, y]) => { link(0, [x - 16, y - 14, x + 32, y + 14], n, n, H, 0, 0); if (n < 4) link(n, [400, 38, 540, 68], n, 0, 400, 0, 0); });
const list = doc.newArray(); names.sort((a, b) => (a[0] < b[0] ? -1 : 1)).forEach(([s, d]) => { list.push(doc.newString(s)); list.push(d); }); root.put('Names', { Dests: { Names: list } });
const it = doc.outlineIterator(); CAMS.slice(0, 3).forEach(([n]) => it.insert({ title: `PHOTO ${n}`, uri: doc.formatLinkURI({ type: 'Fit', chapter: 0, page: n }), open: false }));
fs.writeFileSync(new URL('photos-in-drawing-sample.pdf', import.meta.url), doc.saveToBuffer('garbage,compress').asUint8Array());
