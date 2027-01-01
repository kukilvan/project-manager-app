// Checks the quantity control (src/domain/quantity.js, the keypad keys of extrahours.js): which units are pieces, the lower edge of «−», a fraction, an empty field, and that a form does not write a hidden quantity.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isPieceUnit, stepQty, enteredQty, quantityOf, withoutHiddenQuantities, padKey, presentQty, buildContext, dohHeader, CATALOG, CABLES, UNITS, POINT_TYPES } from '../src/domain/index.js';

test('pieces are every unit except meters and minutes', () => {
  for (const u of ['шт', 'точка', 'по кабелю', 'пара', undefined]) assert.equal(isPieceUnit(u), true, String(u));
  for (const u of ['м', 'мин', 'М', ' мин ']) assert.equal(isPieceUnit(u), false, u);
});

test('«−» and «+»: by one, never below 1 by «−»', () => {
  assert.equal(stepQty(1, -1), 1);
  assert.equal(stepQty(1, 1), 2);
  assert.equal(stepQty(40, -1), 39);
  assert.equal(stepQty(0.5, -1), 0.5);   // a typed fraction under the edge is not raised to it
  assert.equal(stepQty(1.5, -1), 1);
  assert.equal(stepQty(2.1, -1), 1.1);
  assert.equal(stepQty(0.5, 1), 1.5);
});

test('«Работы на точках»: down to 0, an empty field stays empty by «−»', () => {
  assert.equal(stepQty(1, -1, 0), 0);
  assert.equal(stepQty(0, -1, 0), 0);
  assert.equal(stepQty(null, -1, 0), null);
  assert.equal(stepQty(null, 1, 0), 1);
});

test('the keypad: a fraction, an empty field, three digits of cables', () => {
  assert.equal(enteredQty('12'), 12);
  assert.equal(enteredQty('2,5'), 2.5);
  assert.equal(enteredQty('3.'), 3);
  assert.equal(enteredQty(''), null);
  assert.equal(enteredQty('.'), null);
  let text = '1';
  for (const [i, k] of ['1', '2', '0'].entries()) text = padKey(text, k, i === 0, 4);
  assert.equal(text, '120');
  assert.equal(padKey('1.25', '9', false, 4), '1.25');   // two digits after the dot
  assert.equal(padKey('12', '3'), '12');                 // hours keep two before it
});

test('the 1 of a new entry is nobody’s typed number', () => {
  assert.equal(quantityOf({ value: null, typed: false, pieces: true, start: 1 }), 1);
  assert.equal(quantityOf({ value: null, typed: false, pieces: false, start: 1 }), undefined);   // the work changed to one in meters
  assert.equal(quantityOf({ value: 3, typed: true, pieces: false, start: 1 }), 3);               // a typed number stays
  assert.equal(quantityOf({ value: null, typed: true, pieces: true, start: 1 }), undefined);     // emptied on the keypad
  assert.equal(quantityOf({ value: null, typed: false, pieces: true, start: undefined }), undefined);   // an edited entry without one
});

test('a hidden quantity is not written', () => {
  const fields = [{ key: 'quantity', type: 'quantity', visible: (v) => !v.pointIds.length }, { key: 'note', type: 'textarea', visible: () => false }];
  assert.deepEqual(withoutHiddenQuantities(fields, { quantity: 1, pointIds: ['a'], note: 'x' }), { quantity: undefined, pointIds: ['a'], note: 'x' });
  assert.deepEqual(withoutHiddenQuantities(fields, { quantity: 2, pointIds: [], note: 'x' }), { quantity: 2, pointIds: [], note: 'x' });
});

test('«Работы на точках» start from the number the points have now', () => {
  const ctx = buildContext({ catalog: CATALOG, cables: CABLES, units: UNITS,
    types: [...POINT_TYPES, { id: 'Стойка', devices: [], cables: [{ cable: 'cat7', count: 2 }] }], devices: [], points: [] });
  const plain = { id: 'a', typeId: 'Стойка' };
  const own = { id: 'b', typeId: 'Стойка', ownWorks: [{ workId: 'HIV_KEY', qty: 1, per: 'cable' }] };
  assert.deepEqual(presentQty([plain], ctx, 'HIV_KEY'), { qty: 2, per: 'point' });   // by the two cables
  assert.deepEqual(presentQty([own], ctx, 'HIV_KEY'), { qty: 1, per: 'cable' });
  assert.deepEqual(presentQty([plain], ctx, 'INS_CAM'), { qty: 0, per: 'point' });
  assert.equal(presentQty([plain, own], ctx, 'HIV_KEY'), null);
  assert.equal(presentQty([], ctx, 'HIV_KEY'), null);
});

test('the helper «сам» with the capital the keyboard suggests is still nobody', () => {
  const ctx = buildContext({ projects: [{ id: 'p', name: 'P' }] });
  const day = { id: 'd', projectId: 'p', date: '2027-01-02' };
  assert.equal(dohHeader({ ...day, helper: 'Сам' }, ctx), dohHeader({ ...day, helper: 'сам' }, ctx));
  assert.match(dohHeader({ ...day, helper: 'Сам ' }, ctx), / сам$/);
});
