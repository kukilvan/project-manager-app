// «Открытые проблемы»: one row per open problem of one point, their order and age, what the funnel and the search leave, which ticks stay and what «Кому решать» and «Решено» write (spec 13 § 2).
// Pure; reached through src/domain/index.js. A problem is open by problems.js, its solver and the day it was added by solver.js; the search itself is pointsearch.js. Used by src/app/views/problemlist.js.
//
// Contents:
// - problemRows(ctx) — the rows, newest on top; daysSince(), ageText(days, lang) — how old a problem is
// - solverKey(), solverChoices(rows), problemCountsOf(rows), photoChoices(rows) — the values of the filters; shownRows(rows, filters, found) — what stays on the screen
// - keepTicks(ticks, rows) — a tick of a row that is not seen is taken off
// - rowMarks(), commonChoice(), solveRowsOps() — the marks of ticked rows, the choice they share and the write of «Решено»
import { openProblemsOf, openCopies, solveMarkOps } from './problems.js';
import { solverOf, choiceOf, addedAt } from './solver.js';
import { compareLabels } from './points.js';
import { anyOf, rackMatch, typeSetMatch } from './filters.js';
import { photosOfMark } from './photos.js';

/** Every open problem of every point → [{ key, point, mark, solver, added, photos }], the newest on top, ties by the point's name; key — the mark, a point may have several problems of one kind */
export function problemRows(ctx) {
  return [...ctx.points.values()]
    .flatMap((point) => openProblemsOf(point, ctx).map((mark) => ({ key: mark.id, point, mark, solver: solverOf(mark, ctx), added: addedAt(mark), photos: photosOfMark(mark, ctx) })))
    .sort((a, b) => b.added - a.added || compareLabels(a.point.label, b.point.label) || compareLabels(a.point.cabinet ?? '', b.point.cabinet ?? '') || (a.key < b.key ? -1 : 1));
}

/** The calendar day of a moment on this phone, as a number of days */
export const calendarDay = (ms) => { const d = new Date(ms); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
/** Calendar days from the day `ms` to the day `now`; a later `ms` (another phone's clock) counts as today */
export const daysSince = (ms, now) => Math.max(0, calendarDay(now) - calendarDay(ms));

/** «сегодня», «1 день», «3 дня», «12 дней» in the language of the screen */
export function ageText(days, lang = 'ru') {
  if (lang === 'he') return days === 0 ? 'היום' : days === 1 ? 'יום אחד' : days === 2 ? 'יומיים' : `${days} ימים`;
  if (lang === 'en') return days === 0 ? 'today' : `${days} ${days === 1 ? 'day' : 'days'}`;
  if (days === 0) return 'сегодня';
  const last = days % 10; const tens = days % 100;
  return `${days} ${last === 1 && tens !== 11 ? 'день' : last >= 2 && last <= 4 && (tens < 12 || tens > 14) ? 'дня' : 'дней'}`;
}

// ---------- the filters ----------
export const NO_SOLVER = '__none';
/** The value of the filter «Кому решать»: a person, a role without a person (also of a person who is gone) or «не указано» */
export const solverKey = (solver) => (solver?.kind === 'person' ? `c:${solver.id}` : solver?.role ? `r:${solver.role.id || solver.role.name}` : NO_SOLVER);

/** The solvers of the rows → [{ value, solver, count }]: the people, then the roles without a person, then «не указано» (solver null) */
export function solverChoices(rows) {
  const by = new Map();
  rows.forEach(({ solver }) => {
    const value = solverKey(solver);
    const own = value === NO_SOLVER ? null : solver.kind === 'person' ? solver : { ...solver, kind: 'role', id: null };
    const at = by.get(value) || by.set(value, { value, solver: own, count: 0 }).get(value);
    at.count += 1;
  });
  const group = (c) => (c.value === NO_SOLVER ? 2 : c.solver.kind === 'person' ? 0 : 1);
  const name = (c) => (c.solver?.kind === 'person' ? c.solver.name : c.solver?.role?.name || '');
  return [...by.values()].sort((a, b) => group(a) - group(b) || String(name(a)).localeCompare(String(name(b)), 'ru'));
}

/** The counts of the rows in the shape of problemCounts(), for problemOptions() of filters.js; here a kind counts its rows, as every filter of this list does */
export function problemCountsOf(rows) {
  const byProblem = new Map(); rows.forEach(({ mark }) => byProblem.set(mark.problemId, (byProblem.get(mark.problemId) || 0) + 1));
  return { points: new Set(rows.map((r) => r.point.id)).size, marks: rows.length, byProblem };
}

/** The values of the filter «Фото», in the shape of the filter window; none when no row has a photo */
export function photoChoices(rows) {
  const n = rows.filter((r) => r.photos.length).length;
  return n ? [{ value: 'yes', text: 'С фото', count: n }, { value: 'no', text: 'Без фото', count: rows.length - n }] : [];
}

/**
 * The rows left on the screen. filters — { solver, prob, cab, type, photo }: sets, an empty one passes everything; found — the ids of the points the search found,
 * null — nothing is searched for
 */
export const shownRows = (rows, filters, found = null) => rows.filter((r) => (!found || found.has(r.point.id))
  && anyOf(filters.solver, (v) => v === solverKey(r.solver)) && anyOf(filters.prob, (v) => v === r.mark.problemId)
  && rackMatch(filters.cab, r.point) && typeSetMatch(filters.type, r.point) && anyOf(filters.photo, (v) => (v === 'yes') === r.photos.length > 0));

/** What is seen is what is acted on: the ticks of the rows that are on the screen (spec 13 D5) */
export const keepTicks = (ticks, rows) => new Set(rows.filter((r) => ticks.has(r.key)).map((r) => r.key));

// ---------- the ticked rows ----------
/** Every open mark behind the rows: two members may have marked one problem offline, and both marks get the same */
export const rowMarks = (rows, ctx) => rows.flatMap((r) => openCopies(r.mark, ctx));

/** The choice of the window «Кому решать» all the rows have: a choice, null — all «не указано», undefined — they differ */
export function commonChoice(rows, ctx) {
  const all = rowMarks(rows, ctx).map(choiceOf); const first = all[0];
  if (!all.length) return undefined;
  return all.every((c) => c?.contactId === first?.contactId && c?.roleId === first?.roleId) ? first : undefined;
}

/** «✔ Решено» for the rows: each closes its own problem, not the others of the kind */
export const solveRowsOps = (rows, by, now, ctx) => rows.flatMap((r) => solveMarkOps(r.mark, by, now, ctx));
