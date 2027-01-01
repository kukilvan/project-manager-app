// Checks the photos in the PDF of a drawing (idea 033, ADR 0032): what src/domain/drawingphotos.js puts behind the cameras, the fingerprint, the file of src/tohnit/photopages.js read back —
// every camera to its photo and back, the click of a point left alone — and the night run that makes the files anew for a new photo and leaves the sheets alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as mupdf from 'mupdf';
import { buildContext, drawingPhotos, drawingPictures, photosExtra, photosWanted, numberedInput, numberedHash, withRowLinks, defaultTables, composedTypes, POINT_TYPES, CATALOG, CABLES, DEVICES, UNITS } from '../src/domain/index.js';
import { testPlanData, testPlanPdf, TEST_SHEET } from '../src/domain/testplan.js';
import { numberedPdf } from '../src/tohnit/numbered.js';
import { photoJpeg } from '../src/tohnit/photojpeg.js';
import { runTables, applyPatches, applyDrawingPatches, applyManagerPatches } from '../scripts/server-tables-lib.mjs';
import { createTablesApi } from '../scripts/google-api.mjs';

const T = Date.parse('2027-01-01T10:00:00Z'); const HOUR = 3600e3;
const plan = testPlanData(); const d = plan.drawing; const ARROW = [{ ax: 0.2, ay: 0.2, bx: 0.6, by: 0.6 }];
const PROBLEMS = [{ id: 'door', name: 'Дверь', nameHe: 'דלת', descs: [{ id: 'hole', ru: 'нет отверстия', he: 'אין חור' }] }];
const at = (x, y, page = 0) => ({ sheet: TEST_SHEET, page, x, y, w: 0, h: 0, pw: 600, ph: 400 });
const photo = (n, more) => ({ id: `p${n}`, file: `f${n}`, w: 1600, h: 1200, takenAt: T + n, arrows: [], pointId: null, markId: null, ...more });
const place = (n, id, pos, movedAt = 1) => photo(n, { place: { id, pos, movedAt } });
const mark = (id, pointId, solvedAt = null) => ({ id, pointId, problemId: 'door', descId: 'hole', markedAt: T, createdAt: T, solvedAt });
const MARKS = [mark('m1', 'FB_D_01'), mark('m2', 'FB_D_02'), mark('m3', 'FA_W_01', T)];
const PHOTOS = [photo(1, { pointId: 'FA_C_01' }), photo(2, { pointId: 'FA_C_01' }), photo(3, { pointId: 'FB_D_01', markId: 'm1', arrows: ARROW }), photo(4, { file: 'f3', pointId: 'FB_D_02', markId: 'm2', arrows: ARROW }),
  place(5, 'A', at(300, 330)), place(6, 'A', at(300, 330)), photo(7, { pointId: 'FA_W_01', markId: 'm3' }), photo(8, { pointId: 'FB_C_10' })];
const ctxOf = (photos = PHOTOS, problemMarks = MARKS) => buildContext({ points: plan.points, types: composedTypes(POINT_TYPES), catalog: CATALOG, cables: CABLES, devices: DEVICES, units: UNITS, configs: plan.configs, problemMarks, photos, shared: { problems: PROBLEMS } });
const of = (photos, marks) => drawingPhotos(ctxOf(photos, marks), d);
const jpeg = (() => { const p = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, 400, 300], false); p.clear(120); return p.asJPEG(70).slice(); })();
const withBytes = async (photos, missing = []) => ({ ...photos, bytes: (await drawingPictures(photos, async (p, side) => (missing.includes(p.file) ? null : photoJpeg(mupdf, jpeg, p.arrows, side)))).bytes });
const open = (bytes) => mupdf.Document.openDocument(bytes, 'application/pdf').asPDF();
const inner = (doc, i) => doc.loadPage(i).getLinks().filter((l) => !l.isExternal()).map((l) => { const to = doc.resolveLinkDestination(l); return { box: l.getBounds(), page: to.page, x: to.x, y: to.y }; });
const violet = (px, k) => [109, 40, 217].every((v, i) => Math.abs(px[k + i] - v) < 3);
const midOf = ([x0, y0, x1, y1]) => [(x0 + x1) / 2, (y0 + y1) / 2];

test('photos of a drawing: a camera per place and mark, a shared picture once with all its names, a solved problem left out', () => {
  const p = of();
  assert.deepEqual(p.cameras.map((c) => [c.kind, c.names.join(), c.pictures.map((id) => id.split('|')[0]).join()]),
    [['point', 'FA/C-01', 'f1,f2'], ['point', 'FB/D-01', 'f3'], ['point', 'FB/D-02', 'f3'], ['point', 'FB/C-10,FB/C-11', 'f8'], ['place', '', 'f5,f6']]);
  assert.deepEqual(p.pictures.map((x) => [x.file, x.names.join(), x.problems.join(), x.date]), [['f1', 'FA/C-01', '', '01.01.2027'], ['f2', 'FA/C-01', '', '01.01.2027'], ['f3', 'FB/D-01,FB/D-02', 'דלת: אין חור', '01.01.2027'],
    ['f8', 'FB/C-10', '', '01.01.2027'], ['f5', 'מקום בתוכנית', '', '01.01.2027'], ['f6', 'מקום בתוכנית', '', '01.01.2027']]);
  assert.deepEqual(p.pictures[2].arrows, ARROW);
  assert.deepEqual(of([...PHOTOS].reverse()), p, 'the order of the records does not matter: the app and the night read them differently');
  assert.deepEqual(drawingPhotos(ctxOf(), plan.drawing2), { cameras: [], pictures: [] }, 'the photos of another drawing');
  assert.equal(of([place(1, 'A', at(700, 10))]).cameras.length, 0, 'a place beyond the sheet');
});

test('photos of a drawing: the fingerprint follows photos, arrows, places and missing pictures; without photos it is the old one', () => {
  const input = numberedInput(ctxOf().points.values(), ctxOf(), d); const print = (p, lost) => numberedHash(input, d, {}, photosExtra('he', p, lost));
  assert.equal(print(of([])), numberedHash(input, d, {}, 'he')); assert.equal(print(null), print(of([])));
  const base = print(of()); assert.equal(print(of()), base);
  const change = (n, more) => of(PHOTOS.map((p) => (p.id === `p${n}` ? { ...p, ...more } : p)));
  for (const [what, other] of Object.entries({ 'a new photo': of([...PHOTOS, photo(9, { pointId: 'FA_C_02' })]), 'an arrow': change(1, { arrows: ARROW }), 'a moved place': change(6, { place: { id: 'A', pos: at(200, 330), movedAt: 2 } }),
    'a deleted photo': change(2, { deleted: true }), 'a solved problem': of(PHOTOS, MARKS.map((m) => ({ ...m, solvedAt: T }))) })) assert.notEqual(print(other), base, what);
  const [a, b] = of().pictures.map((p) => p.id); assert.notEqual(print(of(), [a]), base); assert.equal(print(of(), [a, b]), print(of(), [b, a]));
});

test('photos of a drawing: which projects need them at night', () => {
  const D = { id: 'D', fileId: 'F' }; const copy = { D: { on: true, fileId: 'M' } };
  assert.equal(photosWanted({ drawings: [D] }), false); assert.equal(photosWanted({ drawings: [{ ...D, numberedFileId: 'N' }] }), true);
  assert.equal(photosWanted({ drawings: [D], managers: { drawings: copy } }), false); assert.equal(photosWanted({ drawings: [D], managers: { photos: true, drawings: copy } }), true);
  assert.equal(photosWanted({ drawings: [D], managers: { photos: true, drawings: { D: { on: false, fileId: 'M' } } } }), false); assert.equal(photosWanted(null), false);
});

test('the file: every camera leads to its photo and back, and lies over the row link of its point', async () => {
  const ctx = ctxOf(); const photos = await withBytes(of()); const url = (x) => `https://s/${x.id}`;
  const input = withRowLinks(numberedInput(ctx.points.values(), ctx, d), new Map(plan.points.map((x) => [x.id, url(x)])));
  for (const rotate of [0, 90]) for (const flat of [true, false]) {
    const pdf = testPlanPdf(TEST_SHEET, { rotate }); const doc = open(numberedPdf(mupdf, pdf, input, { lang: flat ? 'he' : 'ru', flat, photos, hidden: [{ pos: at(300, 330) }] })); const say = `rotate ${rotate}, flat ${flat}`;
    assert.equal(doc.countPages(), 2 + 6, say);   // the plan, the legend, six pictures
    const cams = inner(doc, 0); assert.deepEqual(cams.map((l) => l.page), [2, 4, 4, 5, 6], say);
    // the turned sheet is narrower: two of the points are beyond its edge
    const back = new Map(); for (let i = 2; i < 8; i++) back.set(i, inner(doc, i));
    assert.deepEqual([...back.values()].map((l) => l.length), [1, 1, 2, 1, 1, 1], say); assert.ok([...back.values()].flat().every((l) => l.page === 0));
    cams.forEach((c, n) => { const [x, y] = midOf(c.box); if (x > doc.loadPage(0).getBounds()[2]) return; const to = back.get(c.page)[n === 2 ? 1 : 0]; assert.ok(Math.abs(to.x - Math.max(0, x - 70)) < 1 && Math.abs(to.y - Math.max(0, y - 110)) < 1, `${say}: back to camera ${n}`); });
    // the camera is seen: violet in the middle of the free place, over the white patch
    const pix = doc.loadPage(0).toPixmap(mupdf.Matrix.identity, mupdf.ColorSpace.DeviceRGB, false); const px = pix.getPixels(); const k = (330 * pix.getWidth() + 300 - 7) * 3;
    assert.ok(violet(px, k), say);
    // a click: the last link under the finger wins
    const links = doc.loadPage(0).getLinks(); const hit = (x, y) => links.filter((l) => { const b = l.getBounds(); return x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]; }).at(-1);
    cams.forEach((c) => assert.equal(hit(...midOf(c.box)).isExternal(), false, say));
    const own = plan.points.find((p) => p.id === 'FA_C_01').pos; if (flat) assert.equal(hit(own.x, own.y).getURI(), 'https://s/FA_C_01', say); else assert.equal(hit(own.x, own.y), undefined, say);
    // the layer
    const annots = doc.loadPage(0).getObject().get('Annots'); assert.equal(annots.get(annots.length - 1).get('OC').get('Name').asString(), 'Фото');
    const names = Array.from({ length: doc.countLayers() }, (_, i) => doc.getLayerName(i)); doc.setLayerVisible(names.indexOf('Фото'), false);
    const bare = doc.loadPage(0).toPixmap(mupdf.Matrix.identity, mupdf.ColorSpace.DeviceRGB, false).getPixels(); assert.ok(!violet(bare, k), say);
  }
});

test('the file: a missing picture is left out with its camera; without photos nothing changes', async () => {
  const ctx = ctxOf(); const input = numberedInput(ctx.points.values(), ctx, d); const pdf = testPlanPdf(); const make = (photos, flat = true) => numberedPdf(mupdf, pdf, input, { lang: 'he', flat, photos });
  const doc = open(make(await withBytes(of(), ['f1', 'f8']))); assert.equal(doc.countPages(), 2 + 4); assert.deepEqual(inner(doc, 0).map((l) => l.page), [2, 3, 3, 4], 'f2 stands for FA/C-01, the camera of FB/C-10 is gone');
  for (const flat of [true, false]) {
    const plain = Buffer.from(make(null, flat)); assert.ok(Buffer.from(make(of([]), flat)).equals(plain)); assert.ok(Buffer.from(make({ ...of(), bytes: {} }, flat)).equals(plain), 'no picture at all');
    assert.ok(Buffer.from(make({ ...of(), bytes: Object.fromEntries(of().pictures.map((p) => [p.id, new Uint8Array([1, 2, 3])])) }, flat)).equals(plain), 'broken pictures');
  }
  // a drawing with a place and no points
  const empty = numberedPdf(mupdf, pdf, [], { flat: true, lang: 'he', photos: await withBytes(of([place(1, 'A', at(300, 330))])) }); assert.deepEqual(inner(open(empty), 0).map((l) => l.page), [2]);
});

// ---------- the night ----------
const deep = (into, from) => { for (const [k, v] of Object.entries(from)) { if (v && typeof v === 'object' && !Array.isArray(v) && into[k] && typeof into[k] === 'object') deep(into[k], v); else into[k] = v; } return into; };
function world({ box = true } = {}) {
  const project = { id: 'P', name: 'P', updatedAt: T - 40 * HOUR, serverTablesAt: new Date(T - HOUR).toISOString(), serverEmail: 'sa@test.iam', drawings: [{ ...d, fileId: 'SRC', numberedFileId: 'OWN' }],
    tables: [{ ...defaultTables()[0], fileId: 'SHEET', auto: true }], managers: { photos: box, drawings: { [d.id]: { on: true, fileId: 'COPY', lang: 'he' } } } };
  const data = { points: plan.points, problemMarks: MARKS, types: composedTypes(POINT_TYPES), catalog: CATALOG, cables: CABLES, devices: DEVICES, units: UNITS, configs: plan.configs, photos: structuredClone(PHOTOS) };
  const w = { project, data, files: new Map(['f1', 'f2', 'f3', 'f5', 'f6', 'f7', 'f8'].map((f) => [f, jpeg])), asked: [], news: [], uploads: {}, sheets: 0, lines: [] };
  const source = {
    projectIds: async () => ['P'], head: async () => project, readPool: async (kind) => (kind === 'problems' ? PROBLEMS : []),
    readProject: async (id, need) => ({ project: structuredClone(project), data: Object.fromEntries(need.map((c) => [c, structuredClone(data[c] || [])])) }),
    changedSince: async (id, colls) => colls.some((c) => w.news.includes(c)),
    photoFile: async (key) => { w.asked.push(key); const f = w.files.get(key) ?? null; if (f instanceof Error) throw f; return f; },
    setProject: async (id, fields) => deep(project, structuredClone(fields)),
    patchProject: async (id, p) => { if (p.tables) project.tables = applyPatches(project, p.tables); if (p.drawings) project.drawings = applyDrawingPatches(project, p.drawings); if (p.managers) project.managers = applyManagerPatches(project, p.managers); },
  };
  const api = { fileInfo: async (id) => ({ id, name: 'x' }), rename: async () => {}, sheetsOf: async () => [{ sheetId: 0, title: 'S' }], batch: async () => { w.sheets += 1; }, write: async () => {}, download: async () => testPlanPdf(), upload: async (id, bytes) => { w.uploads[id] = bytes; } };
  w.run = async (hours, news = []) => { Object.assign(w, { news, uploads: {}, lines: [], asked: [], sheets: 0 }); const failed = await runTables(w.noStore ? { ...source, photoFile: undefined } : source, api, { now: new Date(T + hours * HOUR), serverEmail: 'sa@test.iam', loadMupdf: async () => mupdf, log: (l) => w.lines.push(l) }); assert.equal(failed, 0, w.lines.join('\n')); return Object.keys(w.uploads).sort().join(); };
  w.pages = (id) => open(w.uploads[id]).countPages();
  return w;
}

test('night: a new photo alone makes the drawings anew and not the sheets; the app gives the same fingerprint', async () => {
  const w = world(); assert.equal(await w.run(0, ['points']), 'COPY,OWN'); assert.equal(w.pages('OWN'), 8); assert.equal(w.pages('COPY'), 8); assert.equal(w.sheets, 1);
  assert.deepEqual(w.asked, ['f1', 'f2', 'f3', 'f8', 'f5', 'f6'], 'one after another, each once for both files');
  // what src/app/views/plannumbers.js counts
  const ctx = ctxOf(); const input = numberedInput(ctx.points.values(), ctx, d); assert.equal(w.project.drawings[0].numberedHash, numberedHash(input, { ...d, title: d.title || d.name }, {}, photosExtra('ru', drawingPhotos(ctx, d), [])));
  const stamp = w.project.serverTablesAt;
  assert.equal(await w.run(1), ''); assert.match(w.lines.join('\n'), /пропущен/); assert.deepEqual(w.asked, []);
  w.data.photos.push(photo(9, { pointId: 'FA_C_02' })); w.files.set('f9', jpeg);
  assert.equal(await w.run(2, ['photos']), 'COPY,OWN'); assert.equal(w.pages('COPY'), 9); assert.equal(w.sheets, 0); assert.equal(w.project.serverTablesAt, stamp); assert.match(w.lines.join('\n'), /только фото на чертежах/);
  assert.equal(await w.run(3, ['photos']), '', 'nothing new'); assert.deepEqual(w.asked, [], 'the fingerprint needs no photo');
});

test('night: with the box off the copy has no photos, the own file has them', async () => {
  const w = world({ box: false }); assert.equal(await w.run(0, ['points']), 'COPY,OWN'); assert.equal(w.pages('OWN'), 8); assert.equal(w.pages('COPY'), 2);
  w.data.photos.pop(); assert.equal(await w.run(1, ['photos']), 'OWN');
  w.project.managers.photos = true; assert.equal(await w.run(2, ['points']), 'COPY');
  const bare = world(); bare.noStore = true; await bare.run(0, ['points']); assert.equal(bare.pages('OWN'), 2, 'a source without a file store');
});

test('night: a photo that is not on the server is a line in the log; the file waits for it without being made every night', async () => {
  const w = world(); w.files.delete('f1'); w.files.set('f2', new Error('HTTP 500'));
  assert.equal(await w.run(0, ['points']), 'COPY,OWN'); assert.equal(w.pages('OWN'), 6); assert.match(w.lines.join('\n'), /без фото, которых нет на сервере: 2/); assert.match(w.lines.join('\n'), /HTTP 500/); assert.equal(w.project.drawings[0].numberedLost, 2);
  assert.ok(!w.lines.some((l) => l.includes('ОШИБКА')));
  assert.equal(await w.run(1), '', 'looked for again, still not there'); assert.equal(w.asked.length, 6);
  w.files.set('f1', jpeg); w.files.set('f2', jpeg); assert.equal(await w.run(2), 'COPY,OWN', 'they came without any record changing'); assert.equal(w.pages('OWN'), 8); assert.equal(w.project.drawings[0].numberedLost, 0); assert.equal(w.project.managers.drawings[d.id].lost, 0);
  assert.equal(await w.run(3), ''); assert.deepEqual(w.asked, []);
});

test('Drive: a file over 5 MB goes as a resumable upload, a smaller one as before', async (t) => {
  const calls = []; const real = globalThis.fetch; t.after(() => { globalThis.fetch = real; });
  let address = 'https://session/1'; globalThis.fetch = async (url, o) => { calls.push([o.method, String(url).replace(/^.*files\//, ''), o.body.length]); return new Response('{}', { status: 200, headers: address ? { location: address } : {} }); };
  const api = createTablesApi({ getAccessToken: async () => 'x' });
  await api.upload('F', new Uint8Array(1000)); await api.upload('F', new Uint8Array(6e6));
  assert.deepEqual(calls, [['PATCH', 'F?uploadType=media&fields=id', 1000], ['PATCH', 'F?uploadType=resumable&fields=id', 2], ['PUT', 'https://session/1', 6e6]]);
  address = ''; await assert.rejects(api.upload('F', new Uint8Array(6e6)), /не дал адрес/); globalThis.fetch = async () => new Response('', { status: 503 }); await assert.rejects(api.upload('F', new Uint8Array(6e6)), /HTTP 503/);
});
