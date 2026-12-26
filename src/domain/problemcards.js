// The place cards of the problem list: which problems share a piece of the plan (a room, a fixed one, one set by hand), its clip, the numbers of the marks and the frame moved by a finger (spec 13 § 3).
// Pure; reached through src/domain/index.js. The rows come from problemlist.js, the rooms from src/tohnit/rooms.js, a piece set by hand is `point.piece = { sheet, page, box }`.
// Sizes are counted in caption heights. Used by src/app/views/problempreview.js and problemfolder.js; the PDF and the night job take the same cards, so the days of the groups are Israel's.
//
// Contents:
// - captionHeight(points), pageHeights(points, drawings) — the unit of a page; pageKey(), markKey() — the keys of a page and of a mark on it
// - problemCards(rows, …) → the cards, the newest on top, with groups of problems, frames and numbers; drawingOf() — the drawing of a point
// - captionBox(), numberSpots(), tagSpots() — the frame of a caption, where its number stands and where the name of a point the drawing does not name
// - moveBox(), resizeBox(), cornerAt(), leastPiece(), holds(), pieceOps() — the frame of «Какое место показать» and what it writes
import { onDrawing } from './plan.js';
import { markName, markDesc, plainText } from './problems.js';
import { solverKey } from './problemlist.js';
import { israelNow } from './urgent.js';
import { combineLabels } from './points.js';

const HEIGHT = { least: 3, most: 30, none: 6 };
const ROOM = { pad: 2.5, w: 28, h: 20, tall: 4 / 3, wide: 2 };   // around the room; the least clip; its height to its width and its width to its height at most
const FIXED = { w: 35, h: 27, takeW: 29, takeH: 21 };            // the clip and what the captions of one card may take of it
const LEAST = { w: 12, h: 9 };                                   // of a piece set by hand

/** The caption height of a page: the middle one of the smaller sides of its points' captions, 3…30; no sizes — 6 */
export function captionHeight(points) {
  const all = points.map((p) => Math.min(p.pos?.w || 0, p.pos?.h || 0)).filter((v) => v > 0).sort((a, b) => a - b);
  return all.length ? Math.min(HEIGHT.most, Math.max(HEIGHT.least, all[all.length >> 1])) : HEIGHT.none;
}
export const pageKey = (drawing, page) => `${drawing.id}|${page || 0}`;
/** One caption on a page: the same rounding as posKey of src/app/drawings.js */
export const markKey = (pos) => `${pos.page || 0}|${Math.round(pos.x)}|${Math.round(pos.y)}`;
/** The drawing a point stands on, the first of the list that knows its sheet, or null */
export const drawingOf = (point, drawings) => drawings.find((d) => onDrawing(point, d)) || null;

/** The height of every page that has points → Map(pageKey → height); points — all points of the project, not only those with problems */
export function pageHeights(points, drawings) {
  const by = new Map();
  points.forEach((p) => { const d = drawingOf(p, drawings); if (!d) return; const k = pageKey(d, p.pos.page); by.set(k, [...(by.get(k) || []), p]); });
  return new Map([...by].map(([k, list]) => [k, captionHeight(list)]));
}

// ---------- boxes ----------
const join = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
const pad = (b, by) => [b[0] - by, b[1] - by, b[2] + by, b[3] + by];
const around = (b, w, h) => { const x = (b[0] + b[2]) / 2; const y = (b[1] + b[3]) / 2; return [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; };
const within = (a, b) => a[0] >= b[0] && a[1] >= b[1] && a[2] <= b[2] && a[3] <= b[3];
const meet = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const round = (b) => b.map((v) => Math.round(v * 10) / 10);
// moved inside the page; what is bigger than the page is cut to it
function onPage(b, page) {
  if (!page?.w || !page.h) return b;
  const [w, h] = [Math.min(b[2] - b[0], page.w), Math.min(b[3] - b[1], page.h)];
  const x = Math.min(page.w - w, Math.max(0, b[0])); const y = Math.min(page.h - h, Math.max(0, b[1]));
  return [x, y, x + w, y + h];
}
/** The box of a caption on the page */
export const captionBox = (pos, height) => around([pos.x, pos.y, pos.x, pos.y], pos.w || height, pos.h || height);
/** The whole caption is inside the piece */
export const holds = (box, pos, height) => within(captionBox(pos, height), box);

// The drawing itself names the point: its place is a caption (longer than high), and the caption is not another text. A point added on site or an icon without a number is not named
const named = ({ pos, label }) => {
  const [w, h] = [pos.w || 0, pos.h || 0];
  return !!w && !!h && Math.max(w, h) / Math.min(w, h) > 1.6 && (!pos.text || String(pos.text).includes(label));
};

function roomClip(room, captions, height, page) {
  const b = captions.reduce((all, c) => join(all, pad(c, height / 2)), pad(room, ROOM.pad * height));
  let w = Math.max(b[2] - b[0], ROOM.w * height); let h = Math.max(b[3] - b[1], ROOM.h * height);
  if (h > w * ROOM.tall) w = h / ROOM.tall;
  if (w > h * ROOM.wide) h = w / ROOM.wide;
  return onPage(around(b, w, h), page);
}

// ---------- the cards ----------
// a piece set by hand counts only while the point stands on that page of that sheet
const pieceOf = (p) => (p.piece?.box?.length === 4 && p.pos && p.piece.sheet === p.pos.sheet && (p.piece.page || 0) === (p.pos.page || 0) ? p.piece : null);

/**
 * rows — of problemRows(), the newest on top. drawings — of the project; heights — of pageHeights(); roomOf(point, drawing) → the room of src/tohnit/rooms.js or null.
 * → [{ kind: 'hand' | 'room' | 'fixed' | 'none', drawing, page, height, clip, numbers, points, frames, groups }]:
 * numbers — of the rooms, ['FA-03']; points — every point of the card, each once; frames — [{ n, pos, box, points, tag, icon }], one per mark on the drawing:
 * tag — the names to write beside it, [] when the drawing has them; icon — the type whose icon is drawn there, for a point added on site;
 * groups — [{ rows, points, mark, solver, added }], problems with the same text, solver and day. n runs through all the cards; without a place there is no frame.
 */
export function problemCards(rows, { ctx, drawings, heights, roomOf = () => null }) {
  const spots = new Map();   // point id → where it stands
  rows.forEach(({ point }) => {
    if (spots.has(point.id)) return;
    const drawing = drawingOf(point, drawings); if (!drawing) { spots.set(point.id, null); return; }
    const page = point.pos.page || 0; const key = pageKey(drawing, page); const height = heights.get(key) || HEIGHT.none; const piece = pieceOf(point);
    spots.set(point.id, { drawing, page, key, height, size: drawing.pages?.[page], mark: `${key}|${markKey(point.pos)}`, box: captionBox(point.pos, height), room: roomOf(point, drawing), piece, hand: piece && `${key}|${piece.box.join()}` });
  });
  // the pieces set by hand are known before the first point is placed: a newer point of the same room joins them
  const hands = new Map();
  spots.forEach((s) => {
    if (!s?.hand) return;
    const at = hands.get(s.hand) || hands.set(s.hand, { key: s.key, box: s.piece.box, rooms: new Set(), marks: new Set() }).get(s.hand);
    at.marks.add(s.mark); if (s.room) at.rooms.add(s.room.id);
  });
  const handFor = (s) => s.hand || [...hands].find(([, at]) => at.key === s.key && (at.marks.has(s.mark) || (s.room && at.rooms.has(s.room.id) && within(s.box, at.box))))?.[0];

  const cards = []; const ofPoint = new Map(); const byKey = new Map();
  const add = (key, card) => { const c = { numbers: [], points: [], rows: [], spots: [], ...card }; cards.push(c); if (key) byKey.set(key, c); return c; };
  const cardFor = (s) => {
    if (!s) return add(null, { kind: 'none', drawing: null, page: 0, clip: null });
    const base = { drawing: s.drawing, page: s.page, height: s.height };
    const hand = handFor(s);
    if (hand) return byKey.get(hand) || add(hand, { ...base, kind: 'hand' });
    if (s.room) { const key = `${s.key}|room ${s.room.id}`; return byKey.get(key) || add(key, { ...base, kind: 'room' }); }
    const took = cards.find((c) => c.kind === 'fixed' && c.spots[0].key === s.key && ((b) => b[2] - b[0] <= FIXED.takeW * s.height && b[3] - b[1] <= FIXED.takeH * s.height)(c.spots.reduce((b, x) => join(b, x.box), s.box)));
    return took || add(null, { ...base, kind: 'fixed' });
  };
  rows.forEach((row) => {
    const s = spots.get(row.point.id); let card = ofPoint.get(row.point.id);
    if (!card) { card = cardFor(s); ofPoint.set(row.point.id, card); card.points.push(row.point); if (s) card.spots.push(s); }
    card.rows.push(row);
  });

  const numbers = new Map(); let last = 0;   // mark → its number in the whole file
  return cards.map(({ spots: own, rows: list, ...card }) => {
    const groups = new Map();
    list.forEach((row) => {
      const key = [plainText(markName(row.mark, ctx)), plainText(markDesc(row.mark, ctx)), row.solver?.kind || '', solverKey(row.solver), israelNow(row.added).day].join('|');
      const g = groups.get(key) || groups.set(key, { rows: [], points: [], mark: row.mark, solver: row.solver, added: row.added }).get(key);
      g.rows.push(row); if (!g.points.includes(row.point)) g.points.push(row.point);
    });
    const frames = new Map();
    [...groups.values()].flatMap((g) => g.points).forEach((p) => {
      const s = spots.get(p.id); if (!s) return;
      if (!numbers.has(s.mark)) numbers.set(s.mark, ++last);
      const f = frames.get(s.mark) || frames.set(s.mark, { n: numbers.get(s.mark), pos: p.pos, box: s.box, points: [] }).get(s.mark);
      if (!f.points.includes(p)) f.points.push(p);
    });
    const found = [...new Set(own.flatMap((s) => s.room?.numbers || []))].sort();
    const boxes = own.map((s) => s.box); const size = own[0]?.size;
    const clip = !own.length ? null : round(card.kind === 'hand' ? onPage(own.find((s) => s.piece).piece.box, size)
      : card.kind === 'room' ? roomClip(own[0].room.box, boxes, card.height, size)
        : onPage(around(boxes.reduce(join), FIXED.w * card.height, FIXED.h * card.height), size));
    return { ...card, clip, numbers: found.length <= 2 ? found : [], frames: [...frames.values()].sort((a, b) => a.n - b.n).map((f) => ({ ...f, tag: combineLabels(f.points.filter((p) => !named(p)).map((p) => p.label)), icon: f.points.find((p) => p.pos.icon)?.typeId || null })), groups: [...groups.values()] };
  });
}

/**
 * Where the numbers stand: the middle of a circle at the first free corner of each frame, right on top first; null — the frame is not in the clip at all. frames — [{ box }]; radius — of the circle, in the units of the page
 */
export function numberSpots(frames, clip, radius) {
  const placed = []; const off = radius * 0.6; const circle = ([x, y]) => [x - radius, y - radius, x + radius, y + radius];
  return frames.map(({ box: [x0, y0, x1, y1] }, i) => {
    if (!meet([x0, y0, x1, y1], clip)) return null;
    const corners = [[x1 + off, y0 - off], [x0 - off, y0 - off], [x1 + off, y1 + off], [x0 - off, y1 + off]];
    const free = corners.find((c) => within(circle(c), clip) && !frames.some((f, k) => k !== i && meet(circle(c), f.box)) && !placed.some((p) => Math.hypot(p[0] - c[0], p[1] - c[1]) < radius * 2));
    const at = free || [Math.min(clip[2] - radius, Math.max(clip[0] + radius, corners[0][0])), Math.min(clip[3] - radius, Math.max(clip[1] + radius, corners[0][1]))];
    placed.push(at); return at;
  });
}

/**
 * Where the names stand: the top left corner of each, beside its frame, not over another frame, number or name when there is room. sizes — [[w, h] or null]; spots — of numberSpots()
 */
export function tagSpots(frames, sizes, spots, clip, radius) {
  const taken = [...frames.map((f) => f.box), ...spots.filter(Boolean).map(([x, y]) => [x - radius, y - radius, x + radius, y + radius])];
  return frames.map(({ box: [x0, y0, x1, y1] }, i) => {
    if (!sizes[i] || !spots[i]) return null;
    const [w, h] = sizes[i]; const gap = radius * 0.3; const x = (x0 + x1 - w) / 2;
    const y = Math.max((y0 + y1 - h) / 2, y0 + radius * 0.4); const far = radius * 1.6 + gap;   // y — under a number at a top corner
    const at = (ax, ay) => [ax, ay, ax + w, ay + h];
    const places = [at(x1 + gap, y), at(x0 - gap - w, y), at(x, y1 + gap), at(x, y0 - gap - h), at(x1 + gap, y1 + gap), at(x0 - gap - w, y1 + gap), at(x1 + far, y0 - h), at(x0 - far - w, y0 - h), at(x, y1 + gap + h), at(x, y0 - gap - 2 * h)];
    const best = places.find((b) => within(b, clip) && !taken.some((t) => meet(b, t))) || places.find((b) => within(b, clip) && !meet(b, frames[i].box)) || onPage(places[2], { w: clip[2], h: clip[3] });
    taken.push(best); return [best[0], best[1]];
  });
}

// ---------- «Какое место показать» ----------
/** The least piece of a page: [width, height] */
export const leastPiece = (height) => [LEAST.w * height, LEAST.h * height];
/** The corner of the frame within `r` of a place: 'nw', 'ne', 'sw', 'se' or null */
export function cornerAt(box, x, y, r) {
  const all = [['nw', box[0], box[1]], ['ne', box[2], box[1]], ['sw', box[0], box[3]], ['se', box[2], box[3]]].map(([k, cx, cy]) => [k, Math.hypot(cx - x, cy - y)]).filter(([, d]) => d <= r);
  return all.sort((a, b) => a[1] - b[1])[0]?.[0] || null;
}
export const moveBox = (box, dx, dy, page) => onPage([box[0] + dx, box[1] + dy, box[2] + dx, box[3] + dy], page);
/** A corner is pulled, the opposite one stays; never under `least` and not past the edge of the page */
export function resizeBox(box, corner, dx, dy, least, page) {
  const out = [...box]; const [w, h] = least; const pw = page?.w || Infinity; const ph = page?.h || Infinity;
  if (corner[1] === 'w') out[0] = Math.max(0, Math.min(box[0] + dx, box[2] - w)); else out[2] = Math.min(pw, Math.max(box[2] + dx, box[0] + w));
  if (corner[0] === 'n') out[1] = Math.max(0, Math.min(box[1] + dy, box[3] - h)); else out[3] = Math.min(ph, Math.max(box[3] + dy, box[1] + h));
  return out;
}
/** The piece for every point of a card; box null — «Как было»: only the points that have one are written */
export const pieceOps = (points, box) => points.filter((p) => (box ? p.pos : p.piece))
  .map((p) => ({ coll: 'points', id: p.id, data: { piece: box ? { sheet: p.pos.sheet, page: p.pos.page || 0, box: round(box) } : null } }));
