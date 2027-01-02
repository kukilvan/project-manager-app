// Reads a drawing pack on the live page: finds the ready pictures of a piece of the sheet and puts them together on a canvas (spec 14 § 5.1, § 6.3, ADR 0035).
// The file is made by src/tohnit/livepack.js, which says how it is laid out; a file that is cut off or is something else is refused before it is kept. No PDF reader: the browser opens the pictures itself.
//
// Contents:
// - readPack(bytes) → { w, h, sharpest, levels, tile, at(tile) } or null
// - pieceOf(pack, clip, zoom) — which size is taken for a piece, and the tiles it needs
// - drawPiece(pack, clip, zoom) → a canvas

// Safari draws nothing on a canvas of more than 16 million pixels; a phone is spared well before that
export const MOST_PIXELS = 10e6;

/** bytes — an ArrayBuffer. sharpest — pixels per point of the largest pictures */
export function readPack(bytes) {
  try {
    const view = new DataView(bytes); if (view.getUint32(0) !== 0x504d5431) return null;   // «PMT1»
    const start = 8 + view.getUint32(4); const index = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 8, start - 8)));
    const { w, h, tile, levels } = index; const end = Math.max(0, ...levels.flatMap((l) => l.tiles.filter(Boolean).map(([from, length]) => from + length)));
    if (index.v !== 1 || !(w > 0 && h > 0 && tile > 0 && levels.length) || start + end !== bytes.byteLength) return null;
    return { w, h, tile, levels, sharpest: levels[levels.length - 1].z, at: ([from, length]) => new Uint8Array(bytes, start + from, length) };
  } catch { return null; }
}

/** clip — [x0, y0, x1, y1] in points. → { level, x, y, w, h, tiles: [{ tile, x, y }] }: the piece in pixels of the chosen size, and where each picture stands in it */
export function pieceOf(pack, clip, zoom, most = MOST_PIXELS) {
  const box = (l) => { const x = Math.round(clip[0] * l.z); const y = Math.round(clip[1] * l.z); return { x, y, w: Math.max(1, Math.round(clip[2] * l.z) - x), h: Math.max(1, Math.round(clip[3] * l.z) - y) }; };
  // the smallest size that is sharp enough; of a large piece a smaller one, so that it fits
  let n = pack.levels.findIndex((l) => l.z >= zoom * 0.9); if (n < 0) n = pack.levels.length - 1;
  while (n > 0) { const b = box(pack.levels[n]); if (b.w * b.h <= most) break; n -= 1; }
  const level = pack.levels[n]; const b = box(level); const tiles = []; const T = pack.tile;
  for (let row = Math.max(0, Math.floor(b.y / T)); row < level.rows && row * T < b.y + b.h; row++) {
    for (let col = Math.max(0, Math.floor(b.x / T)); col < level.cols && col * T < b.x + b.w; col++) {
      const tile = level.tiles[row * level.cols + col]; if (tile) tiles.push({ tile, x: col * T - b.x, y: row * T - b.y });
    }
  }
  return { level, ...b, tiles };
}

function picture(bytes) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
  return new Promise((resolve) => {
    const im = new Image(); const done = (ok) => { URL.revokeObjectURL(url); resolve(ok ? im : null); };
    im.onload = () => done(true); im.onerror = () => done(false); im.src = url;
  });
}

/** The piece on white; pack — null while the drawing is not here: then only white */
export async function drawPiece(pack, clip, zoom) {
  const cv = document.createElement('canvas'); const p = pack && pieceOf(pack, clip, zoom);
  cv.width = p ? p.w : 1; cv.height = p ? p.h : 1;
  const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
  if (p) await Promise.all(p.tiles.map(async ({ tile, x, y }) => { const im = await picture(pack.at(tile)); if (im) g.drawImage(im, x, y); }));
  return cv;
}
