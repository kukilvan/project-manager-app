// Arrows on a photo: a new one, which part of an arrow is under the finger, pulling an end or the whole arrow, and the points it is drawn from (spec 13 § 8).
// Pure; reached through src/domain/index.js. An arrow of a photo record is { ax, ay, bx, by }, parts of the width and the height of the photo, 0…1; `b` is the tip. So it does not depend on the size it is shown at.
// The same points are drawn on the full screen, the small pictures and the shared photo (src/app/arrowdraw.js) and in the PDF (src/tohnit/photojpeg.js).
//
// Contents:
// - ARROW — the look and the limits; photoArrows(photo) — the arrows of a record that can be drawn
// - newArrow(size, arrows), grabArrow(…), pullArrow(…) — putting, taking and changing; size — { w, h } of the photo, px
// - arrowShape(arrow, size) — the drawing points

/** Parts of the long side of the photo; first — how long a new arrow is, of the width; least — no arrow is shorter; edge — the white edge around it */
export const ARROW = { color: '#e11d2e', edgeColor: '#ffffff', line: 0.016, head: 0.05, edge: 0.005, first: 0.25, least: 0.06 };

const KEYS = ['ax', 'ay', 'bx', 'by'];
/** The arrows of a photo; a broken one (written by a later version) is left out */
export const photoArrows = (photo) => (Array.isArray(photo?.arrows) ? photo.arrows : []).filter((a) => a && KEYS.every((k) => Number.isFinite(a[k]))).map((a) => Object.fromEntries(KEYS.map((k) => [k, a[k]])));

const clamp = (v, most) => Math.min(most, Math.max(0, v));
const long = ({ w, h }) => Math.max(w, h);
const ends = (a, { w, h }) => ({ a: [a.ax * w, a.ay * h], b: [a.bx * w, a.by * h] });
const part = (v) => Math.round(v * 10000) / 10000;
const made = ([ax, ay], [bx, by], { w, h }) => ({ ax: part(ax / w), ay: part(ay / h), bx: part(bx / w), by: part(by / h) });

/** A new arrow in the middle of the photo, pointing up to the right; not exactly over one that stands there already */
export function newArrow(size, arrows = []) {
  const half = Math.min((Math.max(ARROW.first * size.w, ARROW.least * long(size)) / 2) * Math.SQRT1_2, 0.45 * Math.min(size.w, size.h)); const step = 0.07 * Math.min(size.w, size.h);
  let x = size.w / 2; let y = size.h / 2;
  const taken = () => arrows.some((a) => { const e = ends(a, size); return Math.hypot((e.a[0] + e.b[0]) / 2 - x, (e.a[1] + e.b[1]) / 2 - y) < step / 2; });
  for (let i = 0; i < 5 && taken(); i++) { x += step; y += step; }
  return pullArrow(made([x - half, y + half], [x + half, y - half], size), 'mid', 0, 0, size);
}

// How far a place is from the line between two others
function toLine([x, y], [x0, y0], [x1, y1]) {
  const dx = x1 - x0; const dy = y1 - y0; const all = dx * dx + dy * dy; const t = all ? Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / all)) : 0;
  return Math.hypot(x - x0 - t * dx, y - y0 - t * dy);
}

/**
 * What a finger at `at` ([x, y], px of the photo) takes within `r`: { index, part: 'a' | 'b' | 'mid' } or null. An end of the chosen arrow first, then its middle and its line, then the nearest other arrow
 */
export function grabArrow(arrows, chosen, at, r, size) {
  const own = arrows[chosen];
  if (own) {
    const { a, b } = ends(own, size); const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const near = [['a', a], ['b', b], ['mid', mid]].map(([name, p]) => [name, Math.hypot(p[0] - at[0], p[1] - at[1])]).filter(([, d]) => d <= r).sort((p, q) => p[1] - q[1])[0];
    if (near) return { index: chosen, part: near[0] };
    if (toLine(at, a, b) <= r) return { index: chosen, part: 'mid' };
  }
  const other = arrows.map((x, index) => { const { a, b } = ends(x, size); return { index, d: toLine(at, a, b) }; }).filter((x) => x.d <= r).sort((p, q) => p.d - q.d)[0];
  return other ? { index: other.index, part: 'mid' } : null;
}

/**
 * The arrow after its part was pulled by dx, dy (px of the photo) from where it stood. An end turns and stretches it, the other end stays; 'mid' moves it whole.
 * Both ends stay inside the photo and it is never shorter than ARROW.least: at a corner, where there is no room for that, it turns away from the edge.
 */
export function pullArrow(arrow, which, dx, dy, size) {
  const { w, h } = size; const { a, b } = ends(arrow, size);
  if (which === 'mid') {
    const mx = Math.min(w - Math.max(a[0], b[0]), Math.max(-Math.min(a[0], b[0]), dx)); const my = Math.min(h - Math.max(a[1], b[1]), Math.max(-Math.min(a[1], b[1]), dy));
    return made([a[0] + mx, a[1] + my], [b[0] + mx, b[1] + my], size);
  }
  const [still, from] = which === 'a' ? [b, a] : [a, b]; const least = ARROW.least * long(size);
  let to = [clamp(from[0] + dx, w), clamp(from[1] + dy, h)];
  if (Math.hypot(to[0] - still[0], to[1] - still[1]) < least) {
    const same = to[0] === still[0] && to[1] === still[1]; const [px, py] = same ? from : to; const angle = Math.atan2(py - still[1], px - still[0]);
    for (let i = 0; i <= 72; i++) {   // 0, 5°, -5°, 10° …: the nearest direction with room for the least length
      const t = angle + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 36); to = [still[0] + Math.cos(t) * least, still[1] + Math.sin(t) * least];
      if (to[0] >= 0 && to[0] <= w && to[1] >= 0 && to[1] <= h) break;
    }
    to = [clamp(to[0], w), clamp(to[1], h)];
  }
  return which === 'a' ? made(to, still, size) : made(still, to, size);
}

/**
 * What to draw on a photo of this size, px: { line: [[x, y], [x, y]], width, head: [[x, y] × 3], edge }. First the white edge: the line with the width + 2 · edge and the head outlined with 3 · edge;
 * then the red line and the red head outlined with 1 · edge. The ends of the line and the corners of the head are round.
 */
export function arrowShape(arrow, size) {
  const { a, b } = ends(arrow, size); const L = long(size); const t = Math.atan2(b[1] - a[1], b[0] - a[0]); const head = ARROW.head * L;
  const back = (d, turn = 0) => [b[0] - Math.cos(t + turn) * d, b[1] - Math.sin(t + turn) * d];
  return { line: [a, back(head * 0.62)], width: ARROW.line * L, head: [b, back(head, 0.5), back(head, -0.5)], edge: ARROW.edge * L };
}
