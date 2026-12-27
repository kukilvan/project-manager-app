// Checks the rules of the list «Открытые проблемы»: order and ties, days and «сегодня», the values of the filters, the search, ticks of hidden rows and what the ticked rows write (spec 13 § 2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContext, buildPointIndex, searchPoints, pointFields, problemRows, daysSince, ageText, solverKey, solverChoices, problemCountsOf,
  photoChoices, shownRows, keepTicks, rowMarks, commonChoice, solveRowsOps, NO_SOLVER,
} from '../src/domain/index.js';

const day = (d, h = 12) => new Date(2026, 11, d, h).getTime();
const mark = (id, pointId, problemId, at, more = {}) => ({ id, pointId, problemId, createdAt: at, markedAt: at, solvedAt: null, ...more });
const point = (id, label, cabinet, typeId = 'Камера') => ({ id, label, cabinet, typeId });

const points = [point('p3', 'FA/D-03', 'FA', 'Дверь'), point('p11', 'FA/C-11', 'FA'), point('p2', 'FA/C-2', 'FA'), point('p5', 'FB/B-05', 'FB'), point('p9', 'X-9', '')];
const marks = [
  mark('m1', 'p3', 'pr_cinor', day(23, 9), { solverId: 'moshe', solverRoleId: 'el', solverRole: 'Электрик' }),
  mark('m2', 'p11', 'pr_cinor', day(23, 9)),
  mark('m3', 'p2', 'pr_cinor', day(23, 9), { solverRoleId: 'gp', solverRole: 'Подрядчик' }),
  mark('m4', 'p5', 'pr_cable', day(19), { solverId: 'gone', solverRoleId: 'el', solverRole: 'Электрик' }),
  mark('m5', 'p3', 'pr_magnet', day(12)),
  mark('m6', 'p3', 'pr_magnet', day(12, 13)),   // the same problem marked offline by another member
  mark('m7', 'p9', 'pr_cable', day(20), { solvedAt: day(21) }),
];
const ctx = buildContext({
  points, problemMarks: marks,
  contacts: [{ id: 'moshe', name: 'Моше', roleId: 'el', phone: '050-000-0002' }],
  shared: {
    problems: [{ id: 'pr_cinor', name: 'Таштит', descs: [] }, { id: 'pr_cable', name: 'Кабель', descs: [] }, { id: 'pr_magnet', name: 'Магнит', descs: [] }],
    roles: [{ id: 'el', name: 'Электрик' }, { id: 'gp', name: 'Подрядчик' }],
  },
});
const rows = problemRows(ctx);
const keys = (list) => list.map((r) => `${r.point.label} ${r.mark.problemId}`);
const none = () => ({ solver: new Set(), prob: new Set(), cab: new Set(), type: new Set() });

test('problem list: one row per open problem of a point, the newest on top, ties by the point name as numbers', () => {
  assert.deepEqual(keys(rows), ['FA/C-2 pr_cinor', 'FA/C-11 pr_cinor', 'FA/D-03 pr_cinor', 'FB/B-05 pr_cable', 'FA/D-03 pr_magnet']);
  assert.equal(rows[0].key, 'm3');
  assert.equal(rows.at(-1).added, day(12, 13), 'two marks of one problem make one row, of the newest mark');
});

test('problem list: days are calendar days of the phone, today is «сегодня»', () => {
  assert.equal(daysSince(day(23, 23), day(24, 0)), 1);
  assert.equal(daysSince(day(24, 1), day(24, 23)), 0);
  assert.equal(daysSince(day(25), day(24)), 0, 'a mark from a phone with a later clock');
  assert.deepEqual([0, 1, 3, 5, 11, 12, 21, 22].map((n) => ageText(n, 'ru')), ['сегодня', '1 день', '3 дня', '5 дней', '11 дней', '12 дней', '21 день', '22 дня']);
  assert.deepEqual([0, 1, 5].map((n) => ageText(n, 'en')), ['today', '1 day', '5 days']);
  assert.deepEqual([0, 1, 2, 3].map((n) => ageText(n, 'he')), ['היום', 'יום אחד', 'יומיים', '3 ימים']);
});

test('problem list: the values of «Кому решать» — people, roles without a person, «не указано»; a gone person leaves the role', () => {
  assert.deepEqual(rows.map((r) => solverKey(r.solver)), ['r:gp', NO_SOLVER, 'c:moshe', 'r:el', NO_SOLVER]);
  const choices = solverChoices(rows);
  assert.deepEqual(choices.map((c) => [c.value, c.count]), [['c:moshe', 1], ['r:gp', 1], ['r:el', 1], [NO_SOLVER, 2]]);
  assert.equal(choices[0].solver.name, 'Моше');
  assert.deepEqual([choices[2].solver.kind, choices[2].solver.role.name], ['role', 'Электрик'], 'the role of a gone person reads as a role');
  assert.equal(choices[3].solver, null);
});

test('problem list: the filters narrow together, the values of one add up', () => {
  const f = none();
  assert.equal(shownRows(rows, f).length, 5);
  f.solver = new Set([NO_SOLVER]);
  assert.deepEqual(keys(shownRows(rows, f)), ['FA/C-11 pr_cinor', 'FA/D-03 pr_magnet']);
  f.prob = new Set(['pr_cinor']);
  assert.deepEqual(keys(shownRows(rows, f)), ['FA/C-11 pr_cinor']);
  f.solver = new Set(['c:moshe', NO_SOLVER]);
  assert.deepEqual(keys(shownRows(rows, f)), ['FA/C-11 pr_cinor', 'FA/D-03 pr_cinor']);
  assert.deepEqual(keys(shownRows(rows, { ...none(), cab: new Set(['FB']) })), ['FB/B-05 pr_cable']);
  assert.deepEqual(keys(shownRows(rows, { ...none(), type: new Set(['Дверь']) })), ['FA/D-03 pr_cinor', 'FA/D-03 pr_magnet']);
  assert.deepEqual([...problemCountsOf(rows).byProblem], [['pr_cinor', 3], ['pr_cable', 1], ['pr_magnet', 1]]);
});

test('problem list: the search finds points by name and by the words of a problem', () => {
  const index = buildPointIndex(ctx.points.values(), { fieldsOf: pointFields(ctx) });
  const find = (text) => keys(shownRows(rows, none(), new Set(searchPoints(index, text).points.map((p) => p.id))));
  assert.deepEqual(find('d3'), ['FA/D-03 pr_cinor', 'FA/D-03 pr_magnet']);
  assert.deepEqual(find('кабель'), ['FB/B-05 pr_cable']);
  assert.deepEqual(find('zzz'), []);
});

test('problem list: the tick of a row that a filter hides is taken off', () => {
  const ticks = new Set([rows[0].key, rows[1].key, 'gone|pr_cinor']);
  assert.deepEqual([...keepTicks(ticks, rows)], [rows[0].key, rows[1].key]);
  assert.deepEqual([...keepTicks(ticks, shownRows(rows, { ...none(), solver: new Set([NO_SOLVER]) }))], [rows[1].key]);
});

test('problem list: the ticked rows write every open mark of their problems, and share a choice only when they all have it', () => {
  const magnet = rows.filter((r) => r.mark.problemId === 'pr_magnet');
  assert.deepEqual(rowMarks(magnet, ctx).map((m) => m.id).sort(), ['m5', 'm6']);
  const ops = solveRowsOps(magnet, { uid: 'u', name: 'U' }, day(24), ctx);
  assert.deepEqual(ops.map((o) => o.id).sort(), ['m5', 'm6']);
  assert.ok(ops.every((o) => o.data.solvedAt === day(24) && o.data.solvedByName === 'U'));
  assert.equal(commonChoice(magnet, ctx), null, 'all «не указано»');
  assert.deepEqual(commonChoice([rows[2]], ctx), { contactId: 'moshe', roleId: 'el' });
  assert.equal(commonChoice([rows[2], rows[1]], ctx), undefined);
  assert.equal(commonChoice([], ctx), undefined);
});

test('problem list: two problems of one kind on a point are two rows, each ticked and solved on its own', () => {
  const two = buildContext({
    points: [point('p1', 'FA/C-01', 'FA')],
    problemMarks: [mark('a', 'p1', 'pr_cable', day(10), { descId: 'd1' }), mark('b', 'p1', 'pr_cable', day(11), { text: 'כבל קצר' })],
    shared: { problems: [{ id: 'pr_cable', name: 'Кабель', descs: [{ id: 'd1', ru: 'Повреждён', he: 'פגום' }] }] },
  });
  const list = problemRows(two);
  assert.deepEqual(list.map((r) => r.key), ['b', 'a']);
  const ticked = list.filter((r) => keepTicks(new Set(['a']), list).has(r.key));
  assert.deepEqual(rowMarks(ticked, two).map((m) => m.id), ['a']);
  assert.deepEqual(solveRowsOps(ticked, { uid: 'u', name: 'U' }, day(24), two).map((o) => o.id), ['a']);
});

test('problem list: the photos of a row and the filter «Фото»', () => {
  assert.deepEqual(photoChoices(rows), [], 'no photos, no filter'); assert.ok(rows.every((r) => r.photos.length === 0));
  const photo = (id, pointId, markId, takenAt) => ({ id, file: `ph_${id}`, pointId, markId, takenAt, arrows: [] });
  const withPhotos = problemRows(buildContext({ points, problemMarks: marks, shared: {}, photos: [photo('b', 'p3', 'm6', 2), photo('a', 'p3', 'm5', 1), photo('c', 'p2', null, 1), photo('d', 'p9', 'm7', 1)] }));
  assert.deepEqual(withPhotos.filter((r) => r.photos.length).map((r) => [r.point.label, r.mark.problemId, r.photos.map((p) => p.id)]), [['FA/D-03', 'pr_magnet', ['a', 'b']]], 'those of both marks of the problem; not the point\'s own');
  assert.deepEqual(photoChoices(withPhotos), [{ value: 'yes', text: 'С фото', count: 1 }, { value: 'no', text: 'Без фото', count: 4 }]);
  const by = (...v) => shownRows(withPhotos, { ...none(), photo: new Set(v) }).length; assert.deepEqual([by(), by('yes'), by('no'), by('yes', 'no')], [5, 1, 4, 5]);
});
