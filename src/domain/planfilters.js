// Pure rules of the stage filter of «План» and «Точки», of a ticked stage no point of the drawing has, and of the focus point on the plan (spec 7 § 2.3, spec 11 § 5.2).
// The other options and the missing shared values come from filters.js; planmodal.js and points.js of src/app/views build their filters from these. Tested by tests/planfilters.test.js.
import { LEFT_FILTERS, planFilterMatch } from './plan.js';
import { anyOf } from './filters.js';

/**
 * Options of «Этапы» from waitingWorks() of the points of the drawing or the project: «Осталось» (the LEFT_FILTERS lines, no counts) and
 * «Работа» (works waiting, with counts, pulls first). Problems are a filter of their own (spec 11 D1).
 */
export function stageOptions(works = []) {
  return [
    { value: 'h|left', text: 'Осталось', kind: 'head' },
    ...LEFT_FILTERS.map(([value, text]) => ({ value, text })),
    ...(works.length ? [{ value: 'h|work', text: 'Работа', kind: 'head' }, ...works.map((w) => ({ value: `w|${w.key}`, text: w.label, count: w.n }))] : []),
  ];
}

/**
 * The stage options without the ticked «Осталось» lines that none of the drawing's points matches: these lines have no count, and a ticked one is shown greyed
 * with the other missing values (spec 11 D2). An unticked line stays in its place.
 */
export function stageOptionsHere(options, set, points, ctx, infoFn) {
  const left = new Set(LEFT_FILTERS.map(([value]) => value));
  return options.filter((o) => !(left.has(o.value) && set.has(o.value) && !points.some((p) => planFilterMatch(o.value, p, ctx, infoFn))));
}

/** A point matches when it fits any ticked stage value (bright on the plan, listed on «Точки»); an empty set — every point. */
export function stageMatch(set, point, ctx, infoFn) {
  return anyOf(set, (v) => planFilterMatch(v, point, ctx, infoFn));
}

/** The points drawn on the plan: those that pass the filters, plus the point in focus even when the filters hide it (spec 7 § 2.3). */
export function shownPoints(points, pass, focusId = null) {
  return points.filter((p) => pass(p) || (focusId != null && p.id === focusId));
}

/** «Под фильтры на этом чертеже точек нет»: filters are on, no plan mode, and no point of the drawing passes them. */
export function noneUnderFilters(points, pass, { active, mode = false }) {
  return !!active && !mode && !points.some(pass);
}
