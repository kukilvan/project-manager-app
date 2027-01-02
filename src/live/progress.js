// The numbers of «Готовность» on the live page: how many points are ready in all, by rack and by type (spec 14 § 6.5). Pure, from the extract alone.
// Ready is the line «готово» of the legend (`kind: 'ready'`), so the bars agree with the plan of the page and with «Проект» of the app (readinessByCabinet of src/domain/plan.js), whose order of racks this is.
import { nameIn } from './texts.js';

/** → { done, total, racks: [{ name, done, total }], types: [{ name, done, total }] }; an empty name — without a rack, without a type */
export function progressOf(extract, lang) {
  const racks = new Map(); const types = new Map(); const all = { done: 0, total: 0 };
  const add = (row, ready) => { row.total += 1; if (ready) row.done += 1; };
  const count = (map, name, ready) => { if (!map.has(name)) map.set(name, { name, done: 0, total: 0 }); add(map.get(name), ready); };
  extract.points.forEach((p) => {
    const ready = p.kind === 'ready';
    add(all, ready); count(racks, p.rack || '', ready); count(types, p.type === undefined ? '' : nameIn(lang, extract.types[p.type]), ready);
  });
  const byType = (a, b) => (a.name === '') - (b.name === '') || a.name.localeCompare(b.name, lang, { numeric: true });
  return { ...all, racks: [...racks.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true })), types: [...types.values()].sort(byType) };
}
