// Checks the Hebrew lines of the PDFs (src/tohnit/hebrew.js, spec 13 § 4.1): the order of the characters against the one a browser shows, wrapping, widths; and that the legend of the management drawings changed only where KI-35 and KI-42 say.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as mupdf from 'mupdf';
import { visualOrder, widthHe, wrapHe, drawHe } from '../src/tohnit/hebrew.js';
import { PLAN_LEGEND } from '../src/domain/index.js';

const seen = (text) => visualOrder(text).join('');

// The line → its characters from left to right. The order was read from Chromium on 2026-12-26 by the place of every character of a right-to-left block; a bracket is written as it looks
const LINES = [
  ['נוסף: 19.12.2026 (5 ימים)', '(םימי 5) 19.12.2026 :ףסונ'],
  ['נוסף: 19.12.2026, לפני 5 ימים', 'םימי 5 ינפל ,19.12.2026 :ףסונ'],
  ['לטיפול: חשמלאי, משה 050-123-4567', '050-123-4567 השמ ,יאלמשח :לופיטל'],
  ['כבל cat7 פגום', 'םוגפ cat7 לבכ'],
  ['כבל 6005 חסר 12 מטר', 'רטמ 12 רסח 6005 לבכ'],
  ['FA/D-03 · דלת', 'תלד · FA/D-03'],
  ['דלת FA/D-03.1 · 2', 'FA/D-03.1 · 2 תלד'],
  ['1A-C154 · מצלמה', 'המלצמ · 1A-C154'],
  ['חדר FA-03', 'FA-03 רדח'],
  ['חדר FA-23 / FA-24', 'FA-23 / FA-24 רדח'],
  ['מגנט 3', '3 טנגמ'],
  ['מגנט (PoE) חדש', 'שדח (PoE) טנגמ'],
  ['נקודה (FA/D-03) בקומה 2', '2 המוקב (FA/D-03) הדוקנ'],
  ['בקר FC/B05-06 (2 כבלים)', '(םילבכ 2) FC/B05-06 רקב'],
  ['תקלות פתוחות: 29', '29 :תוחותפ תולקת'],
  ['עודכן: 26.12.2026 09:41', '09:41 26.12.2026 :ןכדוע'],
  ['אין מתח 12V', '12V חתמ ןיא'],
  ['חסר 50%', '50% רסח'],
  ['Solar(61) קומה 0', '0 המוק Solar(61)'],
  ['RJ45 (T568B) פגום', 'םוגפ RJ45 (T568B)'],
  ['(FA-03)', '(FA-03)'],
  ['גובה 1.20 מ׳, רוחב 90 ס"מ', 'מ"ס 90 בחור ,׳מ 1.20 הבוג'],
  ['2 × 6005', '6005 × 2'],
  ['1-6 קצר', 'רצק 1-6'],
  ['א-ב 3+4', '3+4 ב-א'],
  ['FA/D-03, FA/D-04 ועוד 2', '2 דועו FA/D-03, FA/D-04'],
  ['דלת 12 13 14', '14 13 12 תלד'],
  ['a (ב) c', 'c (ב) a'],
  ['PTZ 5 ליד 6', '6 דיל PTZ 5'],
  ['קומה -1', '1- המוק'],
  ['טל. *2700', '2700* .לט'],
  ['שלב 1/2', '1/2 בלש'],
  ['12:30-14:00 היום', 'םויה 12:30-14:00'],
];

test('hebrew: every line has the order a browser shows', () => {
  assert.equal(LINES.length, 33);
  LINES.forEach(([text, want]) => assert.equal(seen(text), want, text));
});

test('hebrew: invisible direction marks are dropped, an empty text and unpaired brackets do no harm (KI-42)', () => {
  assert.equal(seen('\u200fדלת\u200e 3'), '3 תלד'); assert.equal(widthHe(mupdf, '\u200fדלת', 10), widthHe(mupdf, 'דלת', 10));
  assert.equal(seen(''), ''); assert.equal(seen(null), '');
  assert.equal(seen('דלת (2'), '2) תלד'); assert.equal(seen('דלת 2)'), '(2 תלד');
});

test('hebrew: the legend of the management drawings changes only where two numbers meet (KI-35)', () => {
  const same = [['מקרא: Test drawing', 'Test drawing :ארקמ'], ['מצלמה 22', '22 המלצמ'], ['FA/C-01, FA/C-02, FA/B-01-02', 'FA/C-01, FA/C-02, FA/B-01-02'],
    ['לחצו על נקודה כדי לראות את הנקודה בטבלה', [...'לחצו על נקודה כדי לראות את הנקודה בטבלה'].reverse().join('')]];
  same.forEach(([text, want]) => assert.equal(seen(text), want));
  PLAN_LEGEND.forEach(({ he }) => assert.equal(seen(he), [...he].reverse().join(''), 'only Hebrew words and signs'));
  assert.equal(seen('עודכן: 26.12.2026, 9:41'), '9:41 ,26.12.2026 :ןכדוע'); assert.equal(seen('גלאי 2 7'), '7 2 יאלג'); assert.equal(seen('חיישן (PIR) 5'), '5 (PIR) ןשייח');
});

test('hebrew: a text is wrapped by words, a long word by letters', () => {
  const text = 'דלת: צריך לגדל חור לטובת מגנט בדלת'; const width = widthHe(mupdf, text, 13) * 0.4;
  const lines = wrapHe(mupdf, text, 13, width);
  assert.ok(lines.length >= 3); assert.equal(lines.join(' '), text); lines.forEach((l) => assert.ok(widthHe(mupdf, l, 13) <= width, l));
  assert.deepEqual(wrapHe(mupdf, text, 13, 1000), [text]);
  assert.deepEqual(wrapHe(mupdf, '\u200f  אין\n צינור ', 13, 1000), ['אין צינור']); assert.deepEqual(wrapHe(mupdf, '', 13, 100), []);
  const long = wrapHe(mupdf, `דלת ${'A'.repeat(40)}`, 10, 100);
  assert.equal(long[0], 'דלת'); assert.equal(long.slice(1).join(''), 'A'.repeat(40)); long.forEach((l) => assert.ok(widthHe(mupdf, l, 10) <= 100));
});

test('hebrew: a drawn line ends at its right edge; a telephone number stays as typed; a character no font has is left out', () => {
  const drawn = (text, options) => {
    const buf = new mupdf.Buffer(); const w = new mupdf.DocumentWriter(buf, 'pdf', ''); const box = drawHe(mupdf, w.beginPage([0, 0, 300, 100]), text, { right: 280, y: 50, size: 12, ...options }); w.endPage(); w.close();
    const chars = []; mupdf.Document.openDocument(buf.asUint8Array().slice(), 'application/pdf').loadPage(0).toStructuredText('preserve-whitespace').walk({ onChar: (c, origin) => chars.push([origin[0], c]) });
    return { box, text: chars.sort((a, b) => a[0] - b[0]).map((c) => c[1]).join('') };
  };
  const a = drawn('דלת 3'); assert.equal(a.text, '3 תלד'); assert.equal(a.box[2], 280); assert.ok(Math.abs(a.box[2] - a.box[0] - widthHe(mupdf, 'דלת 3', 12)) < 0.01);
  assert.equal(drawn('+972 50 1234567', { ltr: true }).text, '+972 50 1234567');
  assert.equal(drawn('דלת 😀3').text, '3 תלד'); assert.equal(widthHe(mupdf, '😀', 12), 0);
});
