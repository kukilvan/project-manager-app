// What one tap of the checks window writes and how it is taken back: a check of one cable, the port labels of a point, a cable fault (spec 10 § 2.6, § 3.5, ADR 0025).
// Pure. Every operation returns { ops, undo, at }: `ops` go into one repo.save, `undo` are the ops that bring back what was there before; canUndo() says whether they still may be written.
// The first argument of an operation is `env`:
//   ctx — the context; get(coll, id) — the stored record, a deleted one too (repo.cacheGet); by — { uid, name }; now — ms; date — today, YYYY-MM-DD;
//   project — the current project (its helper goes into a new day); newId() — a random id.
// The caller checks a day off (todayBlocked) before it. A day created by a tap stays when the tap is undone or taken back: another phone may have written into it already.
import { pointInfo } from './status.js';
import { BAD_RESULT, isOpenFault, latestFirst } from './cablefaults.js';
import { defaultPortLabels, stuckPortsOf, cableShortName } from './rack.js';
import { reachedCables } from './compose.js';
import { compareLabels } from './points.js';
import { deepEqual } from './pbwrite.js';

const LIVE = { deleted: false, deletedAt: null, deletedBy: null, deletedByName: null };
const gone = ({ by, now }) => ({ deleted: true, deletedAt: now, deletedBy: by.uid, deletedByName: by.name });
const removal = (env, coll, id) => ({ coll, id, action: 'delete', data: gone(env) });
const sorted = (set) => [...set].sort((a, b) => a - b);
const isWindow = (entry) => entry?.src === 'checks';
const faultsOf = (env, point) => env.ctx.faultsByPoint?.get(point.id) || [];

// ---------- undo ----------
// Only the fields the tap writes are put back, so a change of another field made meanwhile is not lost; a record the tap created is removed
function tap(env, ops) {
  const undo = ops.filter((op) => op.coll !== 'days').map((op) => {
    const before = env.get(op.coll, op.id);
    if (!before) return removal(env, op.coll, op.id);
    const keys = [...Object.keys(op.data), ...(op.coll === 'entries' ? ['snap'] : [])];   // snap — the line of the entry as it was saved then (repo.save writes it)
    return { coll: op.coll, id: op.id, action: 'rollback', data: Object.fromEntries(keys.map((k) => [k, before[k] ?? null])) };
  });
  return { ops, undo, at: env.now };
}
/**
 * Whether the tap may still be undone: every record holds what the tap wrote, and nobody else has saved the entry or the fault after it.
 * Contents are compared, not only the time of the change: the clocks of two phones differ.
 */
export function canUndo({ ops, at }, { get, by }) {
  return ops.every((op) => {
    if (op.coll === 'days') return true;
    const cur = get(op.coll, op.id); if (!cur) return false;
    if (['entries', 'cableFaults'].includes(op.coll) && cur.updatedBy && cur.updatedBy !== by.uid && (cur.updatedAt || 0) > at) return false;
    return Object.keys(op.data).every((k) => deepEqual(cur[k] ?? null, op.data[k] ?? null));
  });
}

// ---------- the records of a tap ----------
/**
 * Today's day for a tap → { id, ops }: the live day of the date, else a new one with the fixed id `d<date>`, so two phones offline make one day (D8).
 * The fixed id is taken by a deleted day, or by a day moved to another date → a random id: the removed checks do not come back.
 */
export function dayForTap({ ctx, get, date, project, newId }) {
  const live = [...ctx.days.values()].filter((d) => d.date === date).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))[0];
  if (live) return { id: live.id, ops: [] };
  const fixed = `d${date}`; const own = get('days', fixed);
  if (own && !own.deleted && own.date === date) return { id: fixed, ops: [] };   // just created, the context has not caught up yet
  const id = own ? newId() : fixed;
  return { id, ops: [{ coll: 'days', id, data: { date, helper: project?.helper || 'сам', helperHe: project?.helperHe || 'сам' } }] };
}
// a window entry and its journal row; a removed one with the same id is revived
const entryOps = (env, id, data, pointId) => [
  { coll: 'entries', id, data: { ...data, pointIds: [pointId], src: 'checks', checkedAt: env.now, ...LIVE } },
  { coll: 'journal', id: `${id}_${pointId}`, data: { entryId: id, pointId, ...LIVE } },
];
// today's check of cable i → { id, ops }
function checkOps(env, point, i, result) {
  const { workId } = pointInfo(point, env.ctx).cables7; const day = dayForTap(env);
  const id = `${day.id}_${workId}_${point.id}_${i}`;
  return { id, ops: [...day.ops, ...entryOps(env, id, { dayId: day.id, workType: 'Проверка', workId, portIdx: [{ id: point.id, i: [i] }], portQty: [{ id: point.id, v: 1 }], result }, point.id)] };
}
export const closeOps = (env, faults, solvedEntry) => faults.filter(isOpenFault)
  .map((f) => ({ coll: 'cableFaults', id: f.id, data: { solvedAt: env.now, solvedBy: env.by.uid, solvedByName: env.by.name, solvedEntry } }));

/** «ОК»: cable i works — today's check «Работает»; every open fault of the cable is closed by it */
export function okOps(env, point, i) {
  const check = checkOps(env, point, i, 'Работает');
  return tap(env, [...check.ops, ...closeOps(env, faultsOf(env, point).filter((f) => f.i === i), check.id)]);
}

/** «✔ Решено»: as «ОК»; a cable the point no longer has, or one without a check work, is only closed — there is nothing to check */
export function solveOps(env, point, i) {
  const { workId, states } = pointInfo(point, env.ctx).cables7;
  if (workId && i < states.length) return okOps(env, point, i);
  return tap(env, closeOps(env, faultsOf(env, point).filter((f) => f.i === i), null));
}

// The marks of a fault in their stored form: sorted, a pin order without a swap is null, a short needs two wires
function marksOf({ side, std, cut = [], pin = null, shorts = [], note = '' }) {
  return { side, std, cut: sorted(new Set(cut)), pin: pin && pin.some((w, k) => w !== k + 1) ? [...pin] : null,
    shorts: shorts.map((s) => ({ w: sorted(new Set(s.w)) })).filter((s) => s.w.length > 1), note: String(note ?? '').trim() };
}
/**
 * «Ошибка»: cable i is faulty. marks — { side, std, cut, pin, shorts, note } of the fault window; null — a failed check without details.
 * check: true (the checks window) — today's check «Не работает» is recorded too (D7); false (the list, the point card) — only the fault.
 * The newest open fault of the cable is updated, else a new one is made. When the cable failed in a check of the whole point, the fault becomes its details (`coversEntry`).
 */
export function faultOps(env, point, i, marks, { check = true } = {}) {
  const { last, states } = pointInfo(point, env.ctx).cables7;
  const done = check ? checkOps(env, point, i, BAD_RESULT) : null;
  const ops = done ? [...done.ops] : [];
  if (marks) {
    const open = faultsOf(env, point).find((f) => f.i === i && isOpenFault(f)); const row = last[i];
    const data = { ...marksOf(marks), ...(done ? { checkEntry: done.id } : {}), ...(row?.entryId && !row.idx && row.result === BAD_RESULT ? { coversEntry: row.entryId } : {}) };
    ops.push(open ? { coll: 'cableFaults', id: open.id, data } : { coll: 'cableFaults', id: env.newId(), data: {
      pointId: point.id, i, name: defaultPortLabels(point.label, states.length)[i] ?? point.label, checkEntry: null, coversEntry: null, ...data,
      markedAt: env.now, markedBy: env.by.uid, markedByName: env.by.name, solvedAt: null, solvedBy: null, solvedByName: null, solvedEntry: null, deleted: false } });
  }
  return tap(env, ops);
}

/** «Шилют»: the labels of the ports not stuck yet, for the whole point; a second tap of the same day adds its ports to today's entry */
export function labelOps(env, point) {
  const info = pointInfo(point, env.ctx); const { labelWorkId, states } = info.cables7;
  const all = states.map((_, i) => i); const stuck = stuckPortsOf(point, env.ctx, info);
  const left = all.filter((i) => !stuck.has(i)); const fresh = left.length ? left : all;   // all ports are marked but the work is not done: the marks have no record behind them
  const day = dayForTap(env); const id = `${day.id}_${labelWorkId}_${point.id}`;
  const today = env.get('entries', id);
  const had = today && !today.deleted ? (today.portIdx || []).find((q) => q.id === point.id)?.i || [] : [];
  const ports = sorted(new Set([...had, ...fresh]));
  return tap(env, [...day.ops,
    ...entryOps(env, id, { dayId: day.id, workType: 'Шилют', workId: labelWorkId, portIdx: [{ id: point.id, i: ports }], portQty: [{ id: point.id, v: ports.length }] }, point.id),
    { coll: 'points', id: point.id, data: { shStuck: sorted(new Set([...stuck, ...fresh])) } }]);
}

// ---------- the ordinary forms (§ 7) ----------
/**
 * The points a saved entry records «Работает» for anew → ids: all of them for a new entry and for one changed from «Не работает» or from another work,
 * else only the points added to it. entry — the entry as it was (null — new); data — { workId, pointIds, result } being saved.
 */
export function newlyWorking(entry, { workId, pointIds, result }) {
  if (result === BAD_RESULT) return [];
  if (!entry || entry.workId !== workId || entry.result === BAD_RESULT) return pointIds;
  return pointIds.filter((id) => !(entry.pointIds || []).includes(id));
}
/**
 * The open faults that «Работает» of this work on these points would call fixed → [{ pointId, short, cables: [names], faults }], in the order of the points' names.
 * Only for the cable check of a point; deviceIds — the entry names some of the devices: only their cables. date — the day of the entry: a cable that failed on a later
 * day is not asked about, an earlier check cannot clear it.
 */
export function faultsAsked(ctx, workId, pointIds, deviceIds = null, date = null) {
  const out = [];
  pointIds.forEach((id) => {
    const point = ctx.points.get(id); const own = ctx.faultsByPoint?.get(id) || [];
    if (!point || !own.some(isOpenFault)) return;
    const { workId: cableWork, states, last } = pointInfo(point, ctx).cables7;
    if (!workId || cableWork !== workId) return;
    const reach = reachedCables(point, ctx, { workId, deviceIds });
    const later = (i) => !!date && last[i]?.result === BAD_RESULT && last[i].date > date;
    const faults = own.filter((f) => isOpenFault(f) && f.i < states.length && (!reach || reach.includes(f.i)) && !later(f.i)).sort((a, b) => a.i - b.i);
    if (!faults.length) return;
    out.push({ point, pointId: id, short: cableShortName(point, 0, 1), cables: [...new Set(faults.map((f) => cableShortName(point, f.i, states.length)))], faults });
  });
  return out.sort((a, b) => compareLabels(a.point.label, b.point.label));
}

/**
 * The time of a check entry after an edit in the form → { checkedAt } or {}. A changed result or work, or faults closed by the edit (closes), is a check made now:
 * by the time the entry was created, a failed check recorded later that day would still decide.
 */
export function editedCheckTime(entry, { workType, workId, result }, closes, now) {
  return entry && workType === 'Проверка' && (entry.workId !== workId || (entry.result ?? null) !== (result ?? null) || closes) ? { checkedAt: now } : {};
}

// ---------- taking back ----------
/** The ports of removed label entries are not stuck again → ops. pointOf(id) — the live point; onlyPoints — a Set, when only some points leave the entries */
export function freePorts(pointOf, entries, onlyPoints = null) {
  const drop = new Map();   // point id → ports to release
  entries.forEach((entry) => {
    if (entry.workType !== 'Шилют' || !Array.isArray(entry.portIdx)) return;
    entry.portIdx.forEach((q) => { if (!onlyPoints || onlyPoints.has(q.id)) drop.set(q.id, [...(drop.get(q.id) || []), ...q.i]); });
  });
  const ops = [];
  drop.forEach((list, id) => {
    const pt = pointOf(id); if (!pt) return;
    const rest = (pt.shStuck || []).filter((i) => !list.includes(i));
    if (rest.length !== (pt.shStuck || []).length) ops.push({ coll: 'points', id, data: { shStuck: rest } });
  });
  return ops;
}
/**
 * The faults closed by the removed entries are open again → ops (§ 2.5). Removing a failed check closes nothing.
 * A fault stays closed when another one was marked on its cable after it was solved: the newer one has taken its place.
 */
export function reopenFaults(faults, entryIds, onlyPoints = null) {
  const ids = new Set(entryIds);
  const replaced = (f) => faults.some((g) => g.id !== f.id && !g.deleted && g.pointId === f.pointId && g.i === f.i && (g.markedAt || 0) >= f.solvedAt);
  return (faults || []).filter((f) => f.solvedEntry && ids.has(f.solvedEntry) && (!onlyPoints || onlyPoints.has(f.pointId)) && !replaced(f))
    .map((f) => ({ coll: 'cableFaults', id: f.id, data: { solvedAt: null, solvedBy: null, solvedByName: null, solvedEntry: null } }));
}
/**
 * The live entries an undo in the history takes back → [entry]. undone — [{ coll, docId, before }]; before — the state the record returns to (null — before it was created).
 * An entry (or its whole day) is removed, or a check goes back to a state other than «Работает»: either way it no longer closes the faults it had closed.
 */
export function entriesUndone(undone, entries) {
  const gone = (x) => !x.before || x.before.deleted; const ids = (coll, fits) => new Set(undone.filter((x) => x.coll === coll && fits(x)).map((x) => x.docId));
  const removed = ids('entries', gone); const days = ids('days', gone); const failed = ids('entries', (x) => !gone(x) && x.before.result !== 'Работает');
  return entries.filter((e) => !e.deleted && (removed.has(e.id) || days.has(e.dayId) || (e.workType === 'Проверка' && failed.has(e.id))));
}
// A window entry leaves the point; after a point merge it may hold a second point, which stays
function dropEntry(env, entry, point) {
  if ((entry.pointIds || []).every((id) => id === point.id)) return [removal(env, 'entries', entry.id)];
  const rest = (list) => (list || []).filter((q) => q.id !== point.id);
  return [{ coll: 'entries', id: entry.id, data: { pointIds: entry.pointIds.filter((id) => id !== point.id), portIdx: rest(entry.portIdx), portQty: rest(entry.portQty) } },
    removal(env, 'journal', `${entry.id}_${point.id}`)];
}

/**
 * A press on the pressed «ОК» (kind 'check', cable i) or «Шилют» (kind 'label'): takes back the latest record if this window made it.
 * → { ops, undo, at, date, old } — old: it is of an earlier day, the window asks first; or { why, date } — nothing is written:
 * 'entry' — it was recorded in a report entry for the whole point, 'edit' — by «Правка истории», 'none' — there is no record.
 */
export function takeBackOps(env, point, kind, i = null) {
  const info = pointInfo(point, env.ctx); const { labelWorkId, last } = info.cables7;
  const row = kind === 'check' ? last[i]
    : (env.ctx.journalByPoint.get(point.id) || []).filter((r) => (info.composed ? r.workId === labelWorkId : r.action === 'Шилют')).sort(latestFirst)[0];
  if (!row) return { why: 'none', date: null };
  const entry = row.entryId ? env.ctx.entries.get(row.entryId) : null;
  if (!isWindow(entry)) return { why: entry ? 'entry' : 'edit', date: row.date };
  return { ...removeEntryOps(env, entry, point.id), date: row.date, old: row.date !== env.date };
}

/** ✕ in the day's list: one window entry leaves the point — its ports are free, the faults it closed are open again. The point may be deleted meanwhile */
export function removeEntryOps(env, entry, pointId) {
  const only = new Set([pointId]);
  return tap(env, [...dropEntry(env, entry, { id: pointId }), ...freePorts((id) => env.ctx.points.get(id), [entry], only), ...reopenFaults(env.ctx.faultsByPoint?.get(pointId), [entry.id], only)]);
}

/** The id of the day's time entry of a label work (§ 2.1) */
export const dayTimeId = (dayId, workId) => `${dayId}_${workId}_time`;
/** The time of the day of a label work measured in minutes: an entry of its own without points, so taking a label back does not lose it. Empty or 0 removes it → ops */
export function dayTimeOps(env, dayId, workId, minutes) {
  const id = dayTimeId(dayId, workId);
  if (!(minutes > 0)) { const own = env.get('entries', id); return own && !own.deleted ? [removal(env, 'entries', id)] : []; }
  return [{ coll: 'entries', id, data: { dayId, workType: 'Шилют', workId, pointIds: [], minutes, src: 'checks', checkedAt: env.now, ...LIVE } }];
}

/** Whether the context already shows what the ops wrote: the store rebuilds it a moment after repo.save, and the window looks for the next point only then */
export function inContext(ctx, ops) {
  const faults = () => [...ctx.faultsByPoint.values()].flat();
  const same = (cur, data) => Object.keys(data).every((k) => deepEqual(cur[k] ?? null, data[k] ?? null));
  return ops.every(({ coll, id, data }) => {
    if (coll === 'journal' || coll === 'points' && !ctx.points.has(id)) return true;
    if (coll === 'days') return ctx.days.has(id);
    const cur = coll === 'entries' ? ctx.entries.get(id) : coll === 'cableFaults' ? faults().find((f) => f.id === id) : ctx[coll]?.get(id);
    return data.deleted ? !cur : !!cur && same(cur, data);
  });
}

/**
 * «🗑 Удалить ошибку»: a fault marked by mistake goes together with its check «Не работает» (`checkEntry`). A fault saved again on another day has a failed check
 * per day: all of them go, except the check of another open fault of the cable. A failed check of the whole point stays.
 */
export function removeFaultOps(env, point, fault) {
  const { ctx } = env;
  const other = new Set(faultsOf(env, point).filter((f) => f.id !== fault.id && f.i === fault.i && isOpenFault(f)).map((f) => f.checkEntry));
  const since = (ctx.journalByPoint.get(point.id) || []).filter((r) => r.entryId && r.idx?.includes(fault.i) && r.at >= fault.markedAt).map((r) => r.entryId);
  const checks = [...new Set([fault.checkEntry, ...since])].map((id) => ctx.entries.get(id))
    .filter((e) => isWindow(e) && e.workType === 'Проверка' && e.result === BAD_RESULT && !other.has(e.id));
  return tap(env, [removal(env, 'cableFaults', fault.id), ...checks.flatMap((e) => dropEntry(env, e, point)),
    ...reopenFaults(faultsOf(env, point).filter((f) => f.id !== fault.id), checks.map((e) => e.id))]);
}
