// Checks point merge (src/domain/merge.js): the same points in different forms — a double FC/B05-06 and singles FC/B05 + FC/B06 — found and merged, carrying the works over; checks, port labels and faults of cat7 cables move by cable (ADR 0025).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildContext, findSameGroups, singlesOf, previewMerge, mergeOps, pullFigures, itogShtuk, pointInfo } from '../src/domain/index.js';

function project() {
  const pts = [
    { id: 'a', label: 'FC/B05', typeId: 'T', cabinet: 'FC', length: 40, cableOverride: [{ cable: 'cat7', count: 1 }], port: 5, panel: 'U15' },
    { id: 'b', label: 'FC/B06', typeId: 'T', cabinet: 'FC', length: 40, cableOverride: [{ cable: 'cat7', count: 1 }], port: 6, panel: 'U15' },
    { id: 'd', label: 'FC/B05-06', typeId: 'T', cabinet: 'FC' },
    { id: 'x', label: 'FC/B07', typeId: 'T', cabinet: 'FC', length: 30, cableOverride: [{ cable: 'cat7', count: 1 }] },
    { id: 'y', label: 'FA/B05', typeId: 'T', cabinet: 'FA' },   // another cabinet — not a pair
  ];
  const data = {
    points: pts, projects: [{ id: 'P' }], days: [{ id: 'D1', date: '2026-11-05' }],
    types: [{ id: 'T', cables: [{ cable: 'cat7', count: 2 }] }], cables: [{ id: 'cat7', accounting: 'Метры' }], devices: [], configs: [], units: [], culprits: [], delayReasons: [],
    catalog: [{ id: 'PR', name: 'Протяжка', workType: 'Протяжка' }, { id: 'HV', name: 'Хивут', workType: 'Хивут', unit: 'шт' }],
    entries: [
      { id: 'e1', dayId: 'D1', workType: 'Протяжка', workId: 'PR', cableId: 'cat7', pointIds: ['a', 'b', 'x'] },
      { id: 'e2', dayId: 'D1', workType: 'Протяжка', workId: 'PR', cableId: 'cat7', pointIds: ['a'] },   // only one of the pair
      { id: 'e3', dayId: 'D1', workType: 'Хивут', workId: 'HV', pointIds: ['a', 'b'] },
    ],
    journal: [{ id: 'e1_a', entryId: 'e1', pointId: 'a' }, { id: 'e1_b', entryId: 'e1', pointId: 'b' }, { id: 'e2_a', entryId: 'e2', pointId: 'a' }, { id: 'edit_b_HV', entryId: null, pointId: 'b', editWorkId: 'HV', editDate: '2026-11-06' }],
    pulls: [{ id: 'pl', pointIds: ['a', 'b', 'x'], meters: [{ id: 'a', v: 40 }, { id: 'b', v: 42 }], fixed: [], kept: [], finished: ['a', 'b'], checked: ['a'] }],
  };
  return data;
}
const apply = (data, { ops, remove }) => {
  for (const op of ops) { const arr = data[op.coll]; const i = arr.findIndex((x) => x.id === op.id); if (i >= 0) arr[i] = { ...arr[i], ...op.data }; else arr.push({ id: op.id, ...op.data }); }
  for (const r of remove) { const arr = data[r.coll]; const i = arr.findIndex((x) => x.id === r.id); if (i >= 0) arr.splice(i, 1); }
};

test('одинаковые точки: поиск двойной и её одинарных в том же шкафу', () => {
  const { points } = project();
  const g = findSameGroups(points);
  assert.equal(g.length, 1); assert.equal(g[0].double.id, 'd'); assert.deepEqual(g[0].singles.map((s) => s.id), ['a', 'b']);
  assert.deepEqual(singlesOf('FC/B05-06', 'FC', points).map((s) => s.id), ['a', 'b']);
  assert.equal(singlesOf('FC/B05-06', 'FA', points), null);
  assert.equal(singlesOf('FC/B07-08', 'FC', points), null);   // no FC/B08
});

test('одинаковые точки: оставить двойную — работы переходят, количество в отчётах не меняется', () => {
  const data = project(); let ctx = buildContext(data);
  const before = Object.fromEntries(data.entries.map((e) => [e.id, e.workType === 'Протяжка' ? JSON.stringify(pullFigures(e, ctx)) : itogShtuk(e, ctx)]));
  const g = findSameGroups([...ctx.points.values()])[0];
  const pv = previewMerge(g, 'double', data, ctx);
  const e2 = pv.entries.find((x) => x.id === 'e2'); assert.equal(e2.before, 1); assert.equal(e2.after, 2); assert.equal(e2.keepCount, true);
  assert.ok(pv.notes.some((n) => n.includes('разный метраж')));
  assert.ok(pv.notes.some((n) => n.includes('отмечена')));   // checked — on one only
  apply(data, mergeOps(g, 'double', pv, data, ctx)); ctx = buildContext(data);
  const after = Object.fromEntries(data.entries.map((e) => [e.id, e.workType === 'Протяжка' ? JSON.stringify(pullFigures(e, ctx)) : itogShtuk(e, ctx)]));
  assert.deepEqual(after, before);
  assert.deepEqual(data.entries.find((e) => e.id === 'e1').pointIds, ['d', 'x']);
  assert.deepEqual(data.entries.find((e) => e.id === 'e2').portQty, [{ id: 'd', v: 1 }]);
  assert.ok(!ctx.points.has('a') && !ctx.points.has('b'));
  const d = ctx.points.get('d'); assert.equal(d.length, 40); assert.equal(d.port, 5); assert.equal(d.panel, 'U15');
  assert.deepEqual(data.journal.map((r) => r.id).sort(), ['e1_d', 'e2_d', 'edit_d_HV']);
  const pl = data.pulls[0]; assert.deepEqual(pl.pointIds, ['d', 'x']); assert.deepEqual(pl.meters, [{ id: 'd', v: 42 }]); assert.deepEqual(pl.finished, ['d']); assert.deepEqual(pl.checked, []);
});

test('одинаковые точки: «не сохранять количество» и «не переносить работу»', () => {
  const data = project(); let ctx = buildContext(data);
  const g = findSameGroups([...ctx.points.values()])[0];
  const pv = previewMerge(g, 'double', data, ctx);
  pv.entries.find((x) => x.id === 'e2').keepCount = false;
  pv.entries.find((x) => x.id === 'e3').transfer = false;
  apply(data, mergeOps(g, 'double', pv, data, ctx)); ctx = buildContext(data);
  assert.equal(pullFigures(data.entries.find((e) => e.id === 'e2'), ctx).count, 2);
  assert.deepEqual(data.entries.find((e) => e.id === 'e3').pointIds, []);
});

test('одинаковые точки: оставить одинарные — двойная убирается, её работы переходят на обе одинарные', () => {
  const data = project();
  data.entries.push({ id: 'e4', dayId: 'D1', workType: 'Протяжка', workId: 'PR', cableId: 'cat7', pointIds: ['d'] });
  data.journal.push({ id: 'e4_d', entryId: 'e4', pointId: 'd' });
  let ctx = buildContext(data);
  const g = findSameGroups([...ctx.points.values()])[0];
  const pv = previewMerge(g, 'singles', data, ctx);
  assert.deepEqual(pv.removed, ['d']);
  apply(data, mergeOps(g, 'singles', pv, data, ctx)); ctx = buildContext(data);
  assert.deepEqual(data.entries.find((e) => e.id === 'e4').pointIds, ['a', 'b']);
  assert.equal(pullFigures(data.entries.find((e) => e.id === 'e4'), ctx).count, 2);
  assert.ok(data.journal.some((r) => r.id === 'e4_a') && data.journal.some((r) => r.id === 'e4_b') && !data.journal.some((r) => r.pointId === 'd'));
});

test('одинаковые точки: одинарные на одной отметке подряд, двойной нет — первая становится двойной', () => {
  const data = project();
  // remove the double: FC/B05 + FC/B06 are left on one mark
  data.points = data.points.filter((p) => p.id !== 'd');
  const pos = { sheet: 'n.pdf', page: 0, x: 100, y: 50, w: 30, h: 6 };
  data.points.find((p) => p.id === 'a').pos = pos; data.points.find((p) => p.id === 'b').pos = { ...pos };
  data.points.find((p) => p.id === 'x').pos = { ...pos, y: 80 };   // FC/B07 — on another mark, not in the group
  let ctx = buildContext(data);
  const before = Object.fromEntries(data.entries.map((e) => [e.id, e.workType === 'Протяжка' ? JSON.stringify(pullFigures(e, ctx)) : itogShtuk(e, ctx)]));
  const gs = findSameGroups([...ctx.points.values()]);
  assert.equal(gs.length, 1); assert.equal(gs[0].double, null); assert.equal(gs[0].newLabel, 'FC/B05-06');
  const pv = previewMerge(gs[0], 'double', data, ctx);
  assert.deepEqual(pv.kept, ['a']); assert.deepEqual(pv.removed, ['b']);
  apply(data, mergeOps(gs[0], 'double', pv, data, ctx)); ctx = buildContext(data);
  const a = ctx.points.get('a'); assert.equal(a.label, 'FC/B05-06'); assert.deepEqual(a.cableOverride, [{ cable: 'cat7', count: 2 }]);
  assert.ok(!ctx.points.has('b'));
  const after = Object.fromEntries(data.entries.map((e) => [e.id, e.workType === 'Протяжка' ? JSON.stringify(pullFigures(e, ctx)) : itogShtuk(e, ctx)]));
  assert.deepEqual(after, before);   // including entry e2, which had only FC/B05 (1 cable)
});

test('кабели по номеру: одинарная точка сети — 1, двойная — 2, тройная — 3; свои значения и не сеть — не трогаются', async () => {
  const { cablesByLabel, cablesMismatch, planPointsImport, pointsImportOps } = await import('../src/domain/index.js');
  const data = project();
  data.types = [{ id: 'T', defaultCable: 'cat7', defaultCables: 2 }, { id: 'DOOR', defaultCable: '6005', defaultCables: 3 }];
  data.points.push({ id: 's', label: 'FC/B29', typeId: 'T', cabinet: 'FC' }, { id: 't', label: 'FC/B40-42', typeId: 'T', cabinet: 'FC' }, { id: 'dr', label: 'FC/D-01.1', typeId: 'DOOR', cabinet: 'FC' });
  const ctx = buildContext(data);
  assert.deepEqual(cablesByLabel(ctx.points.get('s'), ctx), [{ cable: 'cat7', count: 1 }]);
  assert.deepEqual(cablesByLabel(ctx.points.get('t'), ctx), [{ cable: 'cat7', count: 3 }]);
  assert.equal(cablesByLabel(ctx.points.get('d'), ctx), null);   // FC/B05-06 — 2, as in the type
  assert.equal(cablesByLabel(ctx.points.get('a'), ctx), null);   // its own cat7×1
  assert.equal(cablesByLabel(ctx.points.get('dr'), ctx), null);  // door: 6005×3 — not by number
  assert.deepEqual(cablesMismatch([...ctx.points.values()], ctx).map((x) => x.p.id).sort(), ['s', 't', 'y']);
  // parse/import: new singles get 1 cable at once
  const plan = planPointsImport(ctx, { points: [{ label: 'FC/B60', typeId: 'T', cabinet: 'FC' }, { label: 'FC/B61-62', typeId: 'T', cabinet: 'FC' }] });
  const ops = pointsImportOps(plan, (() => { let i = 0; return () => `n${i++}`; })(), {});
  assert.deepEqual(ops.map((o) => o.data.cableOverride ?? null), [[{ cable: 'cat7', count: 1 }], null]);
});

test('кабели по номеру: тип бакара приходит из общего пула (новый проект) — одинарной всё равно 1 кабель', async () => {
  const { planPointsImport, pointsImportOps } = await import('../src/domain/index.js');
  const data = project(); data.types = [];
  const ctx = buildContext(data);
  const pool = new Map([['Бакар', { type: { id: 'Бакар', defaultCable: 'cat7', defaultCables: 2 }, devices: [], cables: [], works: [] }]]);
  const plan = planPointsImport(ctx, { points: [{ label: 'FC/B70', typeId: 'Бакар', cabinet: 'FC' }, { label: 'FC/B71-72', typeId: 'Бакар', cabinet: 'FC' }] }, pool);
  const ops = pointsImportOps(plan, (() => { let i = 0; return () => `n${i++}`; })(), {}).filter((o) => o.coll === 'points');
  assert.deepEqual(ops.map((o) => o.data.cableOverride ?? null), [[{ cable: 'cat7', count: 1 }], null]);
});

// ---------- by cable (ADR 0025) ----------
const CHECKS = {
  types: [{ id: 'T', cables: [{ cable: 'cat7', count: 2 }] }], cables: [{ id: 'cat7', accounting: 'Точки', workIds: ['CHK', 'SHL'] }], devices: [], configs: [], units: [],
  catalog: [{ id: 'CHK', name: 'Проверка', workType: 'Проверка', unit: 'шт' }, { id: 'SHL', name: 'Шилют', workType: 'Шилют', unit: 'мин' }],
  projects: [{ id: 'P' }], days: [{ id: 'D1', date: '2026-12-20' }, { id: 'D2', date: '2026-12-21' }], pulls: [],
};
const one = [{ cable: 'cat7', count: 1 }];
function cabled({ entries = [], cableFaults = [], points = {}, double = true }) {
  const list = [{ id: 'a', label: 'FC/B05', typeId: 'T', cabinet: 'FC', cableOverride: one }, { id: 'b', label: 'FC/B06', typeId: 'T', cabinet: 'FC', cableOverride: one }];
  if (double) list.push({ id: 'd', label: 'FC/B05-06', typeId: 'T', cabinet: 'FC' });
  else list.forEach((p) => { p.pos = { sheet: 's', page: 0, x: 1, y: 1 }; });
  const es = entries.map((e, n) => ({ dayId: 'D1', createdAt: n + 1, ...e }));
  return { ...CHECKS, points: list.map((p) => ({ ...p, ...points[p.id] })), entries: es, cableFaults,
    journal: es.flatMap((e) => e.pointIds.map((p) => ({ id: `${e.id}_${p}`, entryId: e.id, pointId: p }))) };
}
function merged(data, mode) {
  let ctx = buildContext(data); const g = findSameGroups([...ctx.points.values()])[0]; const pv = previewMerge(g, mode, data, ctx);
  apply(data, mergeOps(g, mode, pv, data, ctx, { by: { uid: 'u1', name: 'Иван' }, now: 777 })); ctx = buildContext(data);
  const at = (id) => pointInfo(ctx.points.get(id), ctx);
  return { pv, ctx, at, entry: (id) => { const { pointIds, portIdx, portQty } = data.entries.find((e) => e.id === id); return { pointIds, portIdx, portQty }; }, fault: (id) => data.cableFaults.find((f) => f.id === id) };
}
const chk = (id, point, result, o = {}) => ({ id, workType: 'Проверка', workId: 'CHK', pointIds: [point], result, ...o });
const tap = (id, point, i, result, o = {}) => chk(id, point, result, { portIdx: [{ id: point, i: [i] }], portQty: [{ id: point, v: 1 }], src: 'checks', ...o });
const lbl = (id, point, i, o = {}) => ({ id, workType: 'Шилют', workId: 'SHL', pointIds: [point], ...(i ? { portIdx: [{ id: point, i }] } : {}), ...o });

test('by cable, singles → double: checks, labels, stuck ports and faults take the single\'s place in the range', () => {
  for (const double of [true, false]) {
    const k = double ? 'd' : 'a';   // without a double the first single becomes it
    const data = cabled({ double, entries: [tap('e1', 'a', 0, 'Работает'), tap('e2', 'b', 0, 'Не работает'), lbl('e3', 'b', [0])], points: { b: { shStuck: [0] } },
      cableFaults: [{ id: 'f1', pointId: 'b', i: 0, name: 'FC/B06', markedAt: 5 }, { id: 'f2', pointId: 'a', i: 0, name: 'FC/B05', markedAt: 1, solvedAt: 2, solvedEntry: 'e1' }] });
    const m = merged(data, 'double');
    assert.deepEqual(m.entry('e1'), { pointIds: [k], portIdx: [{ id: k, i: [0] }], portQty: [{ id: k, v: 1 }] });
    assert.deepEqual(m.entry('e2'), { pointIds: [k], portIdx: [{ id: k, i: [1] }], portQty: [{ id: k, v: 1 }] });
    assert.deepEqual(m.entry('e3'), { pointIds: [k], portIdx: [{ id: k, i: [1] }], portQty: [{ id: k, v: 1 }] }, 'a «Поклеил» entry');
    assert.deepEqual(m.ctx.points.get(k).shStuck, [1]); assert.equal(m.at(k).shilut, '', 'one label of two');
    assert.deepEqual([m.fault('f1').pointId, m.fault('f1').i, m.fault('f1').name], [k, 1, 'FC/B06']);
    assert.deepEqual([m.fault('f2').pointId, m.fault('f2').i, m.fault('f2').solvedAt], [k, 0, 2], 'closed faults move too');
    assert.deepEqual(m.at(k).cables7.states, ['ok', 'bad']); assert.equal(m.at(k).status, 'Неисправна');
    assert.ok(m.pv.entries.every((x) => x.before === x.after), 'the report counts stay, nothing to ask');
    assert.deepEqual([...m.ctx.journalByPoint.get(k)].map((r) => r.entryId).sort(), ['e1', 'e2', 'e3']);
  }
});

test('by cable, double → singles: each cable goes to its own single only', () => {
  const data = cabled({ entries: [tap('e1', 'd', 0, 'Работает'), tap('e2', 'd', 1, 'Не работает'), lbl('e3', 'd', [1]), chk('e4', 'd', 'Работает', { dayId: 'D1', createdAt: 0 })], points: { d: { shStuck: [1] } },
    cableFaults: [{ id: 'f1', pointId: 'd', i: 1, name: 'FC/B06', markedAt: 5 }] });
  const m = merged(data, 'singles');
  assert.deepEqual(m.entry('e1'), { pointIds: ['a'], portIdx: [{ id: 'a', i: [0] }], portQty: [{ id: 'a', v: 1 }] });
  assert.deepEqual(m.entry('e2'), { pointIds: ['b'], portIdx: [{ id: 'b', i: [0] }], portQty: [{ id: 'b', v: 1 }] });
  assert.deepEqual(m.entry('e4'), { pointIds: ['a', 'b'], portIdx: undefined, portQty: undefined }, 'an ordinary whole-point entry goes to both, as before');
  assert.equal(m.ctx.points.get('a').shStuck, undefined); assert.deepEqual(m.ctx.points.get('b').shStuck, [0]);
  assert.deepEqual([m.at('a').shilut, m.at('b').shilut], ['', '2026-12-20']);
  assert.deepEqual([m.fault('f1').pointId, m.fault('f1').i], ['b', 0]);
  assert.deepEqual([m.at('a').status, m.at('b').status], ['Проверена', 'Неисправна']);
  assert.deepEqual(data.journal.map((r) => r.id).sort(), ['e1_a', 'e2_b', 'e3_b', 'e4_a', 'e4_b']);
});

test('by cable: an ordinary failed check of one single is not hidden by the good check of the other', () => {
  const m = merged(cabled({ entries: [chk('e1', 'a', 'Не работает'), chk('e2', 'b', 'Работает', { dayId: 'D2' })] }), 'double');
  assert.deepEqual(m.at('d').cables7.states, ['bad', 'ok']); assert.equal(m.at('d').status, 'Неисправна');
  // one entry for both singles stays an ordinary whole-point entry
  const both = merged(cabled({ entries: [{ ...chk('e1', 'a', 'Работает'), pointIds: ['a', 'b'] }] }), 'double');
  assert.deepEqual(both.entry('e1'), { pointIds: ['d'], portIdx: undefined, portQty: undefined }); assert.equal(both.at('d').status, 'Проверена');
});

test('by cable: a failed entry with details keeps the state of every cable', () => {
  // both singles failed in one entry, only the first has details
  const f = { id: 'f1', pointId: 'a', i: 0, coversEntry: 'e1', markedAt: 5 };
  const into = merged(cabled({ entries: [{ ...chk('e1', 'a', 'Не работает'), pointIds: ['a', 'b'] }], cableFaults: [f] }), 'double');
  assert.deepEqual(into.at('d').cables7.states, ['bad', 'bad'], 'the second one is faulty without details, not unchecked');
  // a double failed as a whole, the details name cable 1: cable 0 was unchecked and stays so
  const back = merged(cabled({ entries: [chk('e1', 'd', 'Не работает')], cableFaults: [{ ...f, pointId: 'd', i: 1 }] }), 'singles');
  assert.deepEqual([back.at('a').cables7.states, back.at('b').cables7.states], [[null], ['bad']]);
});

test('by cable: two open faults on one cable — the newer stays open, the merge closes the other', () => {
  for (const [old, fresh] of [['f1', 'f2'], ['f2', 'f1']]) {
    const t = { [old]: 1, [fresh]: 9 };
    const m = merged(cabled({ cableFaults: [{ id: 'f1', pointId: 'b', i: 0, markedAt: t.f1 }, { id: 'f2', pointId: 'd', i: 1, markedAt: t.f2 }, { id: 'f3', pointId: 'd', i: 0, markedAt: 3 }] }), 'double');
    assert.deepEqual([m.fault('f1').pointId, m.fault('f1').i], ['d', 1]);
    assert.equal(m.fault(fresh).solvedAt, undefined);
    assert.deepEqual([m.fault(old).solvedAt, m.fault(old).solvedBy, m.fault(old).solvedByName, m.fault(old).solvedEntry], [777, 'u1', 'Иван', null]);
    assert.equal(m.fault('f3').solvedAt, undefined, 'another cable is not touched');
  }
});

test('by cable: singles without their own cable count become a double with a cable each (the type alone would give one)', () => {
  const none = { cableOverride: undefined };
  const data = cabled({ double: false, points: { a: none, b: none }, entries: [tap('e1', 'b', 0, 'Не работает'), tap('e2', 'a', 0, 'Работает')] });
  data.types = [{ id: 'T', defaultCable: 'cat7', defaultCables: 1, cables: [{ cable: 'cat7', count: 1 }] }];
  const m = merged(data, 'double');
  assert.deepEqual(m.ctx.points.get('a').cableOverride, [{ cable: 'cat7', count: 2 }]);
  assert.deepEqual(m.at('a').cables7.states, ['ok', 'bad'], 'the failed cable is not hidden by the later good one');
});

test('mergedInto: a removed point is marked with the points kept; its journal rows are not', () => {
  const data = project(); const ctx = buildContext(data); const g = findSameGroups(data.points)[0];
  const removed = (mode) => mergeOps(g, mode, previewMerge(g, mode, data, ctx), data, ctx).remove;
  assert.deepEqual(removed('double').filter((x) => x.coll === 'points'), ['a', 'b'].map((id) => ({ coll: 'points', id, data: { mergedInto: ['d'] } })));
  assert.deepEqual(removed('singles'), [{ coll: 'points', id: 'd', data: { mergedInto: ['a', 'b'] } }]);
  assert.ok(removed('double').filter((x) => x.coll === 'journal').every((x) => !x.data));
});
