// The look of works: sections of a work type and the place of a work in the lists, one shared list for all projects (idea 035, ADR 0033).
// Pure; reached through src/domain/index.js. The list is the pool kind `workLooks` (`ctx.workLooks`, Map id → record; a missing one is an empty list). Two kinds of records:
//   a work     { id: <the work's id>, sectionId, order }
//   a section  { id: 'sec_…', section: true, workType, name, order }
// A section is taken away by an empty name, not by `deleted`: that mark belongs to the administrator (the rules of the shared lists), a section to everybody.
// Used by batchworks.js, src/app/views/worklist.js (the window «Работа» and «Каталог работ») and the work's form in settings.js.
//
// Contents:
// - sectionsOf(), sectionOf(), sectionByName() — the sections of a type, the one of a work
// - workParts(), worksInOrder() — works of one type as the lists show them
// - moveWork(), moveSection() — what «▲» and «▼» write; sectionPatch(), newSection(), REMOVED_SECTION — what the forms write

const all = (looks) => (looks instanceof Map ? [...looks.values()] : looks || []);
const rec = (looks, id) => (looks instanceof Map ? looks.get(id) : (looks || []).find((x) => x.id === id));
const isLive = (x) => !!x && x.section === true && !x.deleted && !!String(x.name || '').trim();
const place = (x) => (Number.isFinite(x?.order) ? x.order : null);
const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ru') || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
// Placed ones by their place, the others after them by name; `placeOf(x)` → number or null
const sorted = (list, placeOf) => [...list].sort((a, b) => {
  const pa = placeOf(a); const pb = placeOf(b);
  if (pa === null || pb === null) return pa === pb ? byName(a, b) : pa === null ? 1 : -1;
  return pa - pb || byName(a, b);
});

/** The sections of a work type in their order */
export const sectionsOf = (looks, workType) => sorted(all(looks).filter((x) => isLive(x) && x.workType === workType), place);
/** The section of a work; null — none: not given, deleted, or of another type (the type of the work was changed) */
export function sectionOf(work, looks) {
  const s = rec(looks, rec(looks, work.id)?.sectionId);
  return isLive(s) && s.workType === work.workType ? s : null;
}
/** A section of the type with this name, whatever its case; exceptId — the one being renamed */
export const sectionByName = (looks, workType, name, exceptId) =>
  sectionsOf(looks, workType).find((s) => s.id !== exceptId && s.name.trim().toLowerCase() === String(name).trim().toLowerCase()) || null;

// The place of a work counts only in the part it was given in: a work whose section is gone stands after the placed ones, by name
const workPlace = (looks) => (w) => { const r = rec(looks, w.id); return (r?.sectionId || '') === (sectionOf(w, looks)?.id || '') ? place(r) : null; };

/** Works of one type → [{ section, works }]: the sections in their order, then the works without one (section: null). empty — sections without a work too */
export function workParts(works, looks, workType, { empty = false } = {}) {
  const own = works.filter((w) => w.workType === workType); const placeOf = workPlace(looks);
  const part = (section) => ({ section, works: sorted(own.filter((w) => (sectionOf(w, looks)?.id ?? null) === (section?.id ?? null)), placeOf) });
  const rest = part(null);
  return [...sectionsOf(looks, workType).map(part).filter((p) => empty || p.works.length), ...(rest.works.length ? [rest] : [])];
}
/** The same works in one row */
export const worksInOrder = (works, looks, workType) => workParts(works, looks, workType).flatMap((p) => p.works);

// «▲» (step -1) and «▼» (step 1) in a list as it is shown → Map id → new place. Only the moved one is written when its neighbors have places: two people who move
// different works at once do not undo each other, and works of the section that this project does not have keep theirs.
function places(list, id, step, placeOf) {
  const i = list.findIndex((x) => x.id === id); const to = i + step;
  const out = new Map();
  if (i < 0 || to < 0 || to >= list.length) return out;
  const wanted = [...list]; wanted.splice(to, 0, ...wanted.splice(i, 1));
  // what stands before it needs a place too, or it would stay behind
  let last = null;
  wanted.slice(0, to).forEach((x) => { let p = placeOf(x); if (p === null) { p = (last ?? 0) + 1; out.set(x.id, p); } last = p; });
  const next = to + 1 < wanted.length ? placeOf(wanted[to + 1]) : null;
  const own = last === null ? (next === null ? 1 : next - 1) : next === null ? last + 1 : (last + next) / 2;
  if ((last === null || own > last) && (next === null || own < next)) { out.set(id, own); return out; }
  // equal neighbors (two phones at once) or no number left between them: the placed ones and the moved one are numbered anew
  const end = wanted.reduce((n, x, k) => (k <= to || placeOf(x) !== null ? k : n), to);
  out.clear();
  wanted.slice(0, end + 1).forEach((x, k) => { if (placeOf(x) !== k + 1 || x.id === id) out.set(x.id, k + 1); });
  return out;
}

/** A work moves inside its part → [{ id, data }]; [] — it is at the edge or not there. works — the works of the project */
export function moveWork(works, looks, id, step) {
  const work = works.find((w) => w.id === id); if (!work) return [];
  const section = sectionOf(work, looks)?.id || '';
  const part = workParts(works, looks, work.workType).find((p) => (p.section?.id || '') === section);
  // a place left by a former section is replaced together with the section itself
  return [...places(part.works, id, step, workPlace(looks))].map(([key, order]) => ({ id: key, data: { order, ...((rec(looks, key)?.sectionId || '') === section ? {} : { sectionId: section }) } }));
}
/** A section moves among those of its type → [{ id, data }] */
export function moveSection(looks, id, step) {
  return [...places(sectionsOf(looks, rec(looks, id)?.workType), id, step, place)].map(([key, order]) => ({ id: key, data: { order } }));
}

/** «Раздел» of the work's form → what to write, null — nothing changed. The work goes after the placed ones of its new part */
export function sectionPatch(work, looks, sectionId) {
  const chosen = sectionId || '';
  return (sectionOf(work, looks)?.id || '') === chosen ? null : { sectionId: chosen, order: null };
}
/** A new section stands last */
export const newSection = (looks, workType, name) => ({ section: true, workType, name: String(name).trim(), order: sectionsOf(looks, workType).reduce((n, s) => Math.max(n, place(s) ?? 0), 0) + 1, deleted: false });
/** What «Удалить» of a section writes */
export const REMOVED_SECTION = { name: '' };
