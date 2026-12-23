// Checks the rules of the checks window's round (src/domain/checkround.js, spec 10 § 3): which points are ready, their colours, the next point in both orders and what is left at the end.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContext, readyForCheck, checkItem, checkMarkColour, nextPoint, roundEnd, faultRows, CHECK_COLOURS as C, CATALOG, CABLES, DEVICES, UNITS, POINT_TYPES, composedTypes,
} from '../src/domain/index.js';

const BAD = 'Не работает'; const OK = 'Работает';
// done: [point id, work, cable]; recs: [entry id, work, result, point id, idx]
function make({ points, done = [], recs = [], faults = [], types = composedTypes(POINT_TYPES), catalog = CATALOG }) {
  return buildContext({
    projects: [{ id: 'P' }], points, days: [{ id: 'd', date: '2026-12-22' }], types, catalog, cables: CABLES, devices: DEVICES, units: UNITS, configs: [], cabinetSettings: [],
    entries: recs.map(([id, workId, result, pid, idx]) => ({ id, dayId: 'd', workId, workType: catalog.find((w) => w.id === workId).workType, result, pointIds: [pid], createdAt: 1,
      ...(idx ? { portIdx: [{ id: pid, i: idx }], portQty: [{ id: pid, v: idx.length }] } : {}) })),
    journal: [...done.map(([pid, workId, cableId]) => ({ id: `edit_${pid}_${workId}_${cableId || ''}`, pointId: pid, editWorkId: workId, editCableId: cableId, editDate: '2026-12-01' })),
      ...recs.map(([id, , , pid]) => ({ id: `${id}_${pid}`, entryId: id, pointId: pid }))],
    cableFaults: faults.map((f, k) => ({ id: `f${k}`, ...f })),
  });
}
const READY = ['PR_PTS', 'HIV_KEY', 'HIV_DEV'];
const ready = (pid, works = READY) => works.map((w) => [pid, w]);
const isReady = (o, id = o.points[0].id) => { const ctx = make(o); return readyForCheck(ctx.points.get(id), ctx); };
const cam = { id: 'c', label: 'FA/C51', typeId: 'Камера', cabinet: 'FA' };
const dbl = { id: 'b', label: 'FA/B19-20', typeId: 'Бакар', cabinet: 'FA' };

test('readyForCheck: a composed point needs the cat7 pull and both terminations', () => {
  assert.equal(isReady({ points: [cam], done: ready('c') }), true);
  READY.forEach((w) => assert.equal(isReady({ points: [cam], done: ready('c', READY.filter((x) => x !== w)) }), false, `without ${w}`));
  assert.equal(isReady({ points: [cam] }), false);
});

test('readyForCheck: 6005 does not matter — an intercom with only its cat7 pulled, a door without cat7 is never shown', () => {
  const int = { id: 'i', label: 'FA/I-01', typeId: 'Интерком', cabinet: 'FA' };
  assert.equal(isReady({ points: [int], done: [['i', 'PR_PTS', 'cat7'], ['i', 'HIV_KEY'], ['i', 'HIV_DEV']] }), true, 'the 6005 pull is missing');
  assert.equal(isReady({ points: [int], done: [['i', 'PR_PTS', '6005'], ['i', 'HIV_KEY'], ['i', 'HIV_DEV']] }), false);
  // two devices of one point: the termination of the 6005 device is a task of its own
  const two = { id: 't', label: 'FA/T-01', typeId: 'Камера', cabinet: 'FA', devices: [{ deviceId: 'DV_CAM', count: 1 }, { deviceId: 'DV_EMAG', count: 1 }] };
  const ctx = make({ points: [two], done: [['t', 'PR_PTS', 'cat7'], ['t', 'HIV_KEY']] });
  ctx.journalByPoint.get('t').push({ id: 'x', pointId: 't', order: 9, date: '2026-12-01', action: 'Хивут', workId: 'HIV_DEV', deviceIds: ['DV_CAM'] });
  assert.equal(readyForCheck(ctx.points.get('t'), ctx), false, 'a work that comes from the cat7 is asked for on every device');
  const door = { id: 'd', label: 'FA/D-01', typeId: 'Дверь', cabinet: 'FA' };
  assert.equal(isReady({ points: [door], done: ready('d') }), false);
});

test('readyForCheck: an open fault shows a point that is not ready; a closed one, or one of a cable the point no longer has, does not', () => {
  const f = (o) => ({ points: [cam], faults: [{ pointId: 'c', i: 0, markedAt: 1, ...o }] });
  assert.equal(isReady(f({})), true); assert.equal(isReady(f({ solvedAt: 2 })), false); assert.equal(isReady(f({ i: 1 })), false);
});

test('readyForCheck: a point without the check and the label work is not shown, with one of them it is', () => {
  const off = (...ids) => CATALOG.map((w) => (ids.includes(w.id) ? { ...w, active: false } : w));
  const o = { points: [cam], done: ready('c') };
  assert.equal(isReady({ ...o, catalog: off('CHK_FLUKE') }), true); assert.equal(isReady({ ...o, catalog: off('SHL') }), true);
  assert.equal(isReady({ ...o, catalog: off('CHK_FLUKE', 'SHL') }), false);
  assert.equal(isReady({ ...o, points: [{ ...cam, ownWorks: [{ workId: 'CHK_FLUKE', qty: 0 }, { workId: 'SHL', qty: 0 }] }] }), false, 'removed on the point');
});

test('readyForCheck: a legacy point — its cat7 pull and any termination', () => {
  const o = { points: [cam], types: POINT_TYPES };
  assert.equal(isReady({ ...o, done: ready('c', ['PR_PTS', 'HIV_KEY']) }), true);
  assert.equal(isReady({ ...o, done: ready('c', ['PR_PTS']) }), false); assert.equal(isReady({ ...o, done: ready('c', ['HIV_KEY']) }), false);
});

const item = (o) => { const ctx = make({ points: [dbl], ...o }); return checkItem(ctx.points.values().next().value, ctx); };
test('checkItem: names of the cables, colours and «dealt»', () => {
  const none = item({});
  assert.deepEqual(none.cables, [{ i: 0, name: 'FA/B19', short: 'B19', state: null }, { i: 1, name: 'FA/B20', short: 'B20', state: null }]);
  assert.deepEqual([none.hasCheck, none.hasLabel, none.label, none.dealt, none.colour], [true, true, false, false, C.none]);
  assert.deepEqual([none.short, none.have], ['B19-20', false]);
  const have = (point, recs) => item({ points: [{ ...dbl, ...point }], recs }).have;
  assert.equal(have({ shHave: [0, 1] }), true); assert.equal(have({ shHave: [1] }), false, 'the label of B19 is not printed');
  assert.equal(have({ shHave: [1], shStuck: [0] }, [['e3', 'SHL', undefined, 'b', [0]]]), true, 'B19 is stuck already');
  assert.equal(have({ shHave: [0, 1] }, [['e3', 'SHL', undefined, 'b', [0, 1]]]), false, 'all are stuck');
  const look = (recs, o = {}) => { const x = item({ recs, ...o }); return [x.colour, x.dealt]; };
  const one = ['e1', 'CHK_FLUKE', OK, 'b', [0]]; const two = ['e2', 'CHK_FLUKE', OK, 'b', [1]]; const bad = ['e2', 'CHK_FLUKE', BAD, 'b', [1]]; const lab = ['e3', 'SHL', undefined, 'b', [0, 1]];
  assert.deepEqual(look([one]), [C.part, false]);
  assert.deepEqual(look([one, two]), [C.part, false], 'the labels are left');
  assert.deepEqual(look([lab]), [C.part, false]);
  assert.deepEqual(look([one, two, lab]), [C.done, true]);
  assert.deepEqual(look([one, bad]), [C.bad, false]);
  assert.deepEqual(look([one, bad, lab]), [C.bad, true], 'a fault is dealt with too: nothing is left to do here');
  assert.deepEqual(look([['e3', 'SHL', undefined, 'b', [0]]], { points: [{ ...dbl, shStuck: [0] }] }), [C.part, false], 'one port of two is stuck');
});

test('checkItem: a work the point does not have counts as done', () => {
  const off = (id) => CATALOG.map((w) => (w.id === id ? { ...w, active: false } : w));
  const noLabel = item({ catalog: off('SHL'), recs: [['e', 'CHK_FLUKE', OK, 'b']] });
  assert.deepEqual([noLabel.hasLabel, noLabel.dealt, noLabel.colour], [false, true, C.done]);
  assert.equal(item({ catalog: off('SHL') }).colour, C.none);
  const noCheck = item({ catalog: off('CHK_FLUKE'), recs: [['e', 'SHL', undefined, 'b']] });
  assert.deepEqual([noCheck.hasCheck, noCheck.dealt, noCheck.colour], [false, true, C.done]);
});

test('checkItem: legacy points', () => {
  const o = { types: POINT_TYPES, points: [{ ...dbl, typeId: 'Точка', cableOverride: [{ cable: 'cat7', count: 2 }] }] };
  assert.equal(item(o).colour, C.none);
  assert.equal(item({ ...o, recs: [['e1', 'CHK_FLUKE', OK, 'b'], ['e2', 'SHL', undefined, 'b']] }).colour, C.done);
});

test('checkMarkColour: red wins, else the least advanced', () => {
  const m = (...k) => checkMarkColour(k.map((c) => ({ colour: C[c] })));
  assert.equal(m('done', 'bad', 'none'), C.bad); assert.equal(m('done', 'part', 'none'), C.none); assert.equal(m('done', 'part'), C.part); assert.equal(m('done', 'done'), C.done);
});

// ---------- the next point ----------
const it = (id, label, o = {}) => ({ point: { id, label, typeId: o.type || 'Камера', cabinet: o.cab ?? 'FA', ...(o.at ? { pos: { page: o.page || 0, x: o.at[0], y: o.at[1] } } : {}) }, dealt: !!o.dealt, cables: [{ i: 0, state: o.bad ? 'bad' : o.dealt ? 'ok' : null }] });
const next = (items, from, o) => { const r = nextPoint(items, from && (typeof from === 'string' ? items.find((x) => x.point.id === from).point : from), o); return [r.item?.point.id ?? null, [...r.skipped].sort()]; };

test('nextPoint by names: the same type and rack in natural order, after the current one, then from the start', () => {
  const items = [it('c10', 'FA/C10'), it('c2', 'FA/C2', { dealt: true }), it('c9', 'FA/C9'), it('c1', 'FA/C1'), it('b3', 'FA/B3', { type: 'Бакар' }), it('x', 'FC/C3', { cab: 'FC' })];
  assert.equal(next(items, 'c2')[0], 'c9'); assert.equal(next(items, 'c9')[0], 'c10'); assert.equal(next(items, 'c10')[0], 'c1', 'round to the start');
  assert.equal(next(items, 'b3')[0], 'b3', 'the only one left of its type');
  assert.equal(next(items, { typeId: 'Камера', cabinet: 'FC' })[0], 'x', 'entering a rack from the message');
  assert.equal(next([it('a', 'FA/C1', { dealt: true }), it('x', 'FC/C3', { cab: 'FC' })], 'a')[0], null, 'never leaves the rack by itself');
  assert.equal(next([it('p', 'P1', { cab: '', dealt: true }), it('q', 'P2', { cab: '' }), it('r', 'FA/P3')], 'p')[0], 'q', 'points without a rack are a rack of their own');
});

test('nextPoint: skipped points are offered when no others are left, then their marks are cleared', () => {
  const items = [it('a', 'FA/C1'), it('b', 'FA/C2'), it('c', 'FA/C3'), it('z', 'FC/C1', { cab: 'FC' })];
  assert.deepEqual(next(items, 'a', { skipped: new Set(['a']) }), ['b', ['a']]);
  assert.deepEqual(next(items, 'b', { skipped: new Set(['a', 'b']) }), ['c', ['a', 'b']]);
  assert.deepEqual(next(items, 'c', { skipped: new Set(['a', 'b', 'c', 'z']) }), ['a', ['z']], 'the mark of another rack stays');
  assert.deepEqual(next([items[0]], 'a', { skipped: new Set(['a']) }), ['a', []], 'the only one left is offered again');
  const given = new Set(['a', 'b', 'c']); nextPoint(items, items[2].point, { skipped: given }); assert.equal(given.size, 3, 'the given set is not changed');
});

test('nextPoint by nearest: any type and rack, this page first, then the others in page order', () => {
  const items = [it('a', 'FA/C1', { at: [0, 0], dealt: true }), it('b', 'FC/B7', { type: 'Бакар', cab: 'FC', at: [10, 0] }), it('c', 'FA/C2', { at: [50, 0] }),
    it('p3', 'FA/C3', { at: [0, 0], page: 3 }), it('p2', 'FA/C4', { at: [90, 90], page: 2 })];
  const o = (skipped = []) => ({ order: 'near', skipped: new Set(skipped) });
  assert.equal(next(items, 'a', o())[0], 'b'); assert.equal(next(items, 'a', o(['b']))[0], 'c');
  assert.equal(next(items, 'a', o(['b', 'c']))[0], 'p2'); assert.equal(next(items, 'a', o(['b', 'c', 'p2']))[0], 'p3');
  assert.equal(next(items, 'p2', o(['b']))[0], 'c', 'from page 2: the pages from the first one');
  assert.deepEqual(next(items, 'b', o(['b', 'c', 'p2', 'p3'])), ['c', []]);
  assert.equal(next([it('a', 'FA/C1', { dealt: true }), it('b', 'FA/C2'), it('c', 'FC/C3', { cab: 'FC' })], 'a', o())[0], 'b', 'without a place on the drawing — as by names');
});

test('roundEnd: the rack is finished, the type, the drawing', () => {
  const done = { dealt: true };
  const items = [it('a', 'FA/C1', done), it('b', 'FA/C2', { ...done, bad: true }), it('e', 'FB/C1', { cab: 'FB' }), it('f', 'FC/C1', { cab: 'FC' }), it('g', 'FC/C2', { cab: 'FC' }), it('n', 'C9', { cab: '' }),
    it('h', 'FD/C2', { cab: 'FD', ...done, bad: true }), it('k', 'FA/B1', { type: 'Бакар' })];
  const from = items[0].point;
  assert.deepEqual(roundEnd(items, from), { kind: 'rack', typeId: 'Камера', cabinet: 'FA', bad: 1, racks: [{ cabinet: 'FC', left: 2 }, { cabinet: '', left: 1 }, { cabinet: 'FB', left: 1 }], drawings: [] });
  const others = [{ id: 'D2', items: [it('q', 'FA/C7'), it('w', 'FA/C8', done), it('t', 'FA/B8', { type: 'Бакар' })] }, { id: 'D3', items: [it('u', 'FA/C9', done)] }];
  const over = items.map((x) => (x.point.typeId === 'Камера' ? { ...x, dealt: true } : x));
  assert.deepEqual(roundEnd(over, from, { others }), { kind: 'type', typeId: 'Камера', cabinet: 'FA', bad: 2, racks: [], drawings: [{ id: 'D2', left: 1 }] });
  assert.deepEqual(roundEnd(over, { ...from, pos: { x: 0, y: 0 } }, { order: 'near', others }), { kind: 'drawing', typeId: null, cabinet: null, bad: 2, racks: [], drawings: [{ id: 'D2', left: 2 }] });
});

const brief = (ctx) => faultRows(ctx).map((r) => [r.kind, r.name, r.i ?? r.workId, r.date ?? undefined].filter((x) => x !== undefined));
test('faultRows: an open fault, a failed check without details, another failed check; a closed fault and a good point give nothing', () => {
  const door = { id: 'd', label: 'FA/D-01', typeId: 'Дверь', cabinet: 'FA', devices: [{ deviceId: 'DV_CAM', count: 1 }] };
  const ctx = make({ points: [cam, dbl, { ...cam, id: 'g', label: 'FA/C60' }, door],
    recs: [['e1', 'CHK_FLUKE', BAD, 'b'], ['e2', 'CHK_FLUKE', OK, 'g'], ['e3', 'CHK_DOOR', BAD, 'd']],
    faults: [{ pointId: 'c', i: 0, markedAt: 1, side: 'rack' }, { pointId: 'g', i: 0, markedAt: 1, solvedAt: 2 }] });
  assert.deepEqual(brief(ctx), [['nodetail', 'B19-20', 0, '2026-12-22'], ['fault', 'C51', 0], ['work', 'D-01', 'CHK_DOOR', '2026-12-22']]);
  const whole = faultRows(ctx)[0]; assert.deepEqual([whole.whole, whole.pick], [true, true]);
});

test('faultRows: a whole-point record — the cables without a fault; with details of one cable the other is unchecked; a record of one cable names it', () => {
  const rows = (o) => brief(make({ points: [dbl], ...o }));
  const recs = [['e1', 'CHK_FLUKE', BAD, 'b']];
  // an open fault marked before the whole-point record: the other cable still has no details
  assert.deepEqual(rows({ recs, faults: [{ pointId: 'b', i: 0, markedAt: 1 }] }), [['fault', 'B19', 0], ['nodetail', 'B19-20', 1, '2026-12-22']]);
  assert.deepEqual(rows({ recs, faults: [{ pointId: 'b', i: 1, markedAt: 1, coversEntry: 'e1' }] }), [['fault', 'B20', 1]]);
  const one = make({ points: [dbl], recs: [['e1', 'CHK_FLUKE', BAD, 'b', [1]]] });
  assert.deepEqual(brief(one), [['nodetail', 'B20', 1, '2026-12-22']]);
  assert.deepEqual([faultRows(one)[0].whole, faultRows(one)[0].pick], [false, false]);
});

test('faultRows: a fault of a cable the point no longer has; by rack, points without one last; a deleted point is not listed', () => {
  const single = { id: 's', label: 'FA/B19', typeId: 'Камера', cabinet: 'FA' };
  const loose = { id: 'n', label: 'C02', typeId: 'Камера' }; const far = { id: 'f', label: 'FB/C01', typeId: 'Камера', cabinet: 'FB' };
  const ctx = make({ points: [loose, far, single], faults: [
    { pointId: 's', i: 1, markedAt: 1, name: 'FA/B20' }, { pointId: 'n', i: 0, markedAt: 1 }, { pointId: 'f', i: 0, markedAt: 1 }, { pointId: 'x', i: 0, markedAt: 1 }] });
  assert.deepEqual(faultRows(ctx).map((r) => [r.cabinet, r.kind, r.name, r.of]), [['FA', 'gone', 'B20', 'B19'], ['FB', 'fault', 'C01', undefined], ['', 'fault', 'C02', undefined]]);
});
