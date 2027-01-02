// The card of a point on the live page, a sheet over the lower part of the screen, and the list «Точки на этой отметке» (spec 14 § 6.4).
// The plan above it stays under the fingers. New data while it is open: it stays and shows the new state; a point that is gone closes it with a word. What it says is counted by points.js, the photos are photos.js.
// The only address made here is `tel:` with the number of phoneOf() that stands in the extract; every text gets onto the screen as text (coding standard 19).
//
// Contents:
// - problemLines(view), ageLine(view, lang) — the kind and the words of a problem, its age: shared with «Проблемы»
// - createCard({ root, photos, onPick, onClose }) → { show, hide, height }
import { h } from '../app/ui.js';
import { cardOf } from './points.js';
import { say, sayWith } from './texts.js';

const SAID_MS = 4000;
const ltr = (text) => h('bdi', { dir: 'ltr' }, text);

/** view — a problem of cardOf() or rowOf() */
export const problemLines = (view) => [
  h('div', { class: 'pr' }, h('bdi', {}, view.kind)),
  view.text ? h('div', { class: 'words' }, h('bdi', {}, view.text)) : null,
];
export const ageLine = ({ age }, lang) => (age ? [age.age, ...(age.since ? [' (', ...sayWith(lang, 'since', ltr(age.since)), ')'] : [])] : []);
// parts with a dot between them; what is empty is left out
const dotted = (parts) => parts.filter(Boolean).flatMap((p, i) => (i ? [' · ', p] : [p]));

function problemBox(m, lang, photos) {
  return h('div', { class: 'pbox' }, problemLines(m),
    m.solver?.who ? h('div', { class: 'mut' }, sayWith(lang, 'solver', h('bdi', {}, m.solver.who))) : null,
    m.age ? h('div', { class: 'mut' }, ageLine(m, lang)) : null,
    m.solver?.call ? h('a', { class: 'call', href: `tel:${m.solver.call}` }, '📞 ', ltr(m.solver.phone || m.solver.call)) : null,
    photos.row(m.shots, lang));
}
function pointBody(c, lang, photos) {
  return [
    h('div', {}, dotted([c.type && h('bdi', {}, c.type), c.rack && h('span', {}, `${say(lang, 'rack')} `, ltr(c.rack)), c.floor && h('span', {}, `${say(lang, 'floor')} `, h('bdi', {}, c.floor)), h('b', {}, c.status)])),
    c.placed ? null : h('div', { class: 'mut' }, say(lang, 'noPlace')),
    c.problems.map((m) => problemBox(m, lang, photos)),
    c.works ? [h('h4', {}, say(lang, 'works', c.works.done, c.works.total)), c.works.list.map((w) => h('div', { class: w.done ? 'w' : 'w no' }, h('i', {}, w.done ? '✓' : '○'), h('bdi', { class: 'grow' }, w.name), w.part ? h('span', {}, say(lang, 'of', ...w.part)) : null))] : null,
    c.shots.length ? [h('h4', {}, say(lang, 'pointPhotos')), photos.row(c.shots, lang)] : null,
  ];
}

/** onPick(id) — a point of the list was chosen; onClose() — closed by the reader, or its point is gone */
export function createCard({ root, photos, onPick, onClose }) {
  let el = null; let drawn = ''; let said = null;
  const hide = () => { el?.remove(); el = null; drawn = ''; };
  function tell(text) { said?.remove(); const one = h('div', { class: 'said', role: 'status' }, text); said = one; root.append(one); setTimeout(() => one.remove(), SAID_MS); }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el) onClose(); });

  return {
    hide,
    /** How high it lies over the lower part of the screen, px; 0 — closed */
    height: () => el?.offsetHeight || 0,
    /** ids — of one point, or of all points of a mark; tag — of the data; today — Israel's day */
    show({ extract, tag, lang, today, ids }) {
      const key = [ids.join(), tag, lang, today].join('|'); if (key === drawn) return;
      const numbers = ids.map((id) => extract.points.findIndex((p) => p.id === id)).filter((n) => n >= 0);
      if (!numbers.length) { hide(); tell(say(lang, 'pointGone')); onClose(); return; }
      const one = ids.length === 1 ? cardOf(extract, numbers[0], lang, today) : null;
      const same = el && drawn.split('|')[0] === ids.join(); const top = same ? el.lastChild.scrollTop : 0;
      const fresh = h('div', { class: 'sheet', role: 'dialog' },
        h('div', { class: 'sheet-top' }, one ? h('i', { class: 'sw', style: { border: `${one.ready ? 4.5 : 3}px solid ${one.color}` } }) : null, h('b', { class: 'grow' }, one ? ltr(one.label) : say(lang, 'onMark')),
          h('button', { type: 'button', 'aria-label': say(lang, 'close'), onclick: onClose }, '✕')),
        h('div', { class: 'sheet-body' }, one ? pointBody(one, lang, photos) : numbers.map((n) => {
          const c = cardOf(extract, n, lang, today);
          return h('button', { type: 'button', class: 'pick', onclick: () => onPick(extract.points[n].id) }, h('i', { class: 'sw', style: { border: `${c.ready ? 4.5 : 3}px solid ${c.color}` } }), ltr(c.label), h('span', { class: 'mut grow' }, dotted([c.type && h('bdi', {}, c.type), c.status])));
        })));
      if (el) el.replaceWith(fresh); else { fresh.classList.add('up'); root.append(fresh); }
      el = fresh; drawn = key; if (top) el.lastChild.scrollTop = top;   // new data does not throw the reader to the top
    },
  };
}
