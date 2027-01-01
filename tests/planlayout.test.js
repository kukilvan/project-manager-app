// Checks the height of the drawing on «🗺 План» (src/domain/planlayout.js, spec 11 § 2.6): the rows are taken from the visible height, never below the smallest drawing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawingHeight, visibleMiddle, PLAN_HEIGHT } from '../src/domain/index.js';

test('the numbers of spec 11 § 2.6', () => {
  assert.deepEqual(PLAN_HEIGHT, { min: 260, gap: 24 });
});

test('the visible height minus row 3, the strip and 24 px', () => {
  assert.equal(drawingHeight({ visible: 800, row: 48 }), 728);
  assert.equal(drawingHeight({ visible: 800, row: 48, strip: 60 }), 668);
});

test('the panel of the choice does not count: the drawing is as high with it (idea 036)', () => {
  assert.equal(drawingHeight({ visible: 800, row: 48, panel: 220 }), drawingHeight({ visible: 800, row: 48 }));
});

test('at least 260 px (a turned phone, a tall strip)', () => {
  assert.equal(drawingHeight({ visible: 332, row: 48 }), 260);
  assert.equal(drawingHeight({ visible: 331, row: 48 }), 260);
  assert.equal(drawingHeight({ visible: 333, row: 48 }), 261);
  assert.equal(drawingHeight({ visible: 300, row: 48, strip: 400 }), 260);
});

test('whole pixels', () => {
  assert.equal(drawingHeight({ visible: 700.7, row: 48.2 }), 628);
});

test('a found point goes to the middle of the visible part of the drawing', () => {
  const screen = { top: 70, bottom: 880 };
  assert.equal(visibleMiddle({ top: 100, bottom: 800 }, screen), 350, 'the whole drawing is seen');
  assert.equal(visibleMiddle({ top: 580, bottom: 1300 }, screen), 150, 'only its top');
  assert.equal(visibleMiddle({ top: -430, bottom: 270 }, screen), 600, 'only its bottom');
  assert.equal(visibleMiddle({ top: 860, bottom: 1500 }, screen), 60, 'almost nothing');
});
