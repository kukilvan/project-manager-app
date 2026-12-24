// Fingers on a drawing: one finger is left to the viewer, two fingers either zoom the drawing or scroll the page, decided once per gesture; and the glide of the page after the fingers are lifted.
// Pure, no DOM and no clock: src/app/views/planview.js hands over the fingers, their places on the screen (px) and the times (ms), and moves the drawing or the page (spec 11 § 1).

// The numbers to tune on the owner's phone
export const TWO_FINGERS = { move: 14, ratio: 1.5 };                // px of a movement that decides; how many times the way up or down must exceed the change of the distance to scroll
export const GLIDE = { last: 100, slow: 325, stop: 0.02 };          // ms before the lift that give the speed; the time constant of slowing down, ms; the speed at which the page stops, px/ms

/** What two fingers do: `'zoom'`, `'scroll'` or `''` (not clear yet). `start` and `now` are `{ d, x, y }` — the distance between the fingers and their middle (spec 11 § 1.1) */
export function twoFingerMode(start, now) {
  const { move, ratio } = TWO_FINGERS;
  const apart = Math.abs(now.d - start.d); const side = Math.abs(now.x - start.x); const up = Math.abs(now.y - start.y);
  if (apart > move && apart >= up) return 'zoom';
  if (up > move && up > ratio * apart && up > side) return 'scroll';
  if (side > move && side > up) return 'zoom';
  return '';
}

/**
 * The fingers that came down on the drawing, from the first one down to the last one up.
 * `down(id, x, y)` → how many are down; `move(id, x, y)` → a step `{ mode, dx, dy, x, y, k }` of a two-finger gesture (the way of the middle, the middle, the change of the distance) or `null`;
 * `up(id)` → `null` for a finger not known, else `{ last, two, mode }`: was it the last one, were there two, what did they do.
 * The phone tells of the fingers one after another, so the mode is decided on places of both: after both have moved, or when one moves again while the other stands still.
 * The mode holds until the last finger is lifted: with one finger left the drawing or the page follows that one. A third finger is only counted, it moves nothing.
 */
export function createFingers() {
  const all = new Set(); const pts = new Map();   // every finger down; the places of the two that count
  let two = false; let mode = ''; let from = null;
  const fresh = new Set();                        // the fingers that moved since the last look at the mode
  const middle = () => {
    const [a, b] = [...pts.values()]; if (!a) return null;
    return b ? { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 } : { d: 0, x: a[0], y: a[1] };
  };
  const decide = () => { fresh.clear(); const now = middle(); mode = twoFingerMode(from, now); if (mode) from = now; };   // the start is taken anew at the decision, so nothing jumps
  return {
    get two() { return two; },
    get mode() { return mode; },
    down(id, x, y) {
      all.add(id); if (pts.size < 2) { pts.set(id, [x, y]); if (pts.size === 2) two = true; from = middle(); fresh.clear(); }
      return all.size;
    },
    move(id, x, y) {
      if (!pts.has(id)) return null;
      const both = pts.size === 2;
      if (both && !mode && fresh.has(id)) decide();
      pts.set(id, [x, y]); if (!two) return null;
      if (!mode) { if (both && fresh.add(id).size === 2) decide(); return null; }
      const now = middle();
      const step = { mode, dx: now.x - from.x, dy: now.y - from.y, x: now.x, y: now.y, k: from.d && now.d ? now.d / from.d : 1 };
      from = now; return step;
    },
    up(id) {
      if (!all.delete(id)) return null;
      if (pts.delete(id)) { from = middle(); fresh.clear(); }
      const res = { last: !all.size, two, mode };
      if (res.last) { pts.clear(); two = false; mode = ''; from = null; }
      return res;
    },
  };
}

/** The speed of the page when the fingers are lifted, px/ms: over the places `[{ t, pos }]` of the last 100 ms; a page held still before the lift has none */
export function glideSpeed(places, now) {
  const first = places.find((p) => now - p.t <= GLIDE.last); const last = places[places.length - 1];
  return first && now > first.t ? (last.pos - first.pos) / (now - first.t) : 0;
}

/** The glide `t` ms after the lift with the speed `v`: `{ by, done }` — how far the page has gone and whether it has stopped */
export function glideAt(v, t) {
  const left = Math.exp(-Math.max(0, t) / GLIDE.slow);
  return { by: v * GLIDE.slow * (1 - left), done: Math.abs(v) * left < GLIDE.stop };
}
