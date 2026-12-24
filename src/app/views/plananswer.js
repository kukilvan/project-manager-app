// The answer of the point search on «🗺 План», the lines under the field: how many are found here, on the other drawings, without a place, hidden by filters, missed (spec 11 § 4.2).
// «‹» «›» and «☑ Выбрать» stand at the points found here, «Открыть» at another drawing.
// Pure lines over planAnswer() of src/domain/pointsearch.js; planmodal.js holds the found points and does what the buttons say.
// Names of points and drawings and the typed pieces are elements with `data-notr` (KI-34); every part of a sentence is a text of its own, so each is translated (KI-7).
import { h } from '../ui.js';
import { drawingsOf, drawingFor, drawingTitle } from '../drawings.js';
import { planAnswer } from '../../domain/index.js';
import { notrList } from './searchfield.js';

const NAMES = 3; const MISSED = 10;   // names of points without a place; missed pieces shown

/** The found points by drawings for the drawing `d`; shown(point) — it passes the filters */
export const answerOf = (points, d, shown) => planAnswer(points, { drawings: drawingsOf().map((x) => x.id), current: d.id, drawingIdOf: (p) => drawingFor(p)?.id, shown });

const drawn = new WeakMap();   // box → what it shows: it is rebuilt only when that changes, so a data update does not take a button from under the finger
/** Fills `box`. ready — the drawing is open (without it there is nothing to walk over); step — { id } of «‹» «›» */
export function answerView(box, found, a, { ready, step, onStep, onPick, onOpen }) {
  const titles = new Map(drawingsOf().map((x) => [x.id, drawingTitle(x)]));
  const at = step ? a?.here.findIndex((p) => p.id === step.id) ?? -1 : -1;
  const sig = found ? JSON.stringify([ready, at, found.similar, found.missed, a.hidden, a.here.map((p) => [p.id, p.label]), a.nowhere.map((p) => p.label), a.others.map((o) => [o.id, titles.get(o.id), o.points.map((p) => p.label)])]) : '';
  if (drawn.get(box) === sig) return; drawn.set(box, sig);
  if (!found) { box.replaceChildren(); return; }
  if (!found.points.length) { box.replaceChildren(h('div', { class: 'sf-answer' }, 'Ничего не нашлось')); return; }

  const btn = (text, label, onclick) => h('button', { type: 'button', class: label ? 'sec sf-step' : 'sec', 'aria-label': label, onclick }, text);
  const n = a.here.length; const quoted = (id) => h('bdi', { 'data-notr': '' }, `«${titles.get(id)}»`);
  const line = (...kids) => h('div', { class: 'sf-line' }, ...kids); const small = (...kids) => h('div', { class: 'sf-small' }, ...kids);
  box.replaceChildren(h('div', { class: 'sf-answer' }, [
    found.similar ? h('div', {}, 'Точного названия нет.') : null,
    n ? line(h('div', { class: 'grow' }, h('span', {}, found.similar ? 'Похожие: ' : 'Найдено: '), h('b', {}, String(n)),
      n === 1 ? [' · ', ...notrList([a.here[0].label])] : at >= 0 ? h('span', {}, ` · ${at + 1} из ${n}`) : null),
    ready && n > 1 ? [btn('‹', 'Предыдущая точка', () => onStep(-1)), btn('›', 'Следующая точка', () => onStep(1))] : null,
    ready ? btn('☑ Выбрать', null, onPick) : null) : null,
    ...a.others.map((o) => line(o.points.length === 1
      ? h('div', { class: 'grow' }, ...notrList([o.points[0].label]), h('span', {}, ' — на чертеже '), quoted(o.id))
      : h('div', { class: 'grow' }, h('span', {}, 'На чертеже '), quoted(o.id), `: ${o.points.length}`), btn('Открыть', null, () => onOpen(o.id)))),
    a.nowhere.length ? h('div', {}, h('span', {}, 'Нет на чертежах: '), ...(a.nowhere.length > NAMES ? [String(a.nowhere.length)] : notrList(a.nowhere.map((p) => p.label)))) : null,
    n && a.hidden ? small(`Скрыты фильтрами, но показаны: ${a.hidden}`) : null,
    found.missed.length ? small(h('span', {}, 'Не нашлись: '), ...notrList(found.missed.slice(0, MISSED)), found.missed.length > MISSED ? h('span', {}, ` и ещё ${found.missed.length - MISSED}`) : null) : null,
  ].filter(Boolean)));
}
