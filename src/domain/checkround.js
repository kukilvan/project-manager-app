// The round of the checks window: which points it shows, the colour of each one, which point comes next and what is left (spec 10 § 3).
// Pure. Built on status.js, cablefaults.js, rack.js and points.js; the window itself (src/app/views/checkswindow.js, ticket 10.4) only draws the answers, checkrecord.js writes the taps. The rows of faults and failed checks (the list «Проверки с ошибками») also give the management sheet its lines (report.js).
import { pointInfo } from './status.js';
import { isPortCable } from './compose.js';
import { isOpenFault, latestFirst, BAD_RESULT } from './cablefaults.js';
import { defaultPortLabels, cableShortName, stuckPortsOf } from './rack.js';
import { comparePoints, compareLabels } from './points.js';

export const CHECK_COLOURS = { bad: '#ff1744', none: '#9e9e9e', part: '#fdd835', done: '#2e9e45', chosen: '#0ea5e9' };

/**
 * Whether the checks window shows the point: it has a cat7 cable and a work to do with it (the cable check or the labels), every cat7 cable is pulled,
 * and every termination that comes from the cat7 cable is done; 6005 and other cables do not matter.
 * A point with an open fault on one of its cables is shown before it is ready (D12), but not without a work: there would be nothing to press.
 */
export function readyForCheck(point, ctx, info = pointInfo(point, ctx)) {
  const { workId, labelWorkId, states } = info.cables7;
  if (!states.length || !(workId || labelWorkId)) return false;
  if ((ctx.faultsByPoint?.get(point.id) || []).some((f) => isOpenFault(f) && f.i < states.length)) return true;
  const kinds = info.cableList.map((c) => c.cable).filter(isPortCable);
  if (!info.composed) return !!info.hived && kinds.every((k) => info.pulledKinds.includes(k));
  const ofCable = new Set(kinds.flatMap((k) => ctx.cables.get(k)?.workIds || []));
  return info.tasks.every((t) => t.done || !(t.stage === 'Протяжка' ? isPortCable(t.cable) : t.stage === 'Хивут' && ofCable.has(t.workId)));
}

/**
 * A point as the checks window sees it → { point, short, cables: [{ i, name, short, state }], hasCheck, hasLabel, label, have, dealt, colour }.
 * label — the labels of all its ports are stuck; have — the labels of all ports not stuck yet are printed and at hand; dealt — nothing is left to do here: every cable has a state, good or bad, and the labels are stuck.
 * A work the point does not have counts as done.
 */
export function checkItem(point, ctx, info = pointInfo(point, ctx)) {
  const { workId, labelWorkId, states } = info.cables7; const n = states.length;
  const names = defaultPortLabels(point.label, n);
  const hasCheck = !!workId; const hasLabel = !!labelWorkId;
  const label = hasLabel && (info.composed ? info.tasks.filter((t) => t.workId === labelWorkId).every((t) => t.done) : !!info.shilut);
  const labelsOk = label || !hasLabel; const stuck = hasLabel ? stuckPortsOf(point, ctx, info) : new Set();
  const unstuck = states.map((_, i) => i).filter((i) => !stuck.has(i));
  const have = hasLabel && !label && unstuck.length > 0 && unstuck.every((i) => (point.shHave || []).includes(i));
  let colour = CHECK_COLOURS.none;
  if (states.includes('bad')) colour = CHECK_COLOURS.bad;
  else if (labelsOk && (!hasCheck || states.every(Boolean))) colour = CHECK_COLOURS.done;
  else if (label || states.some(Boolean) || stuck.size) colour = CHECK_COLOURS.part;
  return {
    point, short: cableShortName(point, 0, 1), cables: states.map((state, i) => ({ i, name: names[i], short: cableShortName(point, i, n), state })),
    hasCheck, hasLabel, label, have, dealt: labelsOk && (!hasCheck || states.every(Boolean)), colour,
  };
}

/** The colour of a mark shared by several points: red if any is red, else the least advanced */
export const checkMarkColour = (items) => ['bad', 'none', 'part', 'done'].map((k) => CHECK_COLOURS[k]).find((c) => items.some((x) => x.colour === c)) ?? CHECK_COLOURS.none;

const cabOf = (p) => p.cabinet || '';
const byNames = (from, order) => order !== 'near' || !from?.pos;   // a point without a place on a drawing has no nearest one
const sameSet = (from) => (x) => x.point.typeId === from.typeId && cabOf(x.point) === cabOf(from);

/**
 * The next point of the round → { item, skipped }: item — null when nothing is left, skipped — the new set of skipped ids.
 * items — the shown points of the open drawing that pass the filters (checkItem); from — the current point, or only { typeId, cabinet } to enter a rack.
 * order 'names': the same type and rack, the first left one after the current label, else from the start. order 'near': the closest left one on the same page, then the other pages in their order.
 * Skipped points are offered only when no others are left in that set; their skip marks are then cleared. The current point is offered last.
 */
export function nextPoint(items, from, { order = 'names', skipped = new Set() } = {}) {
  const names = byNames(from, order);
  const left = items.filter((x) => !x.dealt && (!names || !from || sameSet(from)(x)));
  const here = (x) => !!from?.id && x.point.id === from.id;
  const natural = (a, b) => comparePoints(a.point, b.point);
  let ranked;
  if (names) {
    const after = (x) => !from?.label || compareLabels(x.point.label, from.label) > 0;
    ranked = [...left].sort((a, b) => after(b) - after(a) || natural(a, b));
  } else {
    const page = (x) => x.point.pos?.page || 0; const mine = from.pos.page || 0;
    const far = (x) => (x.point.pos ? Math.hypot(x.point.pos.x - from.pos.x, x.point.pos.y - from.pos.y) : Infinity);
    const pageRank = (x) => (!x.point.pos ? Infinity : page(x) === mine ? -1 : page(x));
    const cmp = (a, b) => (a === b ? 0 : a < b ? -1 : 1);
    ranked = [...left].sort((a, b) => cmp(pageRank(a), pageRank(b)) || cmp(far(a), far(b)) || natural(a, b));
  }
  const fresh = ranked.find((x) => !here(x) && !skipped.has(x.point.id));
  if (fresh || !ranked.length) return { item: fresh ?? null, skipped };
  const cleared = new Set(skipped); ranked.forEach((x) => cleared.delete(x.point.id));
  return { item: ranked.find((x) => !here(x)) ?? ranked[0], skipped: cleared };
}

/**
 * What to say when nextPoint has nothing left → { kind, typeId, cabinet, bad, racks, drawings }.
 * kind 'rack': this rack is finished, the type is left in other racks (racks: [{ cabinet, left }], the most first); 'type': the type is finished on the drawing;
 * 'drawing' (order 'near'): the whole drawing is finished. bad — the points with a faulty cable in what the message names: the rack and type, the type, the drawing.
 * others — the points of the other drawings under the same filters: [{ id, items }]; drawings: [{ id, left }] — where the same type (or anything, for 'drawing') is left.
 */
export function roundEnd(items, from, { order = 'names', others = [] } = {}) {
  const names = byNames(from, order);
  const mine = (x) => !names || x.point.typeId === from.typeId;
  const isLeft = (x) => !x.dealt && mine(x);
  const badIn = (list) => list.filter((x) => x.cables.some((c) => c.state === 'bad')).length;
  const base = { typeId: names ? from.typeId : null, cabinet: names ? cabOf(from) : null };
  if (names) {
    const byRack = new Map();
    items.filter(isLeft).forEach((x) => byRack.set(cabOf(x.point), (byRack.get(cabOf(x.point)) || 0) + 1));
    byRack.delete(cabOf(from));
    const racks = [...byRack].map(([cabinet, left]) => ({ cabinet, left })).sort((a, b) => b.left - a.left || compareLabels(a.cabinet, b.cabinet));
    if (racks.length) return { ...base, kind: 'rack', bad: badIn(items.filter(sameSet(from))), racks, drawings: [] };
  }
  const drawings = others.map((d) => ({ id: d.id, left: d.items.filter(isLeft).length })).filter((d) => d.left);
  return { ...base, kind: names ? 'type' : 'drawing', bad: badIn(items.filter(mine)), racks: [], drawings };
}

// ---------- the list «Проверки с ошибками» (spec 10 § 5) ----------
/** The name of a fault's cable without the rack prefix, for a cable the point no longer has */
export const faultCableName = (point, fault) => {
  const name = String(fault.name || ''); const rack = point.cabinet ? `${point.cabinet}/` : '';
  return rack && name.startsWith(rack) ? name.slice(rack.length) : name || cableShortName(point, fault.i, fault.i + 1);
};

/**
 * The rows of one point, in cable order → [{ kind, point, cabinet, name, … }].
 * 'fault' — an open fault (i, fault); 'gone' — an open fault of a cable the point no longer has (i, fault; of — the point's name);
 * 'nodetail' — cables that failed their check and have no fault yet (i — the first of them, cables — all of them, date; whole — recorded for the whole point, pick — the window has a cable to choose);
 * 'work' — another failed check (workId, date).
 */
export function pointFaultRows(point, ctx, info = pointInfo(point, ctx)) {
  const faults = ctx.faultsByPoint?.get(point.id) || [];
  if (!faults.some(isOpenFault) && !info.badWorks.size) return [];
  const out = [];
  const { workId, states, last } = info.cables7; const n = states.length;
  const base = { point, cabinet: cabOf(point) };
  const open = faults.filter(isOpenFault).sort((a, b) => a.i - b.i || (b.markedAt || 0) - (a.markedAt || 0));
  open.filter((f) => f.i < n).forEach((f) => out.push({ ...base, kind: 'fault', i: f.i, fault: f, name: cableShortName(point, f.i, n) }));
  open.filter((f) => f.i >= n).forEach((f) => out.push({ ...base, kind: 'gone', i: f.i, fault: f, name: faultCableName(point, f), of: cableShortName(point, 0, 1) }));
  // failed cables without a fault: one row per record that decides them
  const marked = new Set(open.map((f) => f.i)); const byRecord = new Map();
  states.forEach((state, i) => {
    const row = last[i]; if (state !== 'bad' || marked.has(i) || !row) return;
    if (!byRecord.has(row)) byRecord.set(row, []);
    byRecord.get(row).push(i);
  });
  byRecord.forEach((cables, row) => out.push({
    ...base, kind: 'nodetail', i: cables[0], cables, date: row.date, whole: !row.idx, pick: !row.idx && n > 1,
    name: row.idx ? cables.map((i) => cableShortName(point, i, n)).join(', ') : cableShortName(point, 0, 1),
  }));
  const rows = [...(ctx.journalByPoint.get(point.id) || [])].filter((r) => r.result === BAD_RESULT).sort(latestFirst);
  info.badWorks.forEach((id) => {
    if (id === workId) return;
    out.push({ ...base, kind: 'work', workId: id, date: rows.find((r) => r.workId === id)?.date ?? null, name: cableShortName(point, 0, 1) });
  });
  return out;
}

/** The rows of the list, by rack (points without one last), point and cable. It counts the whole project */
export function faultRows(ctx, infoFn = pointInfo) {
  const points = [...ctx.points.values()].sort((a, b) => (!a.cabinet) - (!b.cabinet) || compareLabels(a.cabinet || '', b.cabinet || '') || compareLabels(a.label, b.label));
  return points.flatMap((point) => pointFaultRows(point, ctx, infoFn(point, ctx)));
}
