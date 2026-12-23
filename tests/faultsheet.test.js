// Checks cable faults and failed checks in the management sheet (spec 10 § 8; src/domain/report.js): their lines in the «Проблема» column after the problems,
// «не работает» in «Результат проверки» for any faulty point, the row color and the status that stay as they were, and the hash.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildContext, buildReport, defaultTables, composedTypes, POINT_TYPES, CATALOG, CABLES, DEVICES, UNITS, EXAMPLE_PROBLEMS, PROBLEM_COLOR } from '../src/domain/index.js';

const NOW = new Date('2026-12-23T00:00:00Z');
const BAD = 'Не работает'; const OK = 'Работает';
const AIM = { id: 'AIM', name: 'Кивун камер', nameHe: 'כיוון מצלמות', workType: 'Проверка', unit: 'шт', forTypes: ['Камера'], active: true };
const project = { id: 'P', name: 'P', nameHe: 'פ' };
const points = [
  { id: 'q', projectId: 'P', label: 'FA/B17-18', typeId: 'Бакар', cabinet: 'FA' },
  { id: 'b', projectId: 'P', label: 'FA/B19-20', typeId: 'Бакар', cabinet: 'FA' },
  { id: 'w', projectId: 'P', label: 'FA/B21-22', typeId: 'Бакар', cabinet: 'FA' },
  { id: 'c', projectId: 'P', label: 'FA/C-01', typeId: 'Камера', cabinet: 'FA' },
];
const FAULTS = [
  { id: 'f2', pointId: 'b', i: 1, name: 'FA/B20', side: 'rack', cut: [], pin: null, shorts: [{ w: [1, 6] }], markedAt: 1 }, // recorded first, listed second
  { id: 'f1', pointId: 'b', i: 0, name: 'old name', side: 'field', cut: [3], pin: null, shorts: [], note: 'обрыв на 27 м', markedAt: 2 },
  { id: 'f3', pointId: 'b', i: 2, name: 'FA/B99', side: 'rack', cut: [], pin: null, shorts: [], markedAt: 3 },           // the point has no such cable
  { id: 'f4', pointId: 'b', i: 0, name: 'FA/B19', side: 'rack', cut: [5], pin: null, shorts: [], markedAt: 4, solvedAt: 5 }, // solved: hidden
];
// rec: [entry id, point, work, result, cables]
function build({ recs = [], faults = [], marks = [], table = {} } = {}) {
  const entries = recs.map(([id, pointId, workId, result, idx]) => ({ id, dayId: 'd', workId, workType: 'Проверка', result, pointIds: [pointId], createdAt: 1,
    ...(idx ? { portIdx: [{ id: pointId, i: idx }], portQty: [{ id: pointId, v: idx.length }] } : {}) }));
  const ctx = buildContext({
    projects: [project], points, days: [{ id: 'd', date: '2026-12-22' }], entries, catalog: [...CATALOG, AIM], types: composedTypes(POINT_TYPES), cables: CABLES, units: UNITS, configs: [],
    devices: DEVICES.map((d) => (d.id === 'DV_CAM' ? { ...d, workIds: [...d.workIds, 'AIM'] } : d)),
    journal: entries.map((e) => ({ id: `${e.id}_${e.pointIds[0]}`, entryId: e.id, pointId: e.pointIds[0] })), cableFaults: faults, problemMarks: marks, shared: { problems: EXAMPLE_PROBLEMS },
  });
  const rep = buildReport(project, ctx, { ...defaultTables()[1], columns: ['label', 'problem', 'checkResult', 'status'], sections: false, ...table }, { now: NOW });
  const sh = rep.sheets[0];
  const at = (label) => sh.rows.findIndex((r, i) => i > sh.headerRow && r[0] === label);
  return { rep, sh, row: (label) => sh.rows[at(label)], color: (label) => sh.rowColors[at(label) - sh.headerRow - 1] };
}
const RECS = [['e1', 'w', 'CHK_FLUKE', BAD], ['e2', 'c', 'AIM', BAD], ['e3', 'c', 'CHK_FLUKE', OK]];

test('problem column: the open faults in cable order, a cable the point no longer has last; solved faults and notes are not sent', () => {
  const { row } = build({ faults: FAULTS });
  assert.equal(row('FA/B19-20')[1], 'Кабель FA/B19: ошибка на шетахе — порезан 3\nКабель FA/B20: ошибка в шкафу — кецер 1-6\nКабель FA/B99: ошибка в шкафу');
});

test('problem column: failed checks without details — the whole point, one cable of it, another check', () => {
  const { row } = build({ recs: RECS });
  assert.equal(row('FA/B21-22')[1], 'Кабель FA/B21-22: не работает');
  assert.equal(row('FA/C-01')[1], 'Кивун камер: не работает');
  assert.equal(build({ recs: [['e', 'w', 'CHK_FLUKE', BAD, [1]]] }).row('FA/B21-22')[1], 'Кабель FA/B22: не работает');
  // one cable of a failed whole-point record passed later: only the other one is left
  assert.equal(build({ recs: [['e1', 'w', 'CHK_FLUKE', BAD], ['e2', 'w', 'CHK_FLUKE', OK, [0]]] }).row('FA/B21-22')[1], 'Кабель FA/B22: не работает');
});

test('problem column: problems first, then faults, then failed checks; the Hebrew sheet has no Russian', () => {
  const marks = [{ id: 'm', pointId: 'b', problemId: 'pr_cable', descId: 'd_damaged', markedAt: 9 }];
  const faults = [FAULTS[1], { ...FAULTS[1], id: 'f5', pointId: 'c', i: 0, cut: [] }];
  const ru = build({ recs: RECS, faults, marks });
  assert.equal(ru.row('FA/B19-20')[1], 'Кабель: Кабель повреждён\nКабель FA/B19: ошибка на шетахе — порезан 3');
  assert.equal(ru.row('FA/C-01')[1], 'Кабель FA/C-01: ошибка на шетахе\nКивун камер: не работает');
  const he = build({ recs: RECS, faults, marks, table: { lang: 'he' } });
  assert.equal(he.row('FA/B19-20')[1], 'כבל: כבל פגום\nכבל FA/B19: תקלה בשטח – גיד 3 חתוך');
  assert.equal(he.row('FA/C-01')[1], 'כבל FA/C-01: תקלה בשטח\nכיוון מצלמות: לא תקין');
  assert.ok(!/[Ѐ-ӿ]/.test(he.row('FA/B21-22')[1] + he.row('FA/C-01')[1]));
});

test('«Результат проверки»: «не работает» for a faulty point before its check is finished; the row color and the status do not change', () => {
  // one cable of the double point failed, the other is not checked
  const half = build({ recs: [['e', 'b', 'CHK_FLUKE', BAD, [1]]] });
  assert.equal(half.row('FA/B19-20')[2], 'Не работает');
  assert.equal(build({ recs: [['e', 'b', 'CHK_FLUKE', BAD, [1]]], table: { lang: 'he' } }).row('FA/B19-20')[2], 'לא תקין');
  assert.equal(build({ recs: [['e', 'b', 'CHK_FLUKE', OK, [1]]] }).row('FA/B19-20')[2], '', 'a good cable alone says nothing yet');
  assert.equal(half.row('FA/B19-20')[3], 'Неисправна');
  assert.equal(half.color('FA/B19-20'), '#F4B6B6', 'the fault red, not the problem red');
  assert.notEqual(half.color('FA/B19-20'), PROBLEM_COLOR);
  assert.equal(build({ recs: [['e', 'q', 'CHK_FLUKE', OK]] }).row('FA/B17-18')[2], 'Работает');
});

test('a project without faults has an empty column; a new fault changes the hash, solving it gives the old one back', () => {
  const clean = build({ recs: [['e3', 'c', 'CHK_FLUKE', OK]] });
  assert.ok(clean.sh.rows.slice(clean.sh.headerRow + 1).every((r) => !r[1]));
  const faulty = build({ recs: [['e3', 'c', 'CHK_FLUKE', OK]], faults: [FAULTS[0]] });
  assert.notEqual(faulty.rep.hash, clean.rep.hash);
  const solved = build({ recs: [['e3', 'c', 'CHK_FLUKE', OK]], faults: [{ ...FAULTS[3], pointId: 'c' }] });
  assert.equal(solved.rep.hash, clean.rep.hash);
});
