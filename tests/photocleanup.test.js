// Checks «Фото проекта» and the erasing of photo files (src/domain/photolist.js, photocleanup.js; spec 13 § 9, § 11): which files the night erases, the rows of the screen and what the pressed
// buttons leave, the space with a shared file, deleting and returning, and that neither a rollback, an undo nor a merge brings an erased photo back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildContext, photoFiles, shownFiles, totalSize, sizeText, deletedPhotos, deletePhotoOps, returnPhotoOps, findSameGroups, previewMerge, mergeOps } from '../src/domain/index.js';
import { cleanupPlan, RETURN_DAYS, ORPHAN_DAYS } from '../src/domain/photocleanup.js';
import { returnPlan } from '../src/domain/deletedlist.js';

globalThis.window ??= { addEventListener() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { createRepo, createMemoryBackend } = await import('../src/app/repo.js');

const DAY = 86400000; const NOW = Date.parse('2027-03-01T10:00:00');
const del = (days) => ({ deleted: true, deletedAt: NOW - days * DAY });
const ids = (list) => list.map((x) => x.id); const keys = (list) => list.map((x) => x.key); const files = (rows) => rows.map((r) => r.file);

// ---------- the night ----------
const stored = (key, days = 40) => ({ ref: key, key, created: NOW - days * DAY });

test('a file is erased when every record of it was deleted more than 30 days ago; its records are marked first', () => {
  assert.equal(RETURN_DAYS, 30);
  const records = [
    { id: 'a1', file: 'old', ...del(31) }, { id: 'a2', file: 'old', ...del(45) },
    { id: 'b1', file: 'young', ...del(30) },
    { id: 'c1', file: 'one-of-two', ...del(90) }, { id: 'c2', file: 'one-of-two' },
    { id: 'd1', file: 'one-returnable', ...del(90) }, { id: 'd2', file: 'one-returnable', ...del(2) },
    { id: 'e1', file: 'no-time', deleted: true },
    { id: 'f1', file: 'live' },
  ];
  const plan = cleanupPlan(['old', 'young', 'one-of-two', 'one-returnable', 'no-time', 'live'].map((k) => stored(k, 200)), records, NOW);
  assert.deepEqual(keys(plan.erase), ['old']); assert.deepEqual(ids(plan.mark), ['a1', 'a2']);
});

test('a run that stopped between marking and erasing is finished by the next one; an erased record is not marked twice', () => {
  const plan = cleanupPlan([stored('f')], [{ id: '1', file: 'f', gone: true, ...del(1) }, { id: '2', file: 'f', ...del(31) }], NOW);
  assert.deepEqual(keys(plan.erase), ['f']); assert.deepEqual(ids(plan.mark), ['2']);
});

test('a file no record names is erased after 60 days, not before and never without a known age', () => {
  assert.equal(ORPHAN_DAYS, 60);
  const plan = cleanupPlan([stored('old', 61), stored('young', 60), { ref: 'x', key: 'ageless', created: 0 }], [], NOW);
  assert.deepEqual(keys(plan.erase), ['old']); assert.deepEqual(plan.mark, []);
  assert.deepEqual(cleanupPlan([], [{ id: '1', file: 'f', ...del(99) }], NOW), { erase: [], mark: [] });
});

// ---------- the screen ----------
const data = () => ({
  points: [{ id: 'a', label: 'FA/D-03', typeId: 'T' }, { id: 'b', label: 'FA/D-09', typeId: 'T' }, { id: 'c', label: 'FA/C-20', typeId: 'T', ...del(1) }],
  problemMarks: [{ id: 'open', pointId: 'a', problemId: 'x' }, { id: 'done', pointId: 'b', problemId: 'x', solvedAt: 5 }, { id: 'onC', pointId: 'c', problemId: 'x' }],
  photos: [
    { id: '1', file: 'f-open', pointId: 'a', markId: 'open', size: 100, takenAt: NOW - 1 * DAY },
    { id: '2', file: 'f-done', pointId: 'b', markId: 'done', size: 200, takenAt: NOW - 2 * DAY },
    { id: '3', file: 'f-old', pointId: 'a', markId: null, size: 400, takenAt: NOW - 31 * DAY },
    { id: '4', file: 'f-nopoint', pointId: 'c', markId: 'onC', size: 800, takenAt: NOW - 3 * DAY },
    { id: '5', file: 'f-shared', pointId: 'b', markId: 'done', size: 1000, takenAt: NOW - 4 * DAY },
    { id: '6', file: 'f-shared', pointId: 'a', markId: 'open', size: 1000, takenAt: NOW - 4 * DAY },
    { id: '7', file: 'f-erased', pointId: 'a', markId: null, size: 5000, gone: true },
    { id: '8', file: 'f-binned', pointId: 'a', markId: null, size: 7000, ...del(10) },
  ],
});
const ctxOf = (d) => buildContext({ projects: [{ id: 'P' }], types: [{ id: 'T' }], days: [], entries: [], journal: [], pulls: [], catalog: [], cables: [], devices: [], configs: [], units: [], shared: { problems: [] }, ...d });
const rows = (d = data()) => photoFiles(d, ctxOf(d), NOW);
const on = (...k) => files(shownFiles(rows(), new Set(k)));

test('one row per file, the newest on top, with its points and what it shows; a shared file is counted once', () => {
  const list = rows();
  assert.deepEqual(files(list), ['f-open', 'f-done', 'f-nopoint', 'f-shared', 'f-old']);
  const shared = list.find((r) => r.file === 'f-shared');
  assert.deepEqual(shared.points.map((p) => p.label), ['FA/D-03', 'FA/D-09']);
  assert.equal(shared.kind, 'open', 'an open problem among its records says more than a solved one'); assert.equal(shared.mark.id, 'open'); assert.equal(shared.records.length, 2);
  assert.deepEqual(list.map((r) => r.kind), ['open', 'solved', 'open', 'open', 'point']);
  assert.deepEqual(list.find((r) => r.file === 'f-nopoint').points.map((p) => p.label), ['FA/C-20'], 'a deleted point is still named');
  assert.equal(totalSize(list), 2500);
});

test('«Проблема решена», «Старше месяца», «Точка удалена» add up; a shared file is solved or without a point only when all its records are', () => {
  assert.deepEqual(on(), files(rows()));
  assert.deepEqual(on('solved'), ['f-done']);
  assert.deepEqual(on('old'), ['f-old']);
  assert.deepEqual(on('gone'), ['f-nopoint']);
  assert.deepEqual(on('solved', 'old', 'gone'), ['f-done', 'f-nopoint', 'f-old']);
});

test('the size in words', () => {
  assert.deepEqual([0, 10, 410 * 1024, 1.55 * 1024 ** 2, 5 * 1024 ** 2, 86.4 * 1024 ** 2, 2.6 * 1024 ** 3].map(sizeText),
    ['0 КБ', '1 КБ', '410 КБ', '1,6 МБ', '5 МБ', '86 МБ', '2,6 ГБ']);
});

test('deleting takes every record of the chosen files at one time; the deleted ones of 30 days are returned with the days left', () => {
  const d = data(); const chosen = rows(d).filter((r) => ['f-shared', 'f-open'].includes(r.file));
  const ops = deletePhotoOps(chosen, { uid: 'u', name: 'Иван' }, NOW);
  assert.deepEqual(ids(ops), ['1', '5', '6']); assert.ok(ops.every((o) => o.action === 'delete' && o.data.deleted && o.data.deletedAt === NOW && o.data.deletedBy === 'u'));
  ops.forEach((o) => Object.assign(d.photos.find((p) => p.id === o.id), o.data));
  assert.deepEqual(files(rows(d)), ['f-done', 'f-nopoint', 'f-old']);
  const bin = deletedPhotos(d, ctxOf(d), NOW);
  assert.deepEqual(bin.map((r) => [r.file, r.records.length, r.left]), [['f-open', 1, 30], ['f-shared', 2, 30], ['f-binned', 1, 20]]);
  returnPhotoOps(bin[1]).forEach((o) => Object.assign(d.photos.find((p) => p.id === o.id), o.data));
  assert.deepEqual(files(rows(d)).includes('f-shared'), true); assert.equal(rows(d).find((r) => r.file === 'f-shared').records.length, 2);
  assert.deepEqual(files(deletedPhotos(d, ctxOf(d), NOW + 20 * DAY)), ['f-open'], 'after 30 days a row is gone');
  assert.equal(deletedPhotos(d, ctxOf(d), NOW + 30 * DAY - 1)[0].left, 1);
});

test('a photo taken off one point while another keeps the file can be returned too; an erased one is never listed', () => {
  const d = data(); Object.assign(d.photos.find((p) => p.id === '5'), del(3)); d.photos.push({ id: '9', file: 'x', pointId: 'a', gone: true, ...del(1) });
  assert.equal(rows(d).find((r) => r.file === 'f-shared').records.length, 1);
  assert.deepEqual(deletedPhotos(d, ctxOf(d), NOW).map((r) => [r.file, r.points.map((p) => p.label).join()]), [['f-shared', 'FA/D-09'], ['f-binned', 'FA/D-03']]);
});

// ---------- nothing brings an erased photo back ----------
test('the undo of a deletion is refused once the file is erased', () => {
  const d = data(); const env = { ctx: ctxOf(d), days: [], projects: [{ id: 'P' }], projectId: 'P' };
  assert.deepEqual(returnPlan({ coll: 'photos', record: { id: '8', gone: true, ...del(40) } }, d, env), { refuse: { text: 'Файл этого фото уже стёрт — вернуть его нельзя' } });
  assert.equal(returnPlan({ coll: 'photos', record: d.photos.find((p) => p.id === '8') }, d, env).ops[0].data.deleted, false);
});

test('a rollback to a state before the erasing keeps the record marked', async () => {
  const repo = createRepo(createMemoryBackend(), { uid: 'u1', displayName: 'Иван' }); const pid = 'P';
  repo.save(pid, [{ coll: 'photos', id: 'p', data: { file: 'f', arrows: [] } }]);
  const before = repo.cacheGet(pid, 'photos', 'p');
  repo.save(pid, [{ coll: 'photos', id: 'p', data: { gone: true } }]);
  repo.revertTo(pid, 'photos', 'p', before);
  assert.equal(repo.cacheGet(pid, 'photos', 'p').gone, true);
});

test('a merge into singles copies no deleted or erased photo', () => {
  const d = {
    days: [], entries: [], journal: [], pulls: [],
    points: [['a', 'FC/B05'], ['b', 'FC/B06'], ['dd', 'FC/B05-06']].map(([id, label]) => ({ id, label, typeId: 'T', cabinet: 'FC' })),
    problemMarks: [{ id: 'm', pointId: 'dd', problemId: 'x', markedAt: 5 }],
    photos: [{ id: 'live', pointId: 'dd', markId: 'm', file: 'ph_1' }, { id: 'del', pointId: 'dd', markId: 'm', file: 'ph_2', ...del(1) }, { id: 'gone', pointId: 'dd', markId: 'm', file: 'ph_3', gone: true }],
  };
  const ctx = ctxOf(d); const g = findSameGroups([...ctx.points.values()])[0];
  const ops = mergeOps(g, 'singles', previewMerge(g, 'singles', d, ctx), d, ctx, {}).ops.filter((o) => o.coll === 'photos');
  assert.deepEqual(ops.filter((o) => o.data.file).map((o) => o.id), ['live_b']);
});
