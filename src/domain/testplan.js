// The test drawings: two generated one-page PDFs and the points, journal rows, problem marks, a cable fault and door configuration that show every progress look of the plan.
// The first one has the layers of a real drawing — walls, doors, room numbers — with every kind of room of spec 13 § 14; the second has none.
// Five points of the lower room are ready for the checks window (spec 10 § 9).
// «Test drawing 2» has three captions and points of its own, and four points stand on no drawing: for switching drawings and for the point search (spec 11 § 4).
// Pure, no DOM and no network; built on seed.js (types, devices) and doorcfg.js (the standard «ЭМ» door). The app side is src/app/testplan.js, started by `?mem=1&memPlan=1` (spec 7 § 6).
// Positions are PDF points; `pos` is the caption's center from the top-left corner, as the plan reads it.
import { POINT_TYPES, DEVICES, composedTypes } from './seed.js';
import { standardDoorCfgs, doorLockOf } from './doorcfg.js';

export const TEST_SHEET = 'test-plan.pdf';
export const TEST_SHEET_2 = 'test-plan-2.pdf';
export const TEST_PAGE = { w: 600, h: 400 };
const FONT = 9;                  // caption size, Helvetica
const BOX_H = 8;                 // height of a caption's frame
const DATE = '2026-11-20';       // the day every journal row carries

// Helvetica advance widths (1/1000 em) of the characters a caption may use
const WIDTH = { ' ': 278, '-': 333, '/': 278, 0: 556, 1: 556, 2: 556, 3: 556, 4: 556, 5: 556, 6: 556, 7: 556, 8: 556, 9: 556,
  A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500, K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611 };
export const captionWidth = (text) => [...String(text)].reduce((n, ch) => n + (WIDTH[ch] ?? 556), 0) * FONT / 1000;

// The layers of the first drawing in PDF coordinates (origin bottom-left): lines [x, y, x, y], a filled pier [x, y, w, h], doors { hinge: [x, y], w, leaf } — the leaf goes up or down from the wall and its arc closes the opening.
// Above: FA-01, FA-02 and one space with two numbers, FB-01 and FB-02; then a corridor; below a hall that is too long for a room
const LAYERS = ['A-WALL', 'A-DOOR', 'A-AREA-IDEN'];
const WALLS = [[30, 30, 570, 30], [30, 380, 570, 380], [30, 30, 30, 380], [570, 30, 570, 380], [130, 200, 130, 380], [500, 170, 500, 200],
  [30, 200, 95, 200], [120, 200, 160, 200], [185, 200, 400, 200], [425, 200, 570, 200], [30, 170, 250, 170], [280, 170, 500, 170]];
const PIERS = [[300, 200, 20, 180]];
const DOORS = [{ hinge: [95, 200], w: 25, leaf: 25 }, { hinge: [160, 200], w: 25, leaf: 25 }, { hinge: [400, 200], w: 25, leaf: 25 }, { hinge: [250, 170], w: 30, leaf: -30 }];
const NUMBERS = [['FA-01', 95, 362], ['FA-02', 250, 362], ['FB-01', 400, 362], ['FB-02', 530, 362], ['FA-10', 520, 120]];

// [text, left x, baseline y] in PDF coordinates; the rooms of the second drawing are grey rectangles [x, y, w, h]
const ROOMS = [[30, 200, 270, 180], [320, 200, 250, 180], [30, 30, 540, 140]];
const CAPTIONS = [
  ['FA/C-01', 50, 340], ['FA/C-02', 150, 340], ['FA/C-03', 50, 300], ['FA/C-04', 150, 300], ['FA/C-05', 50, 260], ['FA/W-01', 150, 260], ['FA/B-01-02', 210, 225], ['FA/C-06', 50, 225],
  ['FB/K-01', 340, 340], ['FB/D-01', 440, 340], ['FB/D-02', 340, 300], ['FB/G-01', 440, 300], ['FB/C-10 FB/C-11', 340, 260], ['G-02', 500, 260],
  ['X-99', 60, 120], ['X-98', 160, 120],
  ['FA/C-07', 60, 85], ['FA/C-08', 160, 85], ['FA/B-03-04', 60, 50], ['FB/C-12', 330, 85], ['FB/B-05-06', 430, 50],
];
const CAPTIONS_2 = [['FC/D-04', 60, 330], ['FC/C-30', 380, 330], ['FC/B-09-10', 80, 80]];   // of «Test drawing 2»
const placeOn = (sheet) => ([text, x, y]) => {
  const w = Math.round(captionWidth(text) * 10) / 10;
  return { sheet, page: 0, x: Math.round((x + w / 2) * 10) / 10, y: Math.round((TEST_PAGE.h - (y + 3)) * 10) / 10, w, h: BOX_H, pw: TEST_PAGE.w, ph: TEST_PAGE.h, text };
};
const posByText = new Map([...CAPTIONS.map((c) => [c[0], placeOn(TEST_SHEET)(c)]), ...CAPTIONS_2.map((c) => [c[0], placeOn(TEST_SHEET_2)(c)])]);

// What stands in the layers of the first drawing, layer by layer
function layerContent() {
  const k = 0.5523;   // a quarter of a circle as a Bezier curve
  const door = ({ hinge: [x, y], w, leaf }) => `${x} ${y} m ${x} ${y + leaf} l S ${x} ${y + leaf} m ${x + w * k} ${y + leaf} ${x + w} ${y + leaf * k} ${x + w} ${y} c S`;
  const parts = [
    ['0.35 G 0.35 g 2 w', ...WALLS.map(([a, b, c, d]) => `${a} ${b} m ${c} ${d} l S`), ...PIERS.map((r) => `${r.join(' ')} re f`)],
    ['0.6 G 0.8 w', ...DOORS.map(door)],
    ['0.5 g', ...NUMBERS.map(([text, x, y]) => `BT /F1 7 Tf ${x} ${y} Td (${text}) Tj ET`)],
  ];
  return parts.flatMap((lines, i) => [`/OC /L${i} BDC`, ...lines, 'EMC']);
}

/**
 * The PDF bytes of a sheet (`TEST_SHEET` or `TEST_SHEET_2`): one page, its rooms, Helvetica captions, an xref table with true offsets and a true /Length.
 * For tests of the rooms: off — names of the layers the drawing itself switches off, rotate — the page is turned by so many degrees
 */
export function testPlanPdf(sheet = TEST_SHEET, { off = [], rotate = 0 } = {}) {
  const layers = sheet === TEST_SHEET ? LAYERS : []; const ref = (name) => `${6 + layers.indexOf(name)} 0 R`;
  const content = [
    ...(layers.length ? layerContent() : ['0.6 G 0.8 w', ...ROOMS.map(([x, y, w, h]) => `${x} ${y} ${w} ${h} re S`)]),
    '0 g',
    ...(sheet === TEST_SHEET_2 ? CAPTIONS_2 : CAPTIONS).map(([text, x, y]) => `BT /F1 ${FONT} Tf ${x} ${y} Td (${text}) Tj ET`),
  ].join('\n');
  const objects = [
    `<< /Type /Catalog /Pages 2 0 R${layers.length ? ` /OCProperties << /OCGs [${layers.map(ref).join(' ')}] /D << /Order [${layers.map(ref).join(' ')}] /OFF [${off.map(ref).join(' ')}] >> >>` : ''} >>`,
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${TEST_PAGE.w} ${TEST_PAGE.h}]${rotate ? ` /Rotate ${rotate}` : ''} /Resources << /Font << /F1 5 0 R >>${layers.length ? ` /Properties << ${layers.map((name, i) => `/L${i} ${ref(name)}`).join(' ')} >>` : ''} >> /Contents 4 0 R >>`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    ...layers.map((name) => `<< /Type /OCG /Name (${name}) >>`),
  ];
  let out = '%PDF-1.4\n'; const offsets = [];
  objects.forEach((body, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${body}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(out, (ch) => ch.charCodeAt(0));
}

// the points of spec 7 § 6.3: [label, type, rack, state] — state: what the journal and the point itself carry
const slug = (s) => s.replace(/[^A-Za-z0-9]+/g, '_');
const READY = [['PR_PTS'], ['HIV_KEY'], ['HIV_DEV']];   // cat7 pulled and terminated at both ends: ready for checking
const POINTS = [
  ['FA/C-01', 'Камера', 'FA'],
  ['FA/C-02', 'Камера', 'FA', { length: 25 }],
  ['FA/C-03', 'Камера', 'FA', { works: [['PR_PTS']] }],
  ['FA/C-04', 'Камера', 'FA', { works: [['PR_PTS'], ['HIV_KEY']] }],
  ['FA/C-05', 'Камера', 'FA', { works: [['PR_PTS'], ['HIV_KEY'], ['HIV_DEV'], ['INS_CAM'], ['CHK_FLUKE'], ['SHL']] }],
  // everything done except the rack termination «Подключение в шкафу» (HIV_DEV): the point of idea 008 (spec 8 D12)
  ['FA/C-06', 'Камера', 'FA', { works: [['PR_PTS'], ['HIV_KEY'], ['INS_CAM'], ['CHK_FLUKE'], ['SHL']] }],
  ['FA/W-01', 'Вайфай', 'FA', { works: [['PR_PTS']], problem: true }],
  ['FA/B-01-02', 'Бакар', 'FA'],
  ['FB/K-01', 'Коре биометри', 'FB', { works: [['PR_PTS', '6005']] }],
  ['FB/D-01', 'Дверь', 'FB', { door: true, works: [['PR_PTS', '6005']] }],
  ['FB/D-02', 'Дверь', 'FB'],
  ['FB/G-01', 'Галай', 'FB', { works: [['PR_PTS'], ['HIV_DEV'], ['INS_GALAI']] }],
  ['FB/C-10', 'Камера', 'FB', { at: 'FB/C-10 FB/C-11', works: [['PR_PTS']] }],
  ['FB/C-11', 'Камера', 'FB', { at: 'FB/C-10 FB/C-11' }],
  ['G-02', 'Галай', ''],
  ['FC/C-01', 'Камера', 'FC', { off: true }],
  ['FC/C-02', 'Камера', 'FC', { off: true }],
  ['FC/C-31', 'Камера', 'FC', { off: true }],
  ['FC/C-32', 'Камера', 'FC', { off: true }],
  ['FC/D-04', 'Дверь', 'FC'],
  ['FC/C-30', 'Камера', 'FC', { works: [['PR_PTS']] }],
  ['FC/B-09-10', 'Бакар', 'FC'],
  ['FA/C-07', 'Камера', 'FA', { works: READY }],
  ['FA/C-08', 'Камера', 'FA', { works: READY, shHave: [0] }],
  ['FA/B-03-04', 'Бакар', 'FA', { works: READY }],
  ['FB/C-12', 'Камера', 'FB', { works: READY }],
  ['FB/B-05-06', 'Бакар', 'FB', { works: READY, fault: { i: 0, name: 'FB/B-05', side: 'rack', std: 'B', cut: [3], pin: null, shorts: [{ w: [1, 6] }], note: '' } }],
];

/**
 * Everything the app writes for the test drawings: { drawing, drawing2, points, journal, marks, faults, unlinked, hidden, configs }.
 * The drawing entry has no size, author or time (the app adds them); the problem mark points at the example problem `pr_cable` (the app re-points it at the pool's «Кабель»).
 */
export function testPlanData() {
  const types = composedTypes(POINT_TYPES);
  const dctx = { devices: new Map(DEVICES.map((d) => [d.id, d])) };
  const door = standardDoorCfgs(dctx).find((c) => doorLockOf(dctx, c)?.role === 'em');   // the standard electromagnet door
  const points = []; const journal = []; const marks = []; const faults = [];
  const at = { markedAt: Date.parse(`${DATE}T08:00:00Z`), markedBy: 'test-user', markedByName: 'Test user', solvedAt: null, solvedBy: null, solvedByName: null };
  POINTS.forEach(([label, typeId, cabinet, o = {}]) => {
    if (!types.some((t) => t.id === typeId)) throw new Error(`test drawing: no type ${typeId}`);
    const id = slug(label);
    points.push({ id, label, typeId, cabinet, ...(o.off ? {} : { pos: posByText.get(o.at || label) }), ...(o.length ? { length: o.length } : {}), ...(o.shHave ? { shHave: o.shHave } : {}), ...(o.door ? { configId: door.id } : {}), deleted: false });
    (o.works || []).forEach(([workId, cableId]) => journal.push({ id: `edit_${id}_${workId}`, pointId: id, editDate: DATE, editWorkId: workId, ...(cableId ? { editCableId: cableId } : {}), entryId: null, deleted: false }));
    if (o.problem) marks.push({ id: `mark_${id}`, pointId: id, problemId: 'pr_cable', descId: 'd_damaged', text: null, ...at, deleted: false });
    if (o.fault) faults.push({ id: `fault_${id}`, pointId: id, ...o.fault, ...at, checkEntry: null, coversEntry: null, solvedEntry: null, deleted: false });
  });
  return {
    drawing: { id: 'DR_test', name: TEST_SHEET, title: 'Test drawing', pages: [{ ...TEST_PAGE }] },
    drawing2: { id: 'DR_test2', name: TEST_SHEET_2, title: 'Test drawing 2', pages: [{ ...TEST_PAGE }] },   // its own file name: points are linked to a drawing by it
    points, journal, marks, faults, configs: [{ id: door.id, name: door.name, devices: door.devices, cables: door.cables, kind: 'door', deleted: false }],
    unlinked: [{ label: 'X-99', typeId: '', pos: posByText.get('X-99') }],
    hidden: [{ label: 'X-98', typeId: '', pos: posByText.get('X-98') }],
  };
}
