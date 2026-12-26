// Checks the Hebrew PDF of the problem list, read back from the made file (src/domain/problemfile.js, src/tohnit/problempdf.js, spec 13 § 4): its words, the links between cards and plan, telephone links,
// a card that goes on, points without a place or a drawing, the layers of the drawings, a turned page, an empty list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as mupdf from 'mupdf';
import { buildContext, problemRows, problemCards, pageHeights, problemFile, problemFileName, solverHe, POINT_TYPES } from '../src/domain/index.js';
import { testPlanData, testPlanPdf, TEST_PAGE, TEST_SHEET, TEST_SHEET_2 } from '../src/domain/testplan.js';
import { prepareRooms, roomOf } from '../src/tohnit/rooms.js';
import { problemPdf } from '../src/tohnit/problempdf.js';

const NOW = Date.parse('2026-12-26T07:41:00Z'); const DAY = 86400000;
const data = testPlanData(); const drawings = [data.drawing, data.drawing2]; const project = { name: 'Тест', nameHe: 'בדיקה' };
const FILES = { [data.drawing.id]: testPlanPdf(TEST_SHEET), [data.drawing2.id]: testPlanPdf(TEST_SHEET_2) };
const PROBLEMS = [{ id: 'door', name: 'Дверь', nameHe: 'דלת', descs: [{ id: 'hole', ru: 'нет отверстия', he: 'אין חור' }] }, { id: 'cable', name: 'Кабель', nameHe: '\u200fכבל', descs: [] }];
const ROLES = [{ id: 'el', name: 'Электрик', nameHe: 'חשמלאי' }, { id: 'x', name: 'Мегадиси', nameHe: '' }];
const CONTACTS = [{ id: 'moshe', name: 'Моше', nameHe: 'משה', phone: '050-123-4567', roleId: 'el' }, { id: 'yuri', name: 'Юрий', phone: '052 7654321', roleId: 'x' }, { id: 'nobody', name: 'Юрий', phone: '', roleId: 'x' }];
const mark = (pointId, days, more = {}) => ({ id: `${pointId}_${days}_${more.text || more.problemId || ''}`, pointId, problemId: 'door', descId: 'hole', createdAt: NOW - days * DAY, markedAt: NOW - days * DAY, solvedAt: null, ...more });
function cardsOf(marks, { points = data.points, list = drawings, files = FILES } = {}) {
  const ctx = buildContext({ points, types: POINT_TYPES, problemMarks: marks, contacts: CONTACTS, shared: { problems: PROBLEMS, roles: ROLES } });
  const heights = pageHeights(points, list); const rooms = new Map();
  const roomFor = (p, d) => { if (!files[d.id]) return null; if (!rooms.has(d.id)) rooms.set(d.id, prepareRooms(mupdf, files[d.id], 0, 8)); return roomOf(rooms.get(d.id), p.pos); };
  return { ctx, cards: problemCards(problemRows(ctx), { ctx, drawings: list, heights, roomOf: roomFor }) };
}
function make(marks, options = {}) {
  const { ctx, cards } = cardsOf(marks, options); const file = problemFile(cards, { ctx, project, now: NOW });
  const bytes = problemPdf(mupdf, { ...structuredClone(file), files: options.files || FILES, icons: options.icons || {} });
  const doc = mupdf.Document.openDocument(bytes, 'application/pdf').asPDF();
  const links = Array.from({ length: doc.countPages() }, (_, page) => doc.loadPage(page).getLinks().map((l) => { const uri = l.getURI(); return { page, box: l.getBounds(), uri, to: uri.startsWith('tel:') ? null : doc.resolveLinkDestination(l) }; })).flat();
  return { cards, file, doc, links, bytes, pages: doc.countPages() };
}
const inside = ([x0, y0, x1, y1], x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
// the lines of a page as they are seen: characters of one height from left to right
const textOf = (doc, page) => {
  const rows = new Map(); doc.loadPage(page).toStructuredText('preserve-whitespace').walk({ onChar: (c, [x, y]) => { const k = Math.round(y * 10); rows.set(k, [...(rows.get(k) || []), [x, c]]); } });
  return [...rows].sort((a, b) => a[0] - b[0]).map(([, row]) => row.sort((a, b) => a[0] - b[0]).map((c) => c[1]).join('')).join('\n');
};
const backwards = (s) => [...s].reverse().join('');   // a Hebrew text as it is drawn, from left to right
// the sheet of a full plan: the customer's page k times larger, 300 and 480 pt from the edges; on — a place of the drawing on the sheet, back — a box of the sheet on the drawing
function sheetOf(doc, page, width = TEST_PAGE.w) {
  const [, , w] = doc.loadPage(page).getBounds(); const k = (w - 600) / width;
  return { k, on: (x, y) => [x * k + 300, y * k + 480], back: ([x0, y0, x1, y1]) => [(x0 - 300) / k, (y0 - 480) / k, (x1 - 300) / k, (y1 - 480) / k] };
}
const pixels = (doc, page) => { const p = doc.loadPage(page).toPixmap([2, 0, 0, 2, 0, 0], mupdf.ColorSpace.DeviceRGB, false); return { w: p.getWidth(), h: p.getHeight(), px: p.getPixels().slice() }; };
// the drawing on the sheet of a full plan, as large as pixels() makes the customer's own page
function planPixels(doc, page, { w, h } = TEST_PAGE) {
  const { k } = sheetOf(doc, page, w); const z = 2 / k; const p = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, w * 2, h * 2], false); p.clear(255);
  const dev = new mupdf.DrawDevice(mupdf.Matrix.identity, p); doc.loadPage(page).run(dev, [z, 0, 0, z, -300 * z, -480 * z]); dev.close(); return { w: w * 2, h: h * 2, px: p.getPixels().slice() };
}
const isRed = ({ w, px }, x, y) => { const i = (Math.round(y * 2) * w + Math.round(x * 2)) * 3; return px[i] > 180 && px[i + 1] < 90 && px[i + 2] < 100; };

test('problem file: the words of the head and of a card, in Hebrew and by Israel\'s clock', () => {
  const { ctx, cards } = cardsOf([mark('FA_C_01', 0, { solverId: 'moshe' }), mark('FA_C_03', 0, { solverId: 'moshe' }), mark('FA_C_02', 1, { problemId: 'cable', descId: null, text: '\u200fאין  12V' }), mark('FC_C_01', 2)]);
  const f = problemFile(cards, { ctx, project, now: NOW });
  assert.equal(f.title, 'תקלות פתוחות: 4'); assert.equal(f.project, 'בדיקה'); assert.equal(f.updated, 'עודכן: 26.12.2026 09:41'); assert.equal(f.solver, '', 'not every problem has the solver');
  assert.deepEqual(f.cards.map((c) => c.room), ['חדר FA-01', 'חדר FA-02', '']);
  const [first, second, third] = f.cards.map((c) => c.groups);
  assert.deepEqual(first, [{ problem: 'דלת: אין חור', points: [{ n: 1, text: 'FA/C-01 · מצלמה' }, { n: 2, text: 'FA/C-03 · מצלמה' }], solver: { text: 'חשמלאי, משה', phone: '050-123-4567', call: '+972501234567' }, added: 'נוסף: 26.12.2026, היום' }]);
  assert.equal(second[0].problem, 'כבל: אין 12V'); assert.equal(second[0].solver, null); assert.equal(second[0].added, 'נוסף: 25.12.2026, לפני יום');
  assert.deepEqual(third[0].points, [{ n: null, text: 'FC/C-01 · מצלמה' }]); assert.equal(third[0].added, 'נוסף: 24.12.2026, לפני יומיים');
  assert.equal(problemFileName(NOW), 'תקלות פתוחות 2026-12-26.pdf'); assert.equal(problemFileName(Date.parse('2026-12-26T22:30:00Z')), 'תקלות פתוחות 2026-12-27.pdf');
  const later = problemFile(cards, { ctx, project: { name: 'Тест' }, now: NOW + 4 * DAY }); assert.equal(later.cards[0].groups[0].added, 'נוסף: 26.12.2026, לפני 4 ימים'); assert.equal(later.project, 'Тест');
});

test('problem file: two points under one caption share a line; one solver on every problem stands in the head', () => {
  const { ctx, cards } = cardsOf([mark('FB_C_10', 1, { solverRoleId: 'el' }), mark('FB_C_11', 1, { solverRoleId: 'el' })]);
  const f = problemFile(cards, { ctx, project, now: NOW });
  assert.deepEqual(f.cards[0].groups[0].points, [{ n: 1, text: 'FB/C-10, FB/C-11 · מצלמה' }]); assert.equal(f.cards[0].frames.length, 1);
  assert.equal(f.solver, 'לטיפול: חשמלאי');
});

test('problem file: what has no Hebrew is left out of the solver', () => {
  const person = (id) => { const { cards } = cardsOf([mark('FA_C_01', 1, { solverId: id })]); return solverHe(cards[0].groups[0].solver); };
  assert.deepEqual(person('yuri'), { text: '', phone: '052 7654321', call: '+972527654321' }); assert.equal(person('nobody'), null); assert.equal(solverHe(null), null);
  const { cards } = cardsOf([mark('FA_C_01', 1, { solverId: 'gone', solverRoleId: 'el' })]); assert.deepEqual(solverHe(cards[0].groups[0].solver), { text: 'חשמלאי', phone: '', call: '' });
});

test('problem pdf: every picture leads to its frame on the full plan and every frame back to its card', () => {
  const { cards, doc, links, pages } = make([mark('FA_C_01', 0), mark('FA_C_02', 1), mark('FB_C_10', 2), mark('FA_C_07', 3), mark('FC_D_04', 4), mark('FC_B_09_10', 4)]);
  const plans = [pages - 2, pages - 1];
  plans.forEach((p) => { const { k } = sheetOf(doc, p); assert.ok(Math.abs(595 / k - 36 * 8) < 0.1, 'a sheet as wide as a card holds 36 caption heights'); });
  assert.ok(!doc.loadPage(0).getBounds().some((v) => v > 842));
  const order = [...new Set(cards.map((c) => c.drawing.id))]; const starts = [];
  cards.forEach((c) => {
    const plan = plans[order.indexOf(c.drawing.id)];
    c.frames.forEach((f) => {
      const back = links.find((l) => l.page === plan && inside(l.box, ...sheetOf(doc, plan).on(f.pos.x, f.pos.y))); assert.ok(back, `frame ${f.n}`); assert.ok(back.to.page < plans[0]);
      const there = links.filter((l) => l.page === back.to.page && l.to?.page === plan && l.box[1] > back.to.y && Math.abs(l.box[1] - back.to.y - 22) < 3);
      assert.equal(there.length, 1, `the picture of the card of frame ${f.n}`);
      const [x, y] = sheetOf(doc, plan).on(c.frames[0].pos.x, c.frames[0].pos.y); assert.ok(Math.abs(there[0].to.x - (x - 190)) < 1 && Math.abs(there[0].to.y - (y - 330)) < 1);
      assert.ok(there[0].to.x >= 0 && there[0].to.y >= 0, 'the margins hold it'); assert.ok(!there[0].to.zoom, 'no zoom is asked for');
      if (f === c.frames[0]) starts.push(`${back.to.page} ${Math.round(back.to.y)}`);
    });
  });
  assert.equal(new Set(starts).size, cards.length, 'every card has its own place');
  assert.equal(links.length, cards.length * 2 + cards.reduce((n, c) => n + c.frames.length, 0));
  assert.ok(textOf(doc, 0).includes(backwards('תקלות פתוחות'))); assert.ok(textOf(doc, 0).includes(`${pages} ${backwards('מתוך')} 1 ${backwards('עמוד')}`));
});

test('problem pdf: a telephone number calls', () => {
  const { links, doc } = make([mark('FA_C_01', 0, { solverId: 'moshe' }), mark('FC_C_01', 1, { solverId: 'yuri' })]);
  assert.deepEqual(links.filter((l) => !l.to).map((l) => l.uri), ['tel:+972501234567', 'tel:+972527654321']);
  assert.ok(textOf(doc, 0).includes('050-123-4567')); assert.ok(textOf(doc, 0).includes('052 7654321'));
});

test('problem pdf: a point without a place and a drawing that is not at hand have no picture, no link and no plan', () => {
  const none = make([mark('FC_C_01', 0)]); assert.equal(none.pages, 1); assert.equal(none.links.length, 0); assert.ok(textOf(none.doc, 0).includes(backwards('אין מיקום בתוכנית')));
  const lost = make([mark('FA_C_01', 0)], { files: {} }); assert.equal(lost.pages, 1); assert.equal(lost.links.length, 0); assert.ok(textOf(lost.doc, 0).includes(backwards('התוכנית לא נטענה')));
  const half = make([mark('FA_C_01', 0), mark('FC_D_04', 1)], { files: { [data.drawing.id]: FILES[data.drawing.id] } }); assert.equal(half.pages, 2); assert.equal(half.links.length, 3);
});

test('problem pdf: no problems — one page that says so', () => {
  const { file, doc, links, pages } = make([]); assert.equal(file.title, 'אין תקלות פתוחות'); assert.equal(pages, 1); assert.equal(links.length, 0);
  assert.ok(textOf(doc, 0).includes(backwards('אין תקלות פתוחות'))); assert.ok(textOf(doc, 0).includes('09:41 26.12.2026'));
});

test('problem pdf: a card longer than a page goes on in the next one and names its problem again', () => {
  const texts = Array.from({ length: 40 }, (_, i) => `בעיה ${i + 1}`);
  const { doc, links, pages, cards } = make(texts.map((text, i) => mark('FA_C_01', i, { text, descId: null }))); assert.equal(cards.length, 1);
  const all = Array.from({ length: pages - 1 }, (_, i) => textOf(doc, i)); assert.ok(all.length >= 2);
  assert.ok(!all[0].includes(backwards('המשך'))); all.slice(1).forEach((t) => assert.equal(t.split(backwards('המשך')).length, 2));
  texts.forEach((t, i) => assert.ok(all.some((p) => new RegExp(`(^|\\D)${i + 1} ${backwards('בעיה')} :`, 'm').test(p)), t));
  assert.equal(links.filter((l) => l.page === pages - 1).length, 1); assert.equal(links.find((l) => l.page === pages - 1).to.page, 0, 'the frame leads to where the card begins');
  // nothing is drawn under the last line of a page
  for (let i = 0; i < pages - 1; i++) doc.loadPage(i).getLinks().forEach((l) => assert.ok(l.getBounds()[3] <= 842 - 28));
  // many points in one group: the cut is inside the group, and the problem is named on both pages
  const many = Array.from({ length: 90 }, (_, i) => ({ id: `p${i}`, label: `X-${i + 100}`, typeId: 'Камера', pos: { sheet: TEST_SHEET, page: 0, x: 100 + (i % 10) * 12, y: 100 + Math.floor(i / 10) * 6, w: 10, h: 4 } }));
  const big = make(many.map((p) => mark(p.id, 1)), { points: many, files: FILES }); const cards2 = big.pages - 1; assert.ok(cards2 >= 2);
  const lines = Array.from({ length: cards2 }, (_, i) => textOf(big.doc, i)); assert.ok(lines.filter((t) => t.includes(backwards('אין חור'))).length === cards2);
  many.forEach((p) => assert.equal(lines.filter((t) => t.includes(p.label)).length, 1, p.label));
});

// where the two pictures differ, away from the marks
function strayPixels(a, b, boxes) {
  assert.deepEqual([a.w, a.h], [b.w, b.h]); let n = 0;
  for (let i = 0; i < a.px.length; i += 3) {
    if (Math.abs(a.px[i] - b.px[i]) + Math.abs(a.px[i + 1] - b.px[i + 1]) + Math.abs(a.px[i + 2] - b.px[i + 2]) < 60) continue;
    const x = ((i / 3) % a.w) / 2; const y = Math.floor(i / 3 / a.w) / 2;
    if (!boxes.some(([x0, y0, x1, y1]) => x >= x0 - 2 && x <= x1 + 2 && y >= y0 - 2 && y <= y1 + 2)) n += 1;
  }
  return n;
}
const layersOf = (doc) => Array.from({ length: doc.countLayers() }, (_, i) => `${doc.getLayerName(i)} ${doc.isLayerVisible(i)}`).sort();
const planLooksLike = ({ doc, links }, page, bytes, size = TEST_PAGE) => {
  const src = mupdf.Document.openDocument(bytes, 'application/pdf').asPDF();
  const stray = strayPixels(pixels(src, 0), planPixels(doc, page, size), links.filter((l) => l.page === page).map((l) => sheetOf(doc, page, size.w).back(l.box))); assert.ok(stray <= 20, `${stray} pixels: more than edges of letters drawn at another scale`);
};

test('problem pdf: the full plan is the customer\'s page; the layers a drawing switches off stay off, also with two drawings in one file', () => {
  const files = { [data.drawing.id]: testPlanPdf(TEST_SHEET, { off: ['A-DOOR'] }), [data.drawing2.id]: testPlanPdf(TEST_SHEET, { off: ['A-AREA-IDEN'] }) };
  const made = make([mark('FA_C_01', 0), mark('FB_C_10', 1), mark('FC_D_04', 1)], { files }); const { doc, pages } = made;
  planLooksLike(made, pages - 2, files[data.drawing.id]); planLooksLike(made, pages - 1, files[data.drawing2.id]);
  assert.deepEqual(layersOf(doc), ['A-AREA-IDEN false', 'A-AREA-IDEN true', 'A-DOOR false', 'A-DOOR true', 'A-WALL true', 'A-WALL true']);
});

test('problem pdf: a drawing that switches everything off but some layers, and one with a note of a person on it', () => {
  const src = mupdf.Document.openDocument(testPlanPdf(TEST_SHEET), 'application/pdf').asPDF();
  const oc = src.getTrailer().get('Root', 'OCProperties'); const on = src.newArray(); on.push(oc.get('OCGs').get(0)); oc.get('D').put('BaseState', src.newName('OFF')); oc.get('D').put('ON', on);
  const note = src.loadPage(0).createAnnotation('Square'); note.setRect([300, 330, 360, 360]); note.setColor([0, 0, 1]); note.setInteriorColor([0, 0, 1]); note.update();
  const bytes = src.saveToBuffer('').asUint8Array().slice();
  const made = make([mark('FA_C_01', 0)], { files: { [data.drawing.id]: bytes } });
  planLooksLike(made, made.pages - 1, bytes);
  assert.deepEqual(layersOf(made.doc), ['A-AREA-IDEN false', 'A-DOOR false', 'A-WALL true']);
});

test('problem pdf: on a turned page the frames stand where the page is seen', () => {
  const bytes = testPlanPdf(TEST_SHEET, { rotate: 90 }); const turn = ({ pos, ...p }) => ({ ...p, pos: pos && { ...pos, x: TEST_PAGE.h - pos.y, y: pos.x, w: pos.h, h: pos.w } });
  const made = make([mark('FA_C_01', 0), mark('FB_D_01', 0)], { points: data.points.map(turn), list: [{ ...data.drawing, pages: [{ w: TEST_PAGE.h, h: TEST_PAGE.w }] }], files: { [data.drawing.id]: bytes } });
  const size = { w: TEST_PAGE.h, h: TEST_PAGE.w }; planLooksLike(made, made.pages - 1, bytes, size);
  const shot = planPixels(made.doc, made.pages - 1, size);
  made.cards.flatMap((c) => c.frames).forEach((f) => assert.ok(isRed(shot, f.box[0] - 1.5, (f.box[1] + f.box[3]) / 2) && isRed(shot, f.box[2] + 1.5, (f.box[1] + f.box[3]) / 2), `frame ${f.n}`));
});

test('problem pdf: a page that shows only a part of its sheet: the frames stand by what is seen, and nothing outside that part comes back', () => {
  const src = mupdf.Document.openDocument(testPlanPdf(TEST_SHEET), 'application/pdf').asPDF(); src.findPage(0).put('CropBox', [40, 60, 600, 390]);
  const bytes = src.saveToBuffer('').asUint8Array().slice(); const size = { w: 560, h: 330 }; const move = ({ pos, ...p }) => ({ ...p, pos: pos && { ...pos, x: pos.x - 40, y: pos.y - 10 } });
  const made = make([mark('FA_C_01', 0)], { points: data.points.map(move), list: [{ ...data.drawing, pages: [size] }], files: { [data.drawing.id]: bytes } }); const page = made.pages - 1;
  planLooksLike(made, page, bytes, size);
  const whole = made.doc.loadPage(page).toPixmap([0.5, 0, 0, 0.5, 0, 0], mupdf.ColorSpace.DeviceRGB, false); const px = whole.getPixels(); const w = whole.getWidth(); const { on } = sheetOf(made.doc, page, size.w); const [x0, y0] = on(0, 0); const [x1, y1] = on(size.w, size.h);
  let outside = 0; for (let i = 0; i < px.length; i += 3) { const x = ((i / 3) % w) * 2; const y = Math.floor(i / 3 / w) * 2; if (px[i] < 200 && (x < x0 - 4 || x > x1 + 4 || y < y0 - 4 || y > y1 + 4)) outside += 1; }
  assert.equal(outside, 0);
});

test('problem pdf: a point added on site has its icon and its name on the full plan', () => {
  const pix = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, 8, 8], false); pix.clear(0); const png = `data:image/png;base64,${Buffer.from(pix.asPNG()).toString('base64')}`;
  const added = { id: 'new', label: 'FA/C-77', typeId: 'Камера', cabinet: 'FA', pos: { sheet: TEST_SHEET, page: 0, x: 80, y: 150, w: 12, h: 12, icon: true } };
  const made = make([mark('new', 0)], { points: [...data.points, added], icons: { Камера: { png, w: 12, h: 12 } } }); const page = made.pages - 1;
  assert.ok(textOf(made.doc, page).includes('FA/C-77')); assert.ok(!textOf(mupdf.Document.openDocument(FILES[data.drawing.id], 'application/pdf'), 0).includes('FA/C-77'));
  const { w, px } = planPixels(made.doc, page); const i = (300 * w + 160) * 3; assert.ok(px[i] < 40 && px[i + 1] < 40, 'the icon');
  assert.doesNotThrow(() => make([mark('new', 0)], { points: [added], icons: { Камера: { png: 'data:image/png;base64,AAAA' } } }), 'a broken picture');
});
