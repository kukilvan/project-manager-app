// Checks the search in the change history (src/domain/historysearch.js, src/app/historyfind.js; spec 11 § 7.2–7.4): what a change changed, the events of a point in every collection,
// pulls by D10, old names, deleted namesakes, words, the 40-point limit, the kept answers, the answer from the phone, an older search dropped.
import test from 'node:test';
import assert from 'node:assert/strict';
import { changedFields, isNameChange, inPoints, fitsQuery, historyIndex, readHistoryText, searchEvents, MAX_POINTS } from '../src/domain/historysearch.js';
import { findInHistory, newKept, dropKept } from '../src/app/historyfind.js';

let n = 0;
const ev = (coll, docId, action, before, after, o = {}) => ({ id: `h${String(++n).padStart(4, '0')}`, coll, docId, action, at: n * 1000, by: 'u1', byName: 'Иван', before, after, ...o });
const names = (r) => r.fields.map((f) => (f.from === null ? f.name : `${f.name}: ${f.from || '—'} → ${f.to || '—'}`));
const changed = (coll, a, b, nameOf) => names(changedFields(coll, a, b, nameOf));

test('what changed: values, empty values, references, counts, time; long texts and places only by name', () => {
  assert.deepEqual(changed('points', { length: 38 }, { length: 41 }), ['длина: 38 → 41']);
  assert.deepEqual(changed('points', { label: 'FC/C-112' }, { label: 'FC/C-12' }), ['название: FC/C-112 → FC/C-12']);
  assert.deepEqual(changed('points', {}, { length: 41 }), ['длина: — → 41']);
  assert.deepEqual(changed('points', { pos: { x: 1, y: 2 } }, { pos: { x: 3, y: 2 } }), ['место на чертеже']);
  assert.deepEqual(changed('points', { note: 'a' }, { note: 'b' }), ['примечание']);
  assert.deepEqual(changed('points', { panel: [{ u: 38, p: 5 }] }, { panel: [{ u: 38, p: 6 }, { u: 39, p: 1 }] }), ['порт в панели: U38-05 → U38-06, U39-01']);
  assert.deepEqual(changed('points', { configId: 'x' }, { configId: 'y' }, (l, id) => (l === 'configs' ? { x: 'ЭМ', y: 'МХ' }[id] : null)), ['конфигурация двери: ЭМ → МХ']);
  assert.deepEqual(changed('points', { configId: 'x' }, { configId: 'gone' }, (l, id) => ({ x: 'ЭМ' }[id] ?? null)), ['конфигурация двери'], 'an unknown id is not shown');
  assert.deepEqual(changed('points', { label: 'A'.repeat(60) }, { label: 'B' }), ['название'], 'a long value is not shown');
  assert.deepEqual(changed('entries', { pointIds: ['a'] }, { pointIds: ['a', 'b', 'c'] }), ['точки: 1 → 3']);
  assert.deepEqual(changed('entries', { pointIds: ['a', 'b'] }, { pointIds: ['a', 'c'] }), ['точки: 2 → 2']);
  assert.deepEqual(changed('entries', { minutes: 90 }, { minutes: 125 }), ['время: 1:30 → 2:05']);
  assert.deepEqual(changed('days', { date: '2026-12-01' }, { date: '2026-12-02' }), ['дата: 01.12.2026 → 02.12.2026']);
});

test('what changed: flags have their own words; stamps, equal values and the order of keys say nothing; three fields and the number of the others', () => {
  assert.deepEqual(changed('problemMarks', { solvedAt: null }, { solvedAt: 5, solvedBy: 'u', solvedByName: 'x' }), ['решена']);
  assert.deepEqual(changed('problemMarks', { solvedAt: 5 }, { solvedAt: null }), ['снова открыта']);
  assert.deepEqual(changed('todos', { done: false }, { done: true, doneAt: 7 }), ['сделано']);
  assert.deepEqual(changed('todos', { text: 'a' }, { text: 'a', due: '2026-12-27', dueTime: null }), ['срок: — → 27.12.2026']);
  assert.deepEqual(changed('todos', { due: '2026-12-27', dueTime: null }, { due: '2026-12-28', dueTime: '12:00' }), ['срок: 27.12.2026 → 28.12.2026'], 'the day and the hour are one deadline');
  assert.deepEqual(changed('todos', { due: '2026-12-27', dueTime: '12:00' }, { due: '2026-12-27', dueTime: '15:30' }), ['срок: 12:00 → 15:30']);
  assert.deepEqual(changed('contacts', { name: 'Моше', phone: '100', roleId: 'a', roleName: '', order: 1 }, { name: 'Моше К.', phone: '101', roleId: 'b', roleName: 'Охрана', order: 2 }),
    ['имя: Моше → Моше К.', 'роль: — → Охрана', 'телефон: 100 → 101']);
  assert.deepEqual(changed('contacts', { order: 1 }, { order: 2 }), [], 'the place in the list is not shown');
  assert.deepEqual(changed('types', { deleted: true, name: 'x' }, { deleted: false, name: 'x' }), ['возвращение']);
  assert.deepEqual(changed('points', { pos: { x: 1, y: 2 }, note: null, updatedAt: 1, panel: [] }, { pos: { y: 2, x: 1 }, note: '', updatedAt: 2 }), []);
  assert.deepEqual(changed('catalog', {}, { planColour: false }), ['учёт в готовности точки'], '«no» is not the same as never set');
  const r = changedFields('points', { label: 'a', length: 1, note: 'x', pos: { x: 1 }, floor: '1' }, { label: 'b', length: 2, note: 'y', pos: { x: 2 }, floor: '2' });
  assert.deepEqual(names(r), ['название: a → b', 'длина: 1 → 2', 'этаж: 1 → 2']); assert.equal(r.more, 2);
  assert.deepEqual(changedFields('points', null, { label: 'a' }), { fields: [], more: 0 });
  assert.deepEqual(changedFields('unknown', { x: 1 }, { x: 2 }), { fields: [], more: 0 });
});

test('the events of a point in every collection; a journal row made by an entry is left out', () => {
  const p = new Set(['p1']);
  assert.equal(inPoints(ev('points', 'p1', 'update', {}, {}), p), true);
  assert.equal(inPoints(ev('points', 'p2', 'update', { note: 'p1' }, {}), p), false, 'the id stands in the text only');
  assert.equal(inPoints(ev('entries', 'e', 'update', { pointIds: ['p1'] }, { pointIds: ['p2'] }), p), true, 'it was in the entry before');
  assert.equal(inPoints(ev('entries', 'e', 'create', null, { pointIds: ['p2'], portQty: [{ id: 'p1' }] }), p), false);
  assert.equal(inPoints(ev('problemMarks', 'm', 'create', null, { pointId: 'p1' }), p), true);
  assert.equal(inPoints(ev('cableFaults', 'f', 'delete', { pointId: 'p1' }, { pointId: 'p1', deleted: true }), p), true);
  assert.equal(inPoints(ev('journal', 'edit_p1_w', 'create', null, { pointId: 'p1', entryId: null, editWorkId: 'w' }), p), true);
  assert.equal(inPoints(ev('journal', 'e_p1', 'create', null, { pointId: 'p1', entryId: 'e' }), p), false);
  assert.equal(inPoints(ev('todos', 't', 'create', null, { text: 'p1' }), p), false);
});

test('pulls (D10): only when the point is put in, taken out or finished', () => {
  const p = new Set(['p1']); const pull = (a, b, action = 'update') => inPoints(ev('pulls', 'x', action, a, b), p);
  assert.equal(pull({ pointIds: ['p1'], meters: [] }, { pointIds: ['p1'], meters: [{ id: 'p1', v: 3 }] }), false, 'meters were typed');
  assert.equal(pull({ pointIds: ['p1'] }, { pointIds: ['p1', 'p2'] }), false, 'another point was put in');
  assert.equal(pull({ pointIds: ['p2'] }, { pointIds: ['p1', 'p2'] }), true);
  assert.equal(pull({ pointIds: ['p1', 'p2'] }, { pointIds: ['p2'] }), true);
  assert.equal(pull({ pointIds: ['p1'], finished: [] }, { pointIds: ['p1'], finished: ['p1'] }), true);
  assert.equal(pull(null, { pointIds: ['p1'] }, 'create'), true);
  assert.equal(pull({ pointIds: ['p1'] }, { pointIds: ['p1'], deleted: true }, 'delete'), true, 'the pull was deleted');
});

test('the questions to the storage: changed names, words', () => {
  const rename = ev('points', 'p1', 'update', { label: 'A' }, { label: 'B' });
  assert.equal(isNameChange(rename), true); assert.equal(isNameChange(ev('points', 'p1', 'update', { label: 'A' }, { label: 'A' })), false);
  assert.equal(isNameChange(ev('points', 'p1', 'create', null, { label: 'A' })), false);
  assert.deepEqual(['points', 'journal', 'pulls', 'entries', 'todos', 'types'].filter((c) => fitsQuery(ev(c, 'x', 'create', null, {}), { words: true })), ['entries', 'todos', 'types']);
  assert.equal(fitsQuery(rename, { points: ['p1'] }), true); assert.equal(fitsQuery(rename, { points: ['p2'] }), false);
});

const POINTS = [
  { id: 'p1', label: 'FC/C-12', cabinet: 'FC' }, { id: 'p2', label: 'FC/C-15', cabinet: 'FC' }, { id: 'p3', label: 'FC/B05-06', cabinet: 'FC' },
  { id: 'd1', label: 'FC/B06', cabinet: 'FC', deleted: true }, { id: 'd2', label: 'FC/C-15', cabinet: 'FC', deleted: true },
];
const CHANGES = [ev('points', 'p1', 'update', { label: 'FC/C-112' }, { label: 'FC/C-77' }), ev('points', 'p1', 'update', { label: 'FC/C-77' }, { label: 'FC/C-12' }), ev('points', 'gone', 'update', { label: 'FA/Z-1' }, { label: 'FA/Z-2' })];
const index = historyIndex(POINTS, CHANGES);
const idsOf = (text) => [...(readHistoryText(index, text)?.ids || [])].sort();

test('names: living and deleted points, every old name of a point renamed twice, a point the phone no longer has', () => {
  ['C12', 'FC/C-112', 'C77', 'fc c 12'].forEach((t) => assert.deepEqual(idsOf(t), ['p1'], t));
  assert.deepEqual(idsOf('C15'), ['d2', 'p2'], 'a deleted namesake too'); assert.deepEqual(idsOf('FC/C-15'), ['d2', 'p2']);
  assert.deepEqual(idsOf('Z1'), ['gone']);
  ['B06', 'FC/B06'].forEach((t) => assert.deepEqual(idsOf(t), ['d1', 'p3'], `${t}: the deleted single does not hide the living double`));
  assert.deepEqual(idsOf('C12, C15'), ['d2', 'p1', 'p2']); assert.deepEqual(idsOf('C12 C15'), ['d2', 'p1', 'p2']);
});

test('text: words beside a name, words alone, a name nobody has, nothing to look for', () => {
  const parts = (t) => readHistoryText(index, t)?.parts.map((p) => [p.ids && [...p.ids].sort(), p.words, p.missed]) ?? null;
  assert.deepEqual(parts('C12 хивут'), [[['p1'], ['хивут'], []]]);
  assert.deepEqual(parts('забрать лестницу'), [[null, ['забрать', 'лестницу'], []]]);
  assert.deepEqual(parts('C12, лестница'), [[['p1'], [], []], [null, ['лестница'], []]]);
  assert.deepEqual(parts('C12 C999'), [[['p1'], [], ['C999']]]);
  assert.deepEqual(parts('проверь C12 завтра в 15'), [[['p1'], ['проверь', 'завтра'], ['15']]], 'a bare number in a talk is no name');
  assert.equal(parts('  , '), null); assert.equal(parts('и'), null);
});

const textOf = (e) => `${e.coll} ${e.text || ''} ${e.byName}`;
test('events: parts add up, newest first; words narrow, a word nobody has goes to «Не нашлись»; words alone look at the other collections', () => {
  const a = ev('points', 'p1', 'update', {}, {}, { text: 'длина' }); const b = ev('entries', 'e1', 'create', null, { pointIds: ['p1'] }, { text: 'Хивут кистона' });
  const c = ev('todos', 't1', 'create', null, {}, { text: 'Забрать ещё лестницу' }); const d = ev('points', 'p2', 'update', {}, {}, { text: 'лестницу', byName: 'Пётр' });
  const all = [a, b, c, d]; const run = (t) => { const r = searchEvents(all, readHistoryText(index, t).parts, textOf); return [r.rows, r.missed]; };
  assert.deepEqual(run('C12'), [[b, a], []]);
  assert.deepEqual(run('C12 ХИВУТ'), [[b], []]);
  assert.deepEqual(run('C12 установка'), [[b, a], ['установка']]);
  assert.deepEqual(run('C12 C15 петр'), [[d], []], 'the author, «ё» = «е»');
  assert.deepEqual(run('забрать еще'), [[c], []]);
  assert.deepEqual(run('лестницу'), [[c], []], 'points are found by names only (D8)');
  assert.deepEqual(run('C15, лестницу'), [[d, c], []]);
  assert.deepEqual(run('стремянка мастер'), [[], ['стремянка мастер']]);
});

// a repo that answers from `events` and writes down what it was asked
function fakeRepo(events, from = 'server') {
  const asked = []; const repo = { asked, from, delay: null, loadHistory: async (_p, since) => { asked.push(`load ${since}`); return events.filter((e) => e.at >= since); },
    findHistory: async (_p, q) => {
      asked.push(`${q.phone ? 'phone ' : ''}${q.names ? 'names' : q.words ? 'words' : `points ${q.points.length}`}`);
      if (repo.delay) await repo.delay;
      if (repo.from === 'recent') return { rows: (q.recent || events).filter((e) => fitsQuery(e, q)), from: 'recent', cut: false, recent: q.recent || events.slice() };
      return { rows: events.filter((e) => fitsQuery(e, q)), from: q.phone ? 'phone' : repo.from, cut: !!repo.cut };
    } };
  return repo;
}
const EVENTS = [...CHANGES, ev('entries', 'e9', 'create', null, { pointIds: ['p1', 'p2'] }, { text: 'хивут' }), ev('todos', 't9', 'create', null, {}, { text: 'лестница' })];
const find = (repo, text, o = {}) => findInHistory({ repo, pid: 'P', text, points: POINTS, textOf, kept: newKept(), ...o });

test('the search: names and words are asked once per screen, the events of points every time; after an undo all is asked again', async () => {
  const repo = fakeRepo(EVENTS); const kept = newKept();
  const r = await find(repo, 'C12', { kept });
  assert.deepEqual([r.rows.map((e) => e.docId), r.from, r.cut, r.points], [['e9', 'p1', 'p1'], 'server', false, 1]);
  assert.deepEqual((await find(repo, 'лестница', { kept })).rows.map((e) => e.docId), ['t9']);
  await find(repo, 'C15, лестница', { kept });
  assert.deepEqual(repo.asked, ['names', 'points 1', 'words', 'points 2']);
  repo.asked.length = 0; dropKept(kept); await find(repo, 'C12', { kept });
  assert.deepEqual(repo.asked, ['names', 'points 1']);
  repo.cut = true; assert.equal((await find(repo, 'C12')).cut, true);
});

test('the search: more than 40 points — a number instead of events, nothing is asked for them', async () => {
  const many = Array.from({ length: MAX_POINTS + 1 }, (_, i) => ({ id: `m${i}`, label: `FC/K-${i + 1}`, cabinet: 'FC' })); const repo = fakeRepo(EVENTS);
  assert.deepEqual(await find(repo, 'K1-41', { points: many }), { many: 41 });
  assert.deepEqual(repo.asked, ['names']);
  assert.equal((await find(repo, 'K1-40', { points: many })).points, 40);
  assert.deepEqual(await find(repo, 'и'), { empty: true });
});

test('the search: no answer from the server — the whole answer comes from the phone, the names the server gave stay', async () => {
  const repo = fakeRepo(EVENTS, 'phone'); const r = await find(repo, 'C12, лестница');
  assert.equal(r.from, 'phone'); assert.equal(r.rows.length, 4);
  assert.deepEqual(repo.asked, ['names', 'phone names', 'phone points 1', 'phone words']);
  const kept = newKept(); const later = fakeRepo(EVENTS); await find(later, 'C12', { kept });
  later.from = 'phone'; later.asked.length = 0;
  assert.equal((await find(later, 'C12', { kept })).from, 'phone');
  assert.deepEqual(later.asked, ['points 1', 'phone points 1']);
});

test('the search: a storage that cannot search gives its last events once, after an undo only the newer ones', async () => {
  const events = [...EVENTS].reverse(); const repo = fakeRepo(events, 'recent'); const kept = newKept();
  assert.equal((await find(repo, 'C12', { kept })).from, 'recent');
  assert.equal(kept.recent.length, events.length);
  events.unshift(ev('points', 'p1', 'rollback', {}, {})); dropKept(kept);
  const r = await find(repo, 'C12', { kept });
  assert.equal(r.rows[0].action, 'rollback');
  assert.ok(repo.asked.includes(`load ${EVENTS.at(-1).at}`), repo.asked.join());
});

test('the search: the answer of an older search is dropped', async () => {
  const repo = fakeRepo(EVENTS); let go; repo.delay = new Promise((r) => { go = r; }); let alive = true;
  const first = find(repo, 'C12', { alive: () => alive }); alive = false; go();
  assert.equal(await first, null);
  assert.deepEqual(repo.asked, ['names'], 'and it asks nothing more');
});
