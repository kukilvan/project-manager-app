// Checks the photos of problems and points (src/domain/photos.js; spec 13 § 7.1, § 8, § 11): which photos a problem and a point show and in what order, the records of a photo shared by several points,
// the words in place of a missing picture, and where the photos go when points are merged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildContext, photosOfMark, photosOfPoint, photoOps, sameFile, missingText, findSameGroups, previewMerge, mergeOps } from '../src/domain/index.js';

const project = (points, problemMarks, photos) => ({
  projects: [{ id: 'P' }], types: [{ id: 'T' }], days: [], entries: [], journal: [], pulls: [], catalog: [], cables: [], devices: [], configs: [], units: [],
  points: points.map(([id, label]) => ({ id, label, typeId: 'T', cabinet: 'FC' })), problemMarks, photos, shared: { problems: [] },
});
const ids = (list) => list.map((p) => p.id);

test('an open problem shows the photos of all its open duplicates in the order they were taken; a solved one its own; the point its own', () => {
  const d = project([['a', 'FC/B05']], [
    { id: 'm1', pointId: 'a', problemId: 'x', markedAt: 10 }, { id: 'm2', pointId: 'a', problemId: 'x', markedAt: 20 },
    { id: 'old', pointId: 'a', problemId: 'x', markedAt: 1, solvedAt: 5 }, { id: 'other', pointId: 'a', problemId: 'y', markedAt: 3 },
  ], [
    { id: 'p3', pointId: 'a', markId: 'm1', takenAt: 30 }, { id: 'p1', pointId: 'a', markId: 'm2', takenAt: 10 }, { id: 'p2', pointId: 'a', markId: 'm1', takenAt: 20 },
    { id: 'p0', pointId: 'a', markId: 'old', takenAt: 1 }, { id: 'own', pointId: 'a', markId: null, takenAt: 2 }, { id: 'y1', pointId: 'a', markId: 'other', takenAt: 2 },
    { id: 'del', pointId: 'a', markId: 'm1', takenAt: 5, deleted: true }, { id: 'gone', pointId: 'a', markId: 'm1', takenAt: 6, gone: true }, { id: 'lost', pointId: 'nobody', markId: null },
  ]);
  const ctx = buildContext(d); const mark = (id) => d.problemMarks.find((m) => m.id === id);
  assert.deepEqual(ids(photosOfMark(mark('m2'), ctx)), ['p1', 'p2', 'p3']); assert.deepEqual(ids(photosOfMark(mark('m1'), ctx)), ['p1', 'p2', 'p3']);
  assert.deepEqual(ids(photosOfMark(mark('old'), ctx)), ['p0']); assert.deepEqual(ids(photosOfMark(mark('other'), ctx)), ['y1']);
  assert.deepEqual(ids(photosOfPoint({ id: 'a' }, ctx)), ['own']); assert.deepEqual(photosOfPoint({ id: 'nobody' }, ctx), []);
  assert.deepEqual(photosOfPoint({ id: 'a' }, buildContext({ ...d, photos: undefined })), [], 'a copy without a file store');
});

test('one photo for several points is one file with a record for each', () => {
  const shot = (file, takenAt) => ({ file, w: 1600, h: 1200, size: 5, takenAt });
  const ops = photoOps([shot('ph_1', 7), shot('ph_2', 8)], [{ pointId: 'a', markId: 'm1' }, { pointId: 'b', markId: 'm2' }]);
  assert.deepEqual(ops.map((o) => [o.coll, o.data.file, o.data.pointId, o.data.markId]), [['photos', 'ph_1', 'a', 'm1'], ['photos', 'ph_1', 'b', 'm2'], ['photos', 'ph_2', 'a', 'm1'], ['photos', 'ph_2', 'b', 'm2']]);
  assert.deepEqual(photoOps([shot('ph_1', 7)], [{ pointId: 'a' }])[0].data, { file: 'ph_1', pointId: 'a', markId: null, w: 1600, h: 1200, size: 5, takenAt: 7, arrows: [] });
  const list = [{ id: '1', file: 'f' }, { id: '2', file: 'f' }, { id: '3', file: 'f', deleted: true }, { id: '4', file: 'g' }];
  assert.deepEqual(ids(sameFile(list[0], list)), ['2']); assert.deepEqual(sameFile(list[3], list), []);
});

test('in place of a missing picture: no network, on its way, never came', () => {
  const p = { createdAt: 1000, createdByName: 'Иван' }; const day = 86400000;
  assert.equal(missingText(p, 'offline', 2000), 'нет сети'); assert.equal(missingText(p, 'absent', 1000 + 7 * day), 'Ещё не пришло с телефона Иван'); assert.equal(missingText(p, 'absent', 1001 + 7 * day), 'Файл так и не пришёл');
  ['here', 'wait', 'refused', ''].forEach((s) => assert.equal(missingText(p, s, 2000), ''));
});

test('merge: photos follow their problem, to the open one when it is closed; those of a removed point go to the kept one', () => {
  const d = project([['a', 'FC/B05'], ['b', 'FC/B06'], ['dd', 'FC/B05-06']], [
    { id: 'm1', pointId: 'a', problemId: 'x', markedAt: 10 }, { id: 'm2', pointId: 'b', problemId: 'y', markedAt: 20 }, { id: 'm3', pointId: 'dd', problemId: 'y', markedAt: 5 },
    { id: 'm4', pointId: 'b', problemId: 'x', markedAt: 9 }, { id: 'old', pointId: 'a', problemId: 'x', markedAt: 1, solvedAt: 2 },
  ], [
    { id: 'p1', pointId: 'a', markId: 'm1' }, { id: 'p2', pointId: 'b', markId: 'm2' }, { id: 'p3', pointId: 'dd', markId: 'm3' }, { id: 'p4', pointId: 'b', markId: 'm4' },
    { id: 'p5', pointId: 'a', markId: null }, { id: 'p6', pointId: 'dd', markId: null }, { id: 'p7', pointId: 'a', markId: 'old' },
  ]);
  const ctx = buildContext(d); const g = findSameGroups([...ctx.points.values()])[0];
  const moved = (mode, data, c = ctx) => mergeOps(g, mode, previewMerge(g, mode, data, c), data, c, { by: { uid: 'u' }, now: 777 }).ops.filter((o) => o.coll === 'photos');
  assert.deepEqual(Object.fromEntries(moved('double', d).map((o) => [o.id, o.data])), {
    p1: { pointId: 'dd' }, p2: { pointId: 'dd', markId: 'm3' }, p4: { pointId: 'dd', markId: 'm1' }, p5: { pointId: 'dd' },
  }, 'the photo of a solved problem stays with it on the removed point');
  const gone = { ...d, photos: [{ id: 'p8', pointId: 'a', markId: null, deleted: true, deletedAt: 5 }, { id: 'p9', pointId: 'b', markId: 'm2', deleted: true, deletedAt: 5 }] };
  assert.deepEqual(moved('double', gone).map((o) => [o.id, o.data]).sort(), [['p8', { pointId: 'dd' }], ['p9', { pointId: 'dd', markId: 'm3' }]], 'a deleted photo moves too and stays deleted: returned later, it is on the kept point');
});

test('merge into singles: the copy of a problem gets its photos too, over the same file', () => {
  const d = project([['a', 'FC/B05'], ['b', 'FC/B06'], ['dd', 'FC/B05-06']], [{ id: 'm', pointId: 'dd', problemId: 'x', markedAt: 5 }],
    [{ id: 'p', pointId: 'dd', markId: 'm', file: 'ph_1', w: 4, h: 3, size: 9, takenAt: 2, arrows: [{ ax: 0 }] }, { id: 'q', pointId: 'dd', markId: null, file: 'ph_2' }]);
  const ctx = buildContext(d); const g = findSameGroups([...ctx.points.values()])[0];
  const ops = mergeOps(g, 'singles', previewMerge(g, 'singles', d, ctx), d, ctx, {}).ops.filter((o) => o.coll === 'photos');
  assert.deepEqual(ops, [{ coll: 'photos', id: 'p', data: { pointId: 'a' } },
    { coll: 'photos', id: 'p_b', data: { file: 'ph_1', pointId: 'b', markId: 'm_b', w: 4, h: 3, size: 9, takenAt: 2, arrows: [{ ax: 0 }], deleted: false } },
    { coll: 'photos', id: 'q', data: { pointId: 'a' } }]);
  // both records on the kept points show the file
  const after = buildContext({ ...d, problemMarks: [{ id: 'm', pointId: 'a', problemId: 'x' }, { id: 'm_b', pointId: 'b', problemId: 'x' }], photos: [{ ...d.photos[0], pointId: 'a' }, { id: 'p_b', ...ops[1].data }] });
  assert.equal(photosOfMark({ id: 'm_b', pointId: 'b', problemId: 'x' }, after)[0].file, 'ph_1');
});
