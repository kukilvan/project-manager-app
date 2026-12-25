// Checks the point search (src/domain/pointsearch.js, spec 11 § 3, § 4.2): names of every shape, levels, doubles, ranges, lists, noise, racks, ports, words, similar names, the answer on a list, the answer on the plan and its steps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPointIndex, searchPoints, pointFields, nameKey, splitRack, rangeNames, joinLines, readNames, listAnswer, planAnswer, stepPoint } from '../src/domain/pointsearch.js';
import { CATALOG, POINT_TYPES, CABLES, DEVICES, UNITS, EXAMPLE_PROBLEMS, composedTypes, buildContext, standardDoorCfgs } from '../src/domain/index.js';

const pt = (label, cabinet = '', o = {}) => ({ id: `${cabinet}|${label}`, label, cabinet, typeId: '', ...o });
const build = (points, fieldsOf = (p) => p.words || []) => buildPointIndex(points, { fieldsOf });
const find = (ix, text) => { const r = searchPoints(ix, text); return { ...r, points: r.points.map((p) => p.label) }; };
const labels = (ix, text) => find(ix, text).points;

const SITE = [
  pt('FC/C-08', 'FC'), pt('FC/C-09', 'FC'), pt('FC/C-10', 'FC'), pt('FC/C-12', 'FC'), pt('FC/C-15', 'FC'), pt('FC/C-19', 'FC'),
  pt('FC/B05-06', 'FC'), pt('FC/B07-09', 'FC'), pt('FC/D-19.1', 'FC'),
  pt('FA/B05-06', 'FA'), pt('FA/B06', 'FA'), pt('FA/C-12', 'FA'),
  pt('1A/01-02', '1A'), pt('1A-1.2', '1A'), pt('1A-C154', '1A'),
  pt('05-06', 'FB'), pt('TV-140', 'FB'), pt('INT DOOR', 'FB'), pt('AA/12.In-07', 'AA'), pt('K01-09', 'FD'),
];
const site = build(SITE);

test('names: the key ignores case, layout, separators and leading zeros, and keeps numbers apart', () => {
  ['FC/B05-06', 'fc b 5 6', 'FCB05-06', 'fc_b.05.06', 'FС/В05-06' /* the letters «С» and «В» are Russian */].forEach((s) => assert.equal(nameKey(s), 'fcb5-6', s));
  assert.notEqual(nameKey('B56'), nameKey('B5-6'));
  assert.equal(nameKey('C-000'), 'c0');
  assert.equal(nameKey(' /-. '), '');
});

test('names: the rack in a label, the singles of a range', () => {
  assert.equal(splitRack('FC/B05', 'FC'), 'B05'); assert.equal(splitRack('1A-C154', '1A'), 'C154');
  assert.equal(splitRack('GA1/C-9'), 'C-9', 'before «/» without a rack of the point');
  assert.equal(splitRack('FCA-1', 'FC'), null); assert.equal(splitRack('05-06', 'FB'), null); assert.equal(splitRack('FC/', 'FC'), null);
  assert.deepEqual(rangeNames('FC/B05-06', 'FC'), ['FC/B5', 'FC/B6']);
  assert.deepEqual(rangeNames('B07-09'), ['B7', 'B8', 'B9']);
  assert.equal(rangeNames('B01-08').length, 8);
  assert.deepEqual(rangeNames('B01-09'), [], 'a range of nine is not a multiple point');
  assert.deepEqual(rangeNames('B06-05'), []); assert.deepEqual(rangeNames('1A-1.2', '1A'), []);
  assert.deepEqual(rangeNames('GA1-5', 'GA1'), [], 'the rack is no part of the range');
});

test('names of the past are found but hide no living double; a text cut into names and words', () => {
  const ix = buildPointIndex([pt('FC/B05-06', 'FC'), { ...pt('FC/B06', 'FC'), past: true }, pt('FC/C-12', 'FC')], { isPast: (p) => !!p.past });
  ['B06', 'FC/B06'].forEach((t) => assert.deepEqual(labels(ix, t).sort(), ['FC/B05-06', 'FC/B06'], t));
  const names = (t) => readNames(ix, t).map((r) => [r.points && r.points.map((p) => p.label), r.words, r.missed]);
  assert.deepEqual(names('C12 хивут и свет'), [[['FC/C-12'], ['хивут', 'свет'], []]]);
  assert.deepEqual(names('хивут, C12 C99'), [[null, ['хивут'], []], [['FC/C-12'], [], ['C99']]]);
  assert.deepEqual(names('C1'), [[null, ['C1'], []]], 'similar names are not names');
});

test('level 1: a label with its rack, typed exactly, finds only that point; otherwise equal numbers find both', () => {
  assert.deepEqual(labels(site, '1A/01-02'), ['1A/01-02']);
  assert.deepEqual(labels(site, '1a-1.2'), ['1A-1.2']);
  assert.deepEqual(labels(site, '1A 1 2').sort(), ['1A-1.2', '1A/01-02']);
});

test('level 2: a whole name with and without its rack, in any spelling', () => {
  ['FC/C-08', 'fc c8', 'FCC08', 'fc.c.8'].forEach((q) => assert.deepEqual(labels(site, q), ['FC/C-08'], q));
  assert.deepEqual(labels(site, 'C 8'), ['FC/C-08']); assert.deepEqual(labels(site, 'с08'), ['FC/C-08'], 'Cyrillic «с»');
  assert.deepEqual(labels(site, 'C12'), ['FA/C-12', 'FC/C-12'], 'the same name in two racks');
  assert.deepEqual(labels(site, 'FB/05-06'), ['05-06'], 'a label without its rack answers to it too');
  assert.deepEqual(labels(site, 'int door'), ['INT DOOR']); assert.deepEqual(labels(site, 'intdoor'), ['INT DOOR']);
  assert.deepEqual(labels(site, '(C15).'), ['FC/C-15'], 'signs around are cut off');
});

test('doubles: both numbers find the point; an own name wins inside its rack only (D4)', () => {
  assert.deepEqual(labels(site, 'B05'), ['FA/B05-06', 'FC/B05-06']);
  assert.deepEqual(labels(site, 'B06'), ['FA/B06', 'FC/B05-06'], 'FA has its own B06');
  assert.deepEqual(labels(site, 'FA/B6'), ['FA/B06']);
  assert.deepEqual(labels(site, 'B08'), ['FC/B07-09'], 'the middle of a triple');
  assert.deepEqual(labels(site, 'K05'), [], 'nine numbers are not a multiple point'); assert.deepEqual(labels(site, 'K1-9'), ['K01-09']);
});

test('level 3: ranges — by a hyphen, a dash, with spaces, with letters on both sides', () => {
  const want = ['FC/C-08', 'FC/C-09', 'FC/C-10'];
  ['C8-10', 'C08–C10', 'C8 - 10', 'C8 - C10', 'C08 — C10', 'FC/C8-FC/C10', 'FC/C08-C10', 'C8-FC/C10'].forEach((q) => assert.deepEqual(labels(site, q), want, q));
  assert.deepEqual(find(site, 'C10-14').missed, [], 'a range is missed only when none of its numbers is found');
  assert.deepEqual(labels(site, 'C8-D10'), []); assert.deepEqual(find(site, 'C16-18, C12').missed, ['C16-18']);
  assert.deepEqual(labels(site, '1A-C150-1A-C160'), ['1A-C154']);
  assert.deepEqual(labels(site, 'C12 - 2 шт'), ['FA/C-12', 'FC/C-12'], 'numbers that do not grow are no range');
});

test('levels 4 and 5: the end of a name, then of the numbers of a range', () => {
  assert.deepEqual(labels(site, '19.1'), ['FC/D-19.1']);
  assert.deepEqual(labels(site, '12'), ['FA/C-12', 'FC/C-12']);
  assert.deepEqual(labels(site, 'In7'), ['AA/12.In-07']);
  assert.deepEqual(labels(site, '9'), ['FC/B07-09', 'FC/C-09', 'K01-09'], 'not C-19: a number is whole');
  assert.deepEqual(labels(site, '14-15'), ['FC/C-15']);
  const two = build([pt('11-12', 'FB'), pt('C-12', 'FC')]);
  assert.deepEqual(labels(two, 'FB 12'), ['11-12']); assert.deepEqual(labels(two, '12'), ['11-12'], 'spec 11 § 8: C-12 is found by «C12»');
});

test('similar names only when nothing else in the whole text was found', () => {
  const r = find(site, 'C1');
  assert.equal(r.similar, true); assert.deepEqual(r.points, ['1A-C154', 'FA/C-12', 'FC/C-10', 'FC/C-12', 'FC/C-15', 'FC/C-19']); assert.deepEqual(r.missed, []);
  assert.deepEqual(find(site, 'FC C1').points, ['FC/C-10', 'FC/C-12', 'FC/C-15', 'FC/C-19'], 'inside the named rack');
  const mixed = find(site, 'C1, C08'); assert.equal(mixed.similar, false); assert.deepEqual(mixed.points, ['FC/C-08']); assert.deepEqual(mixed.missed, ['C1']);
  assert.deepEqual(find(site, 'C0').points, ['FC/C-08', 'FC/C-09'], 'typing goes on: the zeros of the names count too');
  assert.deepEqual(find(site, 'C1, Q77').missed, ['Q77']);
});

test('lists: commas, semicolons, lines, spaces; missed pieces in the order typed, each once', () => {
  ['C12, C15', 'C12;C15', 'C12\nC15', 'C12 C15', ' C12 ,, C15 , '].forEach((q) => assert.deepEqual(labels(site, q), ['FA/C-12', 'FC/C-12', 'FC/C-15'], q));
  const r = find(site, 'Z9, C15, Z8, Z9'); assert.deepEqual(r.points, ['FC/C-15']); assert.deepEqual(r.missed, ['Z9', 'Z8']);
  assert.equal(joinLines('C12\r\nC15,\n\n C19 \tC20'), 'C12, C15, C19, C20'); assert.equal(joinLines('C12'), 'C12');
  const many = Array.from({ length: 250 }, (_, i) => `Z${i}`).join('\n');
  const long = find(site, `C15\n${many}`); assert.deepEqual(long.points, ['FC/C-15']); assert.equal(long.missed.length, 250, 'what is over 200 parts is reported, not dropped silently');
});

const WORDS = [
  pt('FA/C-01', 'FA', { words: ['Камера', 'этаж 1', 'cat7'], note: '' }),
  pt('FA/C-02', 'FA', { words: ['Камера', 'этаж 2', 'cat7', 'Потолок не просверлен на входе'] }),
  pt('FB/C-03', 'FB', { words: ['Камера', 'этаж 21', 'cat7', 'Ёлка', 'כבל פגום'] }),
  pt('FB/B-04', 'FB', { words: ['Бакар', 'этаж 2', '6005'], planName: 'AP-77' }),
  pt('FC/D-05', 'FC', { words: ['Дверь', '6005', 'звонок завтрак'] }),
];
const words = build(WORDS);

test('words: every field, case, «ё», Hebrew, several words narrow, a rack narrows', () => {
  assert.deepEqual(labels(words, 'камера'), ['FA/C-01', 'FA/C-02', 'FB/C-03']);
  assert.deepEqual(labels(words, 'камера FA просверлен'), ['FA/C-02']);
  assert.deepEqual(labels(words, 'елка'), ['FB/C-03']); assert.deepEqual(labels(words, 'פגום'), ['FB/C-03']);
  assert.deepEqual(labels(words, '6005'), ['FB/B-04', 'FC/D-05']); assert.deepEqual(labels(words, 'cat7 fb'), ['FB/C-03']);
  assert.deepEqual(find(words, 'камера бакар'), { points: [], similar: false, missed: ['камера бакар'], empty: false });
  assert.deepEqual(find(words, 'камера робот').missed, ['робот'], 'words only: an unknown one finds nothing');
  assert.deepEqual(labels(words, 'FA FB').length, 4, 'two racks add up');
});

test('words: letters are folded to Latin in names only — «AP» does not find «Бакар»', () => {
  const ix = build([pt('B-1', 'FA', { words: ['Бакар'] }), pt('AP-3', 'FA', { words: ['Вайфай'] })]);
  assert.deepEqual(labels(ix, 'AP'), ['AP-3']); assert.deepEqual(labels(ix, 'ар'), ['AP-3', 'B-1'], 'typed in Russian it is a part of the Russian word too');
});

test('words: a phrase with a number stands as it is: «этаж 2» is not «этаж 21»', () => {
  assert.deepEqual(labels(words, 'этаж 2'), ['FA/C-02', 'FB/B-04']); assert.deepEqual(labels(words, 'Этаж  21'), ['FB/C-03']);
});

test('names on the plan: by the name and by a word', () => {
  assert.deepEqual(labels(words, 'AP77'), ['FB/B-04']); assert.deepEqual(labels(words, 'ap'), ['FB/B-04']);
});

test('noise: a message with names in it', () => {
  const r = find(site, 'Привет, проверь C08 и C15 завтра'); assert.deepEqual(r.points, ['FC/C-08', 'FC/C-15']); assert.deepEqual(r.missed, ['Привет', 'проверь', 'завтра']);
  // «на» stands in a note but does not drop named points; a word that fits none of them is reported
  assert.deepEqual(labels(words, 'C01 и D05 на'), ['FA/C-01', 'FC/D-05']);
  assert.deepEqual(find(words, 'C01 на бакар'), { points: ['FA/C-01'], similar: false, missed: ['бакар'], empty: false });
  assert.deepEqual(labels(words, 'C01 C03 камера'), ['FA/C-01', 'FB/C-03']);
  // a bare number among talk is no name; alone, in a list and beside a rack it is
  const t = find(site, 'C15 завтра в 12, до 10, 08'); assert.deepEqual(t.points, ['FC/B07-09', 'FC/C-08', 'FC/C-15']); assert.deepEqual(t.missed, ['завтра', '12', '10']);
  assert.deepEqual(labels(site, 'FA 12, C15'), ['FA/C-12', 'FC/C-15']); assert.deepEqual(labels(site, 'завтра в 15'), ['FC/C-15']);
  assert.deepEqual(find(words, 'FA C03').missed, ['C03'], 'the name is not in the named rack');
});

test('racks: a rack before a name, a rack that looks like a name', () => {
  assert.deepEqual(labels(site, 'fa'), ['FA/B05-06', 'FA/B06', 'FA/C-12']); assert.equal(labels(site, '1A').length, 3);
  assert.deepEqual(labels(site, 'FA, C15'), ['FA/B05-06', 'FA/B06', 'FA/C-12', 'FC/C-15']);
  assert.deepEqual(labels(build([pt('TV', 'FA'), pt('C-1', 'TV')]), 'tv'), ['C-1'], 'a rack first, then a name');
  assert.deepEqual(labels(build([pt('TV', 'FA'), pt('TV-2', 'FB')]), 'tv'), ['TV'], 'a name first, then a word');
});

test('ports: with «U» as a part, without it after the names, several, with a rack', () => {
  const ix = build([pt('C-1', 'FA', { panel: [{ u: 38, p: 5 }] }), pt('C-2', 'FB', { panel: [{ u: 38, p: 5 }, { u: 38, p: 6 }] }), pt('X38-05', 'FC')]);
  assert.deepEqual(labels(ix, 'U38-05'), ['C-1', 'C-2']); assert.deepEqual(labels(ix, 'u38-5, U38-06'), ['C-1', 'C-2']);
  assert.deepEqual(labels(ix, 'FB U38-05'), ['C-2']); assert.deepEqual(labels(ix, '38-06'), ['C-2']);
  assert.deepEqual(labels(ix, '38-05'), ['X38-05'], 'a name before a port');
});

test('ports: «U38» is the whole panel, unless a point or a rack has this name', () => {
  const ports = [pt('C-1', 'FA', { panel: [{ u: 38, p: 5 }] }), pt('C-2', 'FB', { panel: [{ u: 38, p: 6 }] }), pt('C-3', 'FB', { panel: [{ u: 3, p: 8 }] })]; const ix = build(ports);
  ['U38', 'u38', 'U38-', 'U 38'].forEach((q) => assert.deepEqual(labels(ix, q), ['C-1', 'C-2'], q));
  assert.deepEqual(labels(ix, 'FB U38'), ['C-2']); assert.deepEqual(labels(ix, 'U38, C3'), ['C-1', 'C-2', 'C-3']); assert.deepEqual(labels(ix, 'U40'), []);
  assert.deepEqual(labels(build([...ports, pt('U38', 'FC')]), 'U38'), ['U38'], 'a name before a panel');
});

test('empty: nothing to look for', () => {
  ['', '  ', ',; ,', '-', 'к', 'к ,'].forEach((q) => assert.deepEqual(searchPoints(site, q), { points: [], similar: false, missed: [], empty: true }, JSON.stringify(q)));
  assert.equal(searchPoints(site, 'робот').empty, false);
});

test('pointFields: type in two languages, floor, door configuration, cables, note, open problems in Russian and Hebrew', () => {
  const door = standardDoorCfgs({ devices: new Map(DEVICES.map((d) => [d.id, d])) })[0];
  const mark = { markedAt: 1, solvedAt: null, deleted: false };
  const ctx = buildContext({ projects: [{ id: 'P' }], journal: [], configs: [{ ...door, deleted: false }],
    points: [{ id: 'a', projectId: 'P', label: 'FA/C-1', cabinet: 'FA', typeId: 'Камера', floor: 3, note: 'Лестница' }, { id: 'b', projectId: 'P', label: 'FA/D-1', cabinet: 'FA', typeId: 'Дверь', configId: door.id }],
    problemMarks: [{ id: 'm1', pointId: 'a', problemId: 'pr_cable', descId: 'd_damaged', text: null, ...mark }, { id: 'm2', pointId: 'b', problemId: 'pr_lock', descId: null, text: 'חסר מפתח', ...mark },
      { id: 'm3', pointId: 'b', problemId: 'pr_access', descId: null, text: null, ...mark, solvedAt: 5 }],
    catalog: CATALOG, types: composedTypes(POINT_TYPES), cables: CABLES, devices: DEVICES, units: UNITS, cabinetSettings: [], shared: { problems: EXAMPLE_PROBLEMS } });
  const ix = buildPointIndex(ctx.points.values(), { fieldsOf: pointFields(ctx, (s) => ({ 'Камера': 'Camera', 'этаж 3': 'floor 3' }[s] || s)) });
  ['камера', 'camera', 'этаж 3', 'floor 3', 'cat7', 'лестница', 'повреждён', 'כבל', 'פגום'].forEach((q) => assert.deepEqual(labels(ix, q), ['FA/C-1'], q));
  ['дверь', 'замок', 'מפתח', '6005', door.name.split(/\s+/).find((w) => w.length > 3)].forEach((q) => assert.deepEqual(labels(ix, q), ['FA/D-1'], q));
  assert.deepEqual(labels(ix, 'доступ'), [], 'a solved problem is not looked at');
});

test('every shape of names: each point is found by its own name, a double by both numbers', () => {
  const shapes = ['9A-99.9', '9A/99-99', 'AA/99.Aa-99', '99-99', 'AA/A-99', 'AA/A99', 'AA/A-99-99', 'AA/A99-99', 'A-99', 'A99', 'AA99', 'AA-999', '9A-A999', '9A-99-99', 'AA9/A-9', 'A-99.9', 'AA/A-99.9', '99.Aa-9', 'AAA/AA-99', 'AA 99'];
  const points = []; let seed = 7; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  shapes.forEach((shape, k) => { for (let i = 0; i < 12; i++) {
    let first = null;   // the second number of a double is the next one
    const label = shape.replace(/9+(?=-9+$)|A|a|9+/g, (m, at) => {
      if (m === 'A') return 'ABCDEFGHKLMNPRSTVWXZ'[rnd(20)]; if (m === 'a') return 'nmdk'[rnd(4)];
      if (/^9+-9+$/.test(shape.slice(at))) { first = 1 + rnd(10 ** m.length - 2); return String(first).padStart(m.length, '0'); }
      if (first !== null) return String(first + 1).padStart(m.length, '0');
      return String(1 + rnd(10 ** m.length - 1)).padStart(m.length, '0');
    });
    const cab = /^(\w+)\//.exec(label)?.[1] || (/^9A-/.test(shape) ? label.slice(0, 2) : ['FA', 'FB', ''][i % 3]);
    if (!points.some((p) => p.label === label)) points.push(pt(label, cab, { id: `${k}|${i}` }));
  } });
  const ix = build(points);
  points.forEach((p) => {
    [p.label, p.label.toLowerCase(), p.label.replace(/[-/. ]/g, ' ')].forEach((q) => assert.ok(labels(ix, q).includes(p.label), `${p.label} by «${q}»`));
    if (splitRack(p.label, p.cabinet) !== null) assert.deepEqual(labels(ix, p.label), [p.label], `${p.label} alone`);
    rangeNames(p.label, p.cabinet).forEach((s) => assert.ok(labels(ix, s).includes(p.label) || points.some((x) => (x.cabinet || '') === (p.cabinet || '') && nameKey(x.label) === nameKey(s)), `${p.label} by «${s}»`));
  });
});

test('speed: several hundred points, a long message', () => {
  const pts = Array.from({ length: 720 }, (_, i) => pt(`F${'ABCD'[i % 4]}/C-${String(i).padStart(3, '0')}`, `F${'ABCD'[i % 4]}`, { words: ['Камера', `этаж ${i % 5}`, 'cat7', 'заметка о точке'] }));
  const ix = build(pts); searchPoints(ix, 'C15');
  const t = performance.now(); for (let i = 0; i < 50; i++) searchPoints(ix, 'C12, C15 камера, C20-25, привет');
  const ms = (performance.now() - t) / 50; assert.ok(ms < 20, `one search ${ms.toFixed(2)} ms`);
});

test('the answer on a list: shown, hidden by its filters, not in the list; the order of the search is kept', () => {
  const list = ['a', 'b', 'c', 'd'].map((id) => ({ id })); const ids = (r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.map((p) => p.id).join('')]));
  assert.deepEqual(ids(listAnswer(list, { inList: (p) => p.id !== 'b', pass: (p) => p.id !== 'c' })), { shown: 'ad', hidden: 'c', outside: 'b' });
  assert.deepEqual(ids(listAnswer(list, { inList: (p) => p.id !== 'b', pass: () => false })), { shown: '', hidden: 'acd', outside: 'b' }, 'a point the list never holds is not hidden by a filter');
  assert.deepEqual(ids(listAnswer(list)), { shown: 'abcd', hidden: '', outside: '' });
});

test('the answer on the plan: here, other drawings in the order of the list, without a place, hidden by filters', () => {
  const p = (id, d) => ({ id, d }); const list = [p('a', 'D1'), p('b', 'D3'), p('c', 'D1'), p('d', null), p('e', 'D2'), p('f', 'gone')];
  const r = planAnswer(list, { drawings: ['D1', 'D2', 'D3'], current: 'D1', drawingIdOf: (x) => x.d, shown: (x) => x.id !== 'c' });
  assert.deepEqual(r.here.map((x) => x.id), ['a', 'c']); assert.equal(r.hidden, 1);
  assert.deepEqual(r.others.map((x) => [x.id, x.points.map((y) => y.id)]), [['D2', ['e']], ['D3', ['b']]]);
  assert.deepEqual(r.nowhere.map((x) => x.id), ['d', 'f']);
});

test('steps: the first «›» is the first point, the first «‹» the last, round and round; the step is kept by the point', () => {
  const l = ['a', 'b', 'c'].map((id) => ({ id }));
  assert.deepEqual(stepPoint(l, null, 1), { id: 'a', at: 0 }); assert.deepEqual(stepPoint(l, null, -1), { id: 'c', at: 2 });
  assert.deepEqual(stepPoint(l, { id: 'c', at: 2 }, 1), { id: 'a', at: 0 }); assert.deepEqual(stepPoint(l, { id: 'a', at: 0 }, -1), { id: 'c', at: 2 });
  assert.deepEqual(stepPoint(l, { id: 'c', at: 0 }, -1), { id: 'b', at: 1 }, 'by the point, not by the old number');
  assert.deepEqual(stepPoint(l, { id: 'gone', at: 1 }, 1), { id: 'b', at: 1 }); assert.deepEqual(stepPoint(l, { id: 'gone', at: 1 }, -1), { id: 'a', at: 0 });
  assert.deepEqual(stepPoint(l, { id: 'gone', at: 3 }, 1), { id: 'a', at: 0 }); assert.equal(stepPoint([], null, 1), null);
});
