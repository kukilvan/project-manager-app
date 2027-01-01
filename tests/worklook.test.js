// Checks the look of works (idea 035, ADR 0033): sections of a type with their works, the order with and without places, «▲» and «▼» (one write, two people at once,
// equal places, works of another project), a section of another type or taken away, what the forms write, and «Несколько работ» in the same order.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildContext, batchGroups, batchEntries, workParts, worksInOrder, sectionsOf, sectionOf, sectionByName, moveWork, moveSection, sectionPatch, newSection, REMOVED_SECTION } from '../src/domain/index.js';

const X = 'Доп. работа';
const work = (id, name, workType = X) => ({ id, name, workType });
const WORKS = [work('v', 'Вынос'), work('a', 'Анкер'), work('g', 'Гофра'), work('b', 'Бурение'), work('t', 'Ожидание', 'Время')];
const sec = (id, name, order, workType = X) => ({ id, section: true, workType, name, order });
const mapOf = (...recs) => new Map(recs.map((x) => [x.id, x]));
// what the pool holds after a write
const after = (looks, ops) => { const m = new Map(looks); ops.forEach(({ id, data }) => m.set(id, { ...(m.get(id) || {}), ...data, id })); return m; };
const shown = (looks, works = WORKS, opts) => workParts(works, looks, X, opts).map((p) => [p.section?.name ?? null, p.works.map((w) => w.id).join('')]);
const row = (looks, works = WORKS) => worksInOrder(works, looks, X).map((w) => w.id).join('');

test('without the list: the works of the type by name, in one part', () => {
  for (const looks of [undefined, null, new Map(), []]) assert.deepEqual(shown(looks), [[null, 'abvg']]);
  assert.deepEqual(workParts([], undefined, X), []);
});

test('sections in their order, then the works without one; placed works first, the others by name', () => {
  const looks = mapOf(sec('s1', 'Установки', 2), sec('s2', 'Кидуах', 1), sec('s3', 'Пустой', 3), sec('o', 'Чужой', 1, 'Время'),
    { id: 'g', sectionId: 's1', order: 1 }, { id: 'a', sectionId: 's1', order: null }, { id: 'b', sectionId: 's2' });
  assert.deepEqual(shown(looks), [['Кидуах', 'b'], ['Установки', 'ga'], [null, 'v']]);
  assert.deepEqual(shown(looks, WORKS, { empty: true }), [['Кидуах', 'b'], ['Установки', 'ga'], ['Пустой', ''], [null, 'v']]);
  assert.deepEqual(shown(looks, WORKS.filter((w) => w.id === 'a')), [['Установки', 'a']], 'a section without a suitable work is not shown');
  assert.equal(workParts(WORKS, looks, 'Время').length, 1, 'the sections of another type are its own');
});

test('every work is somewhere: a section of another type, a removed, deleted or unknown one is no section', () => {
  const s = sec('s1', 'Установки', 1); const own = { id: 'g', sectionId: 's1', order: 1 };
  assert.equal(sectionOf(WORKS[2], mapOf(s, own)).id, 's1');
  for (const looks of [mapOf({ ...s, ...REMOVED_SECTION }, own), mapOf({ ...s, deleted: true }, own), mapOf({ ...s, workType: 'Установка' }, own), mapOf(own)]) {
    assert.equal(sectionOf(WORKS[2], looks), null);
    assert.deepEqual(shown(looks), [[null, 'abvg']], 'its place went with the section');
  }
});

test('«▲» and «▼»: from the order by name to one\'s own; the edge writes nothing', () => {
  let looks = new Map();
  looks = after(looks, moveWork(WORKS, looks, 'g', -1)); assert.equal(row(looks), 'abgv');
  looks = after(looks, moveWork(WORKS, looks, 'g', -1)); assert.equal(row(looks), 'agbv');
  looks = after(looks, moveWork(WORKS, looks, 'g', -1)); assert.equal(row(looks), 'gabv');
  assert.deepEqual(moveWork(WORKS, looks, 'g', -1), []); assert.deepEqual(moveWork(WORKS, looks, 'v', 1), []); assert.deepEqual(moveWork(WORKS, looks, 'none', 1), []);
  looks = after(looks, moveWork(WORKS, looks, 'g', 1)); assert.equal(row(looks), 'agbv');
  looks = after(looks, moveWork(WORKS, looks, 'b', 1)); assert.equal(row(looks), 'agvb');
});

test('any row of moves does what the arrows say', () => {
  let looks = new Map(); let want = ['a', 'b', 'v', 'g']; let seed = 7;
  for (let n = 0; n < 400; n++) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const i = seed % 4; const step = (seed >> 8) % 2 ? 1 : -1; const id = want[i];
    if (want[i + step]) { want = [...want]; [want[i], want[i + step]] = [want[i + step], want[i]]; }
    looks = after(looks, moveWork(WORKS, looks, id, step));
    assert.equal(row(looks), want.join(''), `move ${n}`);
  }
  // the same gap over and over: no number is left between two neighbors, the part is numbered anew
  for (let n = 0; n < 200; n++) { const [, second, third] = worksInOrder(WORKS, looks, X); const ops = moveWork(WORKS, looks, third.id, -1); looks = after(looks, ops); assert.equal(worksInOrder(WORKS, looks, X)[1].id, third.id); assert.equal(worksInOrder(WORKS, looks, X)[2].id, second.id); }
});

test('two people move different works at once: one write each, both moves stay', () => {
  const looks = mapOf(...['a', 'b', 'v', 'g'].map((id, i) => ({ id, order: i + 1 })));
  const one = moveWork(WORKS, looks, 'b', -1); const two = moveWork(WORKS, looks, 'g', -1);
  assert.deepEqual([one.map((o) => o.id), two.map((o) => o.id)], [['b'], ['g']]);
  assert.equal(row(after(after(looks, one), two)), 'bagv');
});

test('equal places (two phones at once) still move', () => {
  const looks = mapOf({ id: 'a', order: 1 }, { id: 'b', order: 1 }, { id: 'v', order: 1 }, { id: 'g', order: 1 });
  assert.equal(row(looks), 'abvg');
  assert.equal(row(after(looks, moveWork(WORKS, looks, 'v', -1))), 'avbg');
});

test('works that only another project has keep their places', () => {
  const looks = mapOf(...['a', 'b', 'v', 'g'].map((id, i) => ({ id, order: i + 1 })));
  const here = WORKS.filter((w) => w.id !== 'b');
  const next = after(looks, moveWork(here, looks, 'g', -1));
  assert.equal(row(next, here), 'agv'); assert.equal(next.get('b').order, 2);
  assert.equal(row(next).replace('b', ''), 'agv', 'the other project has the same order');
});

test('a work moves inside its section only; the place of a former section is replaced with the section', () => {
  const looks = mapOf(sec('s1', 'Установки', 1), { id: 'a', sectionId: 's1' }, { id: 'g', sectionId: 's1' }, { id: 'v', sectionId: 'gone', order: 1 });
  assert.deepEqual(moveWork(WORKS, looks, 'a', -1), []); assert.deepEqual(moveWork(WORKS, looks, 'g', 1), []);
  assert.deepEqual(shown(looks), [['Установки', 'ag'], [null, 'bv']]);
  const next = after(looks, moveWork(WORKS, looks, 'v', -1));
  assert.deepEqual(shown(next), [['Установки', 'ag'], [null, 'vb']]); assert.equal(next.get('v').sectionId, '');
});

test('sections: a new one last, a move, the twin of a name', () => {
  let looks = new Map();
  ['Установки', 'Кидуах', 'Разное'].forEach((name, i) => { looks = after(looks, [{ id: `s${i}`, data: newSection(looks, X, ` ${name} `) }]); });
  const names = () => sectionsOf(looks, X).map((s) => s.name);
  assert.deepEqual(names(), ['Установки', 'Кидуах', 'Разное']);
  looks = after(looks, moveSection(looks, 's2', -1)); assert.deepEqual(names(), ['Установки', 'Разное', 'Кидуах']);
  assert.deepEqual(moveSection(looks, 's0', -1), []);
  assert.equal(sectionByName(looks, X, 'установки ').id, 's0'); assert.equal(sectionByName(looks, X, 'Установки', 's0'), null); assert.equal(sectionByName(looks, 'Время', 'Установки'), null);
});

test('«Раздел» of the form: written only when changed; the work goes to the end of its new part', () => {
  const looks = mapOf(sec('s1', 'Установки', 1), sec('s2', 'Кидуах', 2), { id: 'a', sectionId: 's1', order: 1 }, { id: 'g', sectionId: 's2', order: 1 });
  const a = WORKS[1];
  assert.equal(sectionPatch(a, looks, 's1'), null); assert.equal(sectionPatch(WORKS[0], looks, ''), null); assert.equal(sectionPatch(WORKS[0], looks, undefined), null);
  assert.deepEqual(sectionPatch(a, looks, ''), { sectionId: '', order: null });
  assert.deepEqual(shown(after(looks, [{ id: 'a', data: sectionPatch(a, looks, 's2') }])), [['Кидуах', 'ga'], [null, 'bv']]);
  assert.equal(sectionPatch({ ...a, workType: 'Установка' }, looks, ''), null, 'the type was changed: without a section already');
});

test('«Несколько работ»: the same order and sections, and the entries follow them', () => {
  const works = WORKS.slice(0, 4).map((w) => ({ ...w, forTypes: ['Камера'] }));
  const ctx = buildContext({ points: [{ id: 'p', label: 'C1', typeId: 'Камера' }], types: [{ id: 'Камера' }], catalog: works, shared: { workLooks: [sec('s1', 'Установки', 1), { id: 'g', sectionId: 's1' }, { id: 'v', order: 1 }] } });
  const [group] = batchGroups([...ctx.points.values()], ctx);
  assert.deepEqual(group.parts.map((p) => [p.section?.name ?? null, p.works.map((x) => x.work.id).join('')]), [['Установки', 'g'], [null, 'vab']]);
  assert.equal(group.works.map((x) => x.work.id).join(''), 'gvab');
  assert.equal(batchEntries([...ctx.points.values()], ctx, ['a', 'g', 'v']).map((x) => x.work.id).join(''), 'gva');
});
