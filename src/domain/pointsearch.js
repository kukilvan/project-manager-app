// The point search: one rule by which every search field finds points — names, lists and ranges, a single of a double point, racks, panel ports and words (spec 11 § 3).
// Pure, no DOM; src/app/views/searchfield.js builds one index per context and hands it the text of the field, the plan (planmodal.js) shows the answer in the lines of planAnswer().
// A name is compared as its numbers and runs of letters (nameKey), so case, look-alike Russian letters, separators and leading zeros do not matter.
//
// Contents:
// - nameKey(), splitRack(), rangeNames() — how a name is read; joinLines() — a pasted list in one line
// - pointFields() — the texts of a point the words look at
// - buildPointIndex(), searchPoints() — the index and the search
// - readNames() — the points a text names and the words left over, part by part, for the search in the history (historysearch.js)
// - listAnswer() — the found points of a list: shown, hidden by its filters, not in it
// - planAnswer(), stepPoint() — the found points by drawings for «План», the next one for «‹» «›»
import { latinKey } from './latin.js';
import { comparePoints } from './points.js';
import { matchesPanelQuery, panelOf } from './rack.js';
import { doorCfgOf } from './doorcfg.js';
import { effectiveCablesOf } from './status.js';
import { openProblemsOf, markDesc, markName } from './problems.js';

const MAX_PARTS = 200;    // parts of one text that are looked for; the others are reported as missed
const MAX_RANGE = 200;    // numbers of one range, «C20-25»
const DASHES = /[‐-―−־]/g;   // every dash and the Hebrew maqaf → «-»
const DIGIT = /\d/;

// ---------- names ----------
const tokensOf = (s) => (latinKey(s).match(/\d+|\p{L}+/gu) || []).map((t) => (DIGIT.test(t) ? t.replace(/^0+(?=\d)/, '') : t));
// tokens in one string: «-» only between two numbers, so «FC/B05-06», «fcb5-6» and «FC B 5 6» are the same
function glue(tokens) {
  const starts = []; let key = '';
  tokens.forEach((t, i) => { if (i && DIGIT.test(t) && DIGIT.test(tokens[i - 1])) key += '-'; starts.push(key.length); key += t; });
  return { key, starts };
}
// letters and digits only, the zeros kept: «C0» is a part of «C-05»
const bare = (s) => latinKey(s).replace(/[^\p{L}\d]+/gu, '');
/** The key of a name: equal keys — the same name */
export const nameKey = (s) => glue(tokensOf(s)).key;

/** A label without its rack: the rack is the beginning equal to the point's rack, or what stands before «/»; null — the label has no rack in it */
export function splitRack(label, cabinet = '') {
  const s = String(label ?? '').trim(); const cab = latinKey(String(cabinet ?? '').trim());
  if (cab && latinKey(s).startsWith(cab) && /^[\s\-/_.\\|:]/.test(s.slice(cab.length))) return s.slice(cab.length + 1).trim() || null;
  const i = s.indexOf('/'); return i > 0 ? s.slice(i + 1).trim() || null : null;
}
/** The single names of a label that ends in a range of 2 to 8 numbers («FC/B05-06» → «FC/B5», «FC/B6»); the same reading as RANGE of merge.js. The rack is no part of the range: «GA1-5» is one point */
export function rangeNames(label, cabinet = '') {
  const s = String(label ?? '').trim(); const rest = splitRack(s, cabinet) ?? s; const head = s.slice(0, s.length - rest.length);
  const m = /^(.*?)(\d+)-(\d+)$/.exec(rest); if (!m) return [];
  const lo = Number(m[2]); const hi = Number(m[3]); if (!(hi > lo) || hi - lo > 7) return [];
  return Array.from({ length: hi - lo + 1 }, (_, i) => `${head}${m[1]}${lo + i}`);
}
/** Pasted lines (a list, a column of a table) as one line with commas: a one-line field would glue the names together */
export const joinLines = (text) => String(text ?? '').split(/[\r\n\t]+/).map((x) => x.trim().replace(/[,;]+$/, '')).filter(Boolean).join(', ');

// ---------- the index ----------
const plain = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
/**
 * The texts of a point the words look at, besides its label, rack and name on the plan: the type and its name in the interface language, the floor, the door configuration,
 * the cables, the note, the open problems in Russian and Hebrew. tr — the translation of the interface.
 */
export const pointFields = (ctx, tr = (s) => s) => (p) => {
  const floor = String(p.floor ?? '').trim();
  return [p.typeId, tr(String(p.typeId ?? '')), ...(floor ? [`этаж ${floor}`, tr(`этаж ${floor}`)] : []), doorCfgOf(p, ctx)?.name,
    ...effectiveCablesOf(p, ctx).flatMap((c) => [c.cable, ctx.cables?.get(c.cable)?.name]), p.note,
    ...openProblemsOf(p, ctx).flatMap((m) => ['ru', 'he'].flatMap((l) => [markName(m, ctx, l), markDesc(m, ctx, l)]))];
};
const push = (map, key, i) => { if (!key) return; const s = map.get(key); if (s) s.add(i); else map.set(key, new Set([i])); };

/**
 * The index of the points of one context. fieldsOf(point) → texts for the words (pointFields); namesOf(point) → its names besides the label;
 * isPast(point) — a name of the past (a deleted point, an old name): it is found too, but hides no living point (a double that holds the name).
 */
export function buildPointIndex(points, { fieldsOf = () => [], namesOf = (p) => [p.planName], isPast = () => false } = {}) {
  const list = [...points].sort(comparePoints);
  const ix = { past: new Set(list.flatMap((p, i) => (isPast(p) ? [i] : []))), list, racks: new Map(), exact: new Map(), own: new Map(), single: new Map(), ends: new Map(), ports: [], compact: [], plain: [], folded: [] };
  list.forEach((p, i) => {
    const cab = String(p.cabinet ?? '').trim(); const compact = new Set();
    const addName = (name, map, ofLabel) => {
      const rest = splitRack(name, cab);
      // a label without a rack in it answers to its rack too: «FC/B05» is the point B05 of the rack FC
      [name, rest ?? (cab && ofLabel ? `${cab}/${name}` : null)].filter(Boolean).forEach((n) => {
        const { key, starts } = glue(tokensOf(n)); push(map, key, i); compact.add(key.replaceAll('-', '')).add(bare(n));
        starts.slice(1).forEach((at) => push(ix.ends, key.slice(at), i));
      });
    };
    const names = [p.label, ...(namesOf(p) || [])].map((n) => String(n ?? '').trim()).filter(Boolean);
    names.forEach((n, k) => addName(n, ix.own, k === 0));
    rangeNames(p.label, cab).forEach((n) => addName(n, ix.single, true));
    if (splitRack(p.label, cab) !== null) push(ix.exact, latinKey(p.label.trim()), i);
    push(ix.racks, nameKey(cab), i);
    if (panelOf(p).length) ix.ports.push(i);
    ix.compact.push([...compact]);
    ix.plain.push((fieldsOf(p) || []).filter(Boolean).map(plain).join('\n'));
    ix.folded.push([...names, cab].map((n) => plain(latinKey(n))).join('\n'));
  });
  return ix;
}

// ---------- names in the text ----------
const none = new Set();
const union = (sets) => { const out = new Set(); sets.forEach((s) => s.forEach((i) => out.add(i))); return out; };
// levels 1 and 2: the label exactly; the whole name — a double that holds it only in a rack where no point has the name itself
const allPast = (ix, s) => ix.past.size > 0 && [...s].every((i) => ix.past.has(i));
const byExact = (ix, text) => { const s = ix.exact.get(latinKey(text.trim())); return s && !allPast(ix, s) ? s : none; };
function byKey(ix, key) {
  const own = ix.own.get(key) || none; const single = ix.single.get(key); if (!single) return own;
  const racks = new Set([...own].filter((i) => !ix.past.has(i)).map((i) => ix.list[i].cabinet || ''));
  return union([own, [...single].filter((i) => !racks.has(ix.list[i].cabinet || ''))]);
}
// «C20-25», «C20-C25», «FC/C20-FC/C25» → the keys of every number
function rangeKeys(text) {
  const m = /^(.*?)(\d+)-([\p{L}\d]*\p{L}.*?|)(\d+)$/u.exec(text); if (!m) return [];
  const lo = Number(m[2]); const hi = Number(m[4]); if (!(hi > lo)) return [];
  const head = nameKey(m[1]); const again = nameKey(m[3]);
  if (!head.endsWith(again) && !again.endsWith(head)) return [];   // «C20-D25» is not a range
  const pre = again.length > head.length ? m[3] : m[1];
  return Array.from({ length: Math.min(hi - lo + 1, MAX_RANGE) }, (_, i) => nameKey(`${pre}${lo + i}`));
}
// the first level with a result (spec 11 § 3.3) → { s: indices, strong: by a whole name, not by its end }; empty — not a name of this project
function byName(ix, text) {
  const key = nameKey(text); if (!key) return { s: none, strong: false };
  const range = rangeKeys(text);
  const levels = [() => byExact(ix, text), () => byKey(ix, key), () => union(range.map((k) => byKey(ix, k))),
    () => ix.ends.get(key) || none, () => union(range.map((k) => ix.ends.get(k) || none))];
  for (const [n, level] of levels.entries()) { const s = level(); if (s.size) return { s, strong: n < 3 }; }
  return { s: none, strong: false };
}
const indices = (ix, ok) => { const out = new Set(); ix.list.forEach((p, i) => { if (ok(p, i)) out.add(i); }); return out; };
const byPort = (ix, text) => (/\d\s*[-/.:]\s*\d{1,2}$/.test(text) ? new Set(ix.ports.filter((i) => matchesPanelQuery(ix.list[i], text))) : none);
// «U38» — a whole panel: every point with a port in it; with the «U» only, a bare number is a name
const byPanel = (ix, text) => { const m = /^u\s*0*(\d+)$/i.exec(text); return m ? new Set(ix.ports.filter((i) => panelOf(ix.list[i]).some((x) => x.u === Number(m[1])))) : none; };

// ---------- words ----------
// a word with a number in it is not looked for inside the names: the levels of a name do that
const byWord = (ix, word) => { const w = plain(word); const f = DIGIT.test(word) ? null : plain(latinKey(word)); return indices(ix, (_, i) => ix.plain[i].includes(w) || (f !== null && ix.folded[i].includes(f))); };
// a phrase as it stands in a field; a number at its edge is a whole number: «этаж 2» is not «этаж 21»
function byPhrase(ix, text) {
  const esc = plain(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`${/^\d/.test(esc) ? '(?<!\\d)' : ''}${esc}${/\d$/.test(esc) ? '(?!\\d)' : ''}`, 'u');
  return indices(ix, (_, i) => re.test(ix.plain[i]));
}

// ---------- the text ----------
// «C20 - C25» → «C20-C25»: a dash with spaces between two numbers that grow; «C12 - 2 шт» stays as it is
const tightRanges = (s) => s.replace(/(\d+)\s+-\s+([\p{L}\d/.\-]*?)(\d+)(?=$|[\s,;])/gu, (all, a, pre, b) => (pre.length <= 6 && Number(b) > Number(a) ? `${a}-${pre}${b}` : all));
const partsOf = (text) => tightRanges(String(text ?? '').replace(DASHES, '-')).split(/[,;\r\n\t]+/).map((x) => x.trim()).filter(Boolean);
const cutSigns = (s) => s.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
// beside a name, words of one or two Russian or Hebrew letters are «и», «на», «до»: they stand in many notes and would drop named points, so they are skipped like a single letter
const SMALL = /^[\u0400-\u04FF\u0590-\u05FF]{1,2}$/;

// Reading one part: { found } when it is a rack, a port, a name or a phrase as a whole; else its pieces by kinds: racks, names, words, asked — with a number, without a result, lost — unknown words; null — nothing to look for
function readPart(ix, part) {
  const whole = cutSigns(part); if (!whole) return null;
  const rack = ix.racks.get(nameKey(whole)); if (rack) return { found: rack, strong: true };
  if (/^u\s*\d/i.test(whole)) { const s = byPort(ix, whole); if (s.size) return { found: s, strong: true }; }
  for (const s of [byExact(ix, whole), byKey(ix, nameKey(whole)), byPanel(ix, whole)]) if (s.size) return { found: s, strong: true };
  if (/\s/.test(whole) && DIGIT.test(whole)) { const s = byPhrase(ix, whole); if (s.size) return { found: s, strong: false }; }

  const r = { whole, pieces: whole.split(/\s+/).map(cutSigns).filter(Boolean), racks: [], names: [], words: [], asked: [], lost: [], small: false };
  r.pieces.forEach((text) => {
    const inRack = ix.racks.get(nameKey(text)); if (inRack) { r.racks.push(inRack); return; }
    if (DIGIT.test(text)) {
      const { s, strong } = byName(ix, text); if (s.size) { const number = /^\d+$/.test(text); r.names.push({ text, s, strong: strong && !number, number }); return; }
      const ports = union([byPort(ix, text), byPanel(ix, text)]); if (ports.size) { r.names.push({ text, s: ports, strong: true }); return; }
      const w = byWord(ix, text); if (w.size) r.words.push({ text, s: w }); else r.asked.push(text);
      return;
    }
    if ([...text].length === 1) { r.small = true; return; }
    const s = byWord(ix, text); if (s.size) r.words.push({ text, s }); else r.lost.push(text);
  });
  if (!r.racks.length && !r.names.length && !r.words.length && !r.asked.length && !r.lost.length) return null;
  return { ...r, strong: r.names.some((n) => n.strong) };
}

// The result of one part → { found, missed, asked, racks }. named — some part of the text holds a whole name
function joinPart(r, named) {
  if (r.found) return { found: r.found, missed: [], asked: [], racks: null };
  const racks = r.racks.length ? union(r.racks) : null;
  const keep = (s, by) => new Set([...s].filter((i) => by.has(i)));
  const inOrder = (texts) => { const left = new Set(texts); return r.pieces.filter((x) => left.delete(x)); };
  const lost = r.lost.filter((x) => !r.names.length || !SMALL.test(x));

  if (r.names.length) {
    const missed = [...r.asked, ...lost]; const sets = [];
    // «C12 завтра в 10», «C12 2 шт»: a bare number among talk is no name while the text holds whole names
    const talk = r.strong || (named && (r.small || r.lost.length > 0));
    // names add up; a rack and the words narrow them, a word that fits none of the named points is talk around the names
    r.names.forEach((n) => { const s = n.number && talk ? none : racks ? keep(n.s, racks) : n.s; if (s.size) sets.push(s); else missed.push(n.text); });
    let found = union(sets);
    r.words.filter((w) => !SMALL.test(w.text)).forEach((w) => { const s = keep(found, w.s); if (s.size) found = s; else missed.push(w.text); });
    return { found, missed: inOrder(missed), asked: r.asked, racks };
  }
  // words only: all must fit, one unknown word — nothing
  if (r.asked.length || lost.length) return { found: none, missed: inOrder([...r.asked, ...lost]), asked: r.asked, racks };
  const found = [...(racks ? [racks] : []), ...r.words.map((w) => w.s)].reduce(keep);
  return { found, missed: found.size ? [] : [r.whole], asked: [], racks };
}

/**
 * What the text of a search field finds → { points (in the order of comparePoints), similar, missed, empty }.
 * similar — no exact name was found, the points are those whose names contain the text; missed — the pieces that found nothing, in the order typed; empty — there was nothing to look for.
 */
export function searchPoints(ix, text) {
  const parts = partsOf(text);
  const read = parts.slice(0, MAX_PARTS).map((p) => readPart(ix, p)).filter(Boolean);
  const named = read.some((r) => r.strong); const results = read.map((r) => joinPart(r, named));
  if (!results.length) return { points: [], similar: false, missed: [], empty: true };
  const out = (set, similar, missed) => ({ points: [...set].sort((a, b) => a - b).map((i) => ix.list[i]), similar, missed: [...new Set(missed)], empty: false });
  const over = parts.slice(MAX_PARTS);
  const found = union(results.map((r) => r.found));
  if (found.size) return out(found, false, [...results.flatMap((r) => r.missed), ...over]);
  // nothing by a name or a word: names that contain a piece without its separators
  const like = new Set(); const missed = [];
  results.forEach((r) => r.missed.forEach((piece) => {
    const k = r.asked.includes(piece) ? bare(piece) : '';
    const s = k ? indices(ix, (_, i) => (!r.racks || r.racks.has(i)) && ix.compact[i].some((n) => n.includes(k))) : none;
    if (s.size) s.forEach((i) => like.add(i)); else missed.push(piece);
  }));
  return out(like, like.size > 0, [...missed, ...over]);
}

/**
 * The names of a text apart from its other words (spec 11 § 7.3) → [{ points, words, missed }], one per part; the index has no fieldsOf.
 * points — what the names, racks and ports of the part find (never similar names), null — the part names nothing; words — its words in the order typed,
 * for the caller to look for in its own texts; missed — names without a point.
 */
export function readNames(ix, text) {
  const parts = partsOf(text);
  const read = parts.slice(0, MAX_PARTS).map((p) => readPart(ix, p)).filter(Boolean);
  const named = read.some((r) => r.strong);
  const out = read.map((r) => {
    if (r.found) return { points: [...r.found].map((i) => ix.list[i]), words: [], missed: [] };
    const loose = new Set([...r.words.map((w) => w.text), ...r.lost]);
    if (!r.racks.length && !r.names.length) return { points: null, words: r.pieces.filter((x) => DIGIT.test(x) || [...x].length > 1), missed: [] };
    const j = joinPart({ ...r, words: [], lost: [], small: r.small || loose.size > 0 }, named);
    return { points: [...j.found].map((i) => ix.list[i]), words: r.pieces.filter((x) => loose.has(x) && !SMALL.test(x)), missed: j.missed };
  });
  const over = parts.slice(MAX_PARTS); if (over.length) out.push({ points: [], words: [], missed: over });
  return out;
}

// ---------- the answer on a list ----------
/**
 * The found points against a list (spec 11 § 4.4) → { shown, hidden, outside }, each in the order found: on the screen; hidden by the filters; points this list never holds
 * («Что осталось» has no finished points). inList(point) — the list may hold it, pass(point) — it passes the filters.
 */
export function listAnswer(points, { inList = () => true, pass = () => true } = {}) {
  const out = { shown: [], hidden: [], outside: [] };
  points.forEach((p) => out[!inList(p) ? 'outside' : pass(p) ? 'shown' : 'hidden'].push(p));
  return out;
}

// ---------- the answer on the plan ----------
/**
 * The found points by place (spec 11 § 4.2): here — on the drawing `current`; others — [{ id, points }] in the order of `drawings` (ids); nowhere — without a place on any drawing;
 * hidden — how many of `here` the filters hide or pale. drawingIdOf(point) → the drawing of a point, shown(point) — it passes the filters.
 */
export function planAnswer(points, { drawings, current, drawingIdOf, shown = () => true }) {
  const by = new Map(drawings.map((id) => [id, []])); const nowhere = [];
  points.forEach((p) => (by.get(drawingIdOf(p)) || nowhere).push(p));
  const here = by.get(current) || [];
  return { here, others: drawings.filter((id) => id !== current && by.get(id).length).map((id) => ({ id, points: by.get(id) })), nowhere, hidden: here.filter((p) => !shown(p)).length };
}
/** «‹» (dir −1) and «›» (+1) → { id, at }: the next point after `step` ({ id, at } or null), round and round; the first «›» is the first point, the first «‹» the last; a step whose point is gone goes on from its place */
export function stepPoint(points, step, dir) {
  const n = points.length; if (!n) return null;
  const now = step ? points.findIndex((p) => p.id === step.id) : -1;
  const at = !step ? (dir > 0 ? 0 : n - 1) : (((now >= 0 ? now + dir : step.at + (dir > 0 ? 0 : -1)) % n) + n) % n;
  return { id: points[at].id, at };
}
