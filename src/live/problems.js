// The tab «Проблемы» of the live page: a row per open problem of a point, the newest on top (spec 14 § 6.5). The rows and their order are points.js; a tap goes to the place on the plan with the card of the point.
import { h } from '../app/ui.js';
import { problemRows, rowOf } from './points.js';
import { ageLine, problemLines } from './card.js';
import { say, sayWith } from './texts.js';

/** onOpen(id) — of the point of the row */
export function problemsTab({ extract, lang, today, photos, onOpen }) {
  const rows = problemRows(extract);
  return h('div', {}, h('div', { class: 'mut count' }, rows.length ? say(lang, 'openProblems', rows.length) : say(lang, 'noProblems')), rows.map((r) => {
    const v = rowOf(extract, r, lang, today);
    const go = () => onOpen(extract.points[r.n].id); const age = ageLine(v, lang);
    return h('div', { class: 'card prob', role: 'button', tabIndex: 0, onclick: go, onkeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) go(); } },
      v.shots.length ? photos.tile(v.shots[0], lang, () => photos.open(v.shots, 0, lang), { count: v.shots.length }) : null,
      h('div', { class: 'grow' },
        h('div', {}, h('b', {}, h('bdi', { dir: 'ltr' }, v.label)), ' ', h('span', { class: 'mut' }, h('bdi', {}, v.type), v.type && v.drawing ? ' · ' : '', h('bdi', {}, v.drawing))),
        problemLines(v),
        h('div', { class: 'mut' }, v.solver?.who ? sayWith(lang, 'solver', h('bdi', {}, v.solver.who)) : '', v.solver?.who && age.length ? ' · ' : '', age)));
  }));
}
