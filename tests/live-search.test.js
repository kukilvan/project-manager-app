// Checks the search of the live page (src/live/find.js, spec 14 § 6.3): what each kind of text finds over an extract, that a name finds the same points as in the app,
// and which marks stay bright when a line of the legend is chosen (marksOf() of src/live/plan.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSearch } from '../src/live/find.js';
import { marksOf } from '../src/live/plan.js';
import { liveExtract } from '../src/domain/liveextract.js';
import { buildContext, buildPointIndex, searchPoints, pointFields, composedTypes, POINT_TYPES, DEVICES, CATALOG, CABLES } from '../src/domain/index.js';
import { testPlanData } from '../src/domain/testplan.js';

const EXTRACT = {
  types: [['Камера', 'מצלמה', 'Camera'], ['Дверь', 'דלת', 'Door']],
  kinds: [['Нет доступа', 'אין גישה', 'No access']],
  points: [
    { id: 'A', label: 'FC/B05-06', type: 0, rack: 'FC', floor: '2', kind: 'pulled' },
    { id: 'B', label: 'FC/C12', type: 0, rack: 'FC', kind: 'new', problems: [{ id: 'm1', kind: 0, text: 'החדר נעול' }] },
    { id: 'C', label: 'FC/C15', type: 1, rack: 'FC', floor: '21', kind: 'new', problems: [{ id: 'm2', kind: 0, desc: ['Потолок закрыт', 'התקרה סגורה', 'The ceiling is closed'] }] },
    { id: 'D', label: 'RA/C-12', rack: 'RA', kind: 'ready' },
  ],
};
const ids = (find, text) => find(text)?.map((n) => EXTRACT.points[n].id).sort().join('') ?? null;

test('names: a single of a double point, a list, a range, a rack', () => {
  const find = createSearch(EXTRACT);
  assert.equal(ids(find, 'B06'), 'A'); assert.equal(ids(find, 'fc b5-6'), 'A');
  assert.equal(ids(find, 'C12, C15'), 'BCD'); assert.equal(ids(find, 'FC/C12, C15'), 'BC'); assert.equal(ids(find, 'C12-15'), 'BCD');
  assert.equal(ids(find, 'RA'), 'D'); assert.equal(ids(find, 'C-99'), '');
});

test('words: the type, the floor and a problem in each of the three languages; nothing, and nothing to look for', () => {
  const find = createSearch(EXTRACT);
  for (const text of ['дверь', 'דלת', 'door']) assert.equal(ids(find, text), 'C', text);
  for (const text of ['этаж 2', 'קומה 2', 'floor 2']) assert.equal(ids(find, text), 'A', text);   // not the floor 21
  for (const text of ['нет доступа', 'אין גישה', 'no access']) assert.equal(ids(find, text), 'BC', text);
  assert.equal(ids(find, 'נעול'), 'B'); assert.equal(ids(find, 'потолок'), 'C'); assert.equal(ids(find, 'ceiling'), 'C');
  assert.equal(ids(find, 'крыша'), ''); assert.equal(ids(find, '  '), null); assert.equal(ids(find, ''), null);
});

const data = () => {
  const t = testPlanData('u1', 1000);
  return { ...t, types: composedTypes(POINT_TYPES), devices: DEVICES, catalog: CATALOG, cables: CABLES };
};

test('over a real extract a name, a rack and a range find the same points as the search of the app', () => {
  const t = data(); const ctx = buildContext({ ...t, problemMarks: t.marks, problems: [{ id: 'pr_cable', name: 'Кабель' }], cableFaults: t.faults });
  const { extract } = liveExtract(ctx, { name: 'Test', drawings: [] });
  const app = buildPointIndex(ctx.points.values(), { fieldsOf: pointFields(ctx) }); const find = createSearch(extract);
  const labels = [...ctx.points.values()].map((p) => p.label); assert.ok(labels.length > 20);
  for (const text of [...labels, 'FC', 'C-01, C-30', 'B09', 'FC/B-09-10', 'C-01-05']) {
    assert.deepEqual(find(text).map((n) => extract.points[n].id), searchPoints(app, text).points.map((p) => p.id), text);
  }
});

test('the legend: a mark is bright when one of its points is of the chosen line; with no line all are', () => {
  const extract = { icons: [], points: EXTRACT.points, marks: [
    { drawing: 0, page: 0, x: 1, y: 1, color: '#000', points: [0] }, { drawing: 0, page: 0, x: 2, y: 2, color: '#000', points: [1, 3] }, { drawing: 0, page: 0, x: 3, y: 3, color: '#000', points: [2] },
  ] };
  const lit = (line) => marksOf(extract, { drawing: 0, page: 0 }, line).map((m) => m.on);
  assert.deepEqual(lit(''), [true, true, true]); assert.deepEqual(lit('ready'), [false, true, false]); assert.deepEqual(lit('new'), [false, true, true]); assert.deepEqual(lit('problem'), [false, false, false]);
});
