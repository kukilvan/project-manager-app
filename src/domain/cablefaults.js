// Cables of a point as separate things: the state of every cat7 cable (checked, faulty, unknown), its faults, and which works check and label it (ADR 0025).
// A cable is named by its index in the point, from 0 (CONTEXT.md, «Cable index»). Faults live in the project subcollection `cableFaults`
// (`ctx.faultsByPoint`, built by context.js). Pure and without imports: compose.js, status.js, context.js and merge.js build on it.

export const BAD_RESULT = 'Не работает';

// An open fault: not solved and not deleted
export const isOpenFault = (f) => !!f && !f.deleted && !f.solvedAt;

// The order of a point's faults: open first by marking time, newest first; then closed by closing time, newest first
export function sortFaults(faults) {
  return [...faults].sort((a, b) => {
    const oa = isOpenFault(a); const ob = isOpenFault(b);
    if (oa !== ob) return oa ? -1 : 1;
    return oa ? (b.markedAt || 0) - (a.markedAt || 0) : (b.solvedAt || 0) - (a.solvedAt || 0);
  });
}

// Journal rows, the latest first: by date, then by the time of the record, then by the order in the journal
export function latestFirst(a, b) {
  const da = a.date || ''; const db = b.date || '';
  if (da !== db) return da < db ? 1 : -1;
  return (b.at || 0) - (a.at || 0) || (b.order || 0) - (a.order || 0);
}

/**
 * The latest journal row that covers each cable i < n, or null: the record that decides its state. rows — the journal rows of the cable check work, faults — the point's faults.
 * A row covers: the cables of `idx`; without it, a failed row that has details (faults with `coversEntry` = its entry) — the cables of those faults;
 * otherwise the cables of `reach` (compose.js: the entry names some of the devices), and without it every cable.
 */
export function decidingRows(rows, faults, n) {
  const list = (faults || []).filter((f) => f && !f.deleted);
  const cover = [...(rows || [])].sort(latestFirst).map((r) => {
    if (r.idx) return { r, on: new Set(r.idx) };
    const details = r.result === BAD_RESULT && r.entryId ? list.filter((f) => f.coversEntry === r.entryId) : [];
    if (details.length) return { r, on: new Set(details.map((f) => f.i)) };
    return { r, on: r.reach ? new Set(r.reach) : null };
  });
  return Array.from({ length: Math.max(0, n || 0) }, (_, i) => cover.find(({ on }) => !on || on.has(i))?.r ?? null);
}

/**
 * The state of each cable i < n: 'ok' | 'bad' | null. An open fault makes its cable bad whatever is recorded later;
 * otherwise the latest row that covers the cable decides («Не работает» — bad, anything else — ok).
 */
export function cableStates(rows, faults, n) {
  const open = new Set((faults || []).filter(isOpenFault).map((f) => f.i));
  return decidingRows(rows, faults, n).map((r, i) => (open.has(i) || r?.result === BAD_RESULT ? 'bad' : r ? 'ok' : null));
}

/**
 * The check works whose latest row is «Не работает» → Set of work ids. rows — the point's rows of the type «Проверка».
 * The cable check work is judged by its cables: any bad cable, not by its latest row.
 */
export function badWorksOf(rows, cableWorkId, states) {
  const out = new Set(); const seen = new Set();
  [...rows].sort(latestFirst).forEach((r) => {
    if (r.workId === cableWorkId || seen.has(r.workId)) return;
    seen.add(r.workId);
    if (r.result === BAD_RESULT) out.add(r.workId);
  });
  if (cableWorkId && states.includes('bad')) out.add(cableWorkId);
  return out;
}

/**
 * The point's check result: «Не работает» while a check work is failed or a fault is open (also a fault of a cable the point no longer has);
 * otherwise the result of the latest check row. A failed row that no longer covers any cable does not count.
 */
export function checkResultOf(rows, badWorks, faults) {
  if (badWorks.size || (faults || []).some(isOpenFault)) return BAD_RESULT;
  const last = [...rows].sort(latestFirst)[0]?.result;
  return last === BAD_RESULT ? undefined : last;
}

/**
 * Which work checks the cables of a composite point and which one labels them → { workId, labelWorkId } (null when there is none).
 * kinds — the ids of the point's cat7 cable kinds, tasks — the point's tasks (own works applied). The first active work of the type among the works
 * of the cable kind that the point has as a task; for labels, when the cable has none, the first active «Шилют» task of the point.
 */
export function cableWorksOf(kinds, tasks, ctx) {
  const mine = new Set(tasks.map((t) => t.workId).filter(Boolean));
  const fits = (id, type) => { const w = ctx.catalog.get(id); return !!w && w.active !== false && w.workType === type && mine.has(id); };
  const ofCable = kinds.flatMap((k) => ctx.cables.get(k)?.workIds || []);
  const first = (type) => ofCable.find((id) => fits(id, type)) ?? null;
  return {
    workId: first('Проверка'),
    labelWorkId: kinds.length ? first('Шилют') ?? tasks.find((t) => t.workId && fits(t.workId, 'Шилют'))?.workId ?? null : null,
  };
}
/** The same for a legacy point with cat7 cables: the first active work of the type whose `forTypes` has the point's type */
export function legacyCableWorks(typeId, ctx) {
  const first = (type) => [...ctx.catalog.values()].find((w) => w.active !== false && w.workType === type && (w.forTypes || []).includes(typeId))?.id ?? null;
  return { workId: first('Проверка'), labelWorkId: first('Шилют') };
}
