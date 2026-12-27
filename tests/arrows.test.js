// Checks the arrows of a photo (src/domain/arrows.js, spec 13 § 8): a new one, what a finger takes, turning and stretching, the edge of the photo, the least length, the drawing points;
// and that the picture for the PDF has them (src/tohnit/photojpeg.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as mupdf from 'mupdf';
import { ARROW, photoArrows, newArrow, grabArrow, pullArrow, arrowShape } from '../src/domain/index.js';
import { photoJpeg } from '../src/tohnit/photojpeg.js';

const LIE = { w: 1600, h: 1200 }; const STAND = { w: 1200, h: 1600 };
const px = (a, s) => [a.ax * s.w, a.ay * s.h, a.bx * s.w, a.by * s.h];
const length = (a, s) => { const [ax, ay, bx, by] = px(a, s); return Math.hypot(bx - ax, by - ay); };
const near = (a, b, by = 1) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= by, `${a} ~ ${b}`));
const at = (ax, ay, bx, by, s) => ({ ax: ax / s.w, ay: ay / s.h, bx: bx / s.w, by: by / s.h });
const isInside = (a) => Object.values(a).every((v) => v >= 0 && v <= 1);

test('a new arrow: in the middle, a quarter of the width long, pointing up to the right; the next one is not over it', () => {
  for (const s of [LIE, STAND]) {
    const a = newArrow(s); assert.ok(Math.abs(length(a, s) - s.w / 4) < 1); const [ax, ay, bx, by] = px(a, s);
    near([(ax + bx) / 2, (ay + by) / 2], [s.w / 2, s.h / 2]); assert.ok(bx > ax && by < ay);
    const b = newArrow(s, [a]); const c = newArrow(s, [a, b]); assert.equal(new Set([a, b, c].map((x) => JSON.stringify(x))).size, 3); assert.ok([a, b, c].every(isInside));
  }
  assert.ok(isInside(newArrow({ w: 1600, h: 100 })), 'a long narrow picture');
});

test('an arrow is taken by its ends, its middle and its line; the chosen one first', () => {
  const list = [at(400, 600, 800, 600, LIE), at(600, 300, 600, 900, LIE)]; const take = (chosen, x, y, r = 40) => grabArrow(list, chosen, [x, y], r, LIE);
  assert.deepEqual(take(0, 390, 610), { index: 0, part: 'a' }); assert.deepEqual(take(0, 820, 590), { index: 0, part: 'b' }); assert.deepEqual(take(0, 600, 610), { index: 0, part: 'mid' });
  assert.deepEqual(take(0, 500, 620), { index: 0, part: 'mid' }, 'the line between them');
  assert.deepEqual(take(1, 600, 600), { index: 1, part: 'mid' }, 'where two cross, the chosen one');
  assert.deepEqual(take(0, 600, 320), { index: 1, part: 'mid' }); assert.deepEqual(take(-1, 400, 600), { index: 0, part: 'mid' }, 'nothing chosen: the arrow, not its end');
  assert.equal(take(0, 1200, 200), null); assert.equal(grabArrow([], -1, [1, 1], 40, LIE), null);
});

test('an end stretches and turns the arrow, the other end stays; the middle moves it whole', () => {
  const a = at(400, 600, 800, 600, LIE);
  near(px(pullArrow(a, 'b', -400, -500, LIE), LIE), [400, 600, 400, 100]); near(px(pullArrow(a, 'a', -300, 100, LIE), LIE), [100, 700, 800, 600]);
  near(px(pullArrow(a, 'mid', 50, -80, LIE), LIE), [450, 520, 850, 520]); near(px(pullArrow(a, 'mid', 0, 0, LIE), LIE), px(a, LIE));
});

test('an arrow never leaves the photo', () => {
  const a = at(400, 600, 800, 600, LIE);
  near(px(pullArrow(a, 'b', 5000, 5000, LIE), LIE), [400, 600, 1600, 1200]); near(px(pullArrow(a, 'a', -5000, 0, LIE), LIE), [0, 600, 800, 600]);
  const far = pullArrow(a, 'mid', 5000, -5000, LIE); near(px(far, LIE), [1200, 0, 1600, 0]); assert.ok(Math.abs(length(far, LIE) - 400) < 1, 'at the edge it keeps its length');
});

test('an arrow is never shorter than the least length, in a corner too', () => {
  const least = ARROW.least * 1600; const a = at(400, 600, 800, 600, LIE);
  for (const [dx, dy] of [[-400, 0], [-390, 5], [-420, 0], [-400, 60]]) { const b = pullArrow(a, 'b', dx, dy, LIE); assert.ok(length(b, LIE) >= least - 1, `${dx} ${dy}`); near(px(b, LIE).slice(0, 2), [400, 600]); }
  near(px(pullArrow(a, 'b', -400, 60, LIE), LIE), [400, 600, 400, 600 + least], 1);   // it looks where the finger is
  const corner = at(1590, 1190, 1200, 1190, LIE); const c = pullArrow(corner, 'b', 5000, 5000, LIE); assert.ok(isInside(c)); assert.ok(length(c, LIE) >= least - 2); near(px(c, LIE).slice(0, 2), [1590, 1190]);
});

test('the drawing points: the tip at b, the head behind it on both sides, sizes by the long side', () => {
  const s = arrowShape(at(400, 600, 800, 600, LIE), LIE); assert.deepEqual(s.head[0], [800, 600]); assert.ok(Math.abs(s.width - 25.6) < 0.01);
  assert.ok(s.head[1][0] < 800 && s.head[2][0] < 800); assert.ok(Math.abs(s.head[1][1] + s.head[2][1] - 1200) < 0.01, 'the same on both sides');
  assert.ok(s.line[1][0] < 800 && s.line[1][0] > s.head[1][0], 'the line ends inside the head');
  const half = arrowShape(at(400, 600, 800, 600, LIE), { w: 800, h: 600 }); near(half.head.flat(), s.head.flat().map((v) => v / 2), 0.01); assert.ok(Math.abs(half.width - s.width / 2) < 0.01);
});

test('broken arrows of a record are left out', () => {
  assert.deepEqual(photoArrows({}), []); assert.deepEqual(photoArrows(null), []); assert.deepEqual(photoArrows({ arrows: 'x' }), []);
  assert.deepEqual(photoArrows({ arrows: [null, { ax: 0 }, { ax: 0, ay: 0, bx: 1, by: NaN }, { ax: 0, ay: 0, bx: 1, by: 1, color: 'x' }] }), [{ ax: 0, ay: 0, bx: 1, by: 1 }]);
});

test('the picture for the PDF: shrunk to its side, never enlarged, with a red arrow in a white edge where it was put', () => {
  const pix = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, 1600, 1200], false); pix.clear(90); const full = pix.asJPEG(80);
  const open = (bytes) => { const p = new mupdf.Image(bytes).toPixmap(); const w = p.getWidth(); const d = p.getPixels().slice(); return { w, h: p.getHeight(), at: (x, y) => [...d.slice((y * w + x) * 3, (y * w + x) * 3 + 3)] }; };
  const a = open(photoJpeg(mupdf, full, [at(400, 600, 1200, 600, LIE)], 1000)); assert.deepEqual([a.w, a.h], [1000, 750]);
  const [r, g, b] = a.at(500, 375); assert.ok(r > 200 && g < 60 && b < 80, `${r} ${g} ${b}`); assert.ok(a.at(500, 375 - 11).every((v) => v > 180), 'the edge'); assert.ok(a.at(500, 340).every((v) => Math.abs(v - 90) < 12)); assert.ok(a.at(200, 100).every((v) => Math.abs(v - 90) < 6));
  const small = open(photoJpeg(mupdf, full, [], 5000)); assert.deepEqual([small.w, small.h], [1600, 1200]); assert.throws(() => photoJpeg(mupdf, new Uint8Array([1, 2, 3]), [], 1000));
});
