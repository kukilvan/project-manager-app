// The Hebrew legend of «PDF с номерами»: the page is drawn separately (MuPDF DocumentWriter + the embedded Hebrew font) and inserted into the document.
// The lines are drawn by hebrew.js; called by numbered.js.
import { drawHe } from './hebrew.js';

/** Legend pages: lines are [{ text, size, color:[r,g,b], swatch?:[r,g,b] }] → PDF (Uint8Array) */
export function legendPdfHe(mupdf, lines, { W = 842, H = 595 } = {}) {
  const buf = new mupdf.Buffer(); const w = new mupdf.DocumentWriter(buf, 'pdf', '');
  let dev = null; let y = 0;
  const page = () => { if (dev) w.endPage(); dev = w.beginPage([0, 0, W, H]); y = 40; };
  for (const ln of lines) {
    if (!dev || y + ln.size * 1.7 > H - 30) page();
    let x = W - 30;
    if (ln.swatch) { const p = new mupdf.Path(); p.rect(x - ln.size, y - ln.size * 0.8, x, y + ln.size * 0.1); dev.fillPath(p, false, mupdf.Matrix.identity, mupdf.ColorSpace.DeviceRGB, ln.swatch, 1); x -= ln.size * 1.6; }
    drawHe(mupdf, dev, ln.text, { right: x, y, size: ln.size, color: ln.color });
    y += ln.size * 1.7;
  }
  if (dev) w.endPage(); w.close();
  return buf.asUint8Array().slice(); // a copy: the view dies when MuPDF's memory grows, for example while the caller opens these pages
}
