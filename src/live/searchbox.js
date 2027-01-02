// The field «Найти точку» on «План» of the live page and the list of its answers under it (spec 14 § 6.3).
// What is found is find.js; plan.js puts the field over the drawing, main.js opens the chosen point. The list ends above the on-screen keyboard, which covers the page instead of shrinking it.
// A finger beside the field and the list closes the list; the typed text stays, and the field brings the list back. Every text gets onto the screen as text (coding standard 19).
//
// Contents:
// - MAX_HITS — how many answers are listed
// - createSearchBox({ onPick }) → { el, show(extract, lang), reset() }
import { h } from '../app/ui.js';
import { createSearch } from './find.js';
import { placeOf } from './points.js';
import { nameIn, say } from './texts.js';

export const MAX_HITS = 50;
const LOWEST = 120;   // px: the list is never squeezed below this

export function createSearchBox({ onPick }) {
  const input = h('input', { type: 'search', enterkeyhint: 'search', autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
  input.setAttribute('autocorrect', 'off');   // names are not words: the phone does not correct them
  const clear = h('button', { type: 'button', class: 'find-x', hidden: true }, '✕');
  const hits = h('div', { class: 'hits', hidden: true });
  const el = h('div', { class: 'find' }, input, clear, hits);
  let extract = null; let lang = 'ru'; let find = null;   // find — the index of `extract`, built at the first search

  // down to the keyboard or the end of the screen, whichever comes first
  function fit() {
    if (hits.hidden) return;
    const v = window.visualViewport; const seen = v ? v.offsetTop + v.height : window.innerHeight; const page = el.parentElement?.getBoundingClientRect().bottom ?? seen;
    hits.style.maxHeight = `${Math.max(LOWEST, Math.min(seen, page) - hits.getBoundingClientRect().top - 8)}px`;
  }
  const close = () => { hits.hidden = true; };
  function row(n) {
    const p = extract.points[n]; const mark = placeOf(extract, n);
    const about = [p.type === undefined ? '' : nameIn(lang, extract.types[p.type]), mark ? extract.drawings[mark.drawing].name : ''].filter(Boolean);
    return h('button', { type: 'button', class: 'hit', onclick: () => { close(); input.blur(); onPick(p.id); } },
      h('i', { class: 'sw', style: { border: `${p.kind === 'ready' ? 4.5 : 3}px solid ${p.color}` } }), h('bdi', { dir: 'ltr' }, p.label),
      h('span', { class: 'mut grow' }, about.flatMap((t, i) => [i ? ' · ' : null, h('bdi', {}, t)])));
  }
  function answer() {
    clear.hidden = !input.value; input.dir = input.value ? 'auto' : '';   // a name reads left to right on a Hebrew page too; the empty field keeps the side of its words
    const found = extract && input.value.trim() ? (find ||= createSearch(extract))(input.value) : null;
    if (!found) { close(); return; }
    hits.replaceChildren(...(found.length ? found.slice(0, MAX_HITS).map(row) : [h('div', { class: 'hit-note' }, say(lang, 'nothing'))]),
      ...(found.length > MAX_HITS ? [h('div', { class: 'hit-note' }, say(lang, 'of', MAX_HITS, found.length))] : []));
    hits.hidden = false; fit();
  }

  input.addEventListener('input', () => { answer(); hits.scrollTop = 0; });
  input.addEventListener('focus', answer);
  input.addEventListener('keydown', (e) => { if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); input.blur(); } else if (e.key === 'Escape') { close(); input.blur(); } });
  clear.addEventListener('click', () => { input.value = ''; answer(); input.focus(); });
  document.addEventListener('pointerdown', (e) => { if (!el.contains(e.target)) close(); }, true);
  window.visualViewport?.addEventListener('resize', fit); window.visualViewport?.addEventListener('scroll', fit);

  return {
    el,
    /** New data or another language: an open list shows it */
    show(next, nextLang) {
      if (next === extract && nextLang === lang) return;
      if (next !== extract) find = null;
      extract = next; lang = nextLang;
      input.placeholder = say(lang, 'find'); input.setAttribute('aria-label', say(lang, 'find')); clear.setAttribute('aria-label', say(lang, 'close'));
      if (!hits.hidden) answer();
    },
    /** Another link: nothing typed or found stays */
    reset() { input.value = ''; input.dir = ''; clear.hidden = true; hits.replaceChildren(); close(); extract = null; find = null; },
  };
}
