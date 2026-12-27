// The deleted list: what was deleted in a project within the year, and what a return of one record writes, asks or refuses (spec 11 § 7.5, § 7.6).
// Pure, built from the project's records (state.data), not from the history, so it works offline. The screen is src/app/views/deletedview.js; the undo of a deletion in «Изменения» goes through the same returnPlan().
//
// Contents:
// - DELETED_COLLS, deletedList() — the kinds and the rows, newest first
// - searchDeleted() — the rows of a text: names find the records of points, words look at the text of the row
// - mergedNames() — the points a removed point was merged into: by the mark `mergedInto`, older merges by their traces
// - returnPlan() — the return of one record: { ops, questions, … } or { refuse }
import { isExpiredDeleted, purgeDate } from './sync.js';
import { dayRows } from './checkday.js';
import { dayConflict, isDayOff } from './dayoff.js';
import { dateText } from './doh.js';
import { comparePoints, sameLabelClash } from './points.js';
import { nameKey, rangeNames, splitRack } from './pointsearch.js';
import { historyIndex, readHistoryText, searchEvents } from './historysearch.js';
import { cableShortName, panelOccupancy, panelOf, slotKey } from './rack.js';
import { faultsAsked } from './checkrecord.js';
import { pointInfo } from './status.js';
import { BAD_RESULT, isOpenFault } from './cablefaults.js';

/** The kinds of the list, in the order of the filter «Что». Not here: journal rows (they follow their entry or «✔ Работы») and the project's old lists of delay reasons and culprits (ADR 0016) */
export const DELETED_COLLS = ['points', 'days', 'entries', 'todos', 'notes', 'contacts', 'pulls', 'problemMarks', 'cableFaults', 'catalog', 'types', 'devices', 'cables', 'configs', 'units', 'cabinetSettings'];
const SOON = 30 * 24 * 3600 * 1000;   // how long before the end the row says when it is erased

const liveOf = (list) => (list || []).filter((x) => !x.deleted);
const entriesOf = (data, dayId) => liveOf(data.entries).filter((e) => e.dayId === dayId);

/**
 * → [{ id, coll, docId, record, at, by, byName, wipeAt, entries }], newest deletion first. wipeAt — when the record is erased, only in its last 30 days, else null;
 * entries — for a day: how many rows of works it has. A day whose entries went into another day (`mergedInto`) is not listed: nothing is left to return.
 */
export function deletedList(data, now = Date.now()) {
  const rows = DELETED_COLLS.flatMap((coll) => (data[coll] || [])
    .filter((r) => r.deleted === true && Number(r.deletedAt) > 0 && !isExpiredDeleted(r, now) && !(coll === 'days' && r.mergedInto?.length))
    .map((record) => {
      const at = Number(record.deletedAt); const end = purgeDate(at);
      return { id: `${coll}/${record.id}`, coll, docId: record.id, record, at, by: record.deletedBy || '', byName: record.deletedByName || '',
        wipeAt: end - now <= SOON ? end : null, ...(coll === 'days' ? { entries: dayRows(entriesOf(data, record.id)).length } : {}) };
    }));
  return rows.sort((a, b) => b.at - a.at || (a.id < b.id ? -1 : 1));
}

const belongs = ({ coll, docId, record }, ids) => (coll === 'points' ? ids.has(docId) : (record.pointIds || [record.pointId]).some((id) => ids.has(id)));
/** The rows of a text → { rows, missed }. points — every point record of the project; textOf(row) — the text of the row. The old names of points are in the history only and are not known here */
export function searchDeleted(rows, text, points, textOf) {
  const read = readHistoryText(historyIndex(points, []), text);
  return read ? searchEvents(rows, read.parts, textOf, { belongs, inWords: () => true }) : { rows: [], missed: [] };
}

// ---------- a merged point ----------
const ownKey = (label, cabinet) => nameKey(splitRack(label, cabinet) ?? label);
const singleKeys = (p) => new Set(rangeNames(p.label, p.cabinet).map((n) => ownKey(n, p.cabinet)));
/**
 * The names of the points a removed point was merged into, [] — it was not merged. The merge leaves `mergedInto` (D14). An older merge is known by its traces, all of them:
 * a living point of the same rack covers the name or is covered by it, the point has no living journal row, and a journal row of it was deleted at the same millisecond.
 * An import deletes points and journal together too, but days, entries or other records with them, and a merge never does.
 */
export function mergedNames(point, data) {
  const names = (list) => [...list].sort(comparePoints).map((p) => p.label);
  if (point.mergedInto?.length) return names((data.points || []).filter((p) => point.mergedInto.includes(p.id)));
  const at = Number(point.deletedAt); const rows = (data.journal || []).filter((r) => r.pointId === point.id);
  if (!(at > 0) || rows.some((r) => !r.deleted) || !rows.some((r) => Number(r.deletedAt) === at)) return [];
  if (DELETED_COLLS.some((c) => c !== 'points' && (data[c] || []).some((r) => r.deleted && Number(r.deletedAt) === at))) return [];
  const key = ownKey(point.label, point.cabinet); const singles = singleKeys(point);
  return names(liveOf(data.points).filter((p) => p.id !== point.id && (p.cabinet || '') === (point.cabinet || '')
    && (singles.has(ownKey(p.label, p.cabinet)) || singleKeys(p).has(key))));
}

// ---------- the return ----------
const LIVE = { deleted: false, deletedAt: null, deletedBy: null, deletedByName: null };
// The record goes back whole, so it is complete even when the server has erased it meanwhile; `snap` of an entry stays as it was (repo.save leaves it alone for `restore`)
function whole(coll, record, patch = {}) {
  const { _pending, ...rest } = record;
  return { coll, id: record.id, action: 'restore', data: { ...rest, ...('mergedInto' in record ? { mergedInto: null } : {}), ...patch, ...LIVE } };
}

// The ports the returned label entries had marked are stuck again (D15) → ops. A point without a label record has no stuck ports, whatever its field says
function stickPorts(entries, ctx) {
  const add = new Map();
  entries.filter((e) => e.workType === 'Шилют' && Array.isArray(e.portIdx)).forEach((e) => e.portIdx.forEach((q) => add.set(q.id, [...(add.get(q.id) || []), ...(q.i || [])])));
  return [...add].flatMap(([id, ports]) => {
    const point = ctx.points.get(id); if (!point) return [];
    const now = (ctx.journalByPoint.get(id) || []).some((r) => r.action === 'Шилют') ? point.shStuck || [] : [];
    const all = [...new Set([...now, ...ports])].sort((a, b) => a - b);
    return JSON.stringify(all) === JSON.stringify(point.shStuck || []) ? [] : [{ coll: 'points', id, data: { shStuck: all } }];
  });
}
// The cables the returned checks «Работает» are about that have an open fault now: the deletion opened it and nothing remembers the link → names
function faultyCables(entries, ctx, date) {
  const names = new Set();
  entries.filter((e) => e.workType === 'Проверка' && e.result !== BAD_RESULT).forEach((e) => {
    faultsAsked(ctx, e.workId, e.pointIds || [], e.deviceIds, date).forEach(({ point, faults }) => {
      const own = (e.portIdx || []).find((q) => q?.id === point.id)?.i; const n = pointInfo(point, ctx).cables7.states.length;
      faults.filter((f) => !own || own.includes(f.i)).forEach((f) => names.add(cableShortName(point, f.i, n)));
    });
  });
  return [...names];
}

function freeLabel(point, points) {
  const base = String(point.label).replace(/ \(\d+\)$/, '');
  for (let n = 2; ; n++) { const label = `${base} (${n})`; if (!points.some((p) => sameLabelClash(p, { label, cabinet: point.cabinet }))) return label; }
}
function returnPoint(point, data, ctx) {
  const others = [...ctx.points.values()].filter((p) => p.id !== point.id); const questions = []; const patch = {};
  const merged = mergedNames(point, data).join(', ');
  if (merged) questions.push(`${point.label} объединена с ${merged}, её работы теперь у ${merged}. Вернётся только сама точка, без работ`);
  if (others.some((p) => sameLabelClash(p, point))) {
    patch.label = freeLabel(point, others);
    questions.push(point.cabinet ? `В шкафу ${point.cabinet} уже есть точка ${point.label}. Вернуть эту с названием «${patch.label}»?`
      : `Среди точек без шкафа уже есть ${point.label}. Вернуть эту с названием «${patch.label}»?`);
  }
  const busy = panelOccupancy(others);
  if (panelOf(point).some((x) => busy.has(`${point.cabinet || ''}|${slotKey(x)}`))) { patch.panel = null; questions.push('Её порты в панели заняты — точка вернётся без портов'); }
  return { ops: [whole('points', point, patch)], questions, label: patch.label };
}

const dayOffHere = (date) => ({ refuse: { text: `${dateText(date)} — выходной. Сначала снимите «🌴 Выходной»` } });
// the living day of a date, as «Отчёты» picks it
const dayOn = (data, date, exceptId) => liveOf(data.days).filter((d) => d.date === date && d.id !== exceptId).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))[0];
// a day of another project on this date does not let the day back
function dayClash(day, { days, projects, projectId }) {
  const conflict = dayConflict(days, projects, { date: day.date, projectId, dayId: day.id, off: isDayOff(day) });
  return conflict && { refuse: { conflict, date: day.date } };
}
// entries — the entries that count again after the return: their ports and faults; sync — those whose journal rows are to be brought in line
const withEntries = (ops, entries, { ctx }, date, questions = [], sync = []) => ({
  ops: [...ops, ...stickPorts(entries, ctx)], questions, faults: faultyCables(entries, ctx, date), sync: sync.filter((e) => Array.isArray(e.pointIds)) });

function returnEntry(entry, data, env) {
  const day = (data.days || []).find((d) => d.id === entry.dayId);
  if (!day) return { refuse: { text: 'День этой записи уже стёрт — вернуть её некуда' } };
  const other = day.deleted ? dayOn(data, day.date, day.id) : null; const target = other || day;
  if (isDayOff(target)) return dayOffHere(target.date);
  if (!day.deleted) return withEntries([whole('entries', entry)], [entry], env, day.date, [], [entry]);
  if (other) return withEntries([whole('entries', entry, { dayId: other.id })], [entry], env, day.date, [`Запись вернётся в день ${dateText(day.date)}, который есть сейчас`], [entry]);
  const clash = dayClash(day, env); if (clash) return clash;
  const rest = entriesOf(data, day.id).filter((e) => e.id !== entry.id); const n = dayRows(rest).length;
  return withEntries([whole('days', day), whole('entries', entry)], [entry, ...rest], env, day.date,
    [`День ${dateText(day.date)} тоже удалён. Вернуть его вместе с записью?`, ...(n ? [`Вместе с ним вернутся и другие записи этого дня: ${n}`] : [])], [entry]);
}

function returnDay(day, data, env) {
  const entries = entriesOf(data, day.id); const other = dayOn(data, day.date, day.id);
  if (!other) return dayClash(day, env) || withEntries([whole('days', day)], entries, env, day.date);
  if (!entries.length) return { refuse: { text: 'На эту дату уже есть день' } };
  if (isDayOff(other)) return dayOffHere(day.date);
  // only the day of the entries changes; `mergedInto` takes the deleted day out of the list
  return withEntries([...entries.map((e) => ({ coll: 'entries', id: e.id, action: 'restore', data: { dayId: other.id } })), { coll: 'days', id: day.id, data: { mergedInto: [other.id] } }],
    entries, env, day.date, [`На ${dateText(day.date)} уже есть день. Вернуть записи удалённого дня (${dayRows(entries).length}) в него?`]);
}

/**
 * The return of one deleted record → { ops, questions, faults, sync, label }: ops go in one repo.save; questions — texts for one window, [] — nothing is in the way;
 * faults — names of cables with an open fault, told after the return; sync — entries whose journal rows syncJournal() brings in line; label — the new name of a point.
 * Or { refuse }: { text }, or { conflict, date } of dayConflict() — nothing is written.
 * data — the project's records, deleted ones too; env — { ctx, days (of all projects), projects (living), projectId }.
 */
export function returnPlan({ coll, record }, data, env) {
  const plan = (p) => (p.refuse ? p : { questions: [], faults: [], sync: [], ...p });
  if (coll === 'points') return plan(returnPoint(record, data, env.ctx));
  if (coll === 'entries') return plan(returnEntry(record, data, env));
  if (coll === 'days') return plan(returnDay(record, data, env));
  // a photo is not in the list; this is the undo of its deletion, after the night job has erased the file (spec 13 § 11)
  if (coll === 'photos' && record.gone) return { refuse: { text: 'Файл этого фото уже стёрт — вернуть его нельзя' } };
  if (['problemMarks', 'cableFaults'].includes(coll) && !env.ctx.points.has(record.pointId)) {
    const point = (data.points || []).find((p) => p.id === record.pointId);
    return { refuse: { text: point ? `Сначала верните точку ${point.label}` : 'Точка этой записи уже стёрта — вернуть её некуда' } };
  }
  // one open fault on a cable (spec 10): a newer one has taken the place of the returned one
  if (coll === 'cableFaults' && isOpenFault({ ...record, deleted: false }) && (env.ctx.faultsByPoint?.get(record.pointId) || []).some((f) => f.id !== record.id && f.i === record.i && isOpenFault(f))) {
    const point = env.ctx.points.get(record.pointId);
    return { refuse: { text: `У кабеля ${cableShortName(point, record.i, pointInfo(point, env.ctx).cables7.states.length)} уже есть открытая ошибка` } };
  }
  return plan({ ops: [whole(coll, record)] });
}
