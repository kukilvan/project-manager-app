// Checks the problem list of the management folder in the night run (src/domain/problemfolder.js, scripts/server-tables-lib.mjs, spec 13 § 6) with a source in memory and a fake Drive:
// the file is made from a project with a drawing, left alone the same day, made anew the next day and after a change; the photos and their arrows; the box off, no open problems, an error of this file alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as mupdf from 'mupdf';
import { runTables, applyPatches } from '../scripts/server-tables-lib.mjs';
import { buildContext, folderProblems, folderHash, folderInput, defaultTables, composedTypes, POINT_TYPES, CATALOG, CABLES, DEVICES, UNITS, withPresentChoices } from '../src/domain/index.js';
import { testPlanData, testPlanPdf } from '../src/domain/testplan.js';
import { prepareRooms, roomOf } from '../src/tohnit/rooms.js';

const HOUR = 3600e3; const DAY = 24 * HOUR;
const NIGHT = Date.parse('2026-12-26T00:00:00Z');   // 02:00 in Israel
const plan = testPlanData(); const pdf = testPlanPdf();
const PROBLEMS = [{ id: 'door', name: 'Дверь', nameHe: 'דלת', descs: [{ id: 'hole', ru: 'нет отверстия', he: 'אין חור' }] }];
const mark = (pointId, days) => ({ id: `${pointId}_m`, pointId, problemId: 'door', descId: 'hole', createdAt: NIGHT - days * DAY, markedAt: NIGHT - days * DAY, solvedAt: null });
const backwards = (s) => [...s].reverse().join('');   // a Hebrew text as it is drawn, from left to right

// merge writes, as both job sources make them: maps go into maps, the rest is replaced
const deep = (into, from) => { for (const [k, v] of Object.entries(from)) { if (v && typeof v === 'object' && !Array.isArray(v) && into[k] && typeof into[k] === 'object') deep(into[k], v); else into[k] = v; } return into; };

// A project whose sheets are up to date, with the box of the problem list on; `changed` — what the source answers to «did anything change»
function world({ marks = [mark('FA_C_01', 3), mark('FB_D_01', 0)], problems = { on: true, fileId: 'LIST' } } = {}) {
  const project = { id: 'P', name: 'P', nameHe: 'בדיקה', updatedAt: NIGHT - 40 * DAY, serverTablesAt: new Date(NIGHT - HOUR).toISOString(), serverEmail: 'sa@test.iam',
    drawings: [{ ...plan.drawing, fileId: 'DRAWING', size: pdf.length, addedAt: '2026-12-01T00:00:00Z' }], tables: [{ ...defaultTables()[0], fileId: 'SHEET', auto: true }], managers: { problems } };
  const data = { points: structuredClone(plan.points), problemMarks: marks, types: composedTypes(POINT_TYPES), catalog: CATALOG, cables: CABLES, devices: DEVICES, units: UNITS, configs: plan.configs };
  const w = { project, data, photos: new Map(), asked: [], changed: false, reads: 0, uploads: [], sheets: 0, downloads: 0, lines: [], fail: {} };
  const source = {
    projectIds: async () => ['P'], head: async () => project,
    readPool: async (kind) => (kind === 'problems' ? PROBLEMS : []),
    readProject: async (id, need) => { w.reads += 1; return { project: structuredClone(project), data: Object.fromEntries(need.map((c) => [c, structuredClone(data[c] || [])])) }; },
    changedSince: async (id, colls) => { assert.ok(!colls.includes('photos'), 'a photo alone does not touch the sheets'); return w.changed; },
    photoFile: async (key) => { w.asked.push(key); const p = w.photos.get(key) ?? null; if (p instanceof Error) throw p; return p; },
    setProject: async (id, fields) => deep(project, structuredClone(fields)),
    patchProject: async (id, patch) => { if (patch.tables) project.tables = applyPatches(project, patch.tables); },
  };
  const api = {
    fileInfo: async (id) => (w.fail.gone === id ? null : { id, name: 'x' }), rename: async () => {}, sheetsOf: async () => [{ sheetId: 0, title: 'S' }],
    batch: async () => { w.sheets += 1; }, write: async () => {},
    download: async () => { w.downloads += 1; if (w.fail.download) throw new Error('Чертёж не скачать: HTTP 404'); return pdf.slice(); },
    upload: async (id, bytes) => { w.uploads.push({ id, bytes }); },
  };
  w.run = async (at) => {
    w.lines = []; w.uploads = [];
    return runTables(source, api, { now: new Date(at), serverEmail: 'sa@test.iam', loadMupdf: async () => mupdf, log: (l) => w.lines.push(l) });
  };
  return w;
}
// the words of the first page of an uploaded file, as they are drawn from left to right, and the number of pages
function read(bytes) {
  const doc = mupdf.Document.openDocument(bytes, 'application/pdf'); const rows = new Map();
  doc.loadPage(0).toStructuredText('preserve-whitespace').walk({ onChar: (c, [x, y]) => { const k = Math.round(y * 10); rows.set(k, [...(rows.get(k) || []), [x, c]]); } });
  return { pages: doc.countPages(), text: [...rows.values()].map((row) => row.sort((a, b) => a[0] - b[0]).map((c) => c[1]).join('')).join('\n') };
}
const jpeg = (() => { const p = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, 1600, 1200], false); p.clear(120); return p.asJPEG(70); })();
const photosOn = (bytes) => { const sizes = []; const dev = new mupdf.Device({ fillImage: (im) => sizes.push(im.getWidth()) }); mupdf.Document.openDocument(bytes, 'application/pdf').loadPage(0).run(dev, mupdf.Matrix.identity); dev.close(); return sizes.filter((v) => v === 1000).length; };
const listLines = (w) => w.lines.filter((l) => l.includes('список проблем (PDF)')).join('\n');

test('night problem list: made from a project with a drawing, left alone the same day, made anew the next day', async () => {
  const w = world();
  assert.equal(await w.run(NIGHT), 0);
  assert.equal(w.uploads.length, 1); assert.equal(w.uploads[0].id, 'LIST');
  const first = read(w.uploads[0].bytes); assert.ok(first.pages >= 2, 'the cards and the full plan');
  assert.ok(first.text.includes('02:00 26.12.2026'), first.text); assert.ok(first.text.includes(backwards('תקלות פתוחות'))); assert.ok(first.text.includes(backwards('חדר')), 'the rooms of the drawing are found here too');
  const { hash, at } = w.project.managers.problems;
  assert.ok(hash); assert.equal(at, new Date(NIGHT).toISOString()); assert.equal(w.project.managers.problems.on, true, 'the box and the file stay');
  assert.match(listLines(w), /обновлён \(проблем 2\)/);
  // nothing else changed: the sheets are not touched and keep their stamp
  assert.equal(w.sheets, 0); assert.equal(w.project.serverTablesAt, new Date(NIGHT - HOUR).toISOString());

  w.downloads = 0;
  assert.equal(await w.run(NIGHT + 7 * HOUR), 0);   // the retry of the same Israel day
  assert.equal(w.uploads.length, 0); assert.equal(w.downloads, 0, 'the fingerprint needs no drawing'); assert.match(listLines(w), /без изменений/); assert.equal(w.project.managers.problems.hash, hash);

  assert.equal(await w.run(NIGHT + DAY), 0);
  assert.equal(w.uploads.length, 1); assert.ok(read(w.uploads[0].bytes).text.includes('02:00 27.12.2026')); assert.notEqual(w.project.managers.problems.hash, hash);
});

test('night problem list: a solved problem and a piece set by hand make it anew the same day; with no open problems it is not made every night', async () => {
  const w = world();
  await w.run(NIGHT);
  w.data.problemMarks[0].solvedAt = NIGHT + HOUR; w.changed = true;
  assert.equal(await w.run(NIGHT + 2 * HOUR), 0); assert.equal(w.uploads.length, 1); assert.match(listLines(w), /проблем 1\)/);

  const p = w.data.points.find((x) => x.id === w.data.problemMarks[1].pointId);
  p.piece = { sheet: p.pos.sheet, page: 0, box: [p.pos.x - 60, p.pos.y - 45, p.pos.x + 60, p.pos.y + 45] };
  await w.run(NIGHT + 3 * HOUR); assert.equal(w.uploads.length, 1, 'the moved piece');

  w.data.problemMarks[1].solvedAt = NIGHT + 4 * HOUR;
  await w.run(NIGHT + 5 * HOUR); assert.equal(w.uploads.length, 1);
  const empty = read(w.uploads[0].bytes); assert.equal(empty.pages, 1); assert.ok(empty.text.includes(backwards('אין תקלות פתוחות')));
  w.changed = false; await w.run(NIGHT + 5 * DAY); assert.equal(w.uploads.length, 0); assert.match(listLines(w), /без изменений/);
});

test('night problem list: with the box off or without a file the project is not read for it', async () => {
  for (const problems of [{ on: false, fileId: 'LIST' }, { on: true }, undefined]) {
    const w = world({ problems }); if (!problems) delete w.project.managers;
    assert.equal(await w.run(NIGHT), 0); assert.equal(w.reads, 0); assert.equal(w.uploads.length, 0); assert.match(w.lines.join('\n'), /пропущен/);
    w.changed = true; assert.equal(await w.run(NIGHT + HOUR), 0); assert.equal(w.uploads.length, 0); assert.equal(listLines(w), '');
  }
});

test('night problem list: its error leaves the sheets alone, is kept beside the box and is gone after the next good run', async () => {
  const w = world(); w.changed = true; w.fail.download = true;
  await w.run(NIGHT);
  assert.equal(w.sheets, 1, 'the sheet is updated all the same'); assert.equal(w.uploads.length, 0);
  assert.match(listLines(w), /::warning::P: .*ОШИБКА — Чертёж не скачать/);
  assert.match(w.project.managers.problems.error, /Чертёж не скачать/); assert.equal(w.project.managers.problems.hash, undefined);

  w.fail.download = false; w.changed = false;
  await w.run(NIGHT + DAY); assert.equal(w.uploads.length, 1); assert.equal(w.project.managers.problems.error, '');

  w.fail.gone = 'LIST';
  await w.run(NIGHT + 2 * DAY); assert.equal(w.uploads.length, 0); assert.match(w.project.managers.problems.error, /нет на Диске/);
});

test('night problem list: a drawing that was never sent to Drive gives cards without pictures, said in the log', async () => {
  const w = world(); delete w.project.drawings[0].fileId;
  assert.equal(await w.run(NIGHT), 0); assert.equal(w.uploads.length, 1); assert.equal(read(w.uploads[0].bytes).pages, 1);
  assert.match(listLines(w), /не на Диске, карточки без картинок/);
});

test('folder list: the app and the night give one fingerprint and one file for the same data', async () => {
  const project = { name: 'P', drawings: [{ ...plan.drawing, fileId: 'DRAWING' }] };
  const ctx = () => buildContext({ points: plan.points, types: POINT_TYPES, problemMarks: [mark('FA_C_01', 1)], shared: { problems: PROBLEMS } });
  const of = () => { const c = ctx(); const list = folderProblems(c, project); return { c, list, hash: folderHash(list, { ctx: c, project, now: NIGHT }) }; };
  const a = of(); const b = of(); assert.equal(a.hash, b.hash);
  assert.notEqual(folderHash(a.list, { ctx: a.c, project: { ...project, nameHe: 'שם' }, now: NIGHT }), a.hash, 'the head');
  const rooms = prepareRooms(mupdf, pdf, 0, a.list.heights.values().next().value);
  const input = await folderInput(a.list, { ctx: a.c, project, now: NIGHT, bytesOf: async () => pdf, roomsOf: async (d, bytes, page, height, marks) => marks.map((pos) => roomOf(rooms, pos)) });
  assert.equal(input.cards.length, 1); assert.ok(input.cards[0].room); assert.deepEqual(Object.keys(input.files), [plan.drawing.id]);
  // the rooms cannot be found: a fixed piece, and the caller is told
  const told = []; const fixed = await folderInput(a.list, { ctx: a.c, project, now: NIGHT, bytesOf: async () => pdf, roomsOf: async () => { throw new Error('broken'); }, onError: (d, e) => told.push(e.message) });
  assert.equal(fixed.cards[0].room, ''); assert.ok(fixed.cards[0].clip); assert.deepEqual(told, ['broken']);
});

test('night problem list: photos stand in the file; a new photo and a new arrow make it anew, one that is not on the server does not stop it', async () => {
  const w = world(); const photo = (n, more = {}) => ({ id: `p${n}`, file: `ph_${n}`, pointId: 'FA_C_01', markId: 'FA_C_01_m', w: 1600, h: 1200, takenAt: n, arrows: [], ...more });
  await w.run(NIGHT); assert.equal(photosOn(w.uploads[0].bytes), 0);
  w.photos.set('ph_1', jpeg); w.data.photos = [photo(1)];
  await w.run(NIGHT + HOUR); assert.equal(w.uploads.length, 1, 'a new photo'); assert.equal(photosOn(w.uploads[0].bytes), 1); assert.match(listLines(w), /проблем 2, фото 1\)/);
  w.asked = []; await w.run(NIGHT + 2 * HOUR); assert.equal(w.uploads.length, 0); assert.deepEqual(w.asked, [], 'the fingerprint needs no photo');
  w.data.photos = [photo(1, { arrows: [{ ax: 0.2, ay: 0.2, bx: 0.6, by: 0.6 }] })];
  await w.run(NIGHT + 3 * HOUR); assert.equal(w.uploads.length, 1, 'a new arrow');
  w.photos.set('ph_3', new Error('HTTP 500')); w.data.photos = [photo(1), photo(2), photo(3)];
  assert.equal(await w.run(NIGHT + 4 * HOUR), 0); assert.equal(photosOn(w.uploads[0].bytes), 1); assert.match(listLines(w), /без фото, которых нет на сервере: 2/); assert.match(listLines(w), /HTTP 500/); assert.equal(w.project.managers.problems.error, '');
});

test('a box or a name changed while the folder is being updated stays as the person left it', () => {
  const made = { folderId: 'F', photos: true, drawings: { d1: { on: true, name: 'A', fileId: 'f1', hash: 'new' } }, problems: { on: true, fileId: 'p', hash: 'h2' } };
  assert.deepEqual(withPresentChoices(made, { folderId: 'F', photos: false, drawings: { d1: { on: false, name: 'B', hash: 'old' }, d2: { on: true } }, problems: { on: false, hash: 'h1' } }),
    { folderId: 'F', photos: false, drawings: { d1: { on: false, name: 'B', fileId: 'f1', hash: 'new' }, d2: { on: true } }, problems: { on: false, fileId: 'p', hash: 'h2' } });
  assert.deepEqual(withPresentChoices({ folderId: 'F', drawings: {} }, { problems: { on: true } }), { folderId: 'F', drawings: {} }, 'a list ticked meanwhile is not in the write, so its box stays');
  assert.deepEqual(withPresentChoices(made, {}), made);
});
