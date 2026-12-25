// Checks the report check (src/domain/reportcheck.js, spec 12 § 1.2): every kind of finding, when it appears and when it does not, its lines and their order.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, POINT_TYPES, CABLES, UNITS, CULPRITS, DELAY_REASONS, buildContext, reportGaps } from '../src/domain/index.js';

const project = { id: 'P1', name: 'Mega Or', helper: 'сам' };
const day = { id: 'D1', projectId: 'P1', date: '2026-12-25' };
// a door has three cables 6005; a camera has one cat7
const door = (id, label, length) => ({ id, projectId: 'P1', label, cabinet: 'FA', typeId: 'Дверь', length });
const cam = (id, label, length) => ({ id, projectId: 'P1', label, cabinet: 'FA', typeId: 'Камера', length });
const entry = (id, workType, workId, pointIds, extra = {}) => ({ id, dayId: 'D1', workType, workId, pointIds, createdAt: Number(id.slice(1)), ...extra });
const pull = (id, pointIds, extra = {}) => entry(id, 'Протяжка', 'PR_PTS', pointIds, { cableId: '6005', ...extra });
const gaps = (entries, { points = [], extraDay = {}, catalog = CATALOG } = {}) => {
  const d = { ...day, ...extraDay };
  const ctx = buildContext({ projects: [project], points, days: [d], entries, journal: [], catalog, types: POINT_TYPES, cables: CABLES, units: UNITS, culprits: CULPRITS, delayReasons: DELAY_REASONS });
  return reportGaps(d, ctx);
};
const lines = (found) => found.map((f) => f.line);

test('lengths: per cable counted in meters, points with no length or 0, the meters the report says now', () => {
  const points = [door('p1', 'FA/D-02'), door('p2', 'FA/D-03', 0), door('p3', 'FA/D-05', 10)];
  const [f, ...rest] = gaps([pull('e1', ['p1', 'p2', 'p3'])], { points });
  assert.equal(rest.length, 0);
  assert.equal(f.line, 'Протяжка 6005: без длины точек — 2 из 3');
  assert.deepEqual(f.names, ['FA/D-02', 'FA/D-03']);
  assert.equal(f.meters, 30);   // one point of 10 m with three cables
  assert.deepEqual(f.sub.map((p) => p.text), ['в отчёте сейчас 30 м']);
  assert.equal(f.done, 'Протяжка 6005: длина есть у всех точек');
  assert.deepEqual(f.pointIds, ['p1', 'p2']);
});

test('lengths: every point has one — no finding; a cable counted by points has none either', () => {
  assert.deepEqual(gaps([pull('e1', ['p1'])], { points: [door('p1', 'FA/D-02', 12)] }), []);
  assert.deepEqual(gaps([pull('e1', ['p1'], { cableId: 'cat7' })], { points: [cam('p1', 'FA/C-01')] }), []);
});

test('lengths: several cables give a finding each, a point in two entries counts once, a deleted point is left out', () => {
  const cables = [...CABLES, { id: 'X9', accounting: 'Метры' }];
  const points = [door('p1', 'FA/D-02'), door('p2', 'FA/D-03'), { ...door('p3', 'FA/D-04'), deleted: true }];
  const ctx = buildContext({ projects: [project], points, days: [day], entries: [pull('e1', ['p1', 'p3']), pull('e2', ['p2', 'p1'], { note: 'крыша' }), pull('e3', ['p1'], { cableId: 'X9' })],
    journal: [], catalog: CATALOG, types: POINT_TYPES, cables, units: UNITS, culprits: CULPRITS, delayReasons: DELAY_REASONS });
  assert.deepEqual(reportGaps(day, ctx).map((f) => f.line), ['Протяжка 6005: без длины точек — 2 из 2', 'Протяжка X9: без длины точек — 1 из 1']);
});

test('lengths: after ten names the rest is counted', () => {
  const points = Array.from({ length: 13 }, (_, i) => door(`p${i}`, `FA/D-${String(i + 1).padStart(2, '0')}`));
  const [f] = gaps([pull('e1', points.map((p) => p.id))], { points });
  assert.equal(f.names.length, 10);
  assert.equal(f.more, 3);
});

test('meters: a pull without points needs them', () => {
  const bare = (meters) => pull('e1', [], { quantity: 4, meters });
  assert.deepEqual(lines(gaps([bare(undefined)])), ['Протяжка 6005: метры не указаны']);
  assert.deepEqual(lines(gaps([bare(0)])), ['Протяжка 6005: метры не указаны']);
  assert.deepEqual(gaps([bare(80)]), []);
  assert.deepEqual(gaps([pull('e1', [], { cableId: 'cat7', quantity: 4 })]), []);
});

test('time: a work measured in time with no minutes, with the culprit and the note under it', () => {
  const wait = (extra) => entry('e1', 'Время', 'TIME_WAIT', [], extra);
  const [f] = gaps([wait({ culprit: 'Электрики', note: 'ждали ключ' })]);
  assert.equal(f.kind, 'time');
  assert.match(f.line, /: не указано время$/);
  assert.match(f.done, /: время указано$/);
  assert.deepEqual(f.sub, [{ text: 'Виновник: Электрики', data: false }, { text: 'ждали ключ', data: true }]);
  assert.equal(gaps([wait({ minutes: 0 })]).length, 1);
  assert.deepEqual(gaps([wait({ minutes: 30 })]), []);
});

test('time: «Шилют» of the checks window needs the time of the day, not of each tap', () => {
  const catalog = [...CATALOG, { id: 'SH_MIN', name: 'Шилют', workType: 'Шилют', unit: 'мин' }];
  const tap = (id, extra) => entry(id, 'Шилют', 'SH_MIN', ['p1'], { src: 'checks', ...extra });
  const points = [cam('p1', 'FA/C-01')];
  const found = gaps([tap('e1'), tap('e2')], { points, catalog });
  assert.deepEqual(lines(found), ['Шилют: не указано время']);
  assert.equal(found[0].window, true);
  assert.deepEqual(gaps([tap('e1'), entry('e2', 'Шилют', 'SH_MIN', [], { src: 'checks', minutes: 40 })], { points, catalog }), []);
});

test('delay: a reason, culprit or note with no minutes; a free line has none', () => {
  const inst = (extra) => entry('e1', 'Установка', 'INS_CAM', ['p1'], extra);
  const points = [cam('p1', 'FA/C-01', 5)];
  const [f] = gaps([inst({ delayReason: 'Нет доступа', delayCulprit: 'Электрики' })], { points });
  assert.equal(f.line, 'Задержка: не указано время');
  assert.deepEqual(f.sub.map((p) => p.text), ['Нет доступа', 'Электрики', 'Установка камеры']);
  assert.equal(gaps([inst({ delayNote: 'ждали', delayMinutes: 0 })], { points }).length, 1);
  assert.deepEqual(gaps([inst({ delayNote: 'ждали', delayMinutes: 20 })], { points }), []);
  assert.deepEqual(gaps([inst({})], { points }), []);
  assert.deepEqual(gaps([entry('e1', 'Текст', null, [], { note: 'x', delayNote: 'y' })]), []);
});

test('a day without entries, and a day off', () => {
  assert.deepEqual(lines(gaps([])), ['В этом дне нет записей']);
  assert.deepEqual(gaps([], { extraDay: { off: true, offReason: 'holiday' } }), []);
});

test('the findings follow the order of the entries', () => {
  const points = [door('p1', 'FA/D-02')];
  const found = gaps([entry('e1', 'Время', 'TIME_WAIT', []), pull('e2', ['p1']), entry('e3', 'Установка', 'INS_CAM', [], { quantity: 1, delayNote: 'ждали' })], { points });
  assert.deepEqual(found.map((f) => f.kind), ['time', 'length', 'delay']);
});
