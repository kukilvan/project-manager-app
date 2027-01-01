// Checks photos on the plan (src/domain/photoplaces.js, idea 033): the places of a drawing, where a camera stands and how it is moved, the photos behind it, what a tap hits,
// and that everything that used to expect a point in a photo leaves the photos of places alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContext, photoOps, photosPlace, placesOn, photosOfPlace, placeNow, placeTitle, cameraPhotos, layoutCameras, cameraAt, boxGap, movePlaces, photosOfPoint,
  photoFiles, shownFiles, deletedPhotos, deletePhotoOps, returnPhotoOps, placeMove, findSameGroups, previewMerge, mergeOps,
} from '../src/domain/index.js';
import { cleanupPlan } from '../src/domain/photocleanup.js';
import { returnPlan } from '../src/domain/deletedlist.js';
import { changedFields, inPoints, fitsQuery } from '../src/domain/historysearch.js';

const DAY = 86400000; const NOW = 400 * DAY;
const D1 = { id: 'd1', name: 'a.pdf', title: 'Этаж 1' }; const D2 = { id: 'd2', name: 'b.pdf', aliases: ['old-b.pdf'] };
const at = (x, y, sheet = 'a.pdf', page = 0) => ({ page, x, y, pw: 1000, ph: 500, sheet });
const shot = (id, placeId, pos, movedAt = 1, more = {}) => ({ id, file: `f-${id}`, pointId: null, markId: null, place: { id: placeId, pos, movedAt }, takenAt: 1, ...more });
const project = (photos, more = {}) => ({
  projects: [{ id: 'P' }], types: [{ id: 'T' }], days: [], entries: [], journal: [], pulls: [], catalog: [], cables: [], devices: [], configs: [], units: [], problemMarks: [], shared: { problems: [] },
  points: [{ id: 'a', label: 'FC/B05', typeId: 'T', cabinet: 'FC' }, { id: 'b', label: 'FC/B06', typeId: 'T', cabinet: 'FC' }], photos, ...more,
});
const ids = (list) => list.map((p) => p.id);

test('the record of a photo of a place: no point, no problem, several photos share the place', () => {
  const place = { id: 'pl', pos: at(1, 2), movedAt: 5 }; const ops = photoOps([{ file: 'f1', w: 4, h: 3, size: 9, takenAt: 7 }, { file: 'f2', w: 4, h: 3, size: 9, takenAt: 8 }], [{ place }]);
  assert.deepEqual(ops[0], { coll: 'photos', data: { file: 'f1', pointId: null, markId: null, place, w: 4, h: 3, size: 9, takenAt: 7, arrows: [] } });
  assert.equal(ops[1].data.place.id, 'pl');
});

test('the places of a drawing: by its name or its old name, the photos of one camera together, in the order they were taken', () => {
  const ctx = buildContext(project([shot('2', 'x', at(10, 10), 1, { takenAt: 9 }), shot('1', 'x', at(10, 10), 1, { takenAt: 3 }), shot('3', 'y', at(20, 20, 'old-b.pdf')), { id: '4', file: 'q', pointId: 'a', markId: null }]));
  assert.deepEqual(placesOn(ctx, D1).map((p) => [p.id, ids(p.photos)]), [['x', ['1', '2']]]); assert.deepEqual(ids(placesOn(ctx, D2)), ['y']);
  assert.deepEqual(ids(photosOfPlace('x', ctx)), ['1', '2']); assert.deepEqual(photosOfPlace('nobody', ctx), []);
  assert.deepEqual(ids(photosOfPoint({ id: 'a' }, ctx)), ['4'], 'a point keeps its own');
  assert.deepEqual(placesOn(buildContext(project(undefined)), D1), [], 'a copy without a file store');
  assert.equal(placeTitle(shot('1', 'x', at(1, 1)), [D1, D2]), 'Этаж 1'); assert.equal(placeTitle(shot('1', 'x', at(1, 1, 'old-b.pdf')), [D1, D2]), 'b.pdf'); assert.equal(placeTitle(shot('1', 'x', at(1, 1, 'gone.pdf')), [D1]), 'gone.pdf');
});

test('two positions of one place: one camera where it was moved last; a tie is decided the same way on every phone', () => {
  const list = [shot('1', 'x', at(10, 10), 5), shot('2', 'x', at(90, 90), 8), shot('3', 'x', at(50, 50), 5)];
  assert.equal(photosPlace(list).pos.x, 90); const ctx = buildContext(project(list)); assert.equal(placesOn(ctx, D1).length, 1); assert.equal(placesOn(ctx, D1)[0].photos.length, 3);
  assert.equal(photosPlace([list[2], list[0]]).pos.x, photosPlace([list[0], list[2]]).pos.x);
  assert.equal(placeNow({ id: 'x', pos: at(10, 10), movedAt: 5 }, ctx).pos.x, 90, 'a photo taken while another phone moved the camera');
  assert.equal(placeNow({ id: 'new', pos: at(1, 1), movedAt: 5 }, ctx).id, 'new');
});

test('the last photo deleted — no camera; returned — the camera is back', () => {
  const d = project([shot('1', 'x', at(10, 10))]); const row = photoFiles(d, buildContext(d), NOW)[0];
  deletePhotoOps([row], { uid: 'u', name: 'И' }, NOW).forEach((o) => Object.assign(d.photos[0], o.data));
  assert.deepEqual(placesOn(buildContext(d), D1), []);
  const bin = deletedPhotos(d, buildContext(d), NOW); assert.equal(bin[0].kind, 'place'); returnPhotoOps(bin[0]).forEach((o) => Object.assign(d.photos[0], o.data));
  assert.deepEqual(ids(placesOn(buildContext(d), D1)), ['x']);
  assert.deepEqual(placesOn(buildContext(project([shot('1', 'x', at(10, 10), 1, { gone: true })])), D1), []);
});

test('a place beyond the edge of the sheet has no camera; a sheet of an unknown size hides nothing', () => {
  const on = (pos) => placesOn(buildContext(project([shot('1', 'x', pos)])), D1).length;
  assert.deepEqual([at(0, 0), at(1000, 500), at(1001, 10), at(10, -1), { ...at(5000, 10), pw: undefined, ph: undefined }].map(on), [1, 1, 0, 0, 1]);
});

test('the camera by a mark: photos of its points and of their open problems, a shared one once', () => {
  const marks = [{ id: 'open', pointId: 'a', problemId: 'x', markedAt: 1 }, { id: 'done', pointId: 'a', problemId: 'y', markedAt: 1, solvedAt: 2 }, { id: 'open2', pointId: 'b', problemId: 'x', markedAt: 1 }];
  const ph = (id, pointId, markId, file, takenAt) => ({ id, pointId, markId, file, takenAt });
  const ctx = buildContext(project([ph('1', 'a', null, 'f1', 5), ph('2', 'a', 'open', 'f2', 3), ph('3', 'a', 'done', 'f3', 1), ph('4', 'b', 'open2', 'f2', 4), ph('5', 'b', null, 'f5', 2), shot('6', 'x', at(1, 1))], { problemMarks: marks }));
  assert.deepEqual(ids(cameraPhotos([{ id: 'a' }], ctx)), ['2', '1']); assert.deepEqual(ids(cameraPhotos([{ id: 'a' }, { id: 'b' }], ctx)), ['5', '2', '1']); assert.deepEqual(cameraPhotos([], ctx), []);
});

// ---------- on the screen ----------
const mark = (x, y, n = 1, r = 5) => ({ box: [x - r, y - r, x + r, y + r], points: [], photos: Array(n).fill({}) });
const place = (id, x, y) => ({ id, x, y, photos: [{}] });
const apart = (a, b) => a[0] >= b[2] || a[2] <= b[0] || a[1] >= b[3] || a[3] <= b[1];

test('a camera stands on its place; by a mark at a free corner, smaller, and covers nothing', () => {
  const m = mark(100, 100); const near = mark(118, 92, 0); const cams = layoutCameras({ s: 0.3, places: [place('x', 300, 300)], marks: [m, near] });
  assert.deepEqual(cams.map((c) => c.kind), ['place', 'point']); assert.deepEqual([cams[0].x, cams[0].y], [300, 300]); assert.ok(cams[1].w < cams[0].w);
  assert.equal(cams[1].item, m); assert.ok(apart(cams[1].box, m.box)); assert.ok(apart(cams[1].box, near.box)); assert.ok(cams[1].x < 100, 'the right side is taken');
  const both = layoutCameras({ s: 0.3, places: [place('x', 115, 96)], marks: [m] }); assert.ok(apart(both[0].box, both[1].box), 'not under the camera of a place');
});

test('with no free corner the camera of a mark is left out on the whole sheet and drawn when zoomed in', () => {
  const crowd = [mark(100, 100)]; for (let x = 70; x <= 130; x += 12) for (let y = 70; y <= 130; y += 12) if (Math.hypot(x - 100, y - 100) > 9) crowd.push(mark(x, y, 0));
  assert.equal(layoutCameras({ s: 0.3, places: [], marks: crowd }).length, 0); assert.equal(layoutCameras({ s: 2, places: [], marks: crowd }).length, 1);
});

test('what a tap hits: the nearer of the camera and the mark, a camera on top, nothing far away', () => {
  const m = mark(100, 100); const cams = layoutCameras({ s: 0.3, places: [place('x', 300, 300), place('y', 303, 300)], marks: [m] }); const by = cams[2];
  assert.equal(cameraAt(cams, by.x, by.y, boxGap(m.box, by.x, by.y)), by); assert.equal(cameraAt(cams, 100, 100, boxGap(m.box, 100, 100)), null, 'the point itself — its card');
  assert.equal(cameraAt(cams, 303, 300).item.id, 'y', 'the upper of two'); assert.equal(cameraAt(cams, 300, 318)?.kind, 'place', 'a finger a little off'); assert.equal(cameraAt(cams, 200, 200), null);
  assert.equal(cameraAt(cams, 300, 300, 0).kind, 'place', 'a camera that lies on a mark'); assert.equal(cameraAt([], 1, 1), null);
});

// ---------- a new version of the drawing ----------
test('the places move with the points to the new sheet, deleted photos too; one that falls off keeps its photos and has no camera', () => {
  const fits = new Map([[0, { zr: 0.5, zi: 0, tx: 100, ty: 0, newPage: 1 }]]); const sheet = { name: 'new.pdf', pages: [{ w: 1, h: 1 }, { w: 400, h: 300 }] };
  const photos = [shot('1', 'x', at(200, 100)), shot('2', 'x', at(0, 0), 0), shot('3', 'x', at(200, 100), 1, { deleted: true, deletedAt: 1 }), shot('4', 'off', at(900, 100)), shot('5', 'bin', at(20, 20), 1, { deleted: true }),
    shot('6', 'other', at(1, 1, 'b.pdf')), shot('7', 'page', at(1, 1, 'a.pdf', 3)), shot('8', 'x', at(1, 1), 1, { gone: true }), { id: '9', pointId: 'a' }];
  const r = movePlaces(photos, D1, fits, sheet, 77);
  assert.deepEqual(r.ops.map((o) => o.id), ['1', '2', '3', '4', '5']); assert.deepEqual([r.moved, r.off], [2, 1]);
  assert.deepEqual(r.ops[1].data.place, { id: 'x', pos: { page: 1, x: 200, y: 50, pw: 400, ph: 300, sheet: 'new.pdf' }, movedAt: 77 });
  const after = project(photos.map((p) => ({ ...p, ...r.ops.find((o) => o.id === p.id)?.data })));
  assert.deepEqual(ids(placesOn(buildContext(after), { name: 'new.pdf' })), ['x']); assert.deepEqual(ids(placesOn(buildContext(after), D1)), ['page']);
  assert.equal(photoFiles(after, buildContext(after), NOW).some((x) => x.file === 'f-4'), true);
});

// ---------- what used to expect a point ----------
test('«Фото проекта»: a place is neither «Точка удалена» nor solved', () => {
  const d = project([shot('1', 'x', at(1, 1), 1, { takenAt: NOW }), { id: '2', file: 'lost', pointId: 'nobody', markId: null, takenAt: NOW }]); const rows = photoFiles(d, buildContext(d), NOW); const row = rows.find((r) => r.file === 'f-1');
  assert.deepEqual([row.kind, row.pointGone, row.solved, row.points], ['place', false, false, []]);
  assert.deepEqual(shownFiles(rows, new Set(['gone'])).map((r) => r.file), ['lost']);
});

test('merging points leaves the photos of places alone', () => {
  const d = project([shot('1', 'x', at(1, 1)), { id: '2', file: 'g', pointId: 'a', markId: null }], { points: [['a', 'FC/B05'], ['b', 'FC/B06'], ['dd', 'FC/B05-06']].map(([id, label]) => ({ id, label, typeId: 'T', cabinet: 'FC' })) });
  const ctx = buildContext(d); const g = findSameGroups([...ctx.points.values()])[0];
  assert.deepEqual(mergeOps(g, 'double', previewMerge(g, 'double', d, ctx), d, ctx, {}).ops.filter((o) => o.coll === 'photos').map((o) => o.id), ['2']);
});

test('the clean-up keeps the file of a place as any other: 30 days after the deletion', () => {
  const plan = (r) => cleanupPlan([{ key: 'f-1', created: 1 }], [{ ...shot('1', 'x', at(1, 1)), ...r }], NOW).erase.length;
  assert.deepEqual([plan({}), plan({ deleted: true, deletedAt: NOW - 29 * DAY }), plan({ deleted: true, deletedAt: NOW - 31 * DAY })], [0, 0, 1]);
});

test('the history: a moved place is named, a search by a point does not find it, a search by words does; its deletion can be undone', () => {
  const a = shot('1', 'x', at(1, 1)); const b = shot('1', 'x', at(9, 9), 3); const e = { coll: 'photos', docId: '1', action: 'update', before: a, after: b };
  assert.deepEqual(changedFields('photos', a, b), { fields: [{ name: 'место на чертеже', from: null, to: null }], more: 0 });
  assert.equal(inPoints(e, new Set(['a'])), false); assert.equal(fitsQuery(e, { words: true }), true);
  const d = project([a]); const plan = returnPlan({ coll: 'photos', record: { ...a, deleted: true, deletedAt: 5 } }, d, { ctx: buildContext(d), days: [], projects: [], projectId: 'P' });
  assert.deepEqual(plan.ops[0].data.place, a.place); assert.equal(plan.ops[0].data.deleted, false);
});

test('a camera dragged to another place: every photo of the place in one save, the deleted ones too, the erased not', () => {
  const list = [shot('1', 'x', at(10, 10), 5), shot('2', 'x', at(10, 10), 5, { deleted: true }), shot('3', 'x', at(10, 10), 5, { gone: true }), shot('4', 'y', at(20, 20), 5), { id: '5', file: 'q', pointId: 'a' }];
  const move = placeMove(list, photosPlace([list[0]]), 300.04, 200.06, 1000);
  assert.deepEqual(move.place, { id: 'x', pos: at(300, 200.1), movedAt: 1000 });
  assert.deepEqual(move.ops.map((o) => [o.coll, o.id, o.data.place]), [['photos', '1', move.place], ['photos', '2', move.place]]);
  assert.equal(placeMove(list, photosPlace([list[0]]), 1, 1, 2).place.movedAt, 6, 'later than every move known here, even with a clock that is behind');
  assert.deepEqual(placeMove(list, { id: 'nobody', pos: at(1, 1) }, 2, 2, 1000).ops, []);
});

test('one person moves a camera while another adds a photo to it offline: one camera where it was moved, with all photos', () => {
  const list = [shot('1', 'x', at(10, 10), 5, { takenAt: 1 })];
  const added = shot('2', 'x', at(10, 10), 5, { takenAt: 2 });   // made on the other phone, which has not heard of the move
  placeMove(list, photosPlace(list), 400, 300, 1000).ops.forEach((o) => Object.assign(list.find((p) => p.id === o.id), o.data));
  const places = placesOn(buildContext(project([...list, added])), D1);
  assert.deepEqual(places.map((p) => [p.id, p.pos.x, p.pos.y, ids(p.photos)]), [['x', 400, 300, ['1', '2']]]);
});
