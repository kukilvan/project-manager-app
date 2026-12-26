// Hebrew lines of the PDFs the app makes: the order of the characters in a right-to-left line, their widths, wrapping by words and drawing (spec 13 § 4.1).
// Hebrew letters are drawn in the embedded font of hefont.js, everything else in Helvetica. Works on the MuPDF module passed in; used by legendhe.js and problempdf.js.
//
// Contents:
// - visualOrder(text) → the characters in the order to draw them, from left to right; the same as a browser shows (tests/hebrew.test.js)
// - widthHe(), wrapHe() — how wide a line is and how a text breaks into lines
// - drawHe() — one line that ends at the right edge
import { HE_FONT_B64 } from './hefont.js';

const HEBREW = /[\u0590-\u05FF\uFB1D-\uFB4F]/; const DIGIT = /\d/; const LETTER = /[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u0400-\u04FF]/;   // × and ÷ are signs
const MARKS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;   // invisible direction marks: the iPhone keyboard puts one before a Hebrew text
const JOINS = /[.,:/+-]/;                                    // one of them between two digits belongs to the number
const BESIDE = /[#$%\u20aa\u20ac\u00b0]/;                    // next to a number they belong to it
const OPEN = { '(': ')', '[': ']', '<': '>' }; const CLOSE = { ')': '(', ']': '[', '>': '<' }; const MIRROR = { ...OPEN, ...CLOSE };

/**
 * The characters of a right-to-left line from left to right, brackets mirrored. The rules of the Unicode order an app's texts need: 'R' — Hebrew, 'N' — a number,
 * 'L' — a Latin or Russian word with the numbers after it, '?' — a sign that takes the direction of its neighbours
 */
export function visualOrder(text) {
  const ch = [...String(text ?? '').replace(MARKS, '')]; const n = ch.length;
  const kind = ch.map((c) => (HEBREW.test(c) ? 'R' : DIGIT.test(c) ? 'N' : LETTER.test(c) ? 'L' : '?'));
  for (let i = 1; i < n - 1; i++) if (kind[i] === '?' && JOINS.test(ch[i]) && kind[i - 1] === 'N' && kind[i + 1] === 'N') kind[i] = 'N';
  for (let i = 0; i < n; i++) {
    if (kind[i] !== '?' || !BESIDE.test(ch[i])) continue;
    let end = i; while (end < n && kind[end] === '?' && BESIDE.test(ch[end])) end++;
    if (kind[i - 1] === 'N' || kind[end] === 'N') kind.fill('N', i, end);
    i = end - 1;
  }
  let word = 'R';   // the last word before a number
  kind.forEach((k, i) => { if (k === 'R' || k === 'L') word = k; else if (k === 'N' && word === 'L') kind[i] = 'L'; });
  // a number that stands by itself counts as right-to-left for the signs beside it
  const side = (k) => (k === 'L' ? 'L' : 'R');

  // brackets go by what they hold: something right-to-left — with the line, only Latin — with the word before the bracket
  const waiting = []; const pairs = [];
  ch.forEach((c, i) => {
    if (kind[i] !== '?') return;
    if (OPEN[c]) { waiting.push(i); return; }
    const from = CLOSE[c] ? waiting.findLastIndex((k) => ch[k] === CLOSE[c]) : -1;
    if (from >= 0) { pairs.push([waiting[from], i]); waiting.length = from; }
  });
  pairs.sort((a, b) => a[0] - b[0]).forEach(([a, b]) => {
    const inside = kind.slice(a + 1, b).filter((k) => k !== '?');
    if (inside.some((k) => side(k) === 'R')) kind[a] = kind[b] = 'R';
    else if (inside.length) kind[a] = kind[b] = side(kind.slice(0, a).findLast((k) => k !== '?') || 'R');
  });

  for (let i = 0; i < n; i++) {
    if (kind[i] !== '?') continue;
    let end = i; while (end < n && kind[end] === '?') end++;
    kind.fill(kind[i - 1] === 'L' && kind[end] === 'L' ? 'L' : 'R', i, end);
    i = end - 1;
  }
  const runs = [];
  ch.forEach((c, i) => { const rtl = kind[i] === 'R'; const last = runs[runs.length - 1]; if (last?.rtl === rtl) last.c.push(c); else runs.push({ rtl, c: [c] }); });
  return runs.reverse().flatMap((r) => (r.rtl ? r.c.reverse().map((c) => MIRROR[c] || c) : r.c));
}

// ---------- the fonts ----------
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
let fonts = null;
const getFonts = (mupdf) => (fonts ??= { he: new mupdf.Font('NotoSansHebrew', b64(HE_FONT_B64)), lat: new mupdf.Font('Helvetica'), seen: new Map() });
// A character → { font, w }, w — its width at size 1; null — neither font has it, and it is left out
function glyph(mupdf, c) {
  const f = getFonts(mupdf);
  if (!f.seen.has(c)) {
    const font = HEBREW.test(c) ? f.he : f.lat; const id = font.encodeCharacter(c.codePointAt(0));
    f.seen.set(c, id ? { font, w: font.advanceGlyph(id, 0) } : null);
  }
  return f.seen.get(c);
}
const widthOf = (mupdf, chars, size) => chars.reduce((w, c) => w + (glyph(mupdf, c)?.w || 0) * size, 0);
/** The width of a line; the order of the characters does not change it */
export const widthHe = (mupdf, text, size) => widthOf(mupdf, [...String(text ?? '').replace(MARKS, '')], size);

/** A text → its lines, broken by words before the order is counted; a word longer than the line is broken by letters */
export function wrapHe(mupdf, text, size, width) {
  const fits = (s) => widthHe(mupdf, s, size) <= width; const out = []; let line = '';
  String(text ?? '').replace(MARKS, '').split(/\s+/).filter(Boolean).forEach((word) => {
    if (line && fits(`${line} ${word}`)) { line += ` ${word}`; return; }
    if (line) out.push(line);
    line = '';
    for (const c of word) { if (line && !fits(line + c)) { out.push(line); line = ''; } line += c; }
  });
  if (line) out.push(line);
  return out;
}

/** Draws a line that ends at `right`, `y` — its baseline; ltr — as it is typed, for a telephone number → the box it takes */
export function drawHe(mupdf, dev, text, { right, y, size, color = [0, 0, 0], ltr = false }) {
  const chars = (ltr ? [...String(text ?? '').replace(MARKS, '')] : visualOrder(text)).filter((c) => glyph(mupdf, c));
  const left = right - widthOf(mupdf, chars, size); let x = left; const t = new mupdf.Text();
  for (const c of chars) { const { font, w } = glyph(mupdf, c); t.showString(font, [size, 0, 0, -size, x, y], c); x += w * size; }
  dev.fillText(t, mupdf.Matrix.identity, mupdf.ColorSpace.DeviceRGB, color, 1); t.destroy();
  return [left, y - size, right, y + size * 0.3];
}
