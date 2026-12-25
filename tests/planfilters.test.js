// Checks the pure rules of the plan's filters: rack options with «Без шкафа», covering against one drawing, missing shared values,
// several-value stage matching, the stage window, a ticked stage the drawing has no point of, the same points on «Точки» and on the plan, and the focus-point rule (spec 7 § 2.3, spec 11 § 5.2, src/domain/planfilters.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rackOptions, missingValues, isOff, normalize, buttonText, rackMatch, problemMatch, problemOptions } from '../src/domain/filters.js';
import { stageOptions, stageOptionsHere, stageMatch, shownPoints, noneUnderFilters } from '../src/domain/planfilters.js';
import { LEFT_FILTERS, waitingWorks } from '../src/domain/plan.js';
import { CATALOG, POINT_TYPES, CABLES, DEVICES, UNITS, EXAMPLE_PROBLEMS, composedTypes, buildContext, pointInfo, openProblemsOf, problemCounts } from '../src/domain/index.js';
import { testPlanData, TEST_SHEET, TEST_SHEET_2 } from '../src/domain/testplan.js';

const S = (...v) => new Set(v);
const pt = (id, cabinet, extra = {}) => ({ id, label: id, typeId: 'C', cabinet, ...extra });

test('rack options of a drawing: names sorted with numbers, «Без шкафа» last, counts of this list', () => {
  const opts = rackOptions([pt('1', 'FB'), pt('2', 'FA'), pt('3', ''), pt('4', 'FA'), pt('5', 'F10'), pt('6', 'F9')]);
  assert.deepEqual(opts.map((o) => [o.value, o.text, o.count]),
    [['F9', 'Шкаф F9', 1], ['F10', 'Шкаф F10', 1], ['FA', 'Шкаф FA', 2], ['FB', 'Шкаф FB', 1], ['__none', 'Без шкафа', 1]]);
  assert.equal(opts[0].label, 'F9');
  assert.ok(rackMatch(S('__none'), pt('x', '')) && !rackMatch(S('__none'), pt('y', 'FA')));
});

test('covering against the drawing: all its racks ticked is off; a rack of another drawing is not part of it', () => {
  const drawing = rackOptions([pt('1', 'FA'), pt('2', 'FB')]);
  assert.equal(isOff(S('FA', 'FB'), drawing, { covering: true }), true);
  assert.equal(buttonText({ set: S('FA', 'FB'), options: drawing, allText: 'Все шкафы', prefix: 'Шкафы', covering: true }), 'Все шкафы');
  // FC ticked in «Точки», not on this drawing: the filter is on, FC is missing and named last
  const set = S('FC', 'FA');
  assert.equal(isOff(set, drawing, { covering: true }), false);
  assert.deepEqual(missingValues(set, drawing), ['FC']);
  assert.equal(buttonText({ set, options: drawing.map((o) => ({ ...o })), allText: 'Все шкафы', prefix: 'Шкафы', missing: ['FC'], covering: true }), 'Шкафы: FA, FC');
  assert.equal(buttonText({ set: S('FC'), options: drawing, allText: 'Все шкафы', prefix: 'Шкафы', missing: ['FC'], covering: true }), 'Шкафы: FC');
  // the plan path never prunes: normalize keeps the missing value
  assert.deepEqual([...normalize(S('FA', 'FB', 'FC'), drawing, { covering: true })].sort(), ['FA', 'FB', 'FC']);
});

test('missing values skip group lines and keep the set order', () => {
  const opts = [{ value: 'grp:Дверь', kind: 'group', members: ['D1'] }, { value: 'D1' }, { value: '__unlinked', kind: 'mode' }];
  assert.deepEqual(missingValues(S('X', 'D1', 'grp:Дверь', 'Y'), opts), ['X', 'grp:Дверь', 'Y']);
  assert.deepEqual(missingValues(S('__unlinked'), opts), []);
  assert.deepEqual(missingValues(undefined, opts), []);
});

test('stage window: «Осталось» without counts, «Работа» with counts, no section «Проблемы»', () => {
  const none = stageOptions([]);
  assert.deepEqual(none.map((o) => o.kind || 'plain'), ['head', ...LEFT_FILTERS.map(() => 'plain')]);
  assert.ok(none.slice(1).every((o) => o.count === undefined));
  const full = stageOptions([{ key: 'p:cat7', label: 'Протяжка cat7', n: 3 }, { key: 'w:inst', label: 'Установка камеры', n: 2 }]);
  const work = full.find((o) => o.value === 'w|p:cat7');
  assert.deepEqual([work.text, work.count], ['Протяжка cat7', 3]);
  assert.deepEqual(full.filter((o) => o.kind === 'head').map((o) => o.text), ['Осталось', 'Работа']);
});

test('stage matching: empty set — all bright; several values — any of them', () => {
  const ctx = {};
  const a = pt('a', 'FA', { length: '' }); const b = pt('b', 'FA', { length: 12 });
  assert.equal(stageMatch(S(), a, ctx), true);
  // «Осталось: длина» only by the length; a stub info function keeps the other values out of the status code
  const info = () => ({ pulled: false, pullDone: false });
  assert.equal(stageMatch(S('Длина'), a, ctx, info), true);
  assert.equal(stageMatch(S('Длина'), b, ctx, info), false);
  assert.equal(stageMatch(S('Длина', 'Протяжка'), b, ctx, info), true);   // b is not pulled: the second value matches
  assert.equal(stageMatch(S('Длина', 'Протяжка'), b, ctx, () => ({ pulled: true })), false);
});

test('focus point: drawn even when the filters hide it, gone without the focus', () => {
  const list = [pt('a', 'FA'), pt('b', 'FB'), pt('c', 'FC')];
  const pass = (p) => p.cabinet === 'FA';
  assert.deepEqual(shownPoints(list, pass, null).map((p) => p.id), ['a']);
  assert.deepEqual(shownPoints(list, pass, 'c').map((p) => p.id), ['a', 'c']);
  assert.deepEqual(shownPoints(list, pass, 'a').map((p) => p.id), ['a']);
  assert.deepEqual(shownPoints(list, pass, 'zz').map((p) => p.id), ['a']);
});

test('«Под фильтры на этом чертеже точек нет»: only with active filters, no mode, and nothing passing', () => {
  const list = [pt('a', 'FA')];
  assert.equal(noneUnderFilters(list, () => false, { active: true }), true);
  assert.equal(noneUnderFilters(list, () => true, { active: true }), false);
  assert.equal(noneUnderFilters(list, () => false, { active: true, mode: true }), false);
  assert.equal(noneUnderFilters([], () => false, { active: false }), false);
});

// the project of the test drawings: «Точки» filters the whole project, the plan the points of one drawing
const data = testPlanData();
const site = buildContext({
  projects: [{ id: 'P' }], points: data.points.map((p) => ({ projectId: 'P', ...p })), journal: data.journal, problemMarks: data.marks, cableFaults: data.faults, configs: data.configs,
  catalog: CATALOG, types: composedTypes(POINT_TYPES), cables: CABLES, devices: DEVICES, units: UNITS, cabinetSettings: [], shared: { problems: EXAMPLE_PROBLEMS },
});
const all = [...site.points.values()];
const sheet = (name) => all.filter((p) => p.pos?.sheet === name);
const labels = (list) => list.map((p) => p.label).sort();

test('a ticked stage no point of the drawing has leaves its options and is missing (D2); an unticked line stays', () => {
  const pts = sheet(TEST_SHEET_2); const opts = stageOptions(waitingWorks(pts, site));
  const nobody = LEFT_FILTERS.map(([v]) => v).filter((v) => !pts.some((p) => stageMatch(S(v), p, site, pointInfo)));
  assert.ok(nobody.length > 0, 'the drawing has a stage nobody waits for');
  const set = S(nobody[0], 'Протяжка', 'w|w:GONE');
  const here = stageOptionsHere(opts, set, pts, site, pointInfo);
  assert.deepEqual(missingValues(set, here), [nobody[0], 'w|w:GONE']);
  assert.ok(here.some((o) => o.value === 'Протяжка'), 'a ticked line with points stays');
  assert.deepEqual(stageOptionsHere(opts, S(), pts, site, pointInfo), opts, 'nothing ticked: every line is there');
});

test('a stage and a problem give the same points on «Точки» and on the plan, and the counts say how many', () => {
  const stages = stageOptions(waitingWorks(all, site)).filter((o) => o.kind !== 'head');
  const open = (p) => openProblemsOf(p, site).map((m) => m.problemId);
  for (const o of stages) {
    const list = all.filter((p) => stageMatch(S(o.value), p, site, pointInfo));
    if (o.count !== undefined) assert.equal(list.length, o.count, o.text);
    for (const name of [TEST_SHEET, TEST_SHEET_2]) {
      const bright = sheet(name).filter((p) => stageMatch(S(o.value), p, site, pointInfo));
      assert.deepEqual(labels(bright), labels(list.filter((p) => p.pos?.sheet === name)), `${o.text}, ${name}`);
      if (o.count !== undefined) assert.equal(waitingWorks(sheet(name), site).find((w) => `w|${w.key}` === o.value)?.n ?? 0, bright.length, `the count on the drawing: ${o.text}`);
    }
  }
  const probs = problemOptions(problemCounts(all, site));
  assert.deepEqual(probs.map((o) => [o.value, o.count]), [['__any', 1], ['pr_cable', 1]]);
  const both = all.filter((p) => stageMatch(S('Хивут'), p, site, pointInfo) && problemMatch(S('__any'), open(p)));
  assert.deepEqual(labels(both), ['FA/W-01'], 'a stage and a problem narrow each other (D1)');
});
