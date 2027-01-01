// Extra hours of a working day «шаот носафот» (idea 012): the day's value, the word by the number, the report addition and the input rules.
// Used by doh.js (the place line of the reports), month.js (the month's total), export.js, views/doh.js and views/hourspad.js. Built on dayoff.js; pure.
import { isDayOff } from './dayoff.js';

export const MAX_EXTRA_HOURS = 24;

/** The stored value if it is a valid one (a multiple of 0.5 above 0 up to 24), else 0; says nothing about days off */
export const validHours = (n) => (typeof n === 'number' && n > 0 && n <= MAX_EXTRA_HOURS && Number.isInteger(n * 2) ? n : 0);

/** The extra hours a day shows and counts: none on a day off (the value stays in the data for when it is a working day again) */
export const extraHoursOf = (day) => (isDayOff(day) ? 0 : validHours(day.extraHours));

// The word after the number: Russian by the last digits (every fraction — «часа»), English and Hebrew singular or plural
export function hoursWord(n, lang = 'ru') {
  if (lang === 'en') return n === 1 ? 'hour' : 'hours';
  if (lang === 'he') return n > 0 && n <= 1 ? 'שעה' : 'שעות';
  if (!Number.isInteger(n)) return 'часа';
  const last = n % 10; const two = n % 100;
  if (last === 1 && two !== 11) return 'час';
  return last >= 2 && last <= 4 && (two < 12 || two > 14) ? 'часа' : 'часов';
}

/** «+1.5 часа шаот носафот» of a report text; the Hebrew one starts with a left-to-right mark, or the line shows «1.5+» */
export function overtimeText(n, lang = 'ru') {
  if (lang === 'he') return `‎+${n} ${n <= 1 ? 'שעה נוספת' : 'שעות נוספות'}`;
  if (lang === 'en') return `+${n} overtime ${hoursWord(n, 'en')}`;
  return `+${n} ${hoursWord(n)} шаот носафот`;
}

/** «−» and «+»: half an hour down or up, kept within 0…24 */
export const stepHours = (n, direction) => Math.min(MAX_EXTRA_HOURS, Math.max(0, n + direction * 0.5));

// One key of the keypad applied to the typed text. fresh — the window has just opened with the current number, which the first digit replaces.
// One dot at most, `digits` digits before it (two for hours) and two after.
export function padKey(text, key, fresh = false, digits = 2) {
  if (key === '⌫') return text.slice(0, -1);
  if (key === '.') return text.includes('.') ? text : `${text || '0'}.`;
  const base = fresh || text === '0' ? '' : text;
  const [whole, fraction] = base.split('.');
  return (fraction ?? whole).length >= (fraction === undefined ? digits : 2) ? base : base + key;
}

/** «✓ Ввод»: the typed text → hours rounded to 0.5, halves up (empty — 0); null — more than 24 */
export function enteredHours(text) {
  const n = Number(String(text).trim().replace(',', '.'));
  if (!Number.isFinite(n) || n < 0) return 0;
  return n > MAX_EXTRA_HOURS ? null : Math.floor(n * 2 + 0.5) / 2;
}
