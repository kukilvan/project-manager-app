// Checks the place cards of the problem list (src/domain/problemcards.js, spec 13 § 3): grouping by room, by hand and by a fixed piece, the clip at the edge of the page, shared marks, the numbers, the frame moved by a finger.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContext, problemRows, problemCards, pageHeights, pageKey, captionHeight, captionBox, numberSpots, tagSpots,
  moveBox, resizeBox, cornerAt, leastPiece, holds, pieceOps,
} from '../src/domain/index.js';

const H = 10; const day = (d, h = 12) => new Date(2026, 11, d, h).getTime();
const drawing = { id: 'D1', name: 'a.pdf', aliases: ['old.pdf'], pages: [{ w: 3000, h: 2000 }, { w: 3000, h: 2000 }] }; const other = { id: 'D2', name: 'b.pdf', pages: [{ w: 3000, h: 2000 }] };
const drawings = [drawing, other];
const point = (id, x, y, more = {}) => ({ id, label: id, typeId: 'Камера', cabinet: '', pos: x === null ? null : { sheet: 'a.pdf', page: 0, x, y, w: 40, h: H, ...more.pos }, ...(more.piece ? { piece: more.piece } : {}) });
const mark = (pointId, at, more = {}) => ({ id: `m_${pointId}_${more.problemId || 'pr'}_${at}`, pointId, problemId: 'pr', createdAt: at, markedAt: at, solvedAt: null, ...more });
// rooms: { point id → room }
function build(points, marks, rooms = {}, list = drawings) {
  const ctx = buildContext({ points, problemMarks: marks, contacts: [{ id: 'c1', name: 'Моше', roleId: 'el' }],
    shared: { problems: [{ id: 'pr', name: 'Таштит', descs: [{ id: 'd1', ru: 'нет цинора' }] }, { id: 'cab', name: 'Кабель', descs: [] }], roles: [{ id: 'el', name: 'Электрик' }] } });
  return problemCards(problemRows(ctx), { ctx, drawings: list, heights: pageHeights(points, list), roomOf: (p) => rooms[p.id] || null });
}
const room = (id, box, numbers = []) => ({ id, box, numbers });
const labels = (card) => card.points.map((p) => p.label);
const shape = (cards) => cards.map((c) => `${c.kind}: ${labels(c).join(' ')}`);
const sizeOf = ([x0, y0, x1, y1]) => [x1 - x0, y1 - y0];

test('cards: the height of a page is the middle smaller side of its captions, 3…30, without sizes 6', () => {
  const caption = (w, h) => ({ pos: { x: 0, y: 0, w, h } });
  assert.equal(captionHeight([caption(40, 6), caption(5, 30), caption(9, 200)]), 6);
  assert.equal(captionHeight([caption(1, 1)]), 3); assert.equal(captionHeight([caption(90, 90)]), 30);
  assert.equal(captionHeight([caption(0, 0), { pos: {} }]), 6);
  const by = pageHeights([point('a', 5, 5), point('b', 5, 5, { pos: { sheet: 'old.pdf' } }), point('c', 5, 5, { pos: { page: 1, h: 4 } }), point('d', 5, 5, { pos: { sheet: 'gone.pdf' } })], drawings);
  assert.deepEqual([...by], [[pageKey(drawing, 0), 10], [pageKey(drawing, 1), 4]]);
});

test('cards: the points of a room share a card, the newest problem on top; the numbers run through all cards', () => {
  const r1 = room(1, [400, 400, 900, 800], ['FA-03']); const r2 = room(2, [1200, 400, 1700, 800]);
  const cards = build([point('a', 500, 500), point('b', 1300, 500), point('c', 600, 700)], [mark('a', day(20)), mark('b', day(22)), mark('c', day(23))], { a: r1, b: r2, c: r1 });
  assert.deepEqual(shape(cards), ['room: c a', 'room: b']);
  assert.deepEqual(cards.map((c) => c.frames.map((f) => [f.n, f.points[0].label])), [[[1, 'c'], [2, 'a']], [[3, 'b']]]);
  assert.deepEqual(cards.map((c) => c.numbers), [['FA-03'], []]);
  assert.equal(cards[0].groups.length, 2, 'two days, two groups');
});

test('cards: the clip of a room — 2.5 heights around it, at least 28 × 20, at most 4:3 upright and 2:1 lying', () => {
  const clip = (box, x = (box[0] + box[2]) / 2, y = (box[1] + box[3]) / 2) => build([point('a', x, y)], [mark('a', day(20))], { a: room(1, box) })[0].clip;
  assert.deepEqual(clip([400, 400, 800, 700]), [375, 375, 825, 725]);
  assert.deepEqual(sizeOf(clip([1000, 1000, 1060, 1060])), [280, 200]);
  assert.deepEqual(sizeOf(clip([1000, 500, 1100, 1050])), [450, 600]);
  assert.deepEqual(sizeOf(clip([1000, 500, 1550, 600])), [600, 300]);
  const far = clip([400, 400, 800, 700], 850, 500); assert.ok(far[2] >= 875, 'a caption that sticks out of its room is inside');
});

test('cards: a clip never leaves the page: it moves inside, a too big one is cut', () => {
  const at = (x, y, list = drawings) => build([point('a', x, y)], [mark('a', day(20))], {}, list)[0].clip;
  assert.deepEqual(at(1000, 1000), [825, 865, 1175, 1135]);
  assert.deepEqual(at(20, 10), [0, 0, 350, 270]);
  assert.deepEqual(at(2990, 1995), [2650, 1730, 3000, 2000]);
  assert.deepEqual(at(100, 100, [{ ...drawing, pages: [{ w: 300, h: 200 }] }]), [0, 0, 300, 200]);
});

test('cards: without a room captions that fit into 29 × 21 heights share a fixed piece, on one page only', () => {
  const pts = [point('a', 1000, 1000), point('b', 1240, 1000), point('c', 1260, 1000), point('d', 1000, 1000, { pos: { page: 1 } }), point('e', 1000, 1000, { pos: { sheet: 'b.pdf' } })];
  const cards = build(pts, pts.map((p, i) => mark(p.id, day(20) - i * 1000)));
  assert.deepEqual(shape(cards), ['fixed: a b', 'fixed: c', 'fixed: d', 'fixed: e']);
  assert.deepEqual(sizeOf(cards[0].clip), [350, 270]); assert.equal((cards[0].clip[0] + cards[0].clip[2]) / 2, 1120);
  assert.equal(cards[3].drawing.id, 'D2');
});

test('cards: without a place — a card of its own with no picture and no number', () => {
  const cards = build([point('a', null), point('b', 100, 100, { pos: { sheet: 'gone.pdf' } }), point('c', 100, 100)], [mark('a', day(22)), mark('b', day(21)), mark('c', day(20))]);
  assert.deepEqual(shape(cards), ['none: a', 'none: b', 'fixed: c']);
  assert.deepEqual([cards[0].clip, cards[0].drawing, cards[0].frames], [null, null, []]);
  assert.equal(cards[2].frames[0].n, 1);
});

test('cards: a piece set by hand is the clip; a newer point of the room joins it when its caption is inside', () => {
  const r = room(1, [400, 400, 900, 800], ['FA-03']); const piece = { sheet: 'a.pdf', page: 0, box: [380, 380, 700, 620] };
  const pts = [point('a', 500, 500, { piece }), point('in', 600, 550), point('out', 850, 750), point('far', 520, 520)];
  const cards = build(pts, [mark('a', day(20)), mark('in', day(23)), mark('out', day(22)), mark('far', day(21))], { a: r, in: r, out: r });
  assert.deepEqual(shape(cards), ['hand: in a', 'room: out', 'fixed: far']);
  assert.deepEqual(cards[0].clip, piece.box); assert.deepEqual(cards[0].numbers, ['FA-03']);
});

test('cards: a piece counts only on the page of its sheet', () => {
  const box = [380, 380, 700, 620];
  const kind = (piece) => build([point('a', 500, 500, { piece })], [mark('a', day(20))])[0].kind;
  assert.equal(kind({ sheet: 'a.pdf', page: 0, box }), 'hand');
  assert.equal(kind({ sheet: 'b.pdf', page: 0, box }), 'fixed'); assert.equal(kind({ sheet: 'a.pdf', page: 1, box }), 'fixed');
});

test('cards: two points under one caption have one frame and one number, also with a piece on one of them', () => {
  const [card] = build([point('a', 500, 500), point('b', 500.2, 500)], [mark('a', day(20)), mark('b', day(20))]);
  assert.equal(card.frames.length, 1); assert.deepEqual(card.frames[0].points.map((p) => p.label), ['a', 'b']);
  const cards = build([point('a', 500, 500), point('b', 500, 500, { piece: { sheet: 'a.pdf', page: 0, box: [300, 300, 800, 800] } })], [mark('a', day(21)), mark('b', day(20))]);
  assert.deepEqual(shape(cards), ['hand: a b']);
});

test('cards: problems with one text, solver and day are one group; invisible marks in a text do not matter', () => {
  const pts = ['a', 'b', 'c', 'd', 'e'].map((id, i) => point(id, 500 + i * 45, 500));
  const cards = build(pts, [mark('a', day(20, 9), { text: 'אין צינור' }), mark('b', day(20, 15), { text: '\u200fאין  צינור' }), mark('c', day(19), { text: 'אין צינור' }),
    mark('d', day(20), { text: 'אין צינור', solverId: 'c1' }), mark('e', day(20), { problemId: 'cab' }), mark('a', day(20), { problemId: 'cab' })]);
  assert.equal(cards.length, 1);
  assert.deepEqual(cards[0].groups.map((g) => g.points.map((p) => p.label).join('')), ['ba', 'ae', 'd', 'c']);
  assert.deepEqual(cards[0].frames.map((f) => `${f.n}${f.points[0].label}`), ['1b', '2a', '3e', '4d', '5c']);
});

test('numbers: the first free corner, never over another frame or number, inside the clip', () => {
  const clip = [0, 0, 300, 200];
  const [alone] = numberSpots([{ box: [100, 100, 140, 110] }], clip, 10); assert.deepEqual(alone, [146, 94]);
  const two = numberSpots([{ box: [100, 100, 140, 110] }, { box: [142, 80, 180, 96] }], clip, 10); assert.deepEqual(two[0], [94, 94], 'the right corner is under the other frame');
  const [edge] = numberSpots([{ box: [262, 2, 298, 12] }], clip, 10); assert.ok(edge[0] - 10 >= 0 && edge[0] + 10 <= 300 && edge[1] - 10 >= 0, 'at the edge');
  assert.deepEqual(numberSpots([{ box: [400, 100, 440, 110] }], clip, 10), [null], 'a frame outside a piece set by hand');
});

test('frames: a point the drawing does not name has its name beside the frame, one added on site its icon too', () => {
  const at = (id, x, pos) => point(id, x, 500, { pos }); const place = { w: 10, h: 10 };
  const pts = [at('cap', 500, {}), at('text', 550, { text: 'text' }), at('two', 600, { text: 'two three' }), at('other', 650, { text: 'CR' }), at('added', 700, { ...place, icon: true }), at('A-1', 750, place), at('A-2', 750, place)];
  const [card] = build(pts, pts.map((p, i) => mark(p.id, day(20) - i * 1000)));
  assert.deepEqual(card.frames.map((f) => [f.points[0].label, f.tag, f.icon]), [['cap', [], null], ['text', [], null], ['two', [], null], ['other', ['other'], null], ['added', ['added'], 'Камера'], ['A-1', ['A-1-2'], null]]);
});

test('names: right of the frame first, not over a number, a frame or another name, inside the clip', () => {
  const clip = [0, 0, 300, 200]; const box = (x, y) => ({ box: [x, y, x + 10, y + 10] }); const spots = (f) => numberSpots(f, clip, 5);
  const put = (frames, sizes) => tagSpots(frames, sizes, spots(frames), clip, 5);
  assert.deepEqual(put([box(100, 100)], [[40, 8]]), [[111.5, 102]]);
  assert.deepEqual(put([box(100, 100)], [null]), [null]);
  assert.deepEqual(put([box(280, 100)], [[40, 8]]), [[238.5, 102]], 'at the right edge it goes to the left');
  const two = [box(100, 100), box(125, 100)]; const [a] = put(two, [[40, 8], null]); assert.deepEqual(a, [58.5, 102], 'the other frame stands on the right');
  assert.deepEqual(put([box(900, 100)], [[40, 8]]), [null], 'the frame is outside a piece set by hand');
  const [tight] = tagSpots([{ box: [5, 5, 15, 15] }], [[40, 8]], [[10, 10]], [0, 0, 30, 20], 5); assert.ok(tight[0] >= 0 && tight[1] >= 0);
});

test('the frame by a finger: it moves inside the page, a corner keeps the opposite one and the least size', () => {
  const page = { w: 1000, h: 800 }; const box = [100, 100, 400, 300]; const least = leastPiece(H);
  assert.deepEqual(least, [120, 90]);
  assert.deepEqual(moveBox(box, 50, -20, page), [150, 80, 450, 280]); assert.deepEqual(moveBox(box, -500, 5000, page), [0, 600, 300, 800]);
  assert.equal(cornerAt(box, 405, 296, 12), 'se'); assert.equal(cornerAt(box, 98, 103, 12), 'nw'); assert.equal(cornerAt(box, 250, 200, 12), null);
  assert.deepEqual(resizeBox(box, 'se', 100, 50, least, page), [100, 100, 500, 350]); assert.deepEqual(resizeBox(box, 'se', -900, -900, least, page), [100, 100, 220, 190]);
  assert.deepEqual(resizeBox(box, 'nw', 900, 900, least, page), [280, 210, 400, 300]); assert.deepEqual(resizeBox(box, 'ne', 9000, -9000, least, page), [100, 0, 1000, 300]);
  assert.equal(holds(box, { x: 125, y: 110, w: 40, h: 10 }, H), true); assert.equal(holds(box, { x: 110, y: 110, w: 40, h: 10 }, H), false);
  assert.deepEqual(captionBox({ x: 10, y: 10 }, 4), [8, 8, 12, 12]);
});

test('the piece is written to every point of the card on its own sheet name; «Как было» — only where there is one', () => {
  const a = point('a', 500, 500); const b = point('b', 500, 500, { pos: { sheet: 'old.pdf' }, piece: { sheet: 'old.pdf', page: 0, box: [0, 0, 9, 9] } });
  assert.deepEqual(pieceOps([a, b], [1.234, 2, 300, 400]).map((o) => [o.coll, o.id, o.data.piece]), [['points', 'a', { sheet: 'a.pdf', page: 0, box: [1.2, 2, 300, 400] }], ['points', 'b', { sheet: 'old.pdf', page: 0, box: [1.2, 2, 300, 400] }]]);
  assert.deepEqual(pieceOps([a, b], null), [{ coll: 'points', id: 'b', data: { piece: null } }]);
});
