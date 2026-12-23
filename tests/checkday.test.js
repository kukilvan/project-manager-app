// Checks the entries of the checks window in a day (src/domain/checkday.js, spec 10 § 6.3–6.4): one row per work and result, its text and time, the records by rack,
// and the operations of the day's list in checkrecord.js: one record removed, the time of «Шилют» written, the context catching up with a save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildContext, dayRows, windowRow, windowRecords, CATALOG, CABLES, DEVICES, UNITS, POINT_TYPES, composedTypes } from '../src/domain/index.js';
import { removeEntryOps, dayTimeOps, inContext, canUndo } from '../src/domain/checkrecord.js';

const OK = 'Работает'; const BAD = 'Не работает';
const dbl = { id: 'b', label: 'FA/B19-20', typeId: 'Бакар', cabinet: 'FA' };
const cam = { id: 'c', label: 'FC/C2', typeId: 'Камера', cabinet: 'FC' };
const cam10 = { id: 'c10', label: 'FC/C10', typeId: 'Камера', cabinet: 'FC' };
const lone = { id: 'n', label: 'C-07', typeId: 'Камера' };
const check = (id, i, result = OK, o = {}) => ({ id: `d_CHK_FLUKE_${id}_${i}`, dayId: 'd', workId: 'CHK_FLUKE', workType: 'Проверка', result, pointIds: [id], portIdx: [{ id, i: [i] }], portQty: [{ id, v: 1 }], src: 'checks', ...o });
const label = (id, i, o = {}) => ({ id: `d_SHL_${id}`, dayId: 'd', workId: 'SHL', workType: 'Шилют', pointIds: [id], portIdx: [{ id, i }], portQty: [{ id, v: i.length }], src: 'checks', ...o });
const time = (minutes) => ({ id: 'd_SHL_time', dayId: 'd', workId: 'SHL', workType: 'Шилют', pointIds: [], minutes, src: 'checks' });
const ordinary = (id, o = {}) => ({ id, dayId: 'd', workId: 'CHK_FLUKE', workType: 'Проверка', result: OK, pointIds: ['c'], ...o });
const data = (entries, { points = [dbl, cam, cam10, lone], catalog = CATALOG, faults = [] } = {}) => ({
  projects: [{ id: 'P' }], points, days: [{ id: 'd', date: '2026-12-22' }], entries, catalog, types: composedTypes(POINT_TYPES), cables: CABLES, devices: DEVICES, units: UNITS, configs: [], cabinetSettings: [],
  journal: entries.flatMap((e) => (e.pointIds || []).map((p) => ({ id: `${e.id}_${p}`, entryId: e.id, pointId: p }))), cableFaults: faults });
const make = (entries, o) => buildContext(data(entries, o));

test('dayRows: window entries of one work and result are one row at the place of the first; others stay alone', () => {
  const rows = dayRows([ordinary('e1'), check('b', 0), check('b', 1, BAD), ordinary('e2'), check('c', 0), label('b', [0, 1]), time(30)]);
  assert.deepEqual(rows.map((r) => [r.window, r.entries.map((e) => e.id)]), [
    [false, ['e1']], [true, ['d_CHK_FLUKE_b_0', 'd_CHK_FLUKE_c_0']], [true, ['d_CHK_FLUKE_b_1']], [false, ['e2']], [true, ['d_SHL_b', 'd_SHL_time']]]);
  assert.equal(new Set(rows.map((r) => r.key)).size, 5);
  assert.equal(dayRows([check('c', 0)])[0].key, rows[1].key, 'the key does not depend on the entries');
  assert.deepEqual(dayRows([]), []);
});

test('windowRow: the count with the result, «Шилют 0 мин» and the written time, pieces', () => {
  const row = (entries, o) => windowRow(dayRows(entries)[0], make(entries, o));
  assert.deepEqual(row([check('b', 0), check('b', 1), check('c', 0)]), { text: 'Проверка кабеля Fluke 3 шт', timed: false, minutes: 0 });
  assert.equal(row([check('b', 0, BAD)]).text, 'Проверка кабеля Fluke 1 шт (не работает)');
  assert.deepEqual(row([label('b', [0, 1])]), { text: 'Шилют 0 мин', timed: true, minutes: 0 });
  assert.deepEqual(row([label('b', [0, 1]), label('c', [0]), time(90)]), { text: 'Шилют 1 ч 30 мин', timed: true, minutes: 90 });
  const pieces = CATALOG.map((w) => (w.id === 'SHL' ? { ...w, unit: 'шт' } : w));
  assert.deepEqual(row([label('b', [0, 1]), label('c', [0])], { catalog: pieces }), { text: 'Шилют 3 шт', timed: false, minutes: 0 });
});

test('windowRecords: cables by rack in natural order, points without a rack last; part of the ports; a deleted point', () => {
  const see = (entries, o, pointOf) => windowRecords(dayRows(entries)[0], make(entries, o), pointOf).map((g) => [g.cabinet, g.items.map((x) => x.name)]);
  assert.deepEqual(see([check('n', 0), check('c10', 0), check('b', 1), check('c', 0), check('b', 0)]), [['FA', ['B19', 'B20']], ['FC', ['C2', 'C10']], ['', ['C-07']]]);
  assert.deepEqual(see([label('b', [0, 1]), label('c', [0]), time(5)]), [['FA', ['B19-20']], ['FC', ['C2']]], 'the time is not a record');
  assert.deepEqual(see([label('b', [1])]), [['FA', ['B19-20 (B20)']]]);
  const [group] = windowRecords(dayRows([check('b', 1, BAD)])[0], make([check('b', 1, BAD)], { points: [cam] }), () => ({ ...dbl, deleted: true }));
  assert.deepEqual([group.cabinet, group.items[0].name, group.items[0].bad, group.items[0].gone], ['FA', 'B20', true, true]);
  assert.deepEqual(see([check('x', 0)]), [['', ['—']]], 'a point nobody knows');
});

const env = (d) => ({ ctx: buildContext(d), by: { uid: 'u', name: 'U' }, now: 5000, date: '2026-12-23', get: (coll, id) => (d[coll] || []).find((x) => x.id === id) });
const save = (d, ops) => { const out = { ...d }; ops.forEach((op) => { const cur = out[op.coll].find((x) => x.id === op.id); out[op.coll] = [...out[op.coll].filter((x) => x.id !== op.id), { ...cur, ...op.data, id: op.id }]; }); return out; };

test('removeEntryOps: the entry goes, its ports are free, the fault it closed is open again; the undo brings all back', () => {
  const fault = { id: 'f', pointId: 'b', i: 0, markedAt: 1, solvedAt: 2, solvedEntry: 'd_CHK_FLUKE_b_0' };
  const d = data([check('b', 0), label('b', [0, 1])], { points: [{ ...dbl, shStuck: [0, 1] }], faults: [fault] });
  const one = removeEntryOps(env(d), d.entries[0], 'b');
  assert.deepEqual(one.ops.map((o) => [o.coll, o.id, !!o.data.deleted]), [['entries', 'd_CHK_FLUKE_b_0', true], ['cableFaults', 'f', false]]);
  const after = save(d, one.ops); assert.equal(after.cableFaults[0].solvedAt, null);
  assert.ok(canUndo(one, env(after))); assert.equal(save(after, one.undo).cableFaults[0].solvedAt, 2);
  assert.deepEqual(removeEntryOps(env(d), d.entries[1], 'b').ops[1], { coll: 'points', id: 'b', data: { shStuck: [] } });
  // the point is deleted: only the entry goes
  const lost = data([check('b', 0)], { points: [cam] });
  assert.deepEqual(removeEntryOps(env(lost), lost.entries[0], 'b').ops.map((o) => o.coll), ['entries']);
});

test('dayTimeOps: one entry per day and work without points; written again — the same one; empty or 0 removes it', () => {
  const d = data([label('b', [0, 1])]); const ops = dayTimeOps(env(d), 'd', 'SHL', 30);
  assert.deepEqual(ops.map((o) => [o.id, o.data.minutes, o.data.pointIds, o.data.src]), [['d_SHL_time', 30, [], 'checks']]);
  const written = save(d, ops); assert.equal(windowRow(dayRows(written.entries)[0], buildContext(written)).text, 'Шилют 30 мин');
  for (const empty of [undefined, 0]) assert.deepEqual(dayTimeOps(env(written), 'd', 'SHL', empty).map((o) => [o.action, o.id]), [['delete', 'd_SHL_time']]);
  assert.deepEqual(dayTimeOps(env(d), 'd', 'SHL', undefined), [], 'nothing was written');
  const gone = save(written, dayTimeOps(env(written), 'd', 'SHL', 0)); const back = save(gone, dayTimeOps(env(gone), 'd', 'SHL', 45));
  assert.equal(buildContext(back).entries.get('d_SHL_time').minutes, 45, 'a removed time is revived');
});

test('inContext: true only when the context shows the written records', () => {
  const d = data([check('b', 0)], { faults: [{ id: 'f', pointId: 'b', i: 1, markedAt: 1 }] });
  const ops = [{ coll: 'days', id: 'd2', data: { date: '2026-12-23' } }, { coll: 'entries', id: 'e', data: { dayId: 'd2', workId: 'CHK_FLUKE', pointIds: ['b'], checkedAt: 9, deleted: false } },
    { coll: 'journal', id: 'e_b', data: { entryId: 'e', pointId: 'b' } }, { coll: 'cableFaults', id: 'f', data: { solvedAt: 9 } }, { coll: 'points', id: 'b', data: { shStuck: [0] } }];
  assert.equal(inContext(buildContext(d), ops), false); assert.equal(inContext(buildContext(save(d, ops)), ops), true);
  ops.filter((o) => o.coll !== 'journal').forEach((left) => assert.equal(inContext(buildContext(save(d, ops.filter((o) => o !== left))), ops), false, left.coll));
  const removal = [{ coll: 'entries', id: 'd_CHK_FLUKE_b_0', data: { deleted: true } }];
  assert.equal(inContext(buildContext(d), removal), false); assert.equal(inContext(buildContext(save(d, removal)), removal), true);
});
