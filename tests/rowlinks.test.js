// Row links of the management drawings (src/domain/rowlinks.js, spec 9 § 2): the rows of the report, when there are links at all, their address, and the fingerprint of a management copy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildContext, buildReport, defaultTables, numberedInput, numberedHash, rowLinks, withRowLinks, managerExtra, nightlyOn } from '../src/domain/index.js';

const TYPES = [{ id: 'Камера', stages: ['Протяжка'] }, { id: 'Дверь', stages: ['Протяжка'] }];
// C5 is in two racks: one label, two points
const POINTS = [['a', 'C5', 'Камера', '1A'], ['b', 'C5', 'Камера', '2B'], ['c', 'C7', 'Камера', '1A'], ['d', 'D-01', 'Дверь', '2B'], ['e', 'G-01', 'Камера', '']];
const at = (i) => ({ page: 0, x: 50 + i * 40, y: 50, w: 10, h: 10, sheet: 'a.pdf' });
const world = (points = POINTS, table = {}) => {
  const main = { ...defaultTables()[0], fileId: 'FILE', inFolder: true, placedKind: 'managers', ...table };
  const project = { id: 'P', name: 'P', tables: [main, defaultTables()[1]] };
  return { project, table: main, ctx: buildContext({ projects: [project], types: TYPES, points: points.map(([id, label, typeId, cabinet], i) => ({ id, label, typeId, cabinet, projectId: 'P', pos: at(i) })) }) };
};
const url = (gid, row) => `https://docs.google.com/spreadsheets/d/FILE/edit?gid=${gid}#gid=${gid}&range=${row}:${row}`;

test('row links: pointRows name the row that holds the point, in every layout of the sheet', () => {
  for (const summary of [true, false]) for (const sections of [true, false]) for (const layout of ['one', 'perCabinet']) {
    const { project, ctx, table } = world(POINTS, { summary, sections, layout });
    const { sheets } = buildReport(project, ctx, table);
    const seen = [];
    sheets.forEach((sh) => sh.pointRows.forEach(([id, row]) => { seen.push(id); assert.equal(sh.rows[row - 1][0], ctx.points.get(id).label, `${id}, summary ${summary}, sections ${sections}, ${layout}`); }));
    assert.deepEqual(seen.sort(), ['a', 'b', 'c', 'd', 'e']);
    assert.deepEqual(sheets.at(-1).pointRows, [], 'the rack sheet has no point rows');
    if (layout === 'perCabinet') assert.deepEqual(sheets.map((s) => s.pointRows.map(([id]) => id).sort()), [['a', 'c'], ['b', 'd'], ['e'], []]);
  }
});

test('row links: a point left out by the profile has no row; point ids are not in the hash', () => {
  const { project, ctx, table } = world(POINTS, { types: ['Дверь'] });
  assert.deepEqual(buildReport(project, ctx, table).sheets[0].pointRows.map(([id]) => id), ['d']);
  const one = world(); const two = world(POINTS.map(([id, ...r]) => [`x${id}`, ...r]));
  assert.equal(buildReport(one.project, one.ctx, one.table).hash, buildReport(two.project, two.ctx, two.table).hash);
});

test('row links: the address; two points with one label in two racks open different rows', () => {
  const { project, ctx, table } = world();
  const rows = new Map(buildReport(project, ctx, table).sheets[0].pointRows);
  const links = rowLinks(project, ctx);
  assert.equal(links.size, 5);
  for (const [id, row] of rows) assert.equal(links.get(id), url(1000, row));
  assert.notEqual(links.get('a'), links.get('b'));
  const per = world(POINTS, { layout: 'perCabinet' });
  const l = rowLinks(per.project, per.ctx);
  assert.match(l.get('a'), /gid=1000#gid=1000&/); assert.match(l.get('b'), /gid=1001#gid=1001&/); assert.match(l.get('e'), /gid=1002#gid=1002&/);
});

test('row links: none unless the main sheet is in the folder and refreshed every night', () => {
  for (const bad of [{ fileId: '' }, { inFolder: false }, { placedKind: '' }, { placedKind: undefined }, { auto: false }, { columns: [] }, { types: ['Нет такого'] }]) {
    const { project, ctx } = world(POINTS, bad);
    assert.equal(rowLinks(project, ctx), null, JSON.stringify(bad));
  }
  const { project, ctx } = world(POINTS, { auto: true });
  assert.ok(rowLinks(project, ctx));
  assert.equal(rowLinks({ id: 'P', name: 'P' }, ctx), null, 'a project with the default profiles has no file yet');
  assert.deepEqual([{ main: true }, {}, { main: true, auto: false }, { auto: true }].map(nightlyOn), [true, false, false, true]);
});

test('row links: the fingerprint of a management copy follows the rows, the tab and the file', () => {
  const d = { id: 'D', name: 'a.pdf' };
  const print = (w) => { const input = withRowLinks(numberedInput(w.ctx.points.values(), w.ctx, d), rowLinks(w.project, w.ctx)); return { extra: managerExtra(input, 'he'), hash: numberedHash(input, d, {}, managerExtra(input, 'he')) }; };
  const base = print(world());
  assert.deepEqual(print(world()), base);
  // a point that is not on this drawing is added above: the rows move
  const more = world(); more.ctx = buildContext({ projects: [more.project], types: TYPES, points: [...more.ctx.points.values(), { id: 'n', label: 'A-01', typeId: 'Камера', cabinet: '1A', projectId: 'P' }] });
  for (const other of [more, world(POINTS, { fileId: 'FILE2' }), world(POINTS, { layout: 'perCabinet' }), world(POINTS, { inFolder: false })]) {
    assert.notEqual(print(other).extra, base.extra); assert.notEqual(print(other).hash, base.hash);
  }
  const input = numberedInput(world().ctx.points.values(), world().ctx, d);
  assert.equal(withRowLinks(input, null), input);
  const part = withRowLinks(input, new Map([['c', 'u']]));
  assert.deepEqual(part.filter((x) => 'url' in x).map((x) => x.id), ['c']);
  assert.equal(managerExtra(input, 'he'), 'he|m1|');
});

test('row links: the fingerprint of the owner\'s own «PDF с номерами» is the one from before stage 9', () => {
  const { ctx } = world(); const d = { id: 'D', name: 'a.pdf', hidden: [{ pos: { x: 5, y: 6 } }] };
  assert.equal(numberedHash(numberedInput(ctx.points.values(), ctx, d), d, {}, 'ru'), 'y0ys6e');
});
