// Checks «Несколько работ» (idea 011): works grouped by type with the number of waiting points, the «all» box of a group,
// and the entries «Сохранить всё» writes on points of mixed types.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG, POINT_TYPES, CABLES, DEVICES, UNITS, composedTypes,
  buildContext, pointInfo, batchGroups, groupState, toggleGroup, batchEntries,
} from '../src/domain/index.js';

const point = (id, typeId, extra = {}) => ({ id, label: id, typeId, projectId: 'P', deleted: false, ...extra });
const mk = ({ points, entries = [], journal = [] }) => buildContext({
  projects: [{ id: 'P' }], points, journal, days: [{ id: 'D', date: '2026-12-12' }], entries,
  // an extra work that fits cameras (the seed extra works fit no type by themselves)
  catalog: [...CATALOG.map((w) => (w.id === 'PR_PTS' ? { ...w, forTypes: [...w.forTypes, 'Старый'] } : w)), { id: 'EX_CAM', workType: 'Доп. работа', name: 'Кронштейн', forTypes: ['Камера'] }], types: [...composedTypes(POINT_TYPES), { id: 'Старый', stages: ['Протяжка'], defaultCable: '6005' }],
  cables: CABLES, devices: DEVICES, units: UNITS, cabinetSettings: [], configs: [], problemMarks: [], shared: {},
});
const points = [point('cam', 'Камера'), point('ap', 'Вайфай'), point('galai', 'Галай')];
const all = (ctx) => [...ctx.points.values()];
const groupOf = (groups, type) => groups.find((g) => g.type === type);
const ids = (group) => group.works.map((w) => w.work.id);

test('groups go in the order of work types, without empty ones, the works of a group by name; each work counts the points that wait for it', () => {
  const ctx = mk({ points });
  const groups = batchGroups(all(ctx), ctx);
  assert.deepEqual(groups.map((g) => g.type), ['Протяжка', 'Хивут', 'Установка', 'Проверка', 'Шилют', 'Перетяжка', 'Перенос', 'Доп. работа']);
  const install = groupOf(groups, 'Установка');
  assert.deepEqual(install.works.map((w) => [w.work.id, w.waiting]), [['INS_AP', 1], ['INS_GALAI', 1], ['INS_CAM', 1]]);
  assert.equal(groupOf(groups, 'Протяжка').works[0].waiting, 3);
});

test('no «all» box for re-pull, moving and extra work: they are never done', () => {
  const ctx = mk({ points: [point('cam', 'Камера')] });
  const boxes = Object.fromEntries(batchGroups(all(ctx), ctx).map((g) => [g.type, g.all]));
  assert.deepEqual(boxes, { 'Протяжка': true, 'Хивут': true, 'Установка': true, 'Проверка': true, 'Шилют': true, 'Перетяжка': false, 'Перенос': false, 'Доп. работа': false });
});

test('the heading of a group: none, some, all; a tap ticks the rest or unticks all', () => {
  const ctx = mk({ points });
  const g = groupOf(batchGroups(all(ctx), ctx), 'Установка');
  assert.deepEqual(groupState(g, new Set()), { n: 0, of: 3, state: 'none' });
  assert.deepEqual(groupState(g, new Set(['INS_CAM', 'SHL'])), { n: 1, of: 3, state: 'some' });
  const full = toggleGroup(g, new Set(['INS_CAM', 'SHL']));
  assert.deepEqual([...full].sort(), ['INS_AP', 'INS_CAM', 'INS_GALAI', 'SHL']);
  assert.equal(groupState(g, full).state, 'all');
  assert.deepEqual([...toggleGroup(g, full)], ['SHL'], 'other groups keep their ticks');
  assert.deepEqual([...toggleGroup(g, new Set())].sort(), ['INS_AP', 'INS_CAM', 'INS_GALAI']);
});

test('«all installs» on mixed points: one entry per work, only on the waiting points, done ones left out', () => {
  const ctx = mk({
    points: [...points, point('cam2', 'Камера')],
    entries: [{ id: 'E', dayId: 'D', projectId: 'P', workType: 'Установка', workId: 'INS_CAM', pointIds: ['cam2'] }],
    journal: [{ id: 'E_cam2', entryId: 'E', pointId: 'cam2', projectId: 'P', deleted: false }],
  });
  const install = ids(groupOf(batchGroups(all(ctx), ctx), 'Установка'));
  const written = batchEntries(all(ctx), ctx, install);
  assert.deepEqual(written.map((e) => [e.work.id, e.cableId, e.pointIds]), [['INS_AP', undefined, ['ap']], ['INS_GALAI', undefined, ['galai']], ['INS_CAM', undefined, ['cam']]]);
});

test('entries follow the order of the window, a pull by cable kind; a pulled old point is not pulled again', () => {
  const ctx = mk({
    points: [...points, point('old', 'Старый'), point('old2', 'Старый')],
    entries: [{ id: 'E', dayId: 'D', projectId: 'P', workType: 'Протяжка', workId: 'PR_PTS', pointIds: ['old2'], cableId: '6005' }],
    journal: [{ id: 'E_old2', entryId: 'E', pointId: 'old2', projectId: 'P', deleted: false }],
  });
  assert.ok(pointInfo(ctx.points.get('old2'), ctx).pulled);
  const written = batchEntries(all(ctx), ctx, ['INS_CAM', 'PR_PTS']);
  assert.deepEqual(written.map((e) => e.work.id), ['PR_PTS', 'PR_PTS', 'INS_CAM']);
  assert.deepEqual(written.filter((e) => e.work.id === 'PR_PTS').map((e) => [e.cableId, e.pointIds]).sort(), [['6005', ['galai', 'old']], ['cat7', ['cam', 'ap']]]);
});

test('a pull limited to some cables counts and writes only them', () => {
  const ctx = mk({ points });
  const opts = { pullCables: ['cat7'] };
  assert.equal(groupOf(batchGroups(all(ctx), ctx, opts), 'Протяжка').works[0].waiting, 2);
  assert.deepEqual(batchEntries(all(ctx), ctx, ['PR_PTS'], opts).map((e) => [e.cableId, e.pointIds]), [['cat7', ['cam', 'ap']]]);
});

test('no points or nothing ticked — nothing to write', () => {
  const ctx = mk({ points });
  assert.deepEqual(batchGroups([], ctx), []);
  assert.deepEqual(batchEntries(all(ctx), ctx, []), []);
});
