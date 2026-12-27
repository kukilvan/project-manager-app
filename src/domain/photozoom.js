// A photo on the full screen: its size on the screen, zooming around the fingers, how far it may be moved, and what a swipe means (spec 13 § 8).
// Pure, no DOM: src/app/views/photoview.js hands over the fingers and draws. A view is { k, x, y }: how many times larger than the whole photo, and the way of its middle from the middle of the screen, px.
export const ZOOM_MAX = 6;
export const WHOLE = { k: 1, x: 0, y: 0 };

/** The whole photo in the middle of the screen: its size, px */
export function fitSize(photo, screen) {
  const s = Math.min(screen.w / (photo.w || 1), screen.h / (photo.h || 1));
  return { w: (photo.w || 1) * s, h: (photo.h || 1) * s };
}

/** The photo covers the screen or stays in its middle: no empty strip is dragged in */
export function keepIn({ k, x, y }, size, screen) {
  const most = (own, seen) => Math.max(0, (own * k - seen) / 2);
  const mx = most(size.w, screen.w); const my = most(size.h, screen.h);
  return { k, x: Math.min(mx, Math.max(-mx, x)), y: Math.min(my, Math.max(-my, y)) };
}

/** One step of a gesture: by — how many times larger, at — the place that stays under the fingers (from the middle of the screen), move — the way of the fingers */
export function zoomStep(view, { by = 1, at = { x: 0, y: 0 }, move = { x: 0, y: 0 } }, size, screen) {
  const k = Math.min(ZOOM_MAX, Math.max(1, view.k * by)); const r = k / view.k;
  return keepIn({ k, x: at.x - (at.x - view.x) * r + move.x, y: at.y - (at.y - view.y) * r + move.y }, size, screen);
}

/** A swipe over the whole photo: 1 — the next one (the finger went left), -1 — the one before, 0 — it goes back to its place */
export function swipeTo(dx, dy, ms, width) {
  const way = Math.abs(dx); if (way < 30 || way < 1.3 * Math.abs(dy)) return 0;
  return way > width * 0.25 || way / Math.max(1, ms) > 0.4 ? (dx < 0 ? 1 : -1) : 0;
}
