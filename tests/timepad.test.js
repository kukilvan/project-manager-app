// Checks time typed in hours and minutes (src/domain/timepad.js): the stored minutes split into the boxes, the keys and «✓ Ввод».
import test from 'node:test';
import assert from 'node:assert/strict';
import { openTimePad, timeKey, chooseTimeBox, enteredTime, timeValue, dur } from '../src/domain/index.js';

const boxes = (p) => [p.h, p.m, p.box];
const type = (keys, stored) => keys.reduce((p, k) => timeKey(p, k), openTimePad(stored));
const entered = (keys, stored) => enteredTime(type(keys, stored), stored);

test('time pad: the stored minutes split into the two boxes', () => {
  assert.deepEqual(boxes(openTimePad(undefined)), ['', '', 'h']);
  assert.deepEqual(boxes(openTimePad(null)), ['', '', 'h']);
  assert.deepEqual(boxes(openTimePad(0)), ['', '', 'h']);
  assert.deepEqual(boxes(openTimePad(45)), ['0', '45', 'h']);
  assert.deepEqual(boxes(openTimePad(60)), ['1', '0', 'h']);
  assert.deepEqual(boxes(openTimePad(150)), ['2', '30', 'h']);
  assert.deepEqual(boxes(openTimePad(1500)), ['25', '0', 'h']);
  assert.deepEqual(boxes(openTimePad(12.5)), ['0', '13', 'h']);
});

test('time pad: the first digit replaces; after 0 and 2–9 the minutes are chosen, 1 waits for 10–19', () => {
  assert.deepEqual(boxes(type(['2'], 150)), ['2', '30', 'm']);
  assert.deepEqual(boxes(type(['0'])), ['0', '', 'm']);
  assert.deepEqual(boxes(type(['9'])), ['9', '', 'm']);
  assert.deepEqual(boxes(type(['1'])), ['1', '', 'h']);
  assert.deepEqual(boxes(type(['1', '0'])), ['10', '', 'm']);
  assert.deepEqual(boxes(type(['1', '9'])), ['19', '', 'm']);
  assert.deepEqual(boxes(type(['1'], 1500)), ['1', '0', 'h']);
  // the minutes: the first digit replaces, two digits fit, a third is ignored
  assert.deepEqual(boxes(type(['▸', '4'], 150)), ['2', '4', 'm']);
  assert.deepEqual(boxes(type(['▸', '4', '5', '6'], 150)), ['2', '45', 'm']);
  // a box chosen again is typed from the start
  assert.deepEqual(boxes(timeKey(chooseTimeBox(type(['▸', '4', '5']), 'm'), '7')), ['', '7', 'm']);
});

test('time pad: «▸» and «⌫»', () => {
  assert.equal(type(['▸']).box, 'm');
  assert.equal(type(['▸', '▸']).box, 'h');
  assert.deepEqual(boxes(type(['⌫'])), ['', '', 'h']);
  assert.deepEqual(boxes(type(['⌫'], 150)), ['', '30', 'h']);
  assert.deepEqual(boxes(type(['▸', '⌫'], 150)), ['2', '3', 'm']);
  assert.deepEqual(boxes(type(['▸', '⌫', '⌫'], 150)), ['2', '', 'm']);
  assert.deepEqual(boxes(type(['▸', '⌫', '⌫', '⌫'], 150)), ['2', '', 'h']);   // empty minutes: back to the hours, nothing removed
  assert.deepEqual(boxes(type(['⌫', '3'], 1500)), ['23', '0', 'm']);           // after «⌫» the digit is added, not replacing
});

test('time pad: «✓ Ввод» folds the minutes, 0 is no time', () => {
  assert.equal(entered(['2', '3', '0']), 150);
  assert.equal(entered(['0', '9', '0']), 90);
  assert.equal(entered(['1', '▸', '9', '0']), 150);
  assert.equal(entered(['▸', '4', '5']), 45);
  assert.equal(entered(['3']), 180);
  assert.equal(entered(['▸', '9', '0']), 90);
  assert.equal(entered(['0', '0']), undefined);
  assert.equal(entered(['⌫'], 120), undefined);   // the hours erased, 0 minutes left
  assert.equal(entered(['▸', '9', '0'], 150), 210);
  assert.equal(dur(entered(['▸', '9', '0'], 150)), '3 ч 30 мин');
});

test('time pad: nothing typed keeps the stored value; an empty field and 0 are no time', () => {
  assert.equal(entered([], 1500), 1500);
  assert.equal(entered([], 12.5), 12.5);
  assert.equal(entered(['▸'], 1500), 1500);
  assert.equal(entered([], 0), undefined);
  assert.equal(entered([]), undefined);
  [undefined, null, '', 0, '0'].forEach((v) => assert.equal(timeValue(v), undefined, String(v)));
  assert.equal(timeValue('45'), 45);
});
