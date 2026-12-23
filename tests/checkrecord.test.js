// Checks the operations of a tap in the checks window (src/domain/checkrecord.js, spec 10 § 2.6, § 3.5): what is written, the undo, two phones offline, taking back, and the faults reopened with their record.
import test from 'node:test';
import assert from 'node:assert/strict';
import { okOps, solveOps, faultOps, labelOps, takeBackOps, removeFaultOps, canUndo, freePorts, reopenFaults, dayForTap, newlyWorking, faultsAsked, closeOps, editedCheckTime, entriesUndone } from '../src/domain/checkrecord.js';
import {
  buildContext, pointInfo, checkItem, isOpenFault, CATALOG, CABLES, DEVICES, UNITS, POINT_TYPES, composedTypes,
} from '../src/domain/index.js';

const BAD = 'Не работает'; const OK = 'Работает'; const TODAY = '2026-12-22'; const DAY = `d${TODAY}`;
const COLLS = ['points', 'days', 'entries', 'journal', 'cableFaults'];
const IVAN = { uid: 'u1', name: 'Иван' }; const OLEG = { uid: 'u2', name: 'Олег' };
const SIDE = { side: 'rack', std: 'B', cut: [3], pin: null, shorts: [{ w: [6, 1] }], note: ' 27 м ' };

// a small store: writes merge by field and carry the author, as repo.save does
function store(seed = {}) {
  const db = Object.fromEntries(COLLS.map((c) => [c, new Map((seed[c] || []).map((x) => [x.id, { ...x }]))])); let clock = 1000; let ids = 0;
  const s = {
    db, get: (coll, id) => db[coll].get(id),
    ctx: () => buildContext({ projects: [{ id: 'P' }], ...Object.fromEntries(COLLS.map((c) => [c, [...db[c].values()]])), catalog: seed.catalog || CATALOG, types: seed.types || composedTypes(POINT_TYPES), cables: CABLES, devices: DEVICES, units: UNITS, configs: [], cabinetSettings: [] }),
    save(ops, by = IVAN) { ops.forEach((op) => { const cur = db[op.coll].get(op.id); db[op.coll].set(op.id, { ...(cur || { createdAt: clock, createdBy: by.uid }), ...op.data, id: op.id, updatedAt: clock, updatedBy: by.uid }); }); },
    env: (o = {}) => { clock += 10; return { ctx: s.ctx(), get: s.get, by: IVAN, now: clock, date: TODAY, project: { helper: 'Дима' }, newId: () => `r${++ids}`, ...o }; },
    // one tap: fn(env, point, …args) → the saved tap
    tap(fn, pid, ...args) { const env = s.env(); const t = fn(env, env.ctx.points.get(pid), ...args); if (t.ops) s.save(t.ops); return t; },
    undo(t) { s.save(t.undo); },
    item: (pid) => { const ctx = s.ctx(); return checkItem(ctx.points.get(pid), ctx); },
    states: (pid) => s.item(pid).cables.map((c) => c.state),
    open: (pid) => [...db.cableFaults.values()].filter((f) => f.pointId === pid && isOpenFault(f)),
    // everything a person can see: live records without the service fields; a day alone is left out, it stays after an undo
    seen: () => Object.fromEntries(COLLS.filter((c) => c !== 'days').map((c) => [c, [...db[c].values()].filter((x) => !x.deleted)
      .map(({ createdAt, createdBy, updatedAt, updatedBy, deleted, deletedAt, deletedBy, deletedByName, ...x }) => Object.fromEntries(Object.entries(x).filter(([, v]) => v != null)))])),
  };
  return s;
}
const dbl = { id: 'b', label: 'FA/B19-20', typeId: 'Бакар', cabinet: 'FA' };
const cam = { id: 'c', label: 'FA/C51', typeId: 'Камера', cabinet: 'FA' };
const oldDay = { id: 'd0', date: '2026-12-20' };
const whole = (id, dayId, workId, result, pid, createdAt = 1) => ({ entries: [{ id, dayId, workId, workType: workId === 'SHL' ? 'Шилют' : 'Проверка', result, pointIds: [pid], createdAt }], journal: [{ id: `${id}_${pid}`, entryId: id, pointId: pid }] });

test('okOps: an entry with a fixed id for one cable, its journal row and the day, all in one save', () => {
  const s = store({ points: [dbl] }); const t = s.tap(okOps, 'b', 1);
  const id = `${DAY}_CHK_FLUKE_b_1`;
  assert.deepEqual(t.ops.map((o) => [o.coll, o.id]), [['days', DAY], ['entries', id], ['journal', `${id}_b`]]);
  assert.deepEqual(t.ops[0].data, { date: TODAY, helper: 'Дима', helperHe: 'сам' });
  const e = s.get('entries', id);
  assert.deepEqual([e.dayId, e.workType, e.workId, e.pointIds, e.portIdx, e.portQty, e.result, e.src, e.deleted], [DAY, 'Проверка', 'CHK_FLUKE', ['b'], [{ id: 'b', i: [1] }], [{ id: 'b', v: 1 }], OK, 'checks', false]);
  assert.equal(e.checkedAt, t.at);
  assert.deepEqual(s.states('b'), [null, 'ok']);
  assert.ok(!s.tap(okOps, 'b', 0).ops.some((o) => o.coll === 'days'), 'the day exists now');
});

test('okOps on a faulty cable closes every open fault of this cable only', () => {
  const f = (id, i, markedAt) => ({ id, pointId: 'b', i, markedAt, solvedAt: null });
  const s = store({ points: [dbl], cableFaults: [f('f1', 0, 1), f('f2', 0, 2), f('f3', 1, 3)] });
  s.tap(okOps, 'b', 0);
  assert.deepEqual(s.open('b').map((x) => x.id), ['f3']); assert.deepEqual(s.states('b'), ['ok', 'bad']);
  const x = s.get('cableFaults', 'f1'); assert.deepEqual([x.solvedBy, x.solvedByName, x.solvedEntry], ['u1', 'Иван', `${DAY}_CHK_FLUKE_b_0`]);
});

test('faultOps: a new fault with today\'s failed check; saved again — the same fault, markedAt kept', () => {
  const s = store({ points: [dbl] }); const t = s.tap(faultOps, 'b', 1, SIDE);
  const [f] = s.open('b');
  assert.deepEqual([f.i, f.name, f.side, f.std, f.cut, f.pin, f.shorts, f.note], [1, 'FA/B20', 'rack', 'B', [3], null, [{ w: [1, 6] }], '27 м']);
  assert.deepEqual([f.checkEntry, f.coversEntry, f.markedAt, f.markedByName], [`${DAY}_CHK_FLUKE_b_1`, null, t.at, 'Иван']);
  assert.equal(s.get('entries', f.checkEntry).result, BAD); assert.deepEqual(s.states('b'), [null, 'bad']);
  s.tap(faultOps, 'b', 1, { ...SIDE, side: 'field', cut: [5, 2, 5], pin: [2, 1, 3, 4, 5, 6, 7, 8], shorts: [{ w: [4] }] });
  const again = s.open('b'); assert.equal(again.length, 1);
  assert.deepEqual([again[0].id, again[0].side, again[0].cut, again[0].pin, again[0].shorts, again[0].markedAt], [f.id, 'field', [2, 5], [2, 1, 3, 4, 5, 6, 7, 8], [], t.at]);
  s.tap(faultOps, 'b', 1, { ...SIDE, pin: [1, 2, 3, 4, 5, 6, 7, 8] }); assert.equal(s.open('b')[0].pin, null, 'no swap');
});

test('faultOps without marks records a failed check only; from the list — only the fault', () => {
  const s = store({ points: [cam] });
  s.tap(faultOps, 'c', 0, null); assert.equal(s.open('c').length, 0); assert.deepEqual(s.states('c'), ['bad']);
  const l = store({ points: [cam] }); const t = l.tap(faultOps, 'c', 0, SIDE, { check: false });
  assert.deepEqual(t.ops.map((o) => o.coll), ['cableFaults']); assert.equal(l.open('c')[0].checkEntry, null);
});

test('faultOps: details of a failed check of the whole point cover it, the other cable is unchecked again', () => {
  const s = store({ points: [dbl], days: [oldDay], ...whole('w', 'd0', 'CHK_FLUKE', BAD, 'b') });
  assert.deepEqual(s.states('b'), ['bad', 'bad']);
  s.tap(faultOps, 'b', 0, SIDE, { check: false });
  assert.equal(s.open('b')[0].coversEntry, 'w'); assert.deepEqual(s.states('b'), ['bad', null]);
});

test('labelOps: the ports not stuck yet, taking back releases only those', () => {
  const s = store({ points: [{ ...dbl, shStuck: [0] }], days: [oldDay], entries: [{ id: 'p', dayId: 'd0', workId: 'SHL', workType: 'Шилют', pointIds: ['b'], portIdx: [{ id: 'b', i: [0] }], portQty: [{ id: 'b', v: 1 }], createdAt: 1 }], journal: [{ id: 'p_b', entryId: 'p', pointId: 'b' }] });
  assert.equal(s.item('b').label, false);
  s.tap(labelOps, 'b'); const e = s.get('entries', `${DAY}_SHL_b`);
  assert.deepEqual([e.portIdx, e.portQty, e.src], [[{ id: 'b', i: [1] }], [{ id: 'b', v: 1 }], 'checks']);
  assert.deepEqual(s.get('points', 'b').shStuck, [0, 1]); assert.equal(s.item('b').label, true);
  const t = s.tap(takeBackOps, 'b', 'label'); assert.equal(t.old, false);
  assert.deepEqual(s.get('points', 'b').shStuck, [0]); assert.equal(s.item('b').label, false);
  assert.deepEqual([s.tap(takeBackOps, 'b', 'label').why, s.tap(takeBackOps, 'b', 'label').date], ['entry', '2026-12-20'], 'the other port was not stuck from this window');
});

test('labelOps: a cable added the same day joins today\'s entry; marks without a record behind them do not block', () => {
  const s = store({ points: [cam] }); s.tap(labelOps, 'c');
  s.save([{ coll: 'points', id: 'c', data: { cableOverride: [{ cable: 'cat7', count: 2 }] } }]); assert.equal(s.item('c').label, false);
  s.tap(labelOps, 'c'); assert.deepEqual(s.get('entries', `${DAY}_SHL_c`).portIdx, [{ id: 'c', i: [0, 1] }]); assert.equal(s.item('c').label, true);
  const m = store({ points: [{ ...dbl, shStuck: [0, 1] }] }); m.tap(labelOps, 'b'); assert.equal(m.item('b').label, true);
});

// ---------- undo ----------
test('undo of every operation restores exactly what was there', () => {
  const f = { id: 'f1', pointId: 'b', i: 0, name: 'FA/B19', side: 'rack', std: 'B', cut: [], pin: null, shorts: [], note: '', markedAt: 5, solvedAt: null };
  const cases = {
    'ok on a new cable': [{}, okOps, [1]], 'ok closing a fault': [{ cableFaults: [f] }, okOps, [0]], 'solved': [{ cableFaults: [f] }, solveOps, [0]], 'a new fault': [{}, faultOps, [1, SIDE]],
    'a fault changed': [{ cableFaults: [f] }, faultOps, [0, SIDE]], 'a failed check without details': [{}, faultOps, [0, null]], 'labels': [{ points: [{ ...dbl, shStuck: [] }] }, labelOps, []],
  };
  Object.entries(cases).forEach(([name, [seed, fn, args]]) => {
    const s = store({ points: [dbl], ...seed }); const before = s.seen(); const t = s.tap(fn, 'b', ...args);
    assert.notDeepEqual(s.seen(), before, name); assert.equal(canUndo(t, { get: s.get, by: IVAN }), true, name);
    s.undo(t); assert.deepEqual(s.seen(), before, name);
  });
});

test('undo brings back the earlier result of today, with the saved line of the entry', () => {
  const s = store({ points: [dbl] }); s.tap(faultOps, 'b', 0, SIDE);
  const id = `${DAY}_CHK_FLUKE_b_0`; s.save([{ coll: 'entries', id, data: { snap: 'строка' } }]);
  const before = s.seen(); const t = s.tap(okOps, 'b', 0); s.save([{ coll: 'entries', id, data: { snap: 'другая' } }]);
  assert.deepEqual(s.states('b'), ['ok', null]);
  s.undo(t); assert.deepEqual(s.seen(), before); assert.equal(s.get('entries', id).snap, 'строка'); assert.deepEqual(s.states('b'), ['bad', null]);
});

test('undo of taking back and of removing a fault; the same tap after an undo revives the record', () => {
  const s = store({ points: [dbl] }); s.tap(faultOps, 'b', 0, SIDE); s.tap(okOps, 'b', 0); s.tap(labelOps, 'b'); const full = s.seen();
  [['check', 0], ['label']].forEach((a) => { const t = s.tap(takeBackOps, 'b', ...a); assert.notDeepEqual(s.seen(), full); s.undo(t); assert.deepEqual(s.seen(), full, a[0]); });
  const r = store({ points: [dbl] }); r.tap(faultOps, 'b', 0, SIDE); const was = r.seen();
  const t = r.tap((env, p) => removeFaultOps(env, p, env.ctx.faultsByPoint.get('b')[0]), 'b'); assert.deepEqual(r.states('b'), [null, null]); r.undo(t); assert.deepEqual(r.seen(), was);
  const o = store({ points: [dbl] }); o.undo(o.tap(okOps, 'b', 0)); assert.deepEqual(o.states('b'), [null, null]); o.tap(okOps, 'b', 0); assert.deepEqual(o.states('b'), ['ok', null]);
});

test('canUndo: a record changed by someone else is refused, whatever their clock says; other fields of the point do not matter', () => {
  const s = store({ points: [cam] }); const t = s.tap(okOps, 'c', 0); const can = () => canUndo(t, { get: s.get, by: IVAN }); const id = `${DAY}_CHK_FLUKE_c_0`;
  assert.equal(can(), true);
  const mine = s.get('entries', id);
  s.db.entries.set(id, { ...mine, checkedAt: 1, updatedAt: 1, updatedBy: 'u2' }); assert.equal(can(), false, 'their clock is behind');
  s.db.entries.set(id, { ...mine, note: 'x', updatedAt: mine.updatedAt + 1e6, updatedBy: 'u2' }); assert.equal(can(), false);
  s.db.entries.set(id, { ...mine, portIdx: [{ i: [0], id: 'c' }] }); assert.equal(can(), true, 'the order of keys does not matter');
  const l = s.tap(labelOps, 'c'); s.save([{ coll: 'points', id: 'c', data: { length: 40 } }], OLEG);
  assert.equal(canUndo(l, { get: s.get, by: IVAN }), true); s.undo(l); assert.equal(s.get('points', 'c').length, 40);
});

// ---------- two phones ----------
// two taps made from the same state, arriving in either order
function both(seed, a, b) {
  return [[a, b], [b, a]].map((order) => {
    const s = store(seed); const envs = new Map([[a, s.env()], [b, s.env({ by: OLEG })]]);
    order.map((x) => [x(envs.get(x)), x]).forEach(([t, x]) => s.save(t.ops, x === a ? IVAN : OLEG)); return s;
  });
}
const on = (fn, pid, ...args) => (env) => fn(env, env.ctx.points.get(pid), ...args);

test('two phones offline: different cables — both records stay, one day; the same cable — one entry', () => {
  const [x, y] = both({ points: [dbl] }, on(okOps, 'b', 0), on(faultOps, 'b', 1, SIDE));
  [x, y].forEach((s) => { assert.deepEqual(s.states('b'), ['ok', 'bad']); assert.equal(s.db.days.size, 1); assert.equal(s.db.entries.size, 2); });
  assert.deepEqual(x.seen().entries.sort((a, b) => a.id.localeCompare(b.id)), y.seen().entries.sort((a, b) => a.id.localeCompare(b.id)));
  both({ points: [dbl] }, on(okOps, 'b', 0), on(okOps, 'b', 0)).forEach((s) => { assert.deepEqual(s.states('b'), ['ok', null]); assert.equal(s.db.entries.size, 1); });
});

test('two phones offline: a fault against «Работает» — the cable is faulty in both orders; two faults — «Решено» closes both', () => {
  both({ points: [cam] }, on(faultOps, 'c', 0, SIDE), on(okOps, 'c', 0)).forEach((s) => assert.deepEqual(s.states('c'), ['bad']));
  const s = store({ points: [cam] }); const a = s.env(); const b = s.env({ by: OLEG, newId: () => 'other' });
  const ta = on(faultOps, 'c', 0, SIDE)(a); const tb = on(faultOps, 'c', 0, SIDE)(b); s.save(ta.ops); s.save(tb.ops, OLEG);
  assert.equal(s.open('c').length, 2); s.tap(solveOps, 'c', 0); assert.equal(s.open('c').length, 0); assert.deepEqual(s.states('c'), ['ok']);
});

// ---------- taking back ----------
test('takeBackOps: only the window\'s records, an earlier day is told, the earlier record shows again', () => {
  const s = store({ points: [dbl], days: [oldDay], ...whole('w', 'd0', 'CHK_FLUKE', OK, 'b') });
  const w = s.tap(takeBackOps, 'b', 'check', 0); assert.deepEqual([w.why, w.date, w.ops], ['entry', '2026-12-20', undefined]);
  s.tap(faultOps, 'b', 0, null); s.tap(okOps, 'b', 0);
  assert.equal(s.tap(takeBackOps, 'b', 'check', 0).old, false); assert.deepEqual(s.states('b'), ['ok', 'ok'], 'the check of 20.12 shows again');
  const e = store({ points: [cam] }); e.save([{ coll: 'journal', id: 'edit_c_CHK_FLUKE', data: { pointId: 'c', editWorkId: 'CHK_FLUKE', editDate: '2026-12-19' } }]);
  assert.deepEqual([e.tap(takeBackOps, 'c', 'check', 0).why, e.tap(takeBackOps, 'c', 'label').why], ['edit', 'none']);
  const y = store({ points: [cam] }); y.tap(okOps, 'c', 0); const env = y.env({ date: '2026-12-23' });
  const t = takeBackOps(env, env.ctx.points.get('c'), 'check', 0); assert.deepEqual([t.old, t.date], [true, TODAY]);
});

test('takeBackOps: a fault closed by the record is open again', () => {
  const s = store({ points: [cam] }); s.tap(faultOps, 'c', 0, SIDE); s.tap(okOps, 'c', 0); assert.deepEqual(s.states('c'), ['ok']);
  s.tap(takeBackOps, 'c', 'check', 0); assert.equal(s.open('c').length, 1); assert.equal(s.open('c')[0].solvedEntry, null); assert.deepEqual(s.states('c'), ['bad']);
});

test('takeBackOps: a label entry that holds two points after a merge gives up only this one', () => {
  const ids = [{ id: 'c', i: [0] }, { id: 'c2', i: [0] }];
  const s = store({ points: [{ ...cam, shStuck: [0] }, { ...cam, id: 'c2', label: 'FA/C52', shStuck: [0] }], days: [{ id: DAY, date: TODAY }], entries: [{ id: 'm', dayId: DAY, workId: 'SHL', workType: 'Шилют', src: 'checks', pointIds: ['c', 'c2'], portIdx: ids, portQty: ids.map((q) => ({ id: q.id, v: 1 })), createdAt: 1 }],
    journal: [{ id: 'm_c', entryId: 'm', pointId: 'c' }, { id: 'm_c2', entryId: 'm', pointId: 'c2' }] });
  s.tap(takeBackOps, 'c', 'label'); assert.equal(s.item('c').label, false); assert.equal(s.item('c2').label, true); assert.deepEqual(s.get('entries', 'm').pointIds, ['c2']);
});

test('freePorts and reopenFaults: a deleted entry releases its ports and opens the faults it closed; a failed check closes nothing', () => {
  const entry = { id: 'e', workType: 'Шилют', portIdx: [{ id: 'b', i: [1] }, { id: 'c', i: [0] }] }; const pts = new Map([['b', { ...dbl, shStuck: [0, 1] }], ['c', { ...cam, shStuck: [0] }]]);
  assert.deepEqual(freePorts((id) => pts.get(id), [entry]).map((o) => [o.id, o.data.shStuck]), [['b', [0]], ['c', []]]);
  assert.deepEqual(freePorts((id) => pts.get(id), [entry], new Set(['c'])).map((o) => o.id), ['c']);
  const faults = [{ id: 'f1', pointId: 'b', solvedAt: 1, solvedEntry: 'e' }, { id: 'f2', pointId: 'c', solvedAt: 1, solvedEntry: 'e' }, { id: 'f3', pointId: 'b', solvedAt: 1, solvedEntry: 'x' }, { id: 'f4', pointId: 'b', solvedAt: null, solvedEntry: null, checkEntry: 'e' }];
  assert.deepEqual(reopenFaults(faults, ['e']), ['f1', 'f2'].map((id) => ({ coll: 'cableFaults', id, data: { solvedAt: null, solvedBy: null, solvedByName: null, solvedEntry: null } })));
  assert.deepEqual(reopenFaults(faults, ['e'], new Set(['c'])).map((o) => o.id), ['f2']); assert.deepEqual(reopenFaults(undefined, ['e']), []);
});

test('reopenFaults: a fault replaced by a newer one on its cable stays closed; removing the newer one opens it', () => {
  const s = store({ points: [cam] }); s.tap(faultOps, 'c', 0, SIDE); s.tap(okOps, 'c', 0); s.tap(faultOps, 'c', 0, { ...SIDE, cut: [5] }); s.tap(okOps, 'c', 0);
  s.tap(takeBackOps, 'c', 'check', 0); assert.deepEqual(s.open('c').map((f) => f.cut), [[5]]);
  s.tap(okOps, 'c', 0); s.tap(faultOps, 'c', 0, { ...SIDE, cut: [7] }); s.tap((env, p) => removeFaultOps(env, p, env.ctx.faultsByPoint.get('c')[0]), 'c');
  assert.deepEqual(s.open('c').map((f) => f.cut), [[5]]);
});

test('an entry changed to «Работает» clears a cable that failed later that day; an entry of an earlier day is not asked about it', () => {
  const s = store({ points: [dbl], days: [oldDay, { id: DAY, date: TODAY }], ...whole('w', DAY, 'CHK_FLUKE', BAD, 'b') }); s.tap(faultOps, 'b', 0, SIDE);
  const env = s.env(); assert.deepEqual(faultsAsked(env.ctx, 'CHK_FLUKE', ['b'], null, '2026-12-20'), []);
  const asked = faultsAsked(env.ctx, 'CHK_FLUKE', ['b'], null, TODAY); assert.equal(asked.length, 1);
  const was = s.get('entries', 'w'); const data = { workType: 'Проверка', workId: 'CHK_FLUKE', result: OK };
  s.save([{ coll: 'entries', id: 'w', data: { ...data, ...editedCheckTime(was, data, true, env.now) } }, ...closeOps(env, asked[0].faults, 'w')]);
  assert.deepEqual(s.states('b'), ['ok', 'ok']); assert.equal(s.open('b').length, 0);
  assert.deepEqual(editedCheckTime(was, { ...data, result: BAD }, false, 5), {}); assert.deepEqual(editedCheckTime(null, data, true, 5), {});
});

test('entriesUndone: entries removed by the undo, by their day too, and checks that no longer say «Работает»; other entries only when removed', () => {
  const entries = [{ id: 'a', dayId: 'd', workType: 'Проверка' }, { id: 'b', dayId: 'd', workType: 'Проверка' }, { id: 'c', dayId: 'd', workType: 'Шилют' }, { id: 'e', dayId: 'x', workType: 'Хивут' }, { id: 'g', dayId: 'x', deleted: true }];
  const of = (coll, docId, before) => entriesUndone([{ coll, docId, before }], entries).map((e) => e.id);
  assert.deepEqual(of('entries', 'a', null), ['a']); assert.deepEqual(of('entries', 'c', { deleted: true }), ['c']); assert.deepEqual(of('days', 'x', null), ['e']);
  assert.deepEqual(of('entries', 'a', { result: BAD }), ['a']); assert.deepEqual(of('entries', 'b', { result: OK }), []); assert.deepEqual(of('entries', 'c', { portIdx: [] }), []); assert.deepEqual(of('days', 'd', { date: 'x' }), []);
});

// ---------- solving, removing ----------
test('solveOps: a cable the point no longer has is only closed, no check is recorded', () => {
  const s = store({ points: [cam], cableFaults: [{ id: 'f', pointId: 'c', i: 1, name: 'FA/C52', markedAt: 1, solvedAt: null }] });
  const t = s.tap(solveOps, 'c', 1); assert.deepEqual(t.ops.map((o) => o.coll), ['cableFaults']); assert.equal(s.open('c').length, 0);
  assert.equal(pointInfo(cam, s.ctx()).status, 'Новая');
});

test('removeFaultOps: the fault goes with its failed checks of every day; a check of the whole point and one that works now stay', () => {
  const remove = (s, pid) => s.tap((env, p) => removeFaultOps(env, p, env.ctx.faultsByPoint.get(pid)[0]), pid);
  const s = store({ points: [cam] }); const y = s.env({ date: '2026-12-21' }); s.save(faultOps(y, y.ctx.points.get('c'), 0, SIDE).ops);
  s.tap(faultOps, 'c', 0, SIDE); assert.equal(s.seen().entries.length, 2);
  remove(s, 'c'); assert.equal(s.seen().entries.length, 0); assert.deepEqual(s.states('c'), [null]);
  const w = store({ points: [dbl], days: [oldDay], ...whole('w', 'd0', 'CHK_FLUKE', BAD, 'b') }); w.tap(faultOps, 'b', 0, SIDE, { check: false });
  remove(w, 'b'); assert.deepEqual(w.states('b'), ['bad', 'bad'], 'without details again'); assert.equal(w.seen().entries.length, 1);
  const [, o] = both({ points: [cam] }, on(okOps, 'c', 0), on(faultOps, 'c', 0, SIDE)); remove(o, 'c'); assert.deepEqual(o.states('c'), ['ok'], 'the other phone\'s «Работает» stays');
});

test('dayForTap: the live day, the fixed id, a random one when the fixed day was deleted or moved to another date', () => {
  const day = (days, date = TODAY) => { const s = store({ points: [cam], days }); const { id, ops } = dayForTap(s.env({ date })); return [id, ops.length]; };
  assert.deepEqual(day([]), [DAY, 1]); assert.deepEqual(day([{ id: 'x', date: TODAY }]), ['x', 0]);
  assert.deepEqual(day([{ id: DAY, date: TODAY, deleted: true }]), ['r1', 1]); assert.deepEqual(day([{ id: DAY, date: '2026-12-21' }]), ['r1', 1], 'the day was moved to another date');
  assert.deepEqual(day([{ id: DAY, date: TODAY }], '2026-12-23'), ['d2026-12-23', 1], 'midnight has passed');
  const s = store({ points: [cam] }); s.tap(okOps, 'c', 0); s.save([{ coll: 'days', id: DAY, data: { deleted: true } }]); s.tap(labelOps, 'c');
  assert.deepEqual(s.states('c'), [null], 'the checks of the deleted day do not come back'); assert.equal(s.item('c').label, true);
});

test('newlyWorking: all points of a new entry or of one turned to «Работает»; else only the added ones; «Не работает» asks nothing', () => {
  const data = { workId: 'CHK_FLUKE', pointIds: ['b', 'c'], result: OK };
  assert.deepEqual(newlyWorking(null, data), ['b', 'c']);
  assert.deepEqual(newlyWorking({ workId: 'CHK_FLUKE', result: BAD, pointIds: ['b'] }, data), ['b', 'c']);
  assert.deepEqual(newlyWorking({ workId: 'OTHER', result: OK, pointIds: ['b'] }, data), ['b', 'c']);
  assert.deepEqual(newlyWorking({ workId: 'CHK_FLUKE', result: OK, pointIds: ['b'] }, data), ['c']);
  assert.deepEqual(newlyWorking(null, { ...data, result: BAD }), []);
});

test('faultsAsked: the open faults of the cable check of these points, by name; closeOps closes them by the entry', () => {
  const f = (id, pointId, i, o = {}) => ({ id, pointId, i, markedAt: 1, solvedAt: null, ...o });
  const s = store({ points: [cam, dbl], cableFaults: [f('f1', 'c', 0), f('f2', 'b', 1), f('f3', 'b', 0, { solvedAt: 5 }), f('f4', 'b', 2)] });
  const asked = faultsAsked(s.ctx(), 'CHK_FLUKE', ['c', 'b']);
  assert.deepEqual(asked.map((a) => [a.pointId, a.short, a.cables, a.faults.map((x) => x.id)]), [['b', 'B19-20', ['B20'], ['f2']], ['c', 'C51', ['C51'], ['f1']]]);
  assert.deepEqual(faultsAsked(s.ctx(), 'SHL', ['c', 'b']), [], 'not the cable check');
  s.save(closeOps(s.env(), asked.flatMap((a) => a.faults), 'e9'));
  assert.deepEqual([s.open('b').map((x) => x.id), s.open('c')], [['f4'], []]);
  assert.equal(s.get('cableFaults', 'f1').solvedEntry, 'e9');
});
