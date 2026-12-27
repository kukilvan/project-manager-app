// Checks the gestures of a photo on the full screen (src/domain/photozoom.js; spec 13 § 8): the size on the screen, the place under the fingers stays, no empty strip is dragged in, what is a swipe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fitSize, zoomStep, swipeTo, WHOLE, ZOOM_MAX } from '../src/domain/photozoom.js';

const screen = { w: 400, h: 600 };
test('the whole photo fits the screen, lying and standing', () => {
  assert.deepEqual(fitSize({ w: 1600, h: 1200 }, screen), { w: 400, h: 300 }); assert.deepEqual(fitSize({ w: 1200, h: 1600 }, { w: 600, h: 400 }), { w: 300, h: 400 });
});
test('zooming keeps the place under the fingers and the limits', () => {
  const size = fitSize({ w: 1200, h: 1600 }, screen); const at = { x: 50, y: 80 };
  const v = zoomStep(WHOLE, { by: 3, at }, size, screen); assert.equal(v.k, 3);
  assert.deepEqual([(at.x - v.x) / v.k, (at.y - v.y) / v.k], [50, 80], 'the same place of the photo');
  assert.equal(zoomStep(v, { by: 100, at }, size, screen).k, ZOOM_MAX); assert.deepEqual(zoomStep(v, { by: 0.01, at }, size, screen), WHOLE, 'back to the whole photo in the middle');
});
test('a large photo moves only as far as its edge, one that is lower than the screen stays in the middle', () => {
  const size = { w: 400, h: 300 };
  const v = zoomStep({ k: 1.5, x: 0, y: 0 }, { move: { x: 1000, y: 1000 } }, size, screen); assert.deepEqual(v, { k: 1.5, x: 100, y: 0 });
  assert.deepEqual(zoomStep(WHOLE, { move: { x: 30, y: 30 } }, size, screen), WHOLE);
});
test('a swipe: far or quick, and sideways', () => {
  assert.equal(swipeTo(-150, 10, 900, 400), 1); assert.equal(swipeTo(150, 10, 900, 400), -1); assert.equal(swipeTo(-60, 5, 100, 400), 1);
  assert.equal(swipeTo(-60, 5, 900, 400), 0); assert.equal(swipeTo(-20, 0, 10, 400), 0); assert.equal(swipeTo(-120, 200, 200, 400), 0);
});
