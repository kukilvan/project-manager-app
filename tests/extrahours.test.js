// Checks the extra hours of a day (src/domain/extrahours.js and its use in doh.js, month.js, export.js): the word by the number, the keypad's rounding and keys, the report texts, the month's total and the Excel column.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validHours, extraHoursOf, hoursWord, overtimeText, stepHours, padKey, enteredHours,
  doh, dohTop, dohHeader, buildContext, workdaysReport, monthReportRu, exportSheets, setNameTranslator,
  CATALOG, CABLES, UNITS, POINT_TYPES,
} from '../src/domain/index.js';

const projects = [
  { id: 'a', name: 'A', contractor: 'Мегасон', object: 'Модиин', helper: 'сам', nameHe: 'מגה', objectHe: 'מודיעין', helperHe: 'сам' },
  { id: 'b', name: 'B', contractor: 'Электра', object: 'Тель-Авив', helper: 'сам' },
];
const mk = (days) => buildContext({
  projects: [projects[0]], points: [], days, entries: [], journal: [], cabinetSettings: [], configs: [],
  catalog: CATALOG.map((x) => ({ ...x })), cables: CABLES.map((x) => ({ ...x })), units: UNITS.map((x) => ({ ...x })), types: POINT_TYPES.map((x) => ({ ...x })),
  culprits: [], delayReasons: [],
});
const day = (date, extra = {}) => ({ id: date, projectId: 'a', date, helper: 'сам', helperHe: 'сам', createdAt: 1, ...extra });

test('extra hours: the Russian word by the number, fractions, Hebrew and English forms', () => {
  const ru = [[0, 'часов'], [0.5, 'часа'], [1, 'час'], [1.5, 'часа'], [2, 'часа'], [5, 'часов'], [11, 'часов'], [12, 'часов'], [21, 'час'], [22, 'часа'], [24, 'часа'], [31, 'час'], [111, 'часов'], [114, 'часов'], [12.5, 'часа']];
  ru.forEach(([n, w]) => assert.equal(hoursWord(n), w, String(n)));
  assert.equal(overtimeText(1.5), '+1.5 часа шаот носафот');
  assert.equal(overtimeText(0.5, 'he'), '‎+0.5 שעה נוספת');
  assert.equal(overtimeText(1, 'he'), '‎+1 שעה נוספת');
  assert.equal(overtimeText(1.5, 'he'), '‎+1.5 שעות נוספות');
  assert.equal(overtimeText(0.5, 'en'), '+0.5 overtime hours');
  assert.equal(overtimeText(1, 'en'), '+1 overtime hour');
  assert.equal(overtimeText(1.5, 'en'), '+1.5 overtime hours');
});

test('extra hours: a valid value is a multiple of 0.5 above 0 up to 24; anything else and a day off count nothing', () => {
  assert.equal(validHours(0.5), 0.5); assert.equal(validHours(24), 24);
  [undefined, null, 0, -1, 24.5, 1.3, '2', NaN].forEach((v) => assert.equal(validHours(v), 0, String(v)));
  assert.equal(extraHoursOf({ extraHours: 2 }), 2);
  assert.equal(extraHoursOf({ extraHours: 2, off: true }), 0);
});

test('extra hours: «−» and «+» step by 0.5 within 0…24', () => {
  assert.equal(stepHours(0, -1), 0); assert.equal(stepHours(0, 1), 0.5);
  assert.equal(stepHours(1.5, -1), 1); assert.equal(stepHours(24, 1), 24);
});

test('extra hours: a typed number is rounded to 0.5, halves up; empty is 0; more than 24 is refused', () => {
  const rows = [['1.2', 1], ['1.25', 1.5], ['1.3', 1.5], ['0.2', 0], ['', 0], ['2,3', 2.5], ['2.', 2], ['24', 24], ['23.9', 24]];
  rows.forEach(([text, n]) => assert.equal(enteredHours(text), n, JSON.stringify(text)));
  assert.equal(enteredHours('24.1'), null); assert.equal(enteredHours('25'), null);
});

test('extra hours: keypad keys — the first digit replaces the shown number, one dot, two digits on each side', () => {
  const type = (start, keys) => [...keys].reduce((s, k) => ({ text: padKey(s.text, k, s.fresh), fresh: false }), { text: start, fresh: true }).text;
  assert.equal(type('1.5', ['2', '.', '3']), '2.3');
  assert.equal(type('0', ['5']), '5');
  assert.equal(type('1', ['.', '5']), '1.5');
  assert.equal(type('1.5', ['⌫']), '1.');
  assert.equal(type('1.5', ['⌫', '⌫', '⌫', '.']), '0.');
  assert.equal(type('0', ['⌫', '0', '7']), '7');
  assert.equal(type('0', ['1', '2', '3']), '12');
  assert.equal(type('0', ['1', '.', '2', '5', '7', '.']), '1.25');
});

test('extra hours: the addition in the three report texts, in dohTop and dohHeader', () => {
  const ctx = mk([]);
  const d = day('2026-12-11', { extraHours: 1.5, comment: 'ok' });
  assert.equal(doh(d, ctx, 'ru'), '11.12.2026\nМегасон Модиин сам — +1.5 часа шаот носафот\n\nok');
  assert.equal(doh(d, ctx, 'he'), '11.12.2026\nמגה מודיעין לבד — ‎+1.5 שעות נוספות\n\nok');
  setNameTranslator((s) => s);
  assert.equal(doh(d, ctx, 'en'), '11.12.2026\nМегасон Модиин alone — +1.5 overtime hours\n\nok');
  setNameTranslator(null);
  assert.equal(dohTop(d, ctx, 'ru'), '11.12.2026\nМегасон Модиин сам — +1.5 часа шаот носафот');
  assert.equal(dohHeader(d, ctx, 'ru'), '11.12.2026 Мегасон Модиин сам — +1.5 часа шаот носафот');
});

test('extra hours: without them, with a wrong value or on a day off the texts are those of a day with no field', () => {
  const ctx = mk([]);
  const plain = day('2026-12-11');
  for (const extraHours of [0, null, undefined, 'два', -2, 30]) {
    for (const lang of ['ru', 'he', 'en']) {
      assert.equal(doh({ ...plain, extraHours }, ctx, lang), doh(plain, ctx, lang));
      assert.equal(dohTop({ ...plain, extraHours }, ctx, lang), dohTop(plain, ctx, lang));
      assert.equal(dohHeader({ ...plain, extraHours }, ctx, lang), dohHeader(plain, ctx, lang));
    }
  }
  const off = { ...plain, off: true, offReason: 'holiday' };
  assert.equal(doh({ ...off, extraHours: 3 }, ctx, 'ru'), doh(off, ctx, 'ru'));
});

test('extra hours: the month report sums the days of all live projects and ends with the total', () => {
  const days = [
    day('2026-12-10'),
    day('2026-12-11', { extraHours: 1.5 }),
    { ...day('2026-12-11', { extraHours: 2, createdAt: 2 }), id: 'b1', projectId: 'b' },
    day('2026-12-12', { extraHours: 4, deleted: true }),
    day('2026-12-13', { extraHours: 4, off: true, offReason: 'holiday' }),
    day('2026-11-30', { extraHours: 4 }),
    { ...day('2026-12-14', { extraHours: 4 }), projectId: 'gone' },
  ];
  const r = workdaysReport(days, projects, '2026-12');
  assert.equal(r.extra, 3.5);
  assert.equal(r.count, 3);
  assert.ok(r.text.endsWith('\n\n13.12.2026 — выходной — Праздник\n\nВсего: +3.5 часа шаот носафот'), r.text);
  assert.ok(r.text.includes('11.12.2026\nЭлектра Тель-Авив сам — +2 часа шаот носафот'), r.text);
  const none = workdaysReport([day('2026-12-10'), day('2026-12-13', { extraHours: 4, off: true, offReason: 'holiday' })], projects, '2026-12');
  assert.equal(none.extra, 0);
  assert.ok(!none.text.includes('Всего'), none.text);
  assert.ok(monthReportRu(mk([day('2026-12-11', { extraHours: 1.5 })]), '2026-12').includes('+1.5 часа шаот носафот'));
});

test('extra hours: the Excel column is last and filled on the first row of the day only', () => {
  const ctx = buildContext({
    projects: [projects[0]], points: [], journal: [], cabinetSettings: [], configs: [], culprits: [], delayReasons: [],
    days: [day('2026-12-10', { extraHours: 1.5 }), day('2026-12-11', { extraHours: 2 }), day('2026-12-12', { extraHours: 3, off: true, offReason: 'sick' }), day('2026-12-13')],
    entries: [1, 2].map((i) => ({ id: `e${i}`, dayId: '2026-12-10', workType: 'Текст', note: `n${i}`, createdAt: i })),
    catalog: CATALOG.map((x) => ({ ...x })), cables: CABLES.map((x) => ({ ...x })), units: UNITS.map((x) => ({ ...x })), types: POINT_TYPES.map((x) => ({ ...x })),
  });
  const sheet = exportSheets(projects[0], ctx).find((x) => x.name === 'Дни и работы');
  assert.equal(sheet.rows[0].at(-1), 'Доп. часы');
  assert.equal(sheet.widths.length, sheet.rows[0].length);
  assert.deepEqual(sheet.rows.slice(1).map((r) => r.length), sheet.rows.slice(1).map(() => sheet.rows[0].length));
  assert.deepEqual(sheet.rows.slice(1).map((r) => [r[0], r.at(-1)]), [['2026-12-10', 1.5], ['2026-12-10', ''], ['2026-12-11', 2], ['2026-12-12', ''], ['2026-12-13', '']]);
});
