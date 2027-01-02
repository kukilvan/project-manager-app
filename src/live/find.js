// The search of points on the live page: the app's rule over a point's label, rack, type, floor and open problems, in all three languages.
// The rule is src/domain/pointsearch.js (spec 14 § 6.3).
// Pure; the field and its answers are searchbox.js. The page compares no names itself (coding standard 17). What the extract does not hold (notes, cables, ports, door configurations) is not looked for.
//
// Contents:
// - createSearch(extract) → find(text) → the numbers of the found points, null — there is nothing to look for
import { buildPointIndex, searchPoints } from '../domain/pointsearch.js';
import { LANGS, say } from './texts.js';

export function createSearch(extract) {
  // a point as the rule reads it; its type, by the Russian name, stands in the same order as in the app
  const list = extract.points.map((p, n) => ({ n, label: p.label, cabinet: p.rack || '', typeId: p.type === undefined ? '' : extract.types[p.type][0] }));
  const fieldsOf = ({ n }) => {
    const p = extract.points[n]; const floor = String(p.floor ?? '').trim();
    return [...(p.type === undefined ? [] : extract.types[p.type]), ...(floor ? LANGS.map((l) => `${say(l, 'floor')} ${floor}`) : []),
      ...(p.problems || []).flatMap((m) => [...extract.kinds[m.kind], ...(m.desc || []), m.text])];
  };
  const index = buildPointIndex(list, { fieldsOf, namesOf: () => [] });
  return (text) => { const found = searchPoints(index, text); return found.empty ? null : found.points.map((p) => p.n); };
}
