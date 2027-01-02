// What the live page says about a point, a problem and a photo, as plain data: a card, the rows of «Проблемы», the photos behind a camera, the files worth loading (spec 14 § 6.4, § 7.2).
// Pure, from the extract alone; the texts are in texts.js. Drawn by card.js, problems.js, photos.js and plan.js; the order of the files is used by loading.js.
// A point is known here by its number in the extract; the number changes with the data, so what stays open on the screen is kept by the point's `id`.
//
// Contents:
// - ageOf(since, today, lang) — how old a problem is; solverOf(extract, problem, lang) — who solves it
// - placeOf(extract, n) — the mark of a point on the sheets
// - problemRows(extract) — every open problem of every point, the newest on top
// - cardOf(extract, n, lang, today) — what the card shows
// - pointShots(), problemShots(), markShots(), placeShots() — photos with what stands over them on the full screen
// - filesOf(extract) — the photos in the order they are loaded
import { ageText } from '../domain/problemlist.js';
import { daysBetween } from '../domain/urgent.js';
import { compareLabels } from '../domain/points.js';
import { nameIn, statusText } from './texts.js';

/** «2026-12-28» → «28.12.2026» */
export const dateText = (day) => (day ? day.split('-').reverse().join('.') : '');
/** Days of Israel, as `since` of the extract is. → { age: «3 дня», since: «30.12.2026» } — no date for today and yesterday; null — the day is not known. A later day (the clock of this phone is behind) counts as today */
export function ageOf(since, today, lang) {
  if (!since) return null;
  const days = Math.max(0, daysBetween(since, today));
  return { age: ageText(days, lang), since: days > 1 ? dateText(since) : '' };
}

/** → { who: «Электрик, Моше», phone — as it was typed, call — for `tel:` }; null — nobody is named. A number that cannot be called is not in the extract at all */
export function solverOf(extract, problem, lang) {
  const role = problem.role === undefined ? '' : nameIn(lang, extract.roles[problem.role]); const name = (lang === 'he' && problem.nameHe) || problem.name || '';
  const who = [role, name].filter(Boolean).join(', ');
  return who || problem.call ? { who, phone: problem.phone || '', call: problem.call || '' } : null;
}
const kindOf = (extract, problem, lang) => nameIn(lang, extract.kinds[problem.kind]);
const wordsOf = (problem, lang) => problem.text || (problem.desc ? nameIn(lang, problem.desc) : '');
const problemView = (extract, problem, lang, today) => ({ kind: kindOf(extract, problem, lang), text: wordsOf(problem, lang), solver: solverOf(extract, problem, lang), age: ageOf(problem.since, today, lang) });

/** → the mark of extract.marks the point stands on, or null */
export const placeOf = (extract, n) => extract.marks.find((m) => m.points.includes(n)) || null;
const typeName = (extract, p, lang) => (p.type === undefined ? '' : nameIn(lang, extract.types[p.type]));

/** → [{ n, problem }]: the newest on top, those of one day by the label and the rack, as «Открытые проблемы» of the app */
export const problemRows = (extract) => extract.points.flatMap((p, n) => (p.problems || []).map((problem) => ({ n, problem })))
  .sort((a, b) => {
    const [p, q] = [extract.points[a.n], extract.points[b.n]]; const [x, y] = [a.problem.since || '', b.problem.since || ''];
    return (x === y ? 0 : x < y ? 1 : -1) || compareLabels(p.label, q.label) || compareLabels(p.rack || '', q.rack || '') || a.n - b.n;
  });
/** One row of «Проблемы» */
export function rowOf(extract, { n, problem }, lang, today) {
  const p = extract.points[n]; const mark = placeOf(extract, n);
  return { label: p.label, type: typeName(extract, p, lang), drawing: mark ? extract.drawings[mark.drawing].name : '', ...problemView(extract, problem, lang, today), shots: problemShots(extract, n, problem, lang) };
}

/** What is empty is '' or []; works — { done, total — of the works, list: [{ name, done, part: [1, 2] | null }] }, null — the point has none */
export function cardOf(extract, n, lang, today) {
  const p = extract.points[n]; const works = (p.works || []).map(([work, done, total]) => ({ name: nameIn(lang, extract.works[work]), done: done >= total, part: done < total && total !== 1 ? [done, total] : null }));
  return {
    label: p.label, color: p.color, ready: p.kind === 'ready', type: typeName(extract, p, lang), rack: p.rack || '', floor: p.floor || '', status: statusText(lang, p.status), placed: !!placeOf(extract, n),
    problems: (p.problems || []).map((m) => ({ ...problemView(extract, m, lang, today), shots: problemShots(extract, n, m, lang) })),
    works: works.length ? { done: works.filter((w) => w.done).length, total: works.length, list: works } : null,
    shots: pointShots(extract, n, lang),
  };
}

// ---------- photos ----------
// { photo, label — of the point, '' for a photo of a place; problem — its kind and words }
export const pointShots = (extract, n) => (extract.points[n].photos || []).map((photo) => ({ photo, label: extract.points[n].label, problem: '' }));
export const problemShots = (extract, n, problem, lang) => (problem.photos || []).map((photo) => ({ photo, label: extract.points[n].label, problem: [kindOf(extract, problem, lang), wordsOf(problem, lang)].filter(Boolean).join(' · ') }));
export const placeShots = (place) => place.photos.map((photo) => ({ photo, label: '', problem: '' }));
/** The photos behind the camera of a mark: of its points and of their open problems, by day; one that several of them share is there once */
export function markShots(extract, points, lang) {
  const files = new Set(); const all = points.flatMap((n) => [...pointShots(extract, n), ...(extract.points[n].problems || []).flatMap((m) => problemShots(extract, n, m, lang))]);
  return all.filter((s) => !files.has(s.photo.file) && files.add(s.photo.file)).sort((a, b) => ((a.photo.day || '') < (b.photo.day || '') ? -1 : (a.photo.day || '') > (b.photo.day || '') ? 1 : 0));
}

/** → { small, full }: names of photos, each once. small — all of them, those of the problems first; full — those of open problems, the newest photo first */
export function filesOf(extract) {
  const ofProblems = problemRows(extract).flatMap(({ problem }) => problem.photos || []);
  const all = [...ofProblems, ...extract.points.flatMap((p) => p.photos || []), ...(extract.places || []).flatMap((p) => p.photos)];
  const names = (list) => [...new Set(list.map((p) => p.file))]; const day = (p) => p.day || '';
  return { small: names(all), full: names([...ofProblems].sort((a, b) => (day(a) === day(b) ? 0 : day(a) < day(b) ? 1 : -1))) };
}
