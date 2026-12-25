// Checks the deleted list (src/domain/deletedlist.js, spec 11 § 7.5, § 7.6): what is listed and in which order, the search, a merged point by its mark and by its traces, and every row of the table of returns.
import test from 'node:test';
import assert from 'node:assert/strict';
import { deletedList, searchDeleted, mergedNames, returnPlan } from '../src/domain/deletedlist.js';
import { buildContext, pointInfo, CATALOG, CABLES, DEVICES, UNITS, POINT_TYPES, composedTypes } from '../src/domain/index.js';

globalThis.window ??= { addEventListener() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { createRepo, createMemoryBackend, setSnapProvider } = await import('../src/app/repo.js');

const DAY = 24 * 3600 * 1000; const NOW = Date.parse('2026-12-25T10:00:00');
const gone = (days = 1, o = {}) => ({ deleted: true, deletedAt: NOW - days * DAY, deletedBy: 'u1', deletedByName: 'Иван', ...o });
const LIVE = { deleted: false, deletedAt: null, deletedBy: null, deletedByName: null };
const cam = (id, label, o = {}) => ({ id, label, cabinet: 'FC', typeId: 'Камера', ...o });
const dbl = (id, label, o = {}) => ({ id, label, cabinet: 'FC', typeId: 'Бакар', ...o });
const env = (data, o = {}) => ({ ctx: buildContext({ projects: [{ id: 'P' }], catalog: CATALOG, types: composedTypes(POINT_TYPES), cables: CABLES, devices: DEVICES, units: UNITS, configs: [], cabinetSettings: [], ...data }), days: data.days || [], projects: [{ id: 'P' }], projectId: 'P', ...o });
const plan = (coll, id, data, o) => returnPlan({ coll, record: data[coll].find((r) => r.id === id) }, data, env(data, o));
const brief = (p) => p.ops.map((o) => `${o.action || 'update'} ${o.coll}/${o.id}`);

// ---------- the list ----------
test('deletedList: the kinds, newest first, a record past the year and one without a date left out, the last 30 days', () => {
  const data = {
    points: [cam('p1', 'FC/C-13', gone(5)), cam('p2', 'FC/C-14'), cam('p3', 'FC/C-15', gone(366)), cam('p4', 'FC/C-16', { deleted: true })],
    days: [{ id: 'd1', date: '2026-11-12', ...gone(2) }, { id: 'd2', date: '2026-11-13', ...gone(3, { mergedInto: ['d9'] }) }],
    entries: [{ id: 'e1', dayId: 'd1' }, { id: 'e2', dayId: 'd1' }, { id: 'e3', dayId: 'd1', ...gone(1) },
      { id: 'w1', dayId: 'd1', src: 'checks', workId: 'x', result: 'Работает' }, { id: 'w2', dayId: 'd1', src: 'checks', workId: 'x', result: 'Работает' }],
    journal: [{ id: 'j', ...gone(1) }], culprits: [{ id: 'c', ...gone(1) }], delayReasons: [{ id: 'r', ...gone(1) }],
    todos: [{ id: 't', text: 'x', ...gone(340) }], catalog: [{ id: 'k', ...gone(4) }],
  };
  const rows = deletedList(data, NOW);
  assert.deepEqual(rows.map((r) => r.id), ['entries/e3', 'days/d1', 'catalog/k', 'points/p1', 'todos/t']);
  assert.equal(rows[1].entries, 3, 'as the day shows them: two entries and one row of the checks window');
  assert.deepEqual([rows[0].by, rows[0].byName], ['u1', 'Иван']);
  assert.equal(rows[3].wipeAt, null); assert.equal(rows[4].wipeAt, NOW + 25 * DAY);
});

test('searchDeleted: a name finds the records of the point, a word the text of the row; both together narrow', () => {
  const data = { points: [cam('p1', 'FC/C-13', gone(1)), cam('p2', 'FC/C-14')],
    entries: [{ id: 'e1', pointIds: ['p1'], t: 'хивут', ...gone(2) }, { id: 'e2', pointIds: ['p2'], t: 'хивут', ...gone(3) }],
    problemMarks: [{ id: 'm', pointId: 'p1', t: 'потолок', ...gone(4) }], pulls: [{ id: 'l', pointIds: ['p1', 'p2'], t: 'протяжка', ...gone(5) }], todos: [{ id: 't', t: 'лестница', ...gone(6) }] };
  const find = (text) => { const r = searchDeleted(deletedList(data, NOW), text, data.points, (x) => x.record.t || x.record.label); return [r.rows.map((x) => x.docId), r.missed]; };
  assert.deepEqual(find('C13'), [['p1', 'e1', 'm', 'l'], []]);
  assert.deepEqual(find('хивут'), [['e1', 'e2'], []]);
  assert.deepEqual(find('C13 потолок'), [['m'], []]);
  assert.deepEqual(find('лестница, C99'), [['t'], ['C99']]);
});

test('a deleted contact is listed and comes back whole, with its place and the names of its role', () => {
  const contact = { id: 'k', name: 'Моше', roleId: 'r', roleName: 'Охрана', roleHe: 'שומר', phone: '100', note: '', order: 3 };
  const data = { points: [], contacts: [{ ...contact, ...gone() }] };
  assert.deepEqual(deletedList(data, NOW).map((r) => r.id), ['contacts/k']);
  assert.deepEqual(plan('contacts', 'k', data).ops, [{ coll: 'contacts', id: 'k', action: 'restore', data: { ...contact, ...LIVE } }]);
});

// ---------- points ----------
test('a point: nothing in the way — whole, without its marks and without a question; its works are back', () => {
  const data = { points: [cam('p1', 'FC/C-13', { length: 41, _pending: true, ...gone() })], days: [{ id: 'd', date: '2026-12-01' }],
    entries: [{ id: 'e', dayId: 'd', workType: 'Протяжка', cableId: 'cat7', pointIds: ['p1'] }], journal: [{ id: 'e_p1', entryId: 'e', pointId: 'p1' }] };
  const p = plan('points', 'p1', data);
  assert.deepEqual(p.questions, []); assert.deepEqual(p.ops, [{ coll: 'points', id: 'p1', action: 'restore', data: { ...cam('p1', 'FC/C-13', { length: 41 }), ...LIVE } }]);
  assert.equal(env({ ...data, points: [p.ops[0].data] }).ctx.journalByPoint.get('p1').length, 1);
});

test('a point: its name is taken in its rack — the first free number; another rack and no rack', () => {
  const old = cam('p1', 'FC/C-13', gone());
  let p = plan('points', 'p1', { points: [old, cam('p2', 'FC/C-13')] });
  assert.equal(p.ops[0].data.label, 'FC/C-13 (2)'); assert.equal(p.label, 'FC/C-13 (2)');
  assert.deepEqual(p.questions, ['В шкафу FC уже есть точка FC/C-13. Вернуть эту с названием «FC/C-13 (2)»?']);
  p = plan('points', 'p1', { points: [old, cam('p2', 'FC/C-13'), cam('p3', 'FC/C-13 (2)')] }); assert.equal(p.label, 'FC/C-13 (3)');
  p = plan('points', 'p1', { points: [{ ...old, label: 'FC/C-13 (2)' }, cam('p2', 'FC/C-13'), cam('p3', 'FC/C-13 (2)')] }); assert.equal(p.label, 'FC/C-13 (3)', 'no «(2) (2)»');
  p = plan('points', 'p1', { points: [old, cam('p2', 'FC/C-13', { cabinet: 'FA' }), cam('p3', 'FC/C-13', gone())] }); assert.deepEqual(p.questions, []);
  p = plan('points', 'p1', { points: [{ ...old, cabinet: null }, cam('p2', 'FC/C-13', { cabinet: '' })] });
  assert.deepEqual(p.questions, ['Среди точек без шкафа уже есть FC/C-13. Вернуть эту с названием «FC/C-13 (2)»?']);
});

test('a point: its ports are taken — back without them, in one window with the name; a port of another section or rack is not taken', () => {
  const old = cam('p1', 'FC/C-13', { panel: [{ u: 38, p: 5 }], ...gone() });
  let p = plan('points', 'p1', { points: [old, cam('p2', 'FC/C-13', { panel: [{ u: 38, p: 5 }] })] });
  assert.equal(p.ops[0].data.panel, null); assert.equal(p.questions.length, 2); assert.equal(p.questions[1], 'Её порты в панели заняты — точка вернётся без портов');
  p = plan('points', 'p1', { points: [old, cam('p2', 'FC/C-14', { panel: [{ u: 38, p: 5, s: 'b' }] }), cam('p3', 'FA/C-1', { cabinet: 'FA', panel: [{ u: 38, p: 5 }] })] });
  assert.deepEqual(p.questions, []); assert.deepEqual(p.ops[0].data.panel, [{ u: 38, p: 5 }]);
});

test('a merged point: by the mark, which goes away with the return; into two singles', () => {
  const data = { points: [cam('a', 'FC/B05', gone(1, { mergedInto: ['d'] })), dbl('d', 'FC/B05-06'), dbl('x', 'FC/B07-08', gone(1, { mergedInto: ['s1', 's2'] })), cam('s2', 'FC/B08'), cam('s1', 'FC/B07', gone(0))] };
  let p = plan('points', 'a', data);
  assert.deepEqual(p.questions, ['FC/B05 объединена с FC/B05-06, её работы теперь у FC/B05-06. Вернётся только сама точка, без работ']);
  assert.equal(p.ops[0].data.mergedInto, null); assert.equal(p.ops.length, 1);
  p = plan('points', 'x', data); assert.match(p.questions[0], /^FC\/B07-08 объединена с FC\/B07, FC\/B08, её работы теперь у FC\/B07, FC\/B08\./);
});

test('a merged point of an older merge: by its traces; not an import, not a plain deletion', () => {
  const at = NOW - DAY; const row = (o) => ({ id: 'j1', entryId: 'e', pointId: 'a', deleted: true, deletedAt: at, ...o });
  const base = { points: [cam('a', 'FC/B05', gone()), dbl('d', 'FC/B05-06')], journal: [row()] };
  const names = (o) => { const data = { ...base, ...o }; return mergedNames(data.points[0], data); };
  assert.deepEqual(names(), ['FC/B05-06']);
  assert.deepEqual(names({ points: [dbl('a', 'FC/B05-06', gone()), cam('s', 'FC/B06'), cam('r', 'B05')] }), ['B05', 'FC/B06'], 'the double was removed; a label without its rack');
  assert.deepEqual(names({ journal: [row(), { id: 'j2', pointId: 'a' }] }), [], 'it has a living row');
  assert.deepEqual(names({ journal: [row({ deletedAt: at - 1 })] }), [], 'the row was deleted at another time');
  assert.deepEqual(names({ journal: [] }), []);
  assert.deepEqual(names({ points: [base.points[0], dbl('d', 'FC/B05-06', { cabinet: 'FA' })] }), [], 'another rack');
  assert.deepEqual(names({ points: [base.points[0], dbl('d', 'FC/B07-08')] }), []);
  assert.deepEqual(names({ points: [base.points[0], dbl('d', 'FC/B05-06', gone(0))] }), [], 'the double is gone too');
  assert.deepEqual(names({ entries: [{ id: 'e', deleted: true, deletedAt: at }] }), [], 'an import deleted everything at once');
});

// ---------- entries and days ----------
const D = '2026-12-19';
const entry = (id, dayId, o = {}) => ({ id, dayId, workType: 'Хивут', workId: 'w', pointIds: ['p'], snap: 'как было', ...o });

test('an entry: its day is there — the entry alone, as it was, and its journal rows', () => {
  const p = plan('entries', 'e', { points: [cam('p', 'FC/C-1')], days: [{ id: 'd', date: D }], entries: [entry('e', 'd', gone()), entry('f', 'd')] });
  assert.deepEqual(brief(p), ['restore entries/e']); assert.equal(p.ops[0].data.snap, 'как было'); assert.deepEqual(p.questions, []); assert.deepEqual(p.sync.map((e) => e.id), ['e']);
});

test('an entry of a deleted day: the day comes back with it and with its other entries; a day of the date takes it in; a day erased for good', () => {
  const data = { points: [cam('p', 'FC/C-1')], days: [{ id: 'd', date: D, ...gone() }], entries: [entry('e', 'd', gone()), entry('f', 'd'), entry('g', 'd'), entry('h', 'd', gone())] };
  let p = plan('entries', 'e', data);
  assert.deepEqual(brief(p), ['restore days/d', 'restore entries/e']);
  assert.deepEqual(p.questions, ['День 19.12.2026 тоже удалён. Вернуть его вместе с записью?', 'Вместе с ним вернутся и другие записи этого дня: 2']);
  assert.equal(plan('entries', 'e', { ...data, entries: [data.entries[0]] }).questions.length, 1, 'no other entries');
  p = plan('entries', 'e', { ...data, days: [...data.days, { id: 'n', date: D }] });
  assert.deepEqual(brief(p), ['restore entries/e']); assert.equal(p.ops[0].data.dayId, 'n'); assert.deepEqual(p.questions, ['Запись вернётся в день 19.12.2026, который есть сейчас']);
  assert.match(plan('entries', 'e', { ...data, days: [] }).refuse.text, /уже стёрт/);
});

test('a day: with its entries; into the day of the date; without entries; the deleted day leaves the list', () => {
  const data = { points: [cam('p', 'FC/C-1')], days: [{ id: 'd', date: D, comment: 'x', ...gone() }], entries: [entry('f', 'd'), entry('g', 'd'), entry('h', 'd', gone())] };
  let p = plan('days', 'd', data); assert.deepEqual(brief(p), ['restore days/d']); assert.deepEqual(p.questions, []);
  const two = { ...data, days: [...data.days, { id: 'n', date: D }] }; p = plan('days', 'd', two);
  assert.deepEqual(brief(p), ['restore entries/f', 'restore entries/g', 'update days/d']); assert.deepEqual(p.ops.map((o) => o.data), [{ dayId: 'n' }, { dayId: 'n' }, { mergedInto: ['n'] }]);
  assert.deepEqual(p.questions, ['На 19.12.2026 уже есть день. Вернуть записи удалённого дня (2) в него?']);
  assert.deepEqual(deletedList({ days: [{ ...data.days[0], ...p.ops[2].data }] }, NOW), []);
  assert.equal(plan('days', 'd', { ...two, entries: [] }).refuse.text, 'На эту дату уже есть день');
});

test('a day off in the way: the day that is there, and a day of another project; a day off comes back on a free date', () => {
  const off = { id: 'n', date: D, off: true }; const data = { points: [], days: [{ id: 'd', date: D, ...gone() }, off], entries: [entry('e', 'd', gone()), entry('f', 'd'), entry('z', 'n', gone())] };
  const text = '19.12.2026 — выходной. Сначала снимите «🌴 Выходной»';
  ['e', 'z'].forEach((id) => assert.equal(plan('entries', id, data).refuse.text, text)); assert.equal(plan('days', 'd', data).refuse.text, text);
  const alone = { ...data, days: [data.days[0]] }; const other = { projects: [{ id: 'P' }, { id: 'Q', name: 'Q' }] };
  const elsewhere = (o) => ({ ...other, days: [{ id: 'q', projectId: 'Q', date: D, ...o }] });
  ['entries/e', 'days/d'].forEach((k) => { const [c, id] = k.split('/'); const r = plan(c, id, alone, elsewhere({ off: true })).refuse; assert.deepEqual([r.conflict.kind, r.conflict.project.id, r.date], ['off', 'Q', D]); });
  assert.equal(plan('days', 'd', alone, elsewhere({})).refuse, undefined);
  const rest = { days: [{ ...off, ...gone() }] }; assert.deepEqual(brief(plan('days', 'n', rest)), ['restore days/n']);
  assert.equal(plan('days', 'n', rest, elsewhere({})).refuse.conflict.kind, 'work');
});

test('the ports of returned label entries are stuck again: of the entry, of every entry of the day; stale marks without a record are not taken', () => {
  const label = (id, i, o = {}) => ({ id, dayId: 'd', workType: 'Шилют', workId: 'SHL', pointIds: ['b'], portIdx: [{ id: 'b', i }], ...o });
  const row = (e) => ({ id: `${e}_b`, entryId: e, pointId: 'b' }); const day = { id: 'd', date: D };
  const data = (stuck, days, ...entries) => ({ points: [dbl('b', 'FC/B05-06', { shStuck: stuck })], days: [days], entries, journal: entries.map((e) => row(e.id)) });
  const ports = (p) => p.ops.filter((o) => o.coll === 'points').map((o) => o.data.shStuck);
  assert.deepEqual(ports(plan('entries', 'e', data([0], day, label('e', [1], gone()), label('f', [0])))), [[0, 1]]);
  assert.deepEqual(ports(plan('entries', 'e', data([0], day, label('e', [1], gone())))), [[1]], 'port 0 has no record behind it');
  assert.deepEqual(ports(plan('days', 'd', data([], { ...day, ...gone() }, label('e', [1]), label('f', [0]), label('h', [0], gone())))), [[0, 1]]);
  assert.deepEqual(ports(plan('entries', 'e', { ...data([], day, label('e', [1], gone())), points: [] })), [], 'the point is deleted');
});

test('a fault the entry had closed stays open and is named: only the cables of the entry, only «Работает»', () => {
  const work = pointInfo(dbl('b', 'FC/B19-20'), env({ points: [dbl('b', 'FC/B19-20')] }).ctx).cables7.workId;
  const fault = (id, i) => ({ id, pointId: 'b', i, markedAt: 1, solvedAt: null });
  const names = (o, ...faults) => plan('entries', 'e', { points: [dbl('b', 'FC/B19-20')], days: [{ id: 'd', date: D }], cableFaults: faults,
    entries: [{ id: 'e', dayId: 'd', workType: 'Проверка', workId: work, pointIds: ['b'], result: 'Работает', ...gone(), ...o }] }).faults;
  assert.deepEqual(names({}, fault('f', 0), fault('g', 1)), ['B19', 'B20']);
  assert.deepEqual(names({ portIdx: [{ id: 'b', i: [1] }] }, fault('f', 0), fault('g', 1)), ['B20']);
  assert.deepEqual(names({ result: 'Не работает' }, fault('f', 0)), []); assert.deepEqual(names({}, { ...fault('f', 0), solvedAt: 5 }), []);
});

// ---------- the others ----------
test('a problem mark and a cable fault wait for their point; the rest comes back as it was', () => {
  const data = { points: [cam('p', 'FC/C-13', gone()), cam('q', 'FC/C-14')], problemMarks: [{ id: 'm', pointId: 'p', ...gone() }, { id: 'n', pointId: 'q', ...gone() }],
    cableFaults: [{ id: 'f', pointId: 'p', ...gone() }, { id: 'g', pointId: 'erased', ...gone() }], todos: [{ id: 't', text: 'x', ...gone() }] };
  assert.equal(plan('problemMarks', 'm', data).refuse.text, 'Сначала верните точку FC/C-13'); assert.equal(plan('cableFaults', 'f', data).refuse.text, 'Сначала верните точку FC/C-13');
  assert.match(plan('cableFaults', 'g', data).refuse.text, /уже стёрта/);
  assert.deepEqual(brief(plan('problemMarks', 'n', data)), ['restore problemMarks/n']);
  assert.deepEqual(plan('todos', 't', data), { ops: [{ coll: 'todos', id: 't', action: 'restore', data: { id: 't', text: 'x', ...LIVE } }], questions: [], faults: [], sync: [] });
});

test('a cable fault: a cable with a newer open fault takes no second one; a closed one, another cable and a closed newer one do not matter', () => {
  const back = (o, newer) => { const data = { points: [dbl('b', 'FC/B19-20')], cableFaults: [{ id: 'f', pointId: 'b', i: 0, markedAt: 1, ...gone(), ...o }, { id: 'g', pointId: 'b', i: 0, markedAt: 2, ...newer }] }; return plan('cableFaults', 'f', data); };
  assert.deepEqual(back({}, {}), { refuse: { text: 'У кабеля B19 уже есть открытая ошибка' } });
  [[{ solvedAt: 5 }, {}], [{}, { i: 1 }], [{}, { solvedAt: 5 }], [{}, { ...gone() }]].forEach(([o, newer]) => assert.deepEqual(brief(back(o, newer)), ['restore cableFaults/f']));
});

// ---------- through the repo ----------
test('repo.save: a return keeps the stored line of an entry and is a «restore» in the history; a new deletion drops the mark of an old merge', async () => {
  setSnapProvider(() => 'новая строка');
  try {
    const repo = createRepo(createMemoryBackend(), { uid: 'u1', displayName: 'Иван' }); const pid = 'P';
    repo.save(pid, [{ coll: 'entries', id: 'e', data: { dayId: 'd', pointIds: [] } }]); assert.equal(repo.cacheGet(pid, 'entries', 'e').snap, 'новая строка');
    setSnapProvider(() => 'другая строка');
    repo.remove(pid, 'entries', 'e');
    const data = { days: [{ id: 'd', date: D }], entries: [repo.cacheGet(pid, 'entries', 'e')], points: [] };
    repo.save(pid, plan('entries', 'e', data).ops);
    const back = repo.cacheGet(pid, 'entries', 'e'); assert.deepEqual([back.snap, back.deleted, back.deletedAt], ['новая строка', false, null]);
    const history = await repo.loadHistory(pid, 0); assert.deepEqual(history.map((r) => r.action).sort(), ['create', 'delete', 'restore']);
    repo.save(pid, [{ coll: 'points', id: 'p', data: { label: 'X', mergedInto: ['q'] } }]); repo.remove(pid, 'points', 'p');
    assert.equal(repo.cacheGet(pid, 'points', 'p').mergedInto, null);
  } finally { setSnapProvider(null); }
});
