// Checks the state of every cat7 cable (src/domain/cablefaults.js, spec 10 § 1): the rules of cableStates, which work checks and labels the cables, statuses per check work
// for composite and legacy points (KI-30), faults in the context, the marks of a fault on its connector and their words, and that every list of project collections has `cableFaults`.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContext, pointInfo, workApplicable, planColor, cableStates, sortFaults, toggleCut, swapWires, toggleShort, swapGroups, contactOf, marksLine, faultKinds, faultLine, portCheck, wiringStdOf, WIRES, SHIELD, WIRE_COLOURS, CATALOG, CABLES, DEVICES, UNITS, POINT_TYPES, composedTypes,
} from '../src/domain/index.js';

// repo.js touches window and localStorage when loaded
globalThis.window ??= { addEventListener() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };

const BAD = 'Не работает'; const OK = 'Работает';
const AIM = { id: 'AIM', name: 'Кивун камер', workType: 'Проверка', unit: 'шт', forTypes: ['Камера'], active: true };
const DAYS = { d1: '2026-12-20', d2: '2026-12-21', d3: '2026-12-22' };

// rec: [entry id, day, work, result, { at, idx, points, deviceIds, checkedAt }]
function make({ points, recs = [], faults = [], types = composedTypes(POINT_TYPES), catalog = [...CATALOG, AIM], cables = CABLES, devices, edits = [] }) {
  const entries = recs.map(([id, dayId, workId, result, o = {}]) => ({ id, dayId, workId, workType: catalog.find((w) => w.id === workId).workType, result, pointIds: o.points || [points[0].id],
    createdAt: o.at ?? 1, ...(o.checkedAt ? { checkedAt: o.checkedAt } : {}), ...(o.deviceIds ? { deviceIds: o.deviceIds } : {}),
    ...(o.idx ? { portIdx: [{ id: points[0].id, i: o.idx }], portQty: [{ id: points[0].id, v: o.idx.length }] } : {}) }));
  return buildContext({
    projects: [{ id: 'P' }], points, days: Object.entries(DAYS).map(([id, date]) => ({ id, date })), entries, catalog, types, cables, units: UNITS, configs: [],
    devices: devices || DEVICES.map((d) => (d.id === 'DV_CAM' ? { ...d, workIds: [...d.workIds, 'AIM'] } : d)),
    journal: [...entries.flatMap((e) => e.pointIds.map((p) => ({ id: `${e.id}_${p}`, entryId: e.id, pointId: p }))), ...edits], cableFaults: faults,
  });
}
const cam = { id: 'c', label: 'FA/C-01', typeId: 'Камера', cabinet: 'FA' };
const dbl = { id: 'b', label: 'FA/B19-20', typeId: 'Бакар', cabinet: 'FA' };
const info = (ctx, id) => pointInfo(ctx.points.get(id), ctx);
const work = (ctx, id) => ctx.catalog.get(id);

// ---------- cableStates ----------

test('cableStates: no rows — null; the latest row of a cable decides, by date, then time, then order', () => {
  assert.deepEqual(cableStates([], [], 2), [null, null]);
  assert.deepEqual(cableStates([], [], 0), []);
  const row = (o) => ({ result: OK, order: 0, at: 0, ...o });
  assert.deepEqual(cableStates([row({ date: '2026-12-20', idx: [1] })], [], 2), [null, 'ok']);
  assert.deepEqual(cableStates([row({ date: '2026-12-20', result: BAD })], [], 2), ['bad', 'bad'], 'a row without idx covers every cable');
  assert.deepEqual(cableStates([row({ date: '2026-12-20', result: BAD }), row({ date: '2026-12-21', idx: [0] })], [], 2), ['ok', 'bad']);
  // the same day: the later time wins whatever the order in the journal
  assert.deepEqual(cableStates([row({ date: '2026-12-20', at: 200, order: 0 }), row({ date: '2026-12-20', at: 100, order: 1, result: BAD })], [], 1), ['ok']);
  assert.deepEqual(cableStates([row({ date: '2026-12-20', at: 100, order: 0 }), row({ date: '2026-12-20', at: 200, order: 1, result: BAD })], [], 1), ['bad']);
  assert.deepEqual(cableStates([row({ date: '2026-12-20', order: 0 }), row({ date: '2026-12-20', order: 1, result: BAD })], [], 1), ['bad'], 'no time: the order');
  assert.deepEqual(cableStates([row({ date: '2026-12-20', result: undefined })], [], 1), ['ok'], 'an edit row without a result');
});

test('cableStates: an open fault keeps its cable bad whatever is recorded later; a closed or deleted one does not', () => {
  const ok = { date: '2026-12-22', at: 9, order: 1, result: OK };
  assert.deepEqual(cableStates([ok], [{ i: 1, markedAt: 1 }], 2), ['ok', 'bad']);
  assert.deepEqual(cableStates([ok], [{ i: 1, markedAt: 1, solvedAt: 2 }], 2), ['ok', 'ok']);
  assert.deepEqual(cableStates([ok], [{ i: 1, markedAt: 1, deleted: true }], 2), ['ok', 'ok']);
  assert.deepEqual(cableStates([], [{ i: 5, markedAt: 1 }], 2), [null, null], 'a cable the point no longer has');
});

test('cableStates: a failed whole-point row with details covers only the cables of its faults, also after the repair', () => {
  const failed = { entryId: 'e1', date: '2026-12-20', at: 1, order: 0, result: BAD };
  assert.deepEqual(cableStates([failed], [{ i: 0, coversEntry: 'e1', markedAt: 1 }], 2), ['bad', null]);
  assert.deepEqual(cableStates([failed, { entryId: 'e2', date: '2026-12-21', at: 2, order: 1, result: OK, idx: [0] }], [{ i: 0, coversEntry: 'e1', markedAt: 1, solvedAt: 2 }], 2), ['ok', null],
    'the repaired cable is good, the other one is unchecked: not faulty and not good');
  assert.deepEqual(cableStates([failed], [{ i: 0, coversEntry: 'other', markedAt: 1, solvedAt: 2 }], 2), ['bad', 'bad'], 'details of another entry');
});

// ---------- the context ----------

test('context: rows carry idx, at and entryId; faults by existing point, open first (newest), then closed (newest)', () => {
  const faults = [{ id: 'f1', pointId: 'b', i: 0, markedAt: 1 }, { id: 'f2', pointId: 'b', i: 0, markedAt: 5 }, { id: 'f3', pointId: 'b', i: 1, markedAt: 9, solvedAt: 10 }, { id: 'f4', pointId: 'b', i: 1, markedAt: 2, solvedAt: 20 },
    { id: 'f5', pointId: 'b', i: 1, markedAt: 3, deleted: true }, { id: 'f6', pointId: 'gone', i: 0, markedAt: 3 }];
  const ctx = make({ points: [dbl], recs: [['e1', 'd1', 'CHK_FLUKE', OK, { idx: [1], at: 5, checkedAt: 7 }], ['e2', 'd1', 'HIV_KEY', undefined, { at: 6 }]], faults,
    edits: [{ id: 'edit_b_SHL', entryId: null, pointId: 'b', editWorkId: 'SHL', editDate: '2026-12-19', createdAt: 3 }] });
  assert.deepEqual(ctx.journalByPoint.get('b').map((r) => [r.entryId, r.idx, r.at]), [['e1', [1], 7], ['e2', undefined, 6], [undefined, undefined, 3]]);
  assert.deepEqual(ctx.faultsByPoint.get('b').map((f) => f.id), ['f2', 'f1', 'f4', 'f3']);
  assert.equal(ctx.faultsByPoint.has('gone'), false);
  assert.deepEqual(sortFaults([]), []);
});

// ---------- KI-30: statuses per check work ----------

test('KI-30, composite: a failed cable check is not hidden by a later good aiming, and the reverse', () => {
  for (const [bad, good] of [['CHK_FLUKE', 'AIM'], ['AIM', 'CHK_FLUKE']]) {
    for (const day of ['d2', 'd1']) {   // the good one on the next day; on the same day, later
      const ctx = make({ points: [cam], recs: [['e1', 'd1', bad, BAD, { at: 1 }], ['e2', day, good, OK, { at: 2 }]] });
      const i = info(ctx, 'c');
      assert.equal(i.status, 'Неисправна', `${bad} failed, ${good} good on ${day}`); assert.equal(i.statusHe, 'תקלה'); assert.equal(i.checkResult, BAD);
      assert.deepEqual([...i.badWorks], [bad]); assert.equal(planColor(cam, ctx).red, true);
      assert.equal(workApplicable(cam, ctx, work(ctx, bad)), true, 'the failed work is offered again');
      assert.equal(workApplicable(cam, ctx, work(ctx, good)), false, 'the good one is not');
      const fixed = make({ points: [cam], recs: [['e1', 'd1', bad, BAD, { at: 1 }], ['e2', day, good, OK, { at: 2 }], ['e3', 'd3', bad, OK, { at: 3 }]] });
      assert.equal(info(fixed, 'c').status, 'Проверена'); assert.equal(info(fixed, 'c').badWorks.size, 0); assert.equal(info(fixed, 'c').checkResult, OK);
    }
  }
});

test('KI-30, legacy: the same per work', () => {
  const o = { points: [cam], types: POINT_TYPES };
  for (const [bad, good] of [['CHK_FLUKE', 'AIM'], ['AIM', 'CHK_FLUKE']]) {
    const ctx = make({ ...o, recs: [['e1', 'd1', bad, BAD], ['e2', 'd2', good, OK]] }); const i = info(ctx, 'c');
    assert.equal(i.composed, undefined); assert.equal(i.status, 'Неисправна'); assert.deepEqual([...i.badWorks], [bad]);
    assert.equal(workApplicable(cam, ctx, work(ctx, bad)), true); assert.equal(workApplicable(cam, ctx, work(ctx, good)), false);
    assert.equal(info(make({ ...o, recs: [['e1', 'd1', bad, BAD], ['e2', 'd2', good, OK], ['e3', 'd3', bad, OK]] }), 'c').status, 'Проверена');
  }
});

// ---------- cables of a double point ----------

test('a double point: the check is done when both cables have a state; one bad cable makes it faulty', () => {
  const st = (recs, faults, types) => { const i = info(make({ points: [dbl], recs, faults, types }), 'b'); return [i.cables7.states, i.checked, i.status]; };
  for (const types of [composedTypes(POINT_TYPES), POINT_TYPES]) {
    assert.deepEqual(st([['e1', 'd1', 'CHK_FLUKE', OK, { idx: [0] }]], [], types), [['ok', null], '', 'Новая']);
    assert.deepEqual(st([['e1', 'd1', 'CHK_FLUKE', OK, { idx: [0] }], ['e2', 'd2', 'CHK_FLUKE', OK, { idx: [1] }]], [], types), [['ok', 'ok'], '2026-12-21', 'Проверена']);
    assert.deepEqual(st([['e1', 'd1', 'CHK_FLUKE', OK]], [], types), [['ok', 'ok'], '2026-12-20', 'Проверена'], 'an ordinary entry covers the whole point');
    assert.deepEqual(st([['e1', 'd1', 'CHK_FLUKE', BAD, { idx: [1] }]], [], types), [[null, 'bad'], '', 'Неисправна']);
    assert.deepEqual(st([['e1', 'd1', 'CHK_FLUKE', OK]], [{ id: 'f', pointId: 'b', i: 1, markedAt: 1 }], types), [['ok', 'bad'], '2026-12-20', 'Неисправна']);
    assert.deepEqual(st([['e1', 'd1', 'CHK_FLUKE', BAD]], [{ id: 'f', pointId: 'b', i: 0, coversEntry: 'e1', markedAt: 1, solvedAt: 2, deleted: false }, { id: 'g', pointId: 'b', i: 0, markedAt: 3, deleted: true }], types)[0], ['bad', null]);
  }
});

test('a point that lost a cable stays faulty while its fault is open, and the check is not offered for it', () => {
  const one = { ...dbl, cableOverride: [{ cable: 'cat7', count: 1 }] };
  const fault = { id: 'f', pointId: 'b', i: 1, markedAt: 1 };
  const ctx = make({ points: [one], recs: [['e1', 'd1', 'CHK_FLUKE', OK]], faults: [fault] }); const i = info(ctx, 'b');
  assert.deepEqual(i.cables7.states, ['ok']); assert.equal(i.status, 'Неисправна'); assert.equal(i.badWorks.size, 0);
  assert.equal(workApplicable(one, ctx, work(ctx, 'CHK_FLUKE')), false);
  assert.equal(info(make({ points: [one], recs: [['e1', 'd1', 'CHK_FLUKE', OK]], faults: [{ ...fault, solvedAt: 5 }] }), 'b').status, 'Проверена');
  // a failed check of the lost cable, without a fault, no longer counts
  assert.equal(info(make({ points: [one], recs: [['e0', 'd1', 'CHK_FLUKE', OK, { idx: [0] }], ['e1', 'd2', 'CHK_FLUKE', BAD, { idx: [1] }]] }), 'b').status, 'Проверена');
});

test('which works: from the cable kind in its order, active and among the tasks; labels fall back to the point; legacy by forTypes', () => {
  const of = (o, id = 'c') => { const { workId, labelWorkId } = info(make({ points: [cam], ...o }), id).cables7; return [workId, labelWorkId]; };
  assert.deepEqual(of({}), ['CHK_FLUKE', 'SHL']);
  const cat = (id, patch) => [...CATALOG, AIM].map((w) => (w.id === id ? { ...w, ...patch } : w));
  assert.deepEqual(of({ catalog: cat('CHK_FLUKE', { active: false }) }), [null, 'SHL'], 'an inactive work counts as removed');
  assert.deepEqual(of({ points: [{ ...cam, ownWorks: [{ workId: 'CHK_FLUKE', qty: 0 }, { workId: 'SHL', qty: 0 }] }] }), [null, null], 'removed from the point');
  assert.deepEqual(of({ cables: CABLES.map((c) => ({ ...c, workIds: c.workIds.filter((w) => w !== 'SHL') })), points: [{ ...cam, ownWorks: [{ workId: 'SHL', qty: 1 }] }] }), ['CHK_FLUKE', 'SHL'], 'labels among the own works');
  assert.deepEqual(of({ types: POINT_TYPES }), ['CHK_FLUKE', 'SHL']);
  assert.deepEqual(of({ points: [{ id: 'c', label: 'G-1', typeId: 'Галай' }] }), [null, null], 'no cat7 cable');
});

test('several devices: a check entry that names devices covers only their cables, as before the stage', () => {
  const types = [{ id: 'T', devices: [{ deviceId: 'DV_CAM', count: 1 }, { deviceId: 'DV_AP', count: 1 }] }];
  const pt = { id: 'x', label: 'X-1', typeId: 'T' };
  const st = (recs) => { const ctx = make({ points: [pt], types, recs }); const i = info(ctx, 'x'); return [i.cables7.states, i.tasks.filter((t) => t.workId === 'CHK_FLUKE').map((t) => t.done), i.checkResult]; };
  assert.deepEqual(st([['e1', 'd1', 'CHK_FLUKE', OK, { deviceIds: ['DV_AP'] }]]), [[null, 'ok'], [false, true], OK]);
  assert.deepEqual(st([['e1', 'd1', 'CHK_FLUKE', BAD, { deviceIds: ['DV_CAM'] }], ['e2', 'd2', 'CHK_FLUKE', OK, { deviceIds: ['DV_AP'] }]]), [['bad', 'ok'], [true, true], BAD]);
  assert.deepEqual(st([['e1', 'd1', 'CHK_FLUKE', BAD, { deviceIds: ['DV_GONE'] }]])[2], BAD, 'a failed check of a device the point no longer has is not lost');
});

test('port labels: two rows that name the same port count it once', () => {
  const st = (...idx) => info(make({ points: [dbl], recs: idx.map((i, n) => [`e${n}`, 'd1', 'SHL', undefined, { idx: i }]) }), 'b').shilut;
  assert.equal(st([0], [0]), ''); assert.equal(st([0], [1]), '2026-12-20'); assert.equal(st([0, 1]), '2026-12-20');
});

// ---------- the marks of a fault ----------

const NONE = { cut: [], pin: null, shorts: [] };
const after = (fn, ...pairs) => pairs.reduce((m, [a, b]) => fn(m, a, b), NONE);
const groups = (m) => m.shorts.map((s) => s.w);

test('toggleCut: cuts in order and makes whole again, the shield too; the given marks stay as they were', () => {
  const m = [5, SHIELD, 3].reduce(toggleCut, NONE); assert.deepEqual(m.cut, [3, 5, 9]);
  assert.deepEqual(toggleCut(m, 5).cut, [3, 9]); assert.deepEqual(m.cut, [3, 5, 9]); assert.deepEqual(NONE.cut, []);
});

test('swapWires: two wires change places, the same pair in either order puts them back, the shield does not move', () => {
  const m = after(swapWires, [1, 2]); assert.deepEqual(m.pin, [2, 1, 3, 4, 5, 6, 7, 8]);
  assert.equal(swapWires(m, 1, 2).pin, null); assert.equal(swapWires(m, 2, 1).pin, null);
  assert.equal(swapWires(m, 1, SHIELD), m); assert.equal(swapWires(m, SHIELD, 4), m); assert.equal(swapWires(m, 3, 3), m);
});

test('swapWires: a cycle of three — the tapped wires change contacts, wherever they sit', () => {
  const m = after(swapWires, [1, 2], [1, 3]);
  assert.deepEqual(m.pin, [2, 3, 1, 4, 5, 6, 7, 8]); assert.deepEqual([1, 2, 3, SHIELD].map((w) => contactOf(m.pin, w)), [3, 1, 2, SHIELD]);
  assert.deepEqual(swapGroups(m.pin), [[1, 2, 3]]); assert.equal(swapWires(swapWires(m, 1, 3), 1, 2).pin, null);
  assert.deepEqual(swapGroups(after(swapWires, [1, 5], [3, 5], [7, 8]).pin), [[1, 3, 5], [7, 8]]); assert.deepEqual(swapGroups(null), []);
});

test('toggleShort: groups join and split, a group of one wire is gone, the shield takes part', () => {
  const two = after(toggleShort, [6, 1], [3, 4]); assert.deepEqual(groups(two), [[1, 6], [3, 4]]);
  const one = toggleShort(two, 6, 3); assert.deepEqual(groups(one), [[1, 3, 4, 6]]);
  assert.deepEqual(groups(toggleShort(one, 1, 4)), [[1, 3, 6]], 'the second wire leaves the group');
  assert.deepEqual(groups(toggleShort(two, 1, 6)), [[3, 4]]); assert.deepEqual(groups(toggleShort(two, 4, SHIELD)), [[1, 6], [3, 4, 9]]);
  assert.equal(toggleShort(two, 2, 2), two); assert.deepEqual(groups(two), [[1, 6], [3, 4]], 'the given marks stay as they were');
});

test('marksLine: the marks in words in three languages; Hebrew has neither an arrow nor a dash between numbers', () => {
  const m = { cut: [3], pin: after(swapWires, [1, 2]).pin, shorts: [{ w: [1, 6] }, { w: [3, SHIELD] }] };
  assert.equal(marksLine(m), 'порезан: 3 · перепутан: 1→2, 2→1 · кецер: 1–6, 3–S');
  assert.equal(marksLine(m, 'en'), 'cut: 3 · swapped: 1→2, 2→1 · shorted: 1–6, 3–S');
  assert.equal(marksLine(m, 'he'), 'חתוך: 3 · מוצלב: 1-2 · קצר: 1-6, 3-S');
  const three = after(swapWires, [1, 2], [1, 3]);
  assert.equal(marksLine(three), 'перепутан: 1→3, 2→1, 3→2', 'wire → contact'); assert.equal(marksLine(three, 'he'), 'מוצלב: 1-2-3');
  assert.equal(marksLine({ ...NONE, cut: [2, SHIELD] }), 'порезан: 2, S'); ['ru', 'en', 'he'].forEach((l) => assert.equal(marksLine(NONE, l), ''));
});

test('the wire colours are T568A and T568B: the green and orange pairs change places, the rest is the same', () => {
  const row = (std) => WIRES.map((w) => WIRE_COLOURS[std][w]);
  assert.deepEqual(row('B'), ['white-orange', 'orange', 'white-green', 'blue', 'white-blue', 'green', 'white-brown', 'brown', 'gray']);
  assert.deepEqual(row('A'), ['white-green', 'green', 'white-orange', 'blue', 'white-blue', 'orange', 'white-brown', 'brown', 'gray']);
  assert.deepEqual([undefined, {}, { wiringStd: 'B' }, { wiringStd: 'A' }].map(wiringStdOf), ['B', 'B', 'B', 'A']);
});

// ---------- where the subcollection is listed ----------

test('every list of project collections has cableFaults', async () => {
  const { COLLECTIONS } = await import('../src/app/repo.js'); const { NEED } = await import('../scripts/server-tables-lib.mjs');
  assert.ok(COLLECTIONS.includes('cableFaults')); assert.ok(NEED.includes('cableFaults'), 'a new fault rebuilds the sheets at night');
});

test('faultKinds: the kinds of marks in words, nothing without marks', () => {
  const all = { cut: [3], pin: [2, 1, 3, 4, 5, 6, 7, 8], shorts: [{ w: [1, 6] }] };
  assert.equal(faultKinds(all), 'порезан, перепутан, кецер');
  assert.equal(faultKinds(all, 'en'), 'cut, swapped, shorted'); assert.equal(faultKinds(all, 'he'), 'חתוך, מוצלב, קצר');
  assert.equal(faultKinds({ cut: [], pin: null, shorts: [] }), '');
});

test('portCheck: a panel port shows its own cable; a point without a cable check work keeps the mark of the point', () => {
  const own = { cables7: { workId: 'CHK_FLUKE', states: ['bad', null] }, checkResult: 'Не работает', checked: '' };
  assert.deepEqual([portCheck(own, 0), portCheck(own, 1)], ['bad', null]);
  const faulty = { cables7: { workId: null, states: ['bad', null] }, checkResult: 'Не работает' };
  assert.deepEqual([portCheck(faulty, 0), portCheck(faulty, 1)], ['bad', null]);
  const none = { cables7: { workId: null, states: [null, null] }, checked: '2026-12-01' };
  assert.deepEqual([portCheck(none, 1), portCheck({ ...none, checkResult: 'Не работает' }, 1), portCheck({ ...none, checked: '' }, 1)], ['ok', 'bad', null]);
});

// ---------- the management sheet (spec 10 § 8) ----------

const fault = (o) => ({ name: 'FA/B20', side: 'rack', cut: [], pin: null, shorts: [], ...o });
const SWAP12 = [2, 1, 3, 4, 5, 6, 7, 8];

test('faultLine: every row of spec 10 § 8, Russian and Hebrew', () => {
  const rows = [
    [fault({ cut: [3] }), 'Кабель FA/B20: ошибка в шкафу — порезан 3', 'כבל FA/B20: תקלה בארון – גיד 3 חתוך'],
    [fault({ side: 'field', cut: [3, 5] }), 'Кабель FA/B20: ошибка на шетахе — порезаны 3, 5', 'כבל FA/B20: תקלה בשטח – גידים 3, 5 חתוכים'],
    [fault({ cut: [SHIELD] }), 'Кабель FA/B20: ошибка в шкафу — порезан экран', 'כבל FA/B20: תקלה בארון – סיכוך חתוך'],
    [fault({ cut: [3, SHIELD] }), 'Кабель FA/B20: ошибка в шкафу — порезан 3, порезан экран', 'כבל FA/B20: תקלה בארון – גיד 3 חתוך, סיכוך חתוך'],
    [fault({ pin: SWAP12 }), 'Кабель FA/B20: ошибка в шкафу — перепутаны 1-2', 'כבל FA/B20: תקלה בארון – גידים מוצלבים 1-2'],
    [fault({ pin: [5, 2, 1, 4, 3, 6, 7, 8] }), 'Кабель FA/B20: ошибка в шкафу — перепутаны 1-3-5', 'כבל FA/B20: תקלה בארון – גידים מוצלבים 1-3-5'],
    [fault({ shorts: [{ w: [1, 6] }] }), 'Кабель FA/B20: ошибка в шкафу — кецер 1-6', 'כבל FA/B20: תקלה בארון – קצר 1-6'],
    [fault({ shorts: [{ w: [3, SHIELD] }] }), 'Кабель FA/B20: ошибка в шкафу — кецер 3-экран', 'כבל FA/B20: תקלה בארון – קצר 3-סיכוך'],
    // kinds are joined with a comma, groups of one kind too
    [fault({ cut: [3], pin: SWAP12, shorts: [{ w: [1, 6] }, { w: [3, 4] }] }), 'Кабель FA/B20: ошибка в шкафу — порезан 3, перепутаны 1-2, кецер 1-6, 3-4', 'כבל FA/B20: תקלה בארון – גיד 3 חתוך, גידים מוצלבים 1-2, קצר 1-6, 3-4'],
    [fault({ note: 'обрыв на 27 м' }), 'Кабель FA/B20: ошибка в шкафу', 'כבל FA/B20: תקלה בארון'],   // no marks; the note is not sent
    [fault({ side: 'field' }), 'Кабель FA/B20: ошибка на шетахе', 'כבל FA/B20: תקלה בשטח'],
    [{ name: 'FA/B21-22' }, 'Кабель FA/B21-22: не работает', 'כבל FA/B21-22: לא תקין'],
  ];
  rows.forEach(([f, ru, he]) => { assert.equal(faultLine(f), ru); assert.equal(faultLine(f, 'he'), he); });
  assert.equal(faultLine({ work: 'Кивун камер' }), 'Кивун камер: не работает');
  assert.equal(faultLine({ work: 'כיוון מצלמות' }, 'he'), 'כיוון מצלמות: לא תקין');
  // coding standard 16: no dash and no arrow between numbers
  rows.forEach(([f]) => assert.doesNotMatch(faultLine(f, 'he'), /\d\s*[–—→]\s*\d/));
});
