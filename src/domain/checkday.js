// The entries of the checks window in a day: one row per work and result, the records behind a row by rack, and what the row says about its time (spec 10 § 6.4).
// Pure. Built on doh.js, rack.js and points.js; the day screen (src/app/views/doh.js, checkdaylist.js) and the Excel export show the rows, checkrecord.js writes and removes the records.
import { groupLine, isTime } from './doh.js';
import { workOf } from './context.js';
import { cableShortName } from './rack.js';
import { pointInfo } from './status.js';
import { BAD_RESULT } from './cablefaults.js';
import { compareLabels, round2 } from './points.js';

/**
 * The rows of a day's entries (in their order) → [{ key, entries, window }]. An ordinary entry is a row of its own;
 * the window entries of one work and result are one row (window: true), where the first of them stands. key — steady while the day changes.
 */
export function dayRows(entries) {
  const rows = []; const byKey = new Map();
  entries.forEach((e) => {
    if (e.src !== 'checks') { rows.push({ key: e.id, entries: [e], window: false }); return; }
    const key = JSON.stringify([e.workId, e.result ?? '']);
    if (!byKey.has(key)) { const row = { key, entries: [], window: true }; byKey.set(key, row); rows.push(row); }
    byKey.get(key).entries.push(e);
  });
  return rows;
}

/** A window row as the day shows it → { text, timed, minutes }: «Проверка кабеля Fluke 2 шт (не работает)»; timed — a label work measured in minutes, minutes — its time of the day */
export function windowRow(row, ctx, lang = 'ru') {
  const [e] = row.entries; const timed = isTime(e, workOf(ctx, e.workId));
  return { text: groupLine(row.entries, ctx, lang), timed, minutes: timed ? round2(row.entries.reduce((n, x) => n + (Number(x.minutes) || 0), 0)) : 0 };
}

/**
 * The records of a window row by rack → [{ cabinet, items: [{ entry, pointId, name, bad, gone }] }], racks and names in natural order, points without a rack last.
 * name — the cable of a check («B19»), the point of a label («B19-20», with the ports in brackets when only some were stuck); gone — the point is deleted.
 * pointOf(id) — a point the context does not have (a deleted one). The time entry has no points and is not a record.
 */
export function windowRecords(row, ctx, pointOf = () => null) {
  const racks = new Map();
  row.entries.forEach((entry) => (entry.pointIds || []).forEach((pointId) => {
    const live = ctx.points.get(pointId); const p = live || pointOf(pointId);
    const n = p ? pointInfo(p, ctx).cables7.states.length : 0;
    const idx = ((entry.portIdx || []).find((q) => q?.id === pointId)?.i || []).filter((i) => i < n);
    const short = p ? cableShortName(p, 0, 1) : '—'; const ports = idx.map((i) => cableShortName(p, i, n)).join(', ');
    const name = entry.workType === 'Проверка' ? ports || short : idx.length && idx.length < n ? `${short} (${ports})` : short;
    const cabinet = p?.cabinet || '';
    if (!racks.has(cabinet)) racks.set(cabinet, []);
    racks.get(cabinet).push({ entry, pointId, name, bad: entry.result === BAD_RESULT, gone: !live });
  }));
  return [...racks].sort(([a], [b]) => (!a) - (!b) || compareLabels(a, b))
    .map(([cabinet, items]) => ({ cabinet, items: items.sort((a, b) => compareLabels(a.name, b.name)) }));
}
