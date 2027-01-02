// Trial of spec 14 § 5.1: one page of a drawing cut into ready pictures of three sizes, all in one file. node pack.mjs <file.pdf> <out.bin> [page]
import fs from 'node:fs'; import zlib from 'node:zlib'; import * as mupdf from 'mupdf';
const TILE = 512, BLOCK = 2048, LEVELS = [1, 2, 4], COLORS = 64; const [,, file, out, pageNo = '0'] = process.argv;
const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + d.length)) >>> 0, 8 + d.length); return b; };
// RGB → a PNG with a palette: 5 bits per channel, the commonest 64 colours, the others go to the nearest; null — the tile is all white
function png(px, w, h, stride) {
  const n = new Map(); const keys = new Uint16Array(w * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const o = y * stride + x * 3; const k = ((px[o] >> 3) << 10) | ((px[o + 1] >> 3) << 5) | (px[o + 2] >> 3); keys[i] = k; n.set(k, (n.get(k) || 0) + 1); }
  if (n.size === 1 && n.has(32767)) return null;
  const top = [...n].sort((a, b) => b[1] - a[1]).map(([k]) => k); const pal = top.slice(0, COLORS); const at = new Map(pal.map((k, i) => [k, i])); const rgb = (k) => [k >> 10, (k >> 5) & 31, k & 31];
  for (const k of top.slice(COLORS)) { const c = rgb(k); let best = 0, d0 = 1e9; pal.forEach((p, i) => { const q = rgb(p); const d = (c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2 + (c[2] - q[2]) ** 2; if (d < d0) { d0 = d; best = i; } }); at.set(k, best); }
  const bits = pal.length <= 2 ? 1 : pal.length <= 4 ? 2 : pal.length <= 16 ? 4 : 8; const row = Math.ceil(w * bits / 8) + 1; const raw = Buffer.alloc(row * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) raw[y * row + 1 + ((x * bits) >> 3)] |= at.get(keys[i]) << (8 - bits - ((x * bits) & 7));
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = bits; head[9] = 3;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('PLTE', Buffer.from(pal.flatMap((k) => rgb(k).map((v) => Math.round(v * 255 / 31))))), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const t0 = Date.now(); const page = mupdf.Document.openDocument(fs.readFileSync(file), 'application/pdf').loadPage(Number(pageNo)); const b = page.getBounds(); const W = b[2] - b[0], H = b[3] - b[1]; const list = page.toDisplayList();
const parts = []; let off = 0; const levels = LEVELS.map((z) => {
  const w = Math.ceil(W * z), h = Math.ceil(H * z), cols = Math.ceil(w / TILE), rows = Math.ceil(h / TILE); const tiles = new Array(cols * rows).fill(0);
  for (let y0 = 0; y0 < h; y0 += BLOCK) for (let x0 = 0; x0 < w; x0 += BLOCK) {
    const pix = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [x0, y0, Math.min(x0 + BLOCK, w), Math.min(y0 + BLOCK, h)], false); pix.clear(255); const dev = new mupdf.DrawDevice(mupdf.Matrix.identity, pix); list.run(dev, mupdf.Matrix.scale(z, z)); dev.close();
    const px = Buffer.from(pix.getPixels()); const st = pix.getStride(), bw = pix.getWidth(), bh = pix.getHeight(); pix.destroy();
    for (let y = 0; y < bh; y += TILE) for (let x = 0; x < bw; x += TILE) { const one = png(px.subarray(y * st + x * 3), Math.min(TILE, bw - x), Math.min(TILE, bh - y), st); if (one) { tiles[((y0 + y) / TILE) * cols + (x0 + x) / TILE] = [off, one.length]; parts.push(one); off += one.length; } }
  }
  return { z, w, h, cols, rows, tiles };
});
const index = Buffer.from(JSON.stringify({ v: 1, w: W, h: H, tile: TILE, levels })); const size = Buffer.alloc(8); size.write('PMT1', 0, 'latin1'); size.writeUInt32BE(index.length, 4);
fs.writeFileSync(out, Buffer.concat([size, index, ...parts])); console.log(JSON.stringify({ KB: Math.round(fs.statSync(out).size / 1024), indexKB: Math.round(index.length / 1024), tiles: levels.map((l) => l.tiles.filter(Boolean).length), s: (Date.now() - t0) / 1000, rssMB: Math.round(process.resourceUsage().maxRSS / 1024) }));
