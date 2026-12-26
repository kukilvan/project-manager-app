// The search field of points: one field and one index of the current context for every screen that looks for points.
// The rule itself is src/domain/pointsearch.js. In here: searchField() — the field with its own «✖», the pause while typing, Enter and the paste of a list in several lines; findPoints() — what a text finds among the points of the project;
// listLine() — the line under the field on lists: how many are found, hidden by the filters, not in the list, missed (spec 11 § 4.4); stepLine() — the same on a drawing with one list of points,
// with «‹» «›» over the found ones (spec 12 § 7); missedLine() — «Не нашлись: …», for the plan too;
// notrList() — names of points as elements the screen translation leaves alone (KI-34).
import { h } from '../ui.js';
import { state } from '../store.js';
import { tr } from '../../i18n/index.js';
import { buildPointIndex, searchPoints, pointFields, joinLines } from '../../domain/index.js';
import { stepPoint } from '../../domain/pointsearch.js';

const PAUSE = 300;   // ms after the last letter

// the index is built at the first search of a context and kept until the context changes
let last = { ctx: null, all: null, names: null };
/** → { points, similar, missed, empty } of searchPoints(), or null when there is nothing to look for. names — only names, racks and ports find, not the words of a point */
export function findPoints(text, { names = false } = {}) {
  const { ctx } = state; if (!ctx || !String(text ?? '').trim()) return null;
  if (last.ctx !== ctx) last = { ctx, all: null, names: null };
  const kind = names ? 'names' : 'all'; last[kind] ??= buildPointIndex(ctx.points.values(), names ? {} : { fieldsOf: pointFields(ctx, tr) });
  const found = searchPoints(last[kind], text); return found.empty ? null : found;
}

/**
 * The field → { el, text() }. onSearch(text) — `pause` ms after the last letter (300; 0 — at every letter, for lists), at once on Enter (the keyboard closes) and on «✖».
 * onEnter(text) — for a field that acts only on Enter. value — the text it starts with.
 */
export function searchField({ onSearch, onEnter, pause = PAUSE, value = '', placeholder = 'Точки, слова или порт U38-05' }) {
  let timer = null;
  const run = () => { clearTimeout(timer); timer = null; onSearch?.(input.value.trim()); };
  const typed = () => { clear.hidden = !input.value; clearTimeout(timer); if (pause) timer = setTimeout(run, pause); else run(); };
  const input = h('input', { type: 'search', enterkeyhint: 'search', placeholder, value, autocomplete: 'off', autocapitalize: 'off',
    oninput: typed,
    onkeydown: (e) => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); run(); input.blur(); onEnter?.(input.value.trim()); },
    // a one-line field glues pasted lines together: they go in with commas
    onpaste: (e) => {
      const text = e.clipboardData?.getData('text') || ''; if (!/[\r\n\t]/.test(text.trim())) return;
      e.preventDefault(); input.setRangeText(joinLines(text), input.selectionStart, input.selectionEnd, 'end'); typed();
    } });
  input.setAttribute('autocorrect', 'off'); input.setAttribute('spellcheck', 'false');   // names are not words: the phone does not correct them
  const clear = h('button', { type: 'button', class: 'sf-x', hidden: !value, 'aria-label': 'Очистить поиск', onclick: () => { input.value = ''; clear.hidden = true; run(); input.focus(); } }, '✖');
  return { el: h('div', { class: 'sf' }, input, clear), text: () => input.value.trim() };
}

/** Texts of the project (names of points, typed pieces) with commas between them, each an element of its own: not translated, a name reads left to right */
export const notrList = (texts) => texts.flatMap((t, i) => [i ? ', ' : null, h('bdi', { 'data-notr': '', dir: /[\u0590-\u05FF]/.test(t) ? 'auto' : 'ltr' }, t)]).filter(Boolean);

const NAMES = 3; const MISSED = 10;   // names shown before a number stands for them; missed pieces shown
/** Up to three names, more — their number */
export const namesOrCount = (points) => (points.length > NAMES ? [String(points.length)] : notrList(points.map((p) => p.label)));
/** «Не нашлись: C99, C100», after ten «и ещё 5»; null — nothing was missed */
export const missedLine = (found) => (found.missed.length ? h('div', { class: 'sf-small' }, h('span', {}, 'Не нашлись: '), ...notrList(found.missed.slice(0, MISSED)),
  found.missed.length > MISSED ? h('span', {}, ` и ещё ${found.missed.length - MISSED}`) : null) : null);

const line = (...kids) => h('div', { class: 'sf-line' }, ...kids);
const nothing = () => h('div', { class: 'sf-answer' }, 'Ничего не нашлось');
const foundCount = (found, n, ...more) => [h('span', {}, found.similar ? 'Похожие: ' : 'Найдено: '), h('b', {}, String(n)), ...more];
// the frame of an answer; `head` — the row of what is shown, the lines after it are the same on a list and on a drawing
const answerBlock = (found, a, onReset, head) => h('div', { class: 'sf-answer' }, [
  found.similar ? h('div', {}, 'Точного названия нет.') : null,
  head,
  a.hidden.length ? line(h('div', { class: 'grow' }, a.shown.length ? `Ещё ${a.hidden.length} скрыто фильтрами` : `Найдено: ${a.hidden.length}, все скрыты фильтрами`),
    h('button', { type: 'button', class: 'sec', onclick: onReset }, 'Сбросить фильтры')) : null,
  a.outside.length ? h('div', {}, h('span', {}, 'Нет в этом списке: '), ...namesOrCount(a.outside)) : null,
  missedLine(found),
].filter(Boolean));

/** Fills `box` under the field of a list. found — findPoints(), null without a text; a — listAnswer() of pointsearch.js; onReset — switches off every filter that hides found points */
export function listLine(box, found, a, onReset) {
  if (!found) { box.replaceChildren(); return; }
  if (!found.points.length) { box.replaceChildren(nothing()); return; }
  box.replaceChildren(answerBlock(found, a, onReset, a.shown.length ? h('div', {}, ...foundCount(found, a.shown.length)) : null));
}

const drawn = new WeakMap();   // box → what stepLine() shows: it is rebuilt only when that changes, so a data update does not take a button from under the finger
/**
 * Fills `box` under the field of a drawing with one list of points. found, a, onReset — as in listLine(); step — where «‹» «›» stand, { id, at } or null;
 * onStep(next) — the screen keeps `next` as its step and shows the point next.id.
 */
export function stepLine(box, found, a, { step = null, onStep, onReset }) {
  const sig = found ? JSON.stringify([step, found.similar, found.missed, found.points.length, a.shown.map((p) => [p.id, p.label]), a.hidden.length, a.outside.map((p) => p.label)]) : '';
  if (drawn.get(box) === sig) return; drawn.set(box, sig);
  if (!found) { box.replaceChildren(); return; }
  if (!found.points.length) { box.replaceChildren(nothing()); return; }
  const n = a.shown.length; const at = step ? a.shown.findIndex((p) => p.id === step.id) : -1;
  const btn = (text, label, dir) => h('button', { type: 'button', class: 'sec sf-step', 'aria-label': label, onclick: () => onStep(stepPoint(a.shown, step, dir)) }, text);
  box.replaceChildren(answerBlock(found, a, onReset, n ? line(
    h('div', { class: 'grow' }, ...foundCount(found, n, ...(n === 1 ? [' · ', ...notrList([a.shown[0].label])] : at >= 0 ? [h('span', {}, ` · ${at + 1} из ${n}`)] : []))),
    n > 1 ? [btn('‹', 'Предыдущая точка', -1), btn('›', 'Следующая точка', 1)] : null) : null));
}
