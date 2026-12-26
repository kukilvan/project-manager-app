// Problems on points (ADR 0017, 0031): which shared problems fit a point, its open and solved marks, the write operations for marking, editing and solving, labels and counts.
// Pure; reached through src/domain/index.js. Problems come from the pool `pool_problems` (`ctx.problems`, deleted ones too), marks from the project
// subcollection `problemMarks` (`ctx.marksByPoint`, built by context.js). Used by the problem views, the «Точки» list, «Проект», the point merge and the seeding of src/app/shared.js.

// The example problems written into an empty `pool_problems` (src/app/shared.js); fixed ids, so two devices seeding at once make one set
export const EXAMPLE_PROBLEMS = [
  { id: 'pr_magnet', name: 'Магнит индикация', nameHe: 'מגנט חיווי', types: ['Дверь'], descs: [{ id: 'd_notdrilled', ru: 'Не просверлены двери', he: 'הדלתות לא קדוחות' }] },
  { id: 'pr_lock', name: 'Замок', nameHe: 'מנעול', types: ['Дверь'], descs: [{ id: 'd_nopower', ru: 'Нет питания на замке', he: 'אין מתח במנעול' }] },
  { id: 'pr_cable', name: 'Кабель', nameHe: 'כבל', types: [], descs: [{ id: 'd_damaged', ru: 'Кабель повреждён', he: 'כבל פגום' }, { id: 'd_short', ru: 'Кабель не дотянут', he: 'הכבל לא הושחל עד הסוף' }] },
  { id: 'pr_access', name: 'Доступ', nameHe: 'גישה', types: [], descs: [{ id: 'd_noaccess', ru: 'Нет доступа в помещение', he: 'אין גישה לחדר' }] },
];

// An open mark: not solved and not deleted
export const isOpenMark = (m) => !!m && !m.deleted && !m.solvedAt;

// The order of a point's marks: open first by marking time, newest first; then solved by solving time, newest first
export function sortMarks(marks) {
  return [...marks].sort((a, b) => {
    const oa = isOpenMark(a); const ob = isOpenMark(b);
    if (oa !== ob) return oa ? -1 : 1;
    return oa ? (b.markedAt || 0) - (a.markedAt || 0) : (b.solvedAt || 0) - (a.solvedAt || 0);
  });
}

// Live problems, by name (Russian)
export const liveProblems = (ctx) => [...(ctx.problems?.values() || [])].filter((p) => !p.deleted)
  .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ru'));

// A problem fits a point when its types are empty, list the point's type id, or list the group of the point's type («Дверь» covers every door type)
export function problemFits(problem, point, ctx) {
  const types = Array.isArray(problem?.types) ? problem.types : [];
  if (!types.length) return true;
  if (types.includes(point?.typeId)) return true;
  const group = String(ctx.types?.get(point?.typeId)?.group || '').trim();
  return !!group && types.includes(group);
}

// What the marking form offers for the selected points → { list, partial }: live problems that fit every point, by name;
// partial — some live problems were left out (the form shows the hint)
export function problemsForPoints(points, ctx) {
  const live = liveProblems(ctx);
  const list = live.filter((pr) => points.every((p) => problemFits(pr, p, ctx)));
  return { list, partial: list.length < live.length };
}

// All marks of a point in display order (open first)
export const marksOf = (point, ctx) => ctx.marksByPoint?.get(point?.id) || [];

// Invisible direction marks the phone's keyboard puts into Hebrew text
const MARKS = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
/** A text without invisible direction marks and double spaces */
export const plainText = (s) => String(s || '').replace(MARKS, '').replace(/\s+/g, ' ').trim();
/** Two descriptions are the same text: without invisible direction marks and double spaces */
export const sameText = (a, b) => plainText(a) === plainText(b);

/** What makes two marks of a point one problem (ADR 0031): the kind and the description, ready or own; no description is a description of its own */
export const problemKey = (mark) => `${mark.problemId}|${mark.text ? `t:${plainText(mark.text)}` : `d:${mark.descId || ''}`}`;

// The open problems of a point, several of one kind too; of duplicates (one problem marked offline by two members) only the newest mark
export function openProblemsOf(point, ctx) {
  const seen = new Set();
  return marksOf(point, ctx).filter((m) => isOpenMark(m) && !seen.has(problemKey(m)) && seen.add(problemKey(m)));
}
/** The kinds of the open problems of a point, each once: the names in «Точки», the filters «Проблемы» */
export const openKindsOf = (point, ctx) => [...new Set(openProblemsOf(point, ctx).map((m) => m.problemId))];

/** The open mark as it is now with its duplicates; [] — it is solved or deleted meanwhile */
export function openCopies(mark, ctx) {
  const open = marksOf({ id: mark.pointId }, ctx).filter(isOpenMark);
  const now = open.find((m) => m.id === mark.id);
  return now ? open.filter((m) => problemKey(m) === problemKey(now)) : [];
}

// A mark holds a ready description or own text, never both
const descFields = ({ descId, text }) => (text ? { descId: null, text } : { descId: descId || null, text: null });

// Marking: one operation per point. A problem already open on the point with the same description updates that mark (who and when); otherwise a new mark
// (no id: the repo gives one). choice: { problemId, descId, text, solver } — at most one of descId / text; solver — the fields of
// solver.js (solverFields), left out when «Кому решать» was not touched; by: { uid, name }.
export function markOps(pointIds, { problemId, descId = null, text = null, solver = null }, by, now, ctx) {
  const desc = descFields({ descId, text }); const key = problemKey({ problemId, ...desc });
  const stamp = { ...desc, ...solver, markedAt: now, markedBy: by?.uid || '', markedByName: by?.name || '' };
  return pointIds.map((pid) => {
    const open = marksOf({ id: pid }, ctx).find((m) => isOpenMark(m) && problemKey(m) === key);
    if (open) return { coll: 'problemMarks', id: open.id, data: stamp };
    return { coll: 'problemMarks', data: { pointId: pid, problemId, ...stamp, solvedAt: null, solvedBy: null, solvedByName: null } };
  });
}

/**
 * Changing one open problem, its duplicates too; choice — as in markOps. Who marked it and when stay, so the problem keeps its day.
 * → { ops } ([] — nothing changed) or { refuse }: 'gone' — solved or deleted meanwhile, 'taken' — the point has such an open problem already
 */
export function editOps(mark, { problemId, descId = null, text = null, solver = null }, ctx) {
  const copies = openCopies(mark, ctx);
  if (!copies.length) return { refuse: 'gone' };
  const data = { problemId, ...descFields({ descId, text }), ...solver };
  if (marksOf({ id: mark.pointId }, ctx).some((m) => isOpenMark(m) && !copies.includes(m) && problemKey(m) === problemKey(data))) return { refuse: 'taken' };
  return { ops: copies.filter((m) => Object.keys(data).some((k) => (m[k] ?? null) !== (data[k] ?? null))).map((m) => ({ coll: 'problemMarks', id: m.id, data })) };
}

const solvedBy = (by, now) => ({ solvedAt: now, solvedBy: by?.uid || '', solvedByName: by?.name || '' });
/** Solving one problem of one point: its mark with the duplicates, not the others of its kind */
export const solveMarkOps = (mark, by, now, ctx) => openCopies(mark, ctx).map((m) => ({ coll: 'problemMarks', id: m.id, data: solvedBy(by, now) }));

// Solving for several points: every open mark of the kind (problemId null — of every kind) on the points
export function solveOps(pointIds, problemId, by, now, ctx) {
  const data = solvedBy(by, now);
  return pointIds.flatMap((pid) => marksOf({ id: pid }, ctx)
    .filter((m) => isOpenMark(m) && (problemId == null || m.problemId === problemId))
    .map((m) => ({ coll: 'problemMarks', id: m.id, data })));
}

// Names in the display language: Hebrew UI — the Hebrew name and description; any other — Russian (reference lists have no English)
export const problemName = (problem, lang = 'ru') => (problem ? String((lang === 'he' && problem.nameHe) || problem.name || problem.id || '') : '');
export const descText = (desc, lang = 'ru') => (desc ? String((lang === 'he' && desc.he) || desc.ru || '') : '');

/** One more ready description of a problem → { descs, id }: the list to save and the description to choose; one with the same two texts is taken instead, descs is null then */
export function withDesc(problem, { id, ru, he }) {
  const descs = problem?.descs || [];
  const same = descs.find((d) => !d.deleted && sameText(d.ru, ru) && sameText(d.he, he));
  return same ? { descs: null, id: same.id } : { descs: [...descs, { id, ru, he }], id };
}

// The description of a mark: own text as written, or the ready description (deleted ones too), or ''
export function markDesc(mark, ctx, lang = 'ru') {
  if (mark?.text) return String(mark.text);
  if (!mark?.descId) return '';
  const d = (ctx.problems?.get(mark.problemId)?.descs || []).find((x) => x.id === mark.descId);
  return descText(d, lang);
}
// The name of a mark's problem (a deleted problem still has its name; an unknown one shows its id)
export const markName = (mark, ctx, lang = 'ru') => problemName(ctx.problems?.get(mark?.problemId), lang) || String(mark?.problemId || '');

// «<problem>: <description>» or «<problem>»
export function problemLabel(mark, ctx, lang = 'ru') {
  const name = markName(mark, ctx, lang); const desc = markDesc(mark, ctx, lang);
  return desc ? `${name}: ${desc}` : name;
}

// Open problems over the points → { points: points with an open problem, marks: open problems, byProblem: Map problemId → points (a point counts once per kind) }
export function problemCounts(points, ctx) {
  const byProblem = new Map(); let n = 0; let marks = 0;
  points.forEach((p) => {
    const open = openProblemsOf(p, ctx); if (!open.length) return;
    n += 1; marks += open.length;
    openKindsOf(p, ctx).forEach((id) => byProblem.set(id, (byProblem.get(id) || 0) + 1));
  });
  return { points: n, marks, byProblem };
}

// A Cyrillic letter in own text (own text goes to the management sheet in Hebrew; Latin letters and digits are allowed)
export const hasCyrillic = (s) => /[Ѐ-ӿ]/.test(String(s || ''));
