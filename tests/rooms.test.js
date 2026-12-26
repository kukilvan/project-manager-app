// Checks the room finder (src/tohnit/rooms.js, spec 13 § 3.2) on the test drawing: rooms with doors, a corridor, a hall, two rooms with no wall between them, a door named outside, a caption on a wall, layers switched off, a turned page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as mupdf from 'mupdf';
import { prepareRooms, roomOf } from '../src/tohnit/rooms.js';
import { testPlanPdf, testPlanData, TEST_PAGE, TEST_SHEET, TEST_SHEET_2 } from '../src/domain/testplan.js';
import { captionHeight } from '../src/domain/index.js';

const points = testPlanData().points.filter((p) => p.pos?.sheet === TEST_SHEET);
const pos = (label) => points.find((p) => p.label === label).pos;
const height = captionHeight(points);
const rooms = prepareRooms(mupdf, testPlanPdf(), 0, height);
const at = (x, y, w = 36, h = 8) => roomOf(rooms, { x, y, w, h });
const near = (box, want, by = 4) => box.forEach((v, i) => assert.ok(Math.abs(v - want[i]) <= by, `${box} is not ${want}`));

test('rooms: a door closes its opening, the points of a room share it, its number is read from the layer of the numbers', () => {
  assert.equal(height, 8);
  const a = roomOf(rooms, pos('FA/C-01')); const b = roomOf(rooms, pos('FA/C-02'));
  assert.deepEqual(a.numbers, ['FA-01']); near(a.box, [30, 20, 130, 200]);
  assert.deepEqual(b.numbers, ['FA-02']); near(b.box, [130, 20, 300, 200]);
  assert.notEqual(a.id, b.id);
  ['FA/C-03', 'FA/C-05', 'FA/C-06'].forEach((l) => assert.equal(roomOf(rooms, pos(l)).id, a.id, l));
  ['FA/C-04', 'FA/W-01', 'FA/B-01-02'].forEach((l) => assert.equal(roomOf(rooms, pos(l)).id, b.id, l));
  assert.ok(rooms.count >= 4 && rooms.ms >= 0);
});

test('rooms: two rooms with no wall between them are one, with both numbers', () => {
  const a = roomOf(rooms, pos('FB/K-01')); assert.deepEqual(a.numbers, ['FB-01', 'FB-02']); near(a.box, [320, 20, 570, 200]);
  assert.equal(roomOf(rooms, pos('G-02')).id, a.id);
});

test('rooms: a hall, a corridor and a door named from the corridor give no room, so the point gets a fixed piece', () => {
  ['FA/C-07', 'FB/B-05-06'].forEach((l) => assert.equal(roomOf(rooms, pos(l)), null, l));
  assert.equal(at(200, 215), null, 'the corridor');
  assert.equal(at(412, 212, 30), null, 'a door of FB-01 whose caption stands in the corridor');
});

test('rooms: a caption on a wall takes the room most of it stands in; one inside a pier looks around itself', () => {
  assert.deepEqual(at(138, 100).numbers, ['FA-02']);
  assert.deepEqual(at(122, 100).numbers, ['FA-01']);
  assert.deepEqual(roomOf(rooms, { x: 304, y: 100, w: 12, h: 8 }).numbers, ['FA-02'], 'the box is widened by two heights');
  assert.equal(roomOf(rooms, { x: 310, y: 100, w: 12, h: 8 }), null, 'in the middle of the pier neither side is enough');
  assert.equal(roomOf(rooms, null), null);
});

test('rooms: without wall layers there are none; a layer the drawing switches off is left out', () => {
  assert.equal(prepareRooms(mupdf, testPlanPdf(TEST_SHEET_2), 0, height), null, 'no layers at all');
  assert.equal(prepareRooms(mupdf, testPlanPdf(TEST_SHEET, { off: ['A-WALL'] }), 0, height), null);
  assert.equal(roomOf(null, pos('FA/C-01')), null);
  const open = prepareRooms(mupdf, testPlanPdf(TEST_SHEET, { off: ['A-DOOR'] }), 0, height);
  assert.equal(roomOf(open, pos('FA/C-01')), null, 'the doors are open: the rooms, the corridor and the hall are one space');
  const plain = prepareRooms(mupdf, testPlanPdf(TEST_SHEET, { off: ['A-AREA-IDEN'] }), 0, height);
  assert.deepEqual(roomOf(plain, pos('FA/C-01')).numbers, []);
});

test('rooms: a turned page is read as it is seen', () => {
  const turned = prepareRooms(mupdf, testPlanPdf(TEST_SHEET, { rotate: 90 }), 0, height);
  const turn = (p) => ({ x: TEST_PAGE.h - p.y, y: p.x, w: p.h, h: p.w });
  const a = roomOf(turned, turn(pos('FA/C-01'))); assert.deepEqual(a.numbers, ['FA-01']); near(a.box, [200, 30, 380, 130]);
  assert.equal(roomOf(turned, turn(pos('FA/C-07'))), null);
});

test('rooms: a page too big for the grid has none', () => {
  assert.equal(prepareRooms(mupdf, testPlanPdf(), 0, 0.5), null);
});
