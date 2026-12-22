// Checks how reports count checks and «Шилют» (spec 10 § 6): no check result in the report text, checks counted by cable,
// the time of the checks window printed zero too, the month, the stored line of an entry, and the two Excel sheets.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContext, entryLine, reportLine, doh, monthReportRu, monthReportHe, monthSummary, exportSheets, itogShtuk, setNameTranslator,
  CATALOG, CABLES, DEVICES, UNITS, POINT_TYPES, composedTypes,
} from '../src/domain/index.js';

const BAD = 'Не работает'; const OK = 'Работает';
const AIM = { id: 'AIM', name: 'Кивун камер', nameHe: 'כיוון מצלמות', workType: 'Проверка', unit: 'шт', forTypes: ['Камера'], active: true };
const DAYS = { d1: '2026-12-20', d2: '2026-12-21' };
const cam = { id: 'c', label: 'FA/C-01', typeId: 'Камера', cabinet: 'FA' };
const cam2 = { id: 'c2', label: 'FA/C-02', typeId: 'Камера', cabinet: 'FA' };
const dbl = { id: 'b', label: 'FA/B19-20', typeId: 'Бакар', cabinet: 'FA' };
// «Шилют» is measured in minutes in the starting catalog; a project may count it in pieces
const piecesShl = [...CATALOG, AIM].map((w) => (w.id === 'SHL' ? { ...w, unit: 'шт' } : w));

// entry: e(id, work, points, { day, at, idx: [..], …fields })
let order = 0;
function e(id, workId, points, { day = 'd1', idx, ...rest } = {}) {
  order += 1;
  const work = [...CATALOG, AIM].find((w) => w.id === workId);
  return { id, dayId: day, workId, workType: work.workType, pointIds: points, createdAt: order, ...(work.workType === 'Проверка' ? { result: OK } : {}),
    ...(idx ? { portIdx: [{ id: points[0], i: idx }], portQty: [{ id: points[0], v: idx.length }] } : {}), ...rest };
}
// a tap of the checks window: one point, one cable
const tap = (workId, point, i, o = {}) => e(`${o.day || 'd1'}_${workId}_${point}_${i}`, workId, [point], { idx: [i], src: 'checks', ...o });
const timeEntry = (minutes, o = {}) => e(`${o.day || 'd1'}_SHL_time`, 'SHL', [], { src: 'checks', minutes, ...o });

function make(entries, { points = [cam, cam2, dbl], types = composedTypes(POINT_TYPES), catalog = [...CATALOG, AIM], devices = DEVICES, faults = [] } = {}) {
  return buildContext({
    projects: [{ id: 'P', contractor: 'Megason', object: 'Modiin', nameHe: 'מגה' }], points, days: Object.entries(DAYS).map(([id, date]) => ({ id, date, projectId: 'P' })),
    entries, catalog, types, cables: CABLES, units: UNITS, devices, configs: [], cableFaults: faults,
    journal: entries.flatMap((x) => (x.pointIds || []).map((p) => ({ id: `${x.id}_${p}`, entryId: x.id, pointId: p }))),
  });
}
const report = (ctx, lang = 'ru', day = 'd1') => doh(ctx.days.get(day), ctx, lang).split('\n\n').slice(1);

test('no result in the report in three languages; the text in the app and in snap keeps it', () => {
  const failed = e('e1', 'CHK_FLUKE', ['c'], { result: BAD });
  const ctx = make([failed]);
  setNameTranslator((s) => ({ 'Проверка кабеля Fluke': 'Fluke cable test', шт: 'pcs' }[s] ?? s));
  try {
    assert.deepEqual(report(ctx, 'ru'), ['Проверка кабеля Fluke 1 шт']);
    assert.deepEqual(report(ctx, 'he'), ["בדיקת כבל Fluke 1 יח'"]);
    assert.deepEqual(report(ctx, 'en'), ['Fluke cable test 1 pcs']);
    assert.equal(entryLine(failed, ctx, 'en'), 'Fluke cable test 1 pcs (not working)');
  } finally { setNameTranslator(null); }
  assert.equal(entryLine(failed, ctx), 'Проверка кабеля Fluke 1 шт (не работает)', 'snap of an old failed entry is the same, so the row does not turn red');
  assert.equal(reportLine(failed, ctx), 'Проверка кабеля Fluke 1 шт');
  assert.ok(!monthReportRu(ctx, '2026-12').includes('не работает'));
  assert.ok(!monthReportHe(ctx, '2026-12').includes('לא תקין'));
});

test('checks of a day are one line counted by cable; a cable checked again that day counts once, on another day again', () => {
  const entries = [
    e('e1', 'CHK_FLUKE', ['b'], { result: BAD }),           // the whole double point failed
    tap('CHK_FLUKE', 'b', 0),                                // one cable fixed and checked again
    e('e2', 'CHK_FLUKE', ['c']),
    e('e3', 'CHK_FLUKE', ['c', 'c2'], { result: BAD }),
  ];
  const ctx = make(entries);
  assert.deepEqual(report(ctx), ['Проверка кабеля Fluke 4 шт'], 'B19, B20, C-01, C-02');
  assert.equal(monthSummary(ctx, '2026-12').works[0].qty, 4);
  const two = make([...entries, tap('CHK_FLUKE', 'b', 0, { day: 'd2' })]);
  assert.deepEqual(report(two, 'ru', 'd2'), ['Проверка кабеля Fluke 1 шт']);
  assert.equal(monthSummary(two, '2026-12').works[0].qty, 5);
});

test('units: two checks are two lines; devices and counts of a point stay; a point that is gone adds nothing', () => {
  const devices = DEVICES.map((d) => (d.id === 'DV_CAM' ? { ...d, workIds: [...d.workIds, 'AIM'] } : d));
  const twoCams = { ...cam, devices: [{ deviceId: 'DV_CAM', count: 2 }] };
  const ctx = make([e('e1', 'AIM', ['c']), e('e2', 'AIM', ['c']), e('e3', 'CHK_FLUKE', ['c']), e('e4', 'CHK_FLUKE', ['gone'])], { points: [twoCams], devices });
  assert.deepEqual(report(ctx), ['Кивун камер 2 шт', 'Проверка кабеля Fluke 2 шт']);
  // an entry without points keeps its quantity
  const loose = make([e('e1', 'CHK_FLUKE', [], { quantity: 3 }), e('e2', 'CHK_FLUKE', ['c'])]);
  assert.deepEqual(report(loose), ['Проверка кабеля Fluke 4 шт']);
  // an old point without composition: the check of its cables is counted by cable too
  const old = make([e('e1', 'CHK_FLUKE', ['b'])], { types: POINT_TYPES });
  assert.deepEqual(report(old), ['Проверка кабеля Fluke 2 шт']);
});

test('an entry with a note, minutes, a culprit or a delay keeps its line; its cables are left out of the common line', () => {
  const first = e('e1', 'CHK_FLUKE', ['b', 'c']);
  const noted = e('e2', 'CHK_FLUKE', ['b'], { note: 'в подвале' });
  const ctx = make([first, noted]);
  assert.deepEqual(report(ctx), ['Проверка кабеля Fluke 1 шт', 'Проверка кабеля Fluke 2 шт. в подвале']);
  // nothing left for the common line — it is not printed
  assert.deepEqual(report(make([e('e1', 'CHK_FLUKE', ['b']), noted])), ['Проверка кабеля Fluke 2 шт. в подвале']);
  for (const field of [{ minutes: 30 }, { culprit: 'Электрики' }, { delayReason: 'нет доступа' }, { delayMinutes: 10 }]) {
    assert.equal(report(make([e('e1', 'CHK_FLUKE', ['c']), e('e2', 'CHK_FLUKE', ['c2'], field)])).length, 2, Object.keys(field)[0]);
  }
  // the month counts different units over all of them
  assert.equal(monthSummary(ctx, '2026-12').works[0].qty, 3);
});

test('«Шилют» in minutes: the window entries print the sum, zero too; an ordinary entry adds to the same line', () => {
  const labels = [tap('SHL', 'b', 0), tap('SHL', 'c', 0)];
  const zero = make([labels[0]]);
  assert.deepEqual(report(zero), ['Шилют 0 мин']);
  assert.deepEqual(report(zero, 'he'), ['שילוט 0 דקות']);
  assert.equal(entryLine(labels[0], zero), 'Шилют 0 мин');
  assert.deepEqual(report(make(labels)), ['Шилют 0 мин']);
  const written = make([...labels, timeEntry(90), e('e1', 'SHL', ['c2'], { minutes: 15 })]);
  assert.deepEqual(report(written), ['Шилют 1 ч 45 мин']);
  assert.equal(monthSummary(written, '2026-12').minutes, 105);
  assert.deepEqual(monthSummary(written, '2026-12').works, []);
  assert.deepEqual(report(make([timeEntry(90)])), ['Шилют 1 ч 30 мин'], 'the written time stays when no label is left');
  // an entry made elsewhere without a time is printed as before
  assert.deepEqual(report(make([e('e1', 'SHL', ['c'])])), ['Шилют']);
  // in pieces: the number of ports
  assert.deepEqual(report(make(labels, { catalog: piecesShl })), ['Шилют 2 шт']);
});

test('Excel: one row per work and result for the window entries of a day; the history names the cable', () => {
  const ctx = make([
    tap('CHK_FLUKE', 'b', 0), e('e1', 'HIV_KEY', ['c']), tap('CHK_FLUKE', 'b', 1, { result: BAD }), tap('CHK_FLUKE', 'c', 0),
    tap('SHL', 'b', 0), timeEntry(40),
  ]);
  const sheets = exportSheets({ id: 'P' }, ctx);
  const days = sheets.find((s) => s.name === 'Дни и работы').rows;
  const col = (name) => days[0].indexOf(name);
  const pick = (r) => [r[col('Работа')], r[col('Точки')], r[col('Количество')], r[col('Минуты')], r[col('Итог, шт')], r[col('Результат')]];
  assert.deepEqual(days.slice(1).filter((r) => r[col('Дата')] === '2026-12-20').map(pick), [
    ['Проверка кабеля Fluke', 'FA/B19-20, FA/C-01', 2, '', 2, OK],
    ['Хивут кистона', 'FA/C-01', 1, '', 1, ''],
    ['Проверка кабеля Fluke', 'FA/B19-20', 1, '', 1, BAD],
    ['Шилют', 'FA/B19-20', 1, 40, 0, ''],
  ]);
  assert.ok(days.every((r) => r.length === days[0].length));
  const history = sheets.find((s) => s.name === 'История по точкам').rows;
  const works = history.slice(1).map((r) => `${r[1]} ${r[5]}`);
  assert.ok(works.includes('FA/B19-20 Проверка кабеля Fluke · B19'));
  assert.ok(works.includes('FA/B19-20 Проверка кабеля Fluke · B20'));
  assert.ok(works.includes('FA/C-01 Проверка кабеля Fluke'), 'a point with one cable is not named twice');
  assert.equal(itogShtuk(ctx.entries.get('e1'), ctx), 1);
});
