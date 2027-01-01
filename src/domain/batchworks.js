// Several works at once: the works the chosen points wait for, grouped by work type, the «all» box of a group and the entries to write.
// Pure; built on status.js (workApplicable), compose.js (pullGroups) and worklook.js (the order and the sections, idea 035); the window «Несколько работ» (src/app/views/doh.js) only draws it.
import { workApplicable, pointInfo } from './status.js';
import { pullGroups } from './compose.js';
import { workParts } from './worklook.js';

/** The order of the groups in the window; «Время» is never offered there */
export const BATCH_TYPES = ['Протяжка', 'Хивут', 'Установка', 'Проверка', 'Шилют', 'Перетяжка', 'Перенос', 'Доп. работа'];
// always available, never «done»: «all» would record works nobody did (idea 011)
const NO_ALL = ['Перетяжка', 'Перенос', 'Доп. работа'];

// what one work writes: only the points that wait for it; a pull — by cable kind, only what is not pulled (and only pullCables) → [[cableId, pointIds]]
function written(points, ctx, work, { pullCables = null, infoFn = pointInfo, mainCable = (pt) => infoFn(pt, ctx).cable } = {}) {
  const waiting = points.filter((pt) => workApplicable(pt, ctx, work, infoFn));
  const groups = work.workType === 'Протяжка'
    ? pullGroups(waiting, ctx, null, mainCable, pullCables).groups
    : [[undefined, waiting.map((pt) => pt.id)]];
  return groups.filter(([, ids]) => ids.length);
}

/**
 * → [{ type, all: has the «all» box, parts: [{ section, works }], works: all of them in one row: [{ work, waiting: how many of the points it would be written on }] }]; only works with such points.
 * opts: { pullCables — a pull from «Что осталось» limited to these cables, infoFn — the point status, mainCable(point) — the cable of an old-scheme point }
 */
export function batchGroups(points, ctx, opts) {
  const byType = new Map();
  for (const work of ctx.catalog.values()) {
    if (work.active === false || work.workType === 'Время') continue;
    const waiting = new Set(written(points, ctx, work, opts).flatMap(([, ids]) => ids)).size;
    if (!waiting) continue;
    if (!byType.has(work.workType)) byType.set(work.workType, []);
    byType.get(work.workType).push({ work, waiting });
  }
  const place = (t) => { const i = BATCH_TYPES.indexOf(t); return i < 0 ? BATCH_TYPES.length : i; };
  return [...byType.keys()].sort((a, b) => place(a) - place(b))
    .map((type) => {
      const waiting = new Map(byType.get(type).map((x) => [x.work.id, x]));
      const parts = workParts(byType.get(type).map((x) => x.work), ctx.workLooks, type).map((p) => ({ section: p.section, works: p.works.map((w) => waiting.get(w.id)) }));
      return { type, all: !NO_ALL.includes(type), parts, works: parts.flatMap((p) => p.works) };
    });
}

/** The heading of a group: how many of its works are ticked → { n, of, state: 'none' | 'some' | 'all' } */
export function groupState(group, ticked) {
  const of = group.works.length; const n = group.works.filter((w) => ticked.has(w.work.id)).length;
  return { n, of, state: !n ? 'none' : n === of ? 'all' : 'some' };
}

/** A tap on the heading: all ticked → untick them; none or some → tick all. → a new set of ticked work ids */
export function toggleGroup(group, ticked) {
  const next = new Set(ticked); const off = groupState(group, ticked).state === 'all';
  group.works.forEach(({ work }) => { if (off) next.delete(work.id); else next.add(work.id); });
  return next;
}

/**
 * What «Сохранить всё» writes: one entry per work, a pull — one per cable kind (opts as in batchGroups).
 * Works go in the order of the window, so the report does not depend on the order of the taps. → [{ work, cableId, pointIds }]
 */
export function batchEntries(points, ctx, workIds, opts) {
  const wanted = new Set(workIds);
  return batchGroups(points, ctx, opts).flatMap((g) => g.works).filter(({ work }) => wanted.has(work.id))
    .flatMap(({ work }) => written(points, ctx, work, opts).map(([cableId, pointIds]) => ({ work, cableId, pointIds })));
}
