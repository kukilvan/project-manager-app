// A photo made ready for the problem list: shrunk, with its arrows drawn in, as a JPEG (spec 13 § 4.2, § 8).
// Works on the MuPDF module passed in: the worker's command `photo` and the night job, one photo at a time, so only the small results are kept; problempdf.js puts them into the file as they are.
import { ARROW, arrowShape } from '../domain/arrows.js';

const JPEG = 70;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** bytes — of the full picture; arrows — of photoArrows(); side — the long side of the result, px. A picture that cannot be read throws */
export function photoJpeg(mupdf, bytes, arrows, side) {
  const buf = new mupdf.Buffer(bytes); let image; try { image = new mupdf.Image(buf); } finally { buf.destroy(); }   // the picture keeps what it needs
  const w0 = image.getWidth(); const h0 = image.getHeight();
  const s = Math.min(1, side / Math.max(w0, h0)); const w = Math.max(1, Math.round(w0 * s)); const h = Math.max(1, Math.round(h0 * s));
  const RGB = mupdf.ColorSpace.DeviceRGB; const I = mupdf.Matrix.identity; const pix = new mupdf.Pixmap(RGB, [0, 0, w, h], false); pix.clear(255);
  const dev = new mupdf.DrawDevice(I, pix);
  const stroke = (points, close, lineWidth, color) => {
    const p = new mupdf.Path(); points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); if (close) p.closePath();
    const st = new mupdf.StrokeState({ lineCap: 'Round', lineJoin: 'Round', lineWidth, miterLimit: 10, dashPhase: 0, dashPattern: [] });
    if (close) dev.fillPath(p, false, I, RGB, color, 1); dev.strokePath(p, st, I, RGB, color, 1); p.destroy(); st.destroy();
  };
  try {
    dev.fillImage(image, [w, 0, 0, h, 0, 0], 1);
    arrows.forEach((a) => {
      const { line, width, head, edge } = arrowShape(a, { w, h }); const white = rgb(ARROW.edgeColor); const red = rgb(ARROW.color);
      stroke(line, false, width + 2 * edge, white); stroke(head, true, 3 * edge, white); stroke(line, false, width, red); stroke(head, true, edge, red);
    });
    dev.close(); return pix.asJPEG(JPEG);
  } finally { dev.destroy(); pix.destroy(); image.destroy(); }
}
