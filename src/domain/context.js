// Builds the calculation context: lookup indexes over a project's data. Softly deleted records (deleted: true) are skipped.
// Pure; reached through src/domain/index.js. `data.shared` holds the pool's shared lists (shared.js); without it only the project's old lists are seen.
// Problem marks (`data.problemMarks`, ADR 0017) and cable faults (`data.cableFaults`, ADR 0025) are indexed by point in the order of problems.js and cablefaults.js, photos (`data.photos`, ADR 0030) in that of photos.js;
// those of deleted points are left out. Photos of free places of the plan are indexed by place (photoplaces.js).
import { sharedView } from './shared.js';
import { sortMarks } from './problems.js';
import { sortFaults } from './cablefaults.js';
import { sortPhotos, isShownPhoto, isPlacePhoto } from './photos.js';
const live = (arr) => (arr || []).filter((x) => !x.deleted);
const byId = (arr) => new Map(live(arr).map((x) => [x.id, x]));
// Live records with a `pointId` → Map point id → its records in the given order; only points that exist
function byPoint(arr, points, sort) {
  const out = new Map();
  live(arr).forEach((x) => {
    if (!points.has(x.pointId)) return;
    if (!out.has(x.pointId)) out.set(x.pointId, []);
    out.get(x.pointId).push(x);
  });
  out.forEach((list, id) => out.set(id, sort(list)));
  return out;
}
// The work of a record about the past: the living one, else the deleted one; undefined — erased for good, or never there
export const workOf = (ctx, id) => ctx.catalog.get(id) ?? ctx.goneWorks?.get(id);
// The context in which a deleted work is in the catalog again: what a report line counts on a point is in the tasks of its work
export const ctxWith = (ctx, id) => (!ctx.catalog.has(id) && ctx.goneWorks?.has(id) ? { ...ctx, catalog: new Map(ctx.catalog).set(id, ctx.goneWorks.get(id)) } : ctx);
// The cables of the point a report entry names (`portIdx`); undefined — the whole point
const portIdxOf = (entry, pointId) => { const q = Array.isArray(entry.portIdx) ? entry.portIdx.find((x) => x && x.id === pointId) : null; return Array.isArray(q?.i) ? q.i : undefined; };

export function buildContext(data) {
  const ctx = {
    projects: byId(data.projects),
    points: byId(data.points),
    days: byId(data.days),
    entries: byId(data.entries),
    catalog: byId(data.catalog),
    // works deleted from the list: only texts about the past read them (workOf), pickers and statuses do not
    goneWorks: new Map((data.catalog || []).filter((x) => x.deleted).map((x) => [x.id, x])),
    types: byId(data.types),
    cables: byId(data.cables),
    devices: byId(data.devices),
    configs: byId(data.configs),
    units: byId(data.units),
    // shared lists (ADR 0016): the pool over the project's old list; deleted pool items stay for lookups, pickers use choiceList
    culprits: sharedView(data.culprits, data.shared?.culprits),
    delayReasons: sharedView(data.delayReasons, data.shared?.delayReasons),
    // problems of the shared pool, deleted ones too (marks keep their label)
    problems: new Map((data.shared?.problems || []).filter((x) => x?.id != null).map((x) => [x.id, x])),
    // roles of the shared pool, deleted ones too (roleOf of contacts.js tells them apart)
    roles: new Map((data.shared?.roles || []).filter((x) => x?.id != null).map((x) => [x.id, x])),
    // sections and places of works (worklook.js), one list for all projects
    workLooks: new Map((data.shared?.workLooks || []).filter((x) => x?.id != null).map((x) => [x.id, x])),
    marksByPoint: null,
    faultsByPoint: null,
    photosByPoint: null,
    photosByPlace: null,
    todos: byId(data.todos),
    notes: byId(data.notes),
    contacts: byId(data.contacts),
    pulls: byId(data.pulls),
    cabinetSettings: live(data.cabinetSettings),
    journalByPoint: new Map(),
  };
  // Journal: one row = point × work. Rows without an entry are «edits» (the date and the work are stored in the row itself).
  // idx — the cables the row is about (undefined — all of them), at — the time of the record: which of two rows of one date is later.
  live(data.journal).forEach((row, order) => {
    const point = ctx.points.get(row.pointId);
    if (!point) return;
    let resolved;
    if (row.entryId) {
      const entry = ctx.entries.get(row.entryId);
      const day = entry && ctx.days.get(entry.dayId);
      if (!entry || !day) return; // entry or day deleted: the row is not counted
      resolved = { date: day.date, action: entry.workType, workId: entry.workId, cableId: entry.cableId, deviceIds: entry.deviceIds, result: entry.result, ports: Array.isArray(entry.portQty) ? (entry.portQty.find((q) => q && q.id === row.pointId)?.v ?? undefined) : undefined, projectId: day.projectId, by: entry.updatedBy || entry.createdBy,
        idx: portIdxOf(entry, row.pointId), at: entry.checkedAt ?? entry.createdAt, entryId: row.entryId };
    } else {
      resolved = {
        date: row.editDate, workId: row.editWorkId, cableId: row.editCableId, deviceIds: row.editDeviceIds, action: ctx.catalog.get(row.editWorkId)?.workType,
        result: undefined, projectId: point.projectId, by: row.updatedBy || row.createdBy,
        idx: undefined, at: row.createdAt, entryId: undefined,
      };
    }
    const full = { id: row.id, pointId: row.pointId, order, fromEdit: !row.entryId, ...resolved };
    if (!ctx.journalByPoint.has(row.pointId)) ctx.journalByPoint.set(row.pointId, []);
    ctx.journalByPoint.get(row.pointId).push(full);
  });
  // Problem marks: one list per existing point, open first (newest marked), then solved (newest solved)
  ctx.marksByPoint = byPoint(data.problemMarks, ctx.points, sortMarks);
  // Cable faults: the same, open first (newest marked), then closed (newest closed)
  ctx.faultsByPoint = byPoint(data.cableFaults, ctx.points, sortFaults);
  // Photos of the points and of their problems, in the order they were taken
  ctx.photosByPoint = byPoint((data.photos || []).filter(isShownPhoto), ctx.points, sortPhotos);
  // Photos of free places of the plan: place.id → its photos, in the same order
  ctx.photosByPlace = new Map();
  sortPhotos((data.photos || []).filter((p) => isShownPhoto(p) && isPlacePhoto(p))).forEach((p) => ctx.photosByPlace.set(p.place.id, [...(ctx.photosByPlace.get(p.place.id) || []), p]));
  return ctx;
}
