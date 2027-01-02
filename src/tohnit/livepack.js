// A drawing pack: one sheet of a drawing cut into ready pictures of three sizes, all in one file, which the live page shows without a PDF reader (spec 14 § 5.1, ADR 0035).
// Made by the job `live` of the NAS (scripts/live-job.mjs) with MuPDF, in Node only: the pictures are PNG files with a palette, packed by Node's zlib. Read on the page by src/live/pack.js.
// The file: «PMT1», the length of the index (4 bytes), the index as JSON { v, w, h, tile, levels: [{ z, w, h, cols, rows, tiles: [[from, length] or 0] }] }, then the pictures; `from` counts from the end of the index, 0 is an all-white tile.
// A sheet is drawn in large blocks and cut into tiles: drawing tile by tile took five times as long. Between the blocks the job gets its turn, so its lock stays fresh (scripts/nas-jobs.mjs).
//
// Contents:
// - PACK, PACK_LOOK — the sizes and limits; the version of the look: +1 makes every pack anew
// - packName(drawing, page) — the name of a pack: another one after every change of what it shows
// - levelsOf(w, h) — the pixels per point of the three sizes
// - makePack(mupdf, data, { page, hidden }) → the bytes
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';

export const PACK_LOOK = 1;
// most — pixels of the largest picture; bytes — of the whole file, a little under what `live_files` takes
export const PACK = { tile: 512, block: 2048, levels: [1, 2, 4], colors: 64, most: 150e6, bytes: 29e6 };
const PAD = 1.5;   // the white over a hidden caption, as in «PDF с номерами» (numbered.js)

const hiddenOn = (d, page) => (d.hidden || []).filter((m) => m.pos && (m.pos.page || 0) === page).map(({ pos: q }) => [q.x, q.y, q.w || 8, q.h || 8]);

export function packName(d, page = 0) {
  const what = JSON.stringify([PACK_LOOK, d.id, d.fileId, d.addedAt || '', d.size || 0, page, hiddenOn(d, page)]);
  return `dw_${createHash('sha256').update(what).digest('hex').slice(0, 24)}`;
}

export function levelsOf(w, h, { levels, most } = PACK) {
  const top = levels[levels.length - 1]; const k = Math.min(1, Math.sqrt(most / (w * top * h * top)));
  return levels.map((z) => z * k);
}

// ---------- the pictures ----------
const chunk = (type, data) => {
  const b = Buffer.alloc(12 + data.length);
  b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + data.length)) >>> 0, 8 + data.length);
  return b;
};
const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const WHITE = 32767;
const part = (k) => [k >> 10, (k >> 5) & 31, k & 31];
const counts = new Uint32Array(32768); const place = new Uint8Array(32768);

// A piece of RGB pixels → a PNG with a palette: 5 bits a channel, the commonest colors, every other one goes to the nearest of them; null — all white
function png(px, from, stride, w, h) {
  const keys = new Uint16Array(w * h); const seen = [];
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0, o = from + y * stride; x < w; x++, i++, o += 3) {
      const k = ((px[o] >> 3) << 10) | ((px[o + 1] >> 3) << 5) | (px[o + 2] >> 3);
      keys[i] = k; if (!counts[k]++) seen.push(k);
    }
  }
  const order = seen.sort((a, b) => counts[b] - counts[a] || a - b); order.forEach((k) => { counts[k] = 0; });
  if (order.length === 1 && order[0] === WHITE) return null;
  const palette = order.slice(0, PACK.colors); const rgb = palette.map(part);
  order.forEach((k, n) => {
    if (n < palette.length) { place[k] = n; return; }
    const c = part(k); let best = 0; let least = Infinity;
    rgb.forEach((q, j) => { const d = (c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2 + (c[2] - q[2]) ** 2; if (d < least) { least = d; best = j; } });
    place[k] = best;
  });
  const bits = palette.length <= 2 ? 1 : palette.length <= 4 ? 2 : palette.length <= 16 ? 4 : 8;
  const row = Math.ceil((w * bits) / 8) + 1; const raw = Buffer.alloc(row * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) raw[y * row + 1 + ((x * bits) >> 3)] |= place[keys[i]] << (8 - bits - ((x * bits) & 7));
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = bits; head[9] = 3;
  return Buffer.concat([SIGNATURE, chunk('IHDR', head), chunk('PLTE', Buffer.from(rgb.flatMap((q) => q.map((v) => Math.round((v * 255) / 31))))), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- the sheet ----------
/** data — the PDF; hidden — the hidden captions of the drawing [{ pos }]; turn() — awaited between the blocks. Throws when MuPDF cannot open the file or has no such page */
export async function makePack(mupdf, data, { page = 0, hidden = [], turn = () => new Promise((r) => { setImmediate(r); }) } = {}) {
  const doc = mupdf.Document.openDocument(data, 'application/pdf'); let sheet = null; let list = null;
  try {
    if (!doc.isPDF()) throw new Error('это не PDF');   // MuPDF opens a web page too, such as an error of Google
    if (doc.needsPassword()) throw new Error('PDF закрыт паролем');
    if (page >= doc.countPages()) throw new Error(`в PDF нет страницы ${page + 1}`);
    sheet = doc.loadPage(page); const b = sheet.getBounds(); const W = b[2] - b[0]; const H = b[3] - b[1]; list = sheet.toDisplayList();
    const white = hiddenOn({ hidden }, page).map(([x, y, w, h]) => [x - w / 2 - PAD, y - h / 2 - PAD, x + w / 2 + PAD, y + h / 2 + PAD]);
    const levels = []; const parts = []; let size = 0;
    for (const z of levelsOf(W, H)) {
      const w = Math.ceil(W * z); const h = Math.ceil(H * z); const cols = Math.ceil(w / PACK.tile); const rows = Math.ceil(h / PACK.tile);
      const tiles = new Array(cols * rows).fill(0); const own = []; let from = size;
      for (let y0 = 0; y0 < h; y0 += PACK.block) {
        for (let x0 = 0; x0 < w; x0 += PACK.block) {
          const bw = Math.min(PACK.block, w - x0); const bh = Math.min(PACK.block, h - y0);
          const pix = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [x0, y0, x0 + bw, y0 + bh], false); pix.clear(255);
          const dev = new mupdf.DrawDevice(mupdf.Matrix.identity, pix); list.run(dev, mupdf.Matrix.scale(z, z)); dev.close(); dev.destroy();
          // a copy: the pixels are a view into MuPDF's memory
          const px = Buffer.from(pix.getPixels()); const stride = pix.getStride(); pix.destroy();
          for (const r of white) {
            const ax = Math.max(0, Math.floor(r[0] * z) - x0); const bx = Math.min(bw, Math.ceil(r[2] * z) - x0);
            if (ax < bx) for (let y = Math.max(0, Math.floor(r[1] * z) - y0); y < Math.min(bh, Math.ceil(r[3] * z) - y0); y++) px.fill(255, y * stride + ax * 3, y * stride + bx * 3);
          }
          for (let y = 0; y < bh; y += PACK.tile) {
            for (let x = 0; x < bw; x += PACK.tile) {
              const one = png(px, y * stride + x * 3, stride, Math.min(PACK.tile, bw - x), Math.min(PACK.tile, bh - y)); if (!one) continue;
              tiles[((y0 + y) / PACK.tile) * cols + (x0 + x) / PACK.tile] = [from, one.length]; own.push(one); from += one.length;
            }
          }
          await turn();
        }
      }
      // a sheet full of pictures: better without its largest size than not at all
      if (levels.length && from > PACK.bytes) break;
      levels.push({ z, w, h, cols, rows, tiles }); parts.push(...own); size = from;
    }
    const index = Buffer.from(JSON.stringify({ v: 1, w: W, h: H, tile: PACK.tile, levels })); const head = Buffer.alloc(8);
    head.write('PMT1', 0, 'latin1'); head.writeUInt32BE(index.length, 4);
    return Buffer.concat([head, index, ...parts]);
  } finally { list?.destroy(); sheet?.destroy(); doc.destroy(); }
}
