// Checks the drawing packs (src/tohnit/livepack.js) with the real MuPDF on the test drawings, and how the live page reads them (src/live/pack.js) — spec 14 § 5.1, ADR 0035:
// the index leads to real pictures, a place of the sheet is at the same place in every size, hidden captions are white, empty tiles, very large sheets and files, another name after every change, a cut or foreign file is refused.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as mupdf from 'mupdf';
import { makePack, packName, levelsOf, PACK } from '../src/tohnit/livepack.js';
import { readPack, pieceOf } from '../src/live/pack.js';
import { testPlanPdf, testPlanData, TEST_PAGE } from '../src/domain/testplan.js';

const buffer = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
// A tile opened by an independent reader: → at(x, y) — the red channel of a pixel
function opened(pack, tile) {
  const im = new mupdf.Image(pack.at(tile)); const pix = im.toPixmap(); const n = pix.getNumberOfComponents(); const px = pix.getPixels().slice(); const stride = pix.getStride();
  return { w: im.getWidth(), h: im.getHeight(), at: (x, y) => px[y * stride + x * n] };
}
const pixel = (pack, level, x, y) => { const t = level.tiles[Math.floor(y / pack.tile) * level.cols + Math.floor(x / pack.tile)]; return t ? opened(pack, t).at(x % pack.tile, y % pack.tile) : 255; };
// the darkest pixel in a box of the sheet, in points
function darkest(pack, level, [x0, y0, x1, y1]) {
  let least = 255; const tiles = new Map();
  for (let y = Math.ceil(y0 * level.z); y < y1 * level.z; y++) for (let x = Math.ceil(x0 * level.z); x < x1 * level.z; x++) {
    const n = Math.floor(y / pack.tile) * level.cols + Math.floor(x / pack.tile); if (!level.tiles[n]) continue;
    if (!tiles.has(n)) tiles.set(n, opened(pack, level.tiles[n])); least = Math.min(least, tiles.get(n).at(x % pack.tile, y % pack.tile));
  }
  return least;
}

const made = makePack(mupdf, testPlanPdf()).then((b) => readPack(buffer(b)));

test('three sizes of one sheet; every tile is a picture of its size, and a wall of the drawing is at the same place in each', async () => {
  const pack = await made; assert.deepEqual([pack.w, pack.h, pack.tile, pack.sharpest], [TEST_PAGE.w, TEST_PAGE.h, 512, 4]);
  assert.deepEqual(pack.levels.map((l) => [l.z, l.w, l.h, l.cols, l.rows]), [[1, 600, 400, 2, 1], [2, 1200, 800, 3, 2], [4, 2400, 1600, 5, 4]]);
  for (const l of pack.levels) {
    l.tiles.forEach((t, n) => { if (!t) return; const im = opened(pack, t); assert.deepEqual([im.w, im.h], [Math.min(512, l.w - (n % l.cols) * 512), Math.min(512, l.h - Math.floor(n / l.cols) * 512)]); });
    // the pier [300, 200, 20, 180] of testplan.js: its middle is 310, 110 from the top-left corner; beside it is paper
    assert.ok(pixel(pack, l, 310 * l.z, 110 * l.z) < 110, `the pier at ${l.z}`); assert.ok(pixel(pack, l, 290 * l.z, 30 * l.z) > 240, `paper at ${l.z}`);
  }
});

test('a tile that is all white is left out', async () => {
  const empty = `%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 1100] /Contents 4 0 R >>\nendobj\n4 0 obj\n<< /Length 15 >>\nstream\n10 10 20 20 re f\nendstream\nendobj\ntrailer\n<< /Root 1 0 R >>\n`;
  const pack = readPack(buffer(await makePack(mupdf, Buffer.from(empty)))); assert.deepEqual(pack.levels[0].tiles.map(Boolean), [false, false, true]); assert.ok(pixel(pack, pack.levels[2], 80, (1100 - 20) * 4) < 20);
});

test('hidden captions are white in every size, the others stay; only those of this page', async () => {
  const pos = testPlanData().points.find((p) => p.label === 'FA/C-01').pos; const box = [pos.x - pos.w / 2, pos.y - pos.h / 2, pos.x + pos.w / 2, pos.y + pos.h / 2]; const pack = await made;
  const white = readPack(buffer(await makePack(mupdf, testPlanPdf(), { hidden: [{ pos }] }))); const other = readPack(buffer(await makePack(mupdf, testPlanPdf(), { hidden: [{ pos: { ...pos, page: 1 } }, {}] })));
  pack.levels.forEach((l, i) => { assert.ok(darkest(pack, l, box) < 120, `a caption at ${l.z}`); assert.equal(darkest(white, white.levels[i], box), 255, `hidden at ${l.z}`); assert.ok(darkest(other, other.levels[i], box) < 120); });
  assert.ok(pixel(white, white.levels[1], 620, 220) < 110, 'the rest of the sheet is there');
});

test('a very large sheet gets smaller sizes in the same proportion; a file that would be too large goes without its largest size', async () => {
  assert.deepEqual(levelsOf(2863, 1757), [1, 2, 4]); const z = levelsOf(8000, 6000); assert.ok(Math.abs(8000 * z[2] * 6000 * z[2] - PACK.most) < 1); assert.ok(Math.abs(z[2] / z[0] - 4) < 1e-9);
  const { bytes } = PACK; const whole = (await makePack(mupdf, testPlanPdf())).length;
  try { PACK.bytes = Math.round(whole / 2); const less = readPack(buffer(await makePack(mupdf, testPlanPdf()))); assert.ok(less.levels.length < 3 && less.levels.length > 0); assert.equal(less.sharpest, less.levels.at(-1).z); } finally { PACK.bytes = bytes; }
});

test('a file that is no PDF and a page that is not there are refused; between the blocks the job gets its turn', async () => {
  await assert.rejects(makePack(mupdf, Buffer.from('<html>sign in</html>'))); await assert.rejects(makePack(mupdf, testPlanPdf(), { page: 1 }), /нет страницы 2/);
  let turns = 0; await makePack(mupdf, testPlanPdf(), { turn: async () => { turns += 1; } }); assert.equal(turns, 1 + 1 + 2);
});

test('the name: the same for the same sheet, another one after every change of what is shown, and one that the server takes', () => {
  const d = { id: 'DR', fileId: 'F', addedAt: 1, size: 5, hidden: [{ pos: { page: 0, x: 1, y: 2, w: 3, h: 4 } }] }; const name = packName(d, 0); assert.match(name, /^dw_[0-9a-f]{24}$/); assert.match(name, /^[A-Za-z0-9_-]{8,80}$/);
  assert.equal(packName({ ...d, title: 'другое имя', order: 3, numberedAt: 'x', unlinked: [{}], hidden: [...d.hidden, { pos: { page: 1, x: 1, y: 1 } }] }, 0), name);
  const others = [packName(d, 1), ...[{ id: 'D2' }, { fileId: 'G' }, { addedAt: 2 }, { size: 6 }, { hidden: [] }].map((x) => packName({ ...d, ...x }, 0))]; assert.equal(new Set([name, ...others]).size, 7);
});

test('the page refuses what is no whole pack', async () => {
  const b = await makePack(mupdf, testPlanPdf()); assert.ok(readPack(buffer(b)));
  for (const bad of [b.subarray(0, b.length - 1), b.subarray(0, 50), b.subarray(0, 4), Buffer.alloc(0), Buffer.from('<html>the app</html>'), Buffer.concat([b, Buffer.from('x')])]) assert.equal(readPack(buffer(bad)), null);
});

test('a piece of the sheet: the smallest size that is sharp enough, its tiles at their places; a piece too large for a canvas takes a smaller size', async () => {
  const pack = await made; const z = (clip, zoom, most) => pieceOf(pack, clip, zoom, most).level.z; const all = [0, 0, 600, 400];
  assert.deepEqual([z(all, 0.5), z(all, 1.1), z(all, 1.2), z(all, 2.2), z(all, 2.3), z(all, 8)], [1, 1, 2, 2, 4, 4]); assert.equal(z(all, 4, 1e6), 2); assert.equal(z(all, 4, 10), 1);
  const p = pieceOf(pack, [100, 50, 300, 150], 4); assert.deepEqual([p.x, p.y, p.w, p.h], [400, 200, 800, 400]); assert.deepEqual(p.tiles.map((t) => [t.x, t.y]).filter(([x, y]) => x < 800 && y < 400), p.tiles.map((t) => [t.x, t.y]));
  assert.ok(p.tiles.every((t) => (t.x + 400) % 512 === 0 && (t.y + 200) % 512 === 0)); const edge = pieceOf(pack, [590, 390, 600, 400], 4); assert.ok(edge.w === 40 && edge.h === 40);
});
