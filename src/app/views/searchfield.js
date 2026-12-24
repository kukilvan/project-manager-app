// The search field of points: one field and one index of the current context for every screen that looks for points.
// The rule itself is src/domain/pointsearch.js. In here: searchField() — the field with its own «✖», the pause while typing, Enter and the paste of a list in several lines; findPoints() — what a text finds among the points of the project;
// notrList() — names of points as elements the screen translation leaves alone (KI-34).
import { h } from '../ui.js';
import { state } from '../store.js';
import { tr } from '../../i18n/index.js';
import { buildPointIndex, searchPoints, pointFields, joinLines } from '../../domain/index.js';

const PAUSE = 300;   // ms after the last letter

// the index is built at the first search of a context and kept until the context changes
let last = { ctx: null, index: null };
/** → { points, similar, missed, empty } of searchPoints(), or null when there is nothing to look for */
export function findPoints(text) {
  const { ctx } = state; if (!ctx || !String(text ?? '').trim()) return null;
  if (last.ctx !== ctx) last = { ctx, index: buildPointIndex(ctx.points.values(), { fieldsOf: pointFields(ctx, tr) }) };
  const found = searchPoints(last.index, text); return found.empty ? null : found;
}

/** The field → { el, text() }. onSearch(text) — 300 ms after the last letter, at once on Enter (the keyboard closes) and on «✖» */
export function searchField({ onSearch }) {
  let timer = null;
  const run = () => { clearTimeout(timer); timer = null; onSearch(input.value.trim()); };
  const typed = () => { clear.hidden = !input.value; clearTimeout(timer); timer = setTimeout(run, PAUSE); };
  const input = h('input', { type: 'search', enterkeyhint: 'search', placeholder: 'Точки, слова или порт U38-05', autocomplete: 'off', autocapitalize: 'off',
    oninput: typed,
    onkeydown: (e) => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); run(); input.blur(); },
    // a one-line field glues pasted lines together: they go in with commas
    onpaste: (e) => {
      const text = e.clipboardData?.getData('text') || ''; if (!/[\r\n\t]/.test(text.trim())) return;
      e.preventDefault(); input.setRangeText(joinLines(text), input.selectionStart, input.selectionEnd, 'end'); typed();
    } });
  input.setAttribute('autocorrect', 'off'); input.setAttribute('spellcheck', 'false');   // names are not words: the phone does not correct them
  const clear = h('button', { type: 'button', class: 'sf-x', hidden: true, 'aria-label': 'Очистить поиск', onclick: () => { input.value = ''; clear.hidden = true; run(); input.focus(); } }, '✖');
  return { el: h('div', { class: 'sf' }, input, clear), text: () => input.value.trim() };
}

/** Texts of the project (names of points, typed pieces) with commas between them, each an element of its own: not translated, a name reads left to right */
export const notrList = (texts) => texts.flatMap((t, i) => [i ? ', ' : null, h('bdi', { 'data-notr': '', dir: /[\u0590-\u05FF]/.test(t) ? 'auto' : 'ltr' }, t)]).filter(Boolean);
