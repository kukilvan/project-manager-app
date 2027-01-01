// Checks the two-finger gesture on a drawing (src/domain/gesture.js, spec 11 § 1 and § 10): what decides between zooming and scrolling with both sides of every threshold,
// the mode kept until the last finger is lifted, the third finger, the start taken anew at the decision, the glide of the page and its stop;
// and the held finger of idea 033: when it takes a thing, when it stays a drag, the edge of the sheet and the place of the magnifier.
import test from 'node:test';
import assert from 'node:assert/strict';
import { twoFingerMode, createFingers, glideSpeed, glideAt, createHold, keepOnSheet, lensSpot, TWO_FINGERS, GLIDE, HOLD, LENS } from '../src/domain/index.js';

const S = { d: 100, x: 200, y: 300 };
const after = (d, x, y) => twoFingerMode(S, { d: S.d + d, x: S.x + x, y: S.y + y });
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);

test('the numbers of spec 11 § 1', () => {
  assert.deepEqual(TWO_FINGERS, { move: 14, ratio: 1.5 });
  assert.deepEqual(GLIDE, { last: 100, slow: 325, stop: 0.02 });
});

test('zoom: the distance changed by more than 14 px, apart or together', () => {
  assert.equal(after(14, 0, 0), ''); assert.equal(after(14.1, 0, 0), 'zoom');
  assert.equal(after(-14, 0, 0), ''); assert.equal(after(-14.1, 0, 0), 'zoom');
});

test('zoom: the distance changed at least as much as the middle moved up or down', () => {
  assert.equal(after(20, 0, 20), 'zoom'); assert.equal(after(20, 0, -20), 'zoom');
  assert.equal(after(20, 0, 20.1), '');   // more up than apart, but not 1.5 × more: not clear yet
});

test('scroll: the middle moved up or down by more than 14 px', () => {
  assert.equal(after(0, 0, 14), ''); assert.equal(after(0, 0, 14.1), 'scroll');
  assert.equal(after(0, 0, -14), ''); assert.equal(after(0, 0, -14.1), 'scroll');
});

test('scroll: by more than 1.5 × the change of the distance', () => {
  assert.equal(after(12, 0, 18), ''); assert.equal(after(12, 0, 18.1), 'scroll');
  assert.equal(after(-20, 0, 30), ''); assert.equal(after(-20, 0, 30.1), 'scroll');
});

test('scroll: by more than the middle moved sideways', () => {
  assert.equal(after(0, 20, 20), ''); assert.equal(after(0, 20, 20.1), 'scroll'); assert.equal(after(0, -20, -20.1), 'scroll');
});

test('zoom: the middle moved sideways by more than 14 px and by more than up or down', () => {
  assert.equal(after(0, 14, 0), ''); assert.equal(after(0, 14.1, 0), 'zoom'); assert.equal(after(0, -14.1, 0), 'zoom');
  assert.equal(after(0, 20.1, 20), 'zoom'); assert.equal(after(0, 20.1, -20), 'zoom');
});

test('undecided: small movements and no movement', () => {
  assert.equal(after(0, 0, 0), ''); assert.equal(after(10, 10, 10), ''); assert.equal(after(-14, 14, -14), '');
});

test('one finger is not a two-finger gesture', () => {
  const f = createFingers();
  assert.equal(f.down(1, 100, 100), 1); assert.equal(f.move(1, 100, 300), null); assert.equal(f.two, false);
  assert.deepEqual(f.up(1), { last: true, two: false, mode: '' });
});

test('nothing moves before the decision, and the start is taken anew at it', () => {
  const f = createFingers(); f.down(1, 100, 100); f.down(2, 200, 100);
  assert.equal(f.two, true);
  assert.equal(f.move(1, 100, 110), null); assert.equal(f.mode, '');
  assert.equal(f.move(2, 200, 130), null); assert.equal(f.mode, 'scroll');   // the middle went down by 20: decided, the page did not jump by those 20
  const s = f.move(1, 100, 114); assert.equal(s.mode, 'scroll'); near(s.dy, 2); near(s.dx, 0);
});

test('zoom: the step carries the change of the distance and the way of the middle', () => {
  const f = createFingers(); f.down(1, 100, 100); f.down(2, 200, 100);
  assert.equal(f.move(2, 220, 100), null); assert.equal(f.mode, '');   // the other finger may have moved too, it is not known yet
  const s = f.move(2, 340, 100); assert.equal(f.mode, 'zoom'); near(s.k, 2); near(s.dx, 60); near(s.x, 220); near(s.y, 100);
});

test('the mode holds: scrolling never turns into zooming, nor zooming into scrolling', () => {
  const f = createFingers(); f.down(1, 100, 100); f.down(2, 200, 100); f.move(1, 100, 140); f.move(2, 200, 140);
  assert.equal(f.mode, 'scroll'); assert.equal(f.move(2, 400, 140).mode, 'scroll');
  const z = createFingers(); z.down(1, 100, 100); z.down(2, 200, 100); z.move(1, 100, 100); z.move(2, 260, 100);
  assert.equal(z.mode, 'zoom'); z.move(1, 100, 400); assert.equal(z.move(2, 260, 400).mode, 'zoom');
});

test('the mode is kept with one finger left, without a jump, until the last one is lifted', () => {
  const f = createFingers(); f.down(1, 100, 100); f.down(2, 200, 200); f.move(1, 100, 130); f.move(2, 200, 230);   // one above the other: no zoom in between
  assert.equal(f.mode, 'scroll');
  assert.deepEqual(f.up(2), { last: false, two: true, mode: 'scroll' });
  const s = f.move(1, 100, 135); assert.equal(s.mode, 'scroll'); near(s.dy, 5); near(s.k, 1);   // not the way from the old middle to this finger
  f.down(3, 300, 300); assert.equal(f.mode, 'scroll');                                             // a finger put down again joins the same gesture
  const t = f.move(3, 300, 310); assert.equal(t.mode, 'scroll'); near(t.dy, 5);
  f.up(3); assert.deepEqual(f.up(1), { last: true, two: true, mode: 'scroll' });
  assert.equal(f.mode, ''); assert.equal(f.two, false);
  assert.equal(f.down(4, 0, 0), 1); assert.equal(f.move(4, 50, 50), null);                          // the next gesture starts clean
});

test('two fingers one above the other going down together scroll, whichever is told of first', () => {
  [[1, 2], [2, 1]].forEach(([a, b]) => {
    const f = createFingers(); const y = { 1: 100, 2: 250 }; f.down(1, 150, y[1]); f.down(2, 150, y[2]);
    for (let i = 1; i <= 4; i += 1) { f.move(a, 150, y[a] + 30 * i); assert.notEqual(f.mode, 'zoom'); f.move(b, 150, y[b] + 30 * i); }
    assert.equal(f.mode, 'scroll');
  });
});

test('two fingers lifted before the decision: the one left moves nothing', () => {
  const f = createFingers(); f.down(1, 100, 100); f.down(2, 200, 100); f.up(2);
  assert.equal(f.move(1, 100, 300), null); assert.equal(f.mode, ''); assert.deepEqual(f.up(1), { last: true, two: true, mode: '' });
});

test('a third finger changes nothing, and its lift does not end the gesture', () => {
  const f = createFingers(); f.down(1, 100, 100); f.down(2, 200, 100);
  assert.equal(f.down(3, 500, 500), 3); assert.equal(f.move(3, 500, 900), null); assert.equal(f.mode, '');
  f.move(1, 100, 140); f.move(2, 200, 100); assert.equal(f.mode, 'scroll');
  assert.deepEqual(f.up(3), { last: false, two: true, mode: 'scroll' }); near(f.move(2, 200, 110).dy, 5);
  f.down(4, 500, 500); f.up(1); f.up(2); assert.equal(f.move(4, 500, 700), null); assert.equal(f.up(4).last, true);
});

test('a finger that did not come down on the drawing is not known', () => {
  const f = createFingers(); assert.equal(f.move(9, 1, 1), null); assert.equal(f.up(9), null);
  f.down(1, 100, 100); assert.equal(f.move(9, 1, 1), null); assert.equal(f.two, false);
});

test('the speed is that of the last 100 ms', () => {
  near(glideSpeed([{ t: 0, pos: 0 }, { t: 900, pos: 900 }, { t: 950, pos: 925 }, { t: 1000, pos: 950 }], 1000), 0.5);
  near(glideSpeed([{ t: 899, pos: 0 }, { t: 900, pos: 100 }, { t: 1000, pos: 200 }], 1000), 1);   // 100 ms is still in, 101 is not
  near(glideSpeed([{ t: 0, pos: 200 }, { t: 50, pos: 100 }], 50), -2);
});

test('no speed: the page was held still, moved once only, or not at all', () => {
  assert.equal(glideSpeed([{ t: 0, pos: 0 }, { t: 50, pos: 80 }], 151), 0);
  assert.equal(glideSpeed([{ t: 50, pos: 80 }], 50), 0); assert.equal(glideSpeed([{ t: 50, pos: 80 }], 60), 0); assert.equal(glideSpeed([], 0), 0);
});

test('the glide slows down with the time constant of 325 ms and stops below 0.02 px/ms', () => {
  assert.deepEqual(glideAt(2, 0), { by: 0, done: false });
  near(glideAt(2, 325).by, 2 * 325 * (1 - 1 / Math.E), 1e-6); near(glideAt(-2, 325).by, -2 * 325 * (1 - 1 / Math.E), 1e-6);
  const end = 325 * Math.log(2 / 0.02);   // when 2 px/ms has fallen to 0.02
  assert.equal(glideAt(2, end - 1).done, false); assert.equal(glideAt(2, end + 1).done, true); assert.equal(glideAt(-2, end + 1).done, true);
  assert.ok(glideAt(2, end).by < 650);
});

test('a lift slower than 0.02 px/ms does not glide', () => {
  assert.equal(glideAt(0.019, 0).done, true); assert.equal(glideAt(0.02, 0).done, false); assert.equal(glideAt(0, 0).done, true);
});

// ---------- one finger held on a thing (idea 033) ----------
test('a finger held still takes the thing after 0.6 s, and not before', () => {
  assert.deepEqual(HOLD, { time: 600, move: 6, grow: 1.35 });
  const h = createHold(100, 100, 1000);
  assert.equal(h.due(1599), false); assert.equal(h.state, 'waiting'); assert.equal(h.move(100, 100), null);
  assert.equal(h.due(1600), true); assert.equal(h.state, 'taken'); assert.equal(h.moved, false);
});

test('a finger that shakes no more than a tap still takes it; one that moves further drags the drawing', () => {
  const still = createHold(100, 100, 0); still.move(106, 100); assert.equal(still.state, 'waiting'); assert.equal(still.due(600), true);
  const away = createHold(100, 100, 0); away.move(106.1, 100); assert.equal(away.state, 'off'); assert.equal(away.due(600), false);
  away.move(100, 100); assert.equal(away.state, 'off', 'coming back does not take it either');
});

test('a second finger before the time: nothing is taken', () => {
  const h = createHold(0, 0, 0); h.second(); assert.equal(h.due(700), false); assert.equal(h.state, 'off'); assert.equal(h.move(0, 0), null);
});

test('once taken: the way is counted from where the finger was then, and a shake alone is not a move', () => {
  const h = createHold(100, 100, 0); h.move(104, 103); h.due(600);
  assert.deepEqual(h.move(104, 103), [0, 0], 'the thing does not jump to the finger');
  assert.deepEqual(h.move(108, 103), [4, 0]); assert.equal(h.moved, false);
  assert.deepEqual(h.move(130, 103), [26, 0]); assert.equal(h.moved, true);
  assert.deepEqual(h.move(105, 103), [1, 0]); assert.equal(h.moved, true, 'brought back close: it is still put where the finger left it');
});

test('a thing dragged past the edge of the sheet stops at it', () => {
  assert.deepEqual([[-5, 10], [10, -5], [1200, 10], [10, 700], [1000, 500], [3, 4]].map(([x, y]) => keepOnSheet(x, y, 1000, 500)),
    [[0, 10], [10, 0], [1000, 10], [10, 500], [1000, 500], [3, 4]]);
});

test('the magnifier stands above the finger; at the upper edge at its side, towards the middle', () => {
  const edge = LENS.r + 4; const off = LENS.gap + LENS.r;
  assert.deepEqual(lensSpot(180, 400, 360), [180, 400 - off]);
  assert.deepEqual(lensSpot(5, 400, 360), [edge, 400 - off], 'kept inside the left side'); assert.deepEqual(lensSpot(358, 400, 360), [360 - edge, 400 - off]);
  assert.deepEqual(lensSpot(100, off + edge, 360), [100, edge], 'just room enough above');
  assert.deepEqual(lensSpot(100, off + edge - 1, 360), [100 + off, off + edge - 1]); assert.deepEqual(lensSpot(300, 30, 360), [300 - off, edge]);
  assert.deepEqual(lensSpot(100, 250, 360, 200), [100 + off, 200 + edge], 'the upper part of the drawing is scrolled out of sight');
});
