// Checks the drawing parser engine (src/tohnit/engine.js): label templates, merging, rules, questions, learning.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generalize, mergeSpans, buildPoints, autoParse, learnInto, labelish } from '../src/tohnit/engine.js';

const sp = (t, x, y, extra = {}) => ({ t, x0: x, y0: y, x1: x + t.length * 4, y1: y + 7.8, color: 'ff0000', font: 'Arial', size: 7.8, page: 0, c: 'c01', ...extra });

test('тохнит: шаблон по примерам подписей', () => {
  assert.equal(generalize(['GA1/C-57', 'GC/C-15', 'GA2/C-100']), '^[A-Za-z]+\\d*\\/C\\-\\d+$');
  assert.equal(generalize(['GA1/07.In-03', 'GC/6.O-02']), '^[A-Za-z]+\\d*\\/\\d+\\.(?:In|O)\\-\\d+$');
  assert.ok(new RegExp(generalize(['GA1/D-07.1', 'GC/D-06.2'])).test('GB/D-21.1'));
  assert.equal(labelish('H=400'), false); assert.equal(labelish('GA1/C-57'), true);
});

test('тохнит: склейка — «TV» «140» в одно, две целые подписи — нет, «GD1/» над «D-15.2» — в одну', () => {
  const m = mergeSpans([sp('TV', 0, 0), sp('140', 10, 0), sp('D-15.2', 100, 0), sp('D-14.2', 126, 0), sp('GD1/', 200, 0), sp('D-15.2', 200, 8)]);
  const ts = m.map((s) => s.t).sort();
  assert.ok(ts.includes('TV 140')); assert.ok(ts.includes('D-15.2') && ts.includes('D-14.2')); assert.ok(ts.includes('GD1/D-15.2'));
});

test('тохнит: правила — развёртка диапазона, тип по значку и по тексту рядом, дубли, шкаф', () => {
  const spans = [
    sp('GD1/U01-03', 0, 0), sp('GA1/07.In-03', 100, 0), sp('GA1/07.In-04', 100, 40), sp('GA1/D-07.1', 300, 0), sp('טנגאורטקלא', 300, 10, { c: 'c02' }),
    sp('GA1/D-08.1', 500, 0), sp('GA1/C-1', 700, 0), sp('GA1/C-1', 900, 0),
    { t: 'tri', x0: 150, y0: 0, x1: 160, y1: 8, page: 0, c: 'sym:tri' }, { t: 'hex', x0: 150, y0: 40, x1: 160, y1: 48, page: 0, c: 'sym:hex' },
  ];
  const rules = [
    { match: '^[A-Za-z]+\\d*/(?:U|S|B)\\d+-\\d+$', type: 'Точка', expand: true },
    { match: '^[A-Za-z]+\\d*/\\d+\\.In-\\d+$', type: 'Магнит индикация', by_icon: { 'sym:tri': 'Магнит индикация', 'sym:hex': 'Галай' }, icon_dist: 60 },
    { match: '^[A-Za-z]+\\d*/D-\\d+\\.\\d$', type: 'Дверь МХ', near_text: [{ re: 'טנגאורטקלא', type: 'Дверь ЭМ', dist: 30 }] },
    { match: '^[A-Za-z]+\\d*/C-\\d+$', type: 'Камера' },
  ];
  const { points } = buildPoints(spans, rules, { cabinetRegex: '^([A-Za-z]+\\d*)/', floor: '0' });
  const by = Object.fromEntries(points.map((p) => [p.label, p]));
  assert.deepEqual(['GD1/U01', 'GD1/U02', 'GD1/U03'].map((l) => by[l]?.typeId), ['Точка', 'Точка', 'Точка']);
  assert.equal(by['GA1/07.In-04'].typeId, 'Галай'); assert.equal(by['GA1/07.In-03'].typeId, 'Магнит индикация');
  assert.equal(by['GA1/D-07.1'].typeId, 'Дверь ЭМ'); assert.equal(by['GA1/D-08.1'].typeId, 'Дверь МХ');
  assert.ok(by['GA1/C-1#2']); assert.equal(by['GD1/U02'].cabinet, 'GD1'); assert.equal(by['GA1/C-1'].floor, '0');
});

test('тохнит: вопросы по незнакомой группе, ответ «не точки» запоминается в каталог', () => {
  const span = (t, x, y, c) => ({ t, x0: x, y0: y, x1: x + 20, y1: y + 8, color: c === 'c1' ? 'ff0000' : '0000ff', font: 'Arial', size: c === 'c1' ? 7.8 : 5, page: 0 });
  const pages = [{ w: 1000, h: 1000, fills: [], annots: [], paths: [], layers: {},
    spans: [...[1, 2, 3, 4, 5, 6].map((i) => span(`GA1/C-${i}`, i * 50, 0, 'c1')), ...[1, 2, 3, 4].map((i) => span('32A', i * 50, 200, 'c2'))] }];
  const cat = { labels: [{ re: '^[A-Za-z]+\\d*/C-\\d+$', type: 'Камера' }], skip: [], symbols: [], cabinet_regex: '^([A-Za-z]+\\d*)/' };
  const r1 = autoParse({ pages }, cat, { floor: '1' });
  assert.equal(r1.data.points.length, 6); assert.equal(r1.questions.length, 1); assert.deepEqual(r1.questions[0].samples, ['32A']);
  const r2 = autoParse({ pages }, cat, { floor: '1', answers: { [r1.questions[0].cluster]: 'skip' } });
  assert.equal(r2.questions.length, 0);
  const { catalog, added } = learnInto(cat, r2.learned);
  assert.equal(added, 1); assert.equal(autoParse({ pages }, catalog, { floor: '1' }).questions.length, 0);
});

test('тохнит: ответ касается только незнакомых подписей группы; выученное даёт тот же результат', () => {
  const span = (t, x) => ({ t, x0: x, y0: 0, x1: x + 20, y1: 8, color: 'ff0000', font: 'Arial', size: 7.8, page: 0 });
  const pages = [{ w: 1000, h: 1000, fills: [], annots: [], paths: [], layers: {},
    spans: [span('GA1/C-1', 0), span('TV140', 100), span('TV141', 200), span('MM1', 300), span('TV150', 400)] }];
  const cat = { labels: [{ re: '^[A-Za-z]+\\d*/C-\\d+$', type: 'Камера' }], skip: [], symbols: [], cabinet_regex: '^([A-Za-z]+\\d*)/' };
  const q = autoParse({ pages }, cat, {}).questions[0];
  const r1 = autoParse({ pages }, cat, { answers: { [q.cluster]: 'TV' } });
  const types = (r) => r.data.points.map((p) => `${p.label}=${p.typeId}`).sort().join(',');
  assert.ok(types(r1).includes('GA1/C-1=Камера'));
  const { catalog } = learnInto(cat, r1.learned);
  assert.equal(types(autoParse({ pages }, catalog, {})), types(r1));
});

test('тохнит: проверка подписи по каталогу и шаблон по-человечески', async () => {
  const { matchLabel, prettyRule } = await import('../src/tohnit/engine.js');
  const cat = { skip: [{ re: '^H=\\d+$' }], labels: [{ re: '^[A-Za-z]+\\d*\\/C\\-\\d+$', type: 'Камера' }, { re: '^TV\\d+$', type: 'TV', project: 'Mega' }] };
  assert.equal(matchLabel('GA1/C-57', cat).rule.type, 'Камера');
  assert.equal(matchLabel('H=400', cat).kind, 'skip');
  assert.equal(matchLabel('TV140', cat, 'Другой'), null); assert.equal(matchLabel('TV140', cat, 'Mega Or').rule.type, 'TV');
  assert.equal(prettyRule('^[A-Za-z]+\\d*\\/C\\-\\d+$'), 'шкаф/C-№');
});

test('тохнит: конструктор шаблона по частям подписи (C2/04: камера, этаж не важен, номер 2 цифры)', async () => {
  const { segment, defaultRoles, buildPattern, describeParts } = await import('../src/tohnit/pattern.js');
  const sg = segment(['C2/04', 'C2/05', 'C2/12']);
  assert.ok(sg.ok); assert.deepEqual(sg.segs.map((s) => s.kind), ['L', 'D', 'P', 'D']);
  assert.deepEqual(defaultRoles(sg.segs), ['const', 'const', 'const', 'num']);
  const { re, cab } = buildPattern(sg.segs, ['const', 'any', 'const', 'num']);
  assert.equal(re, '^C\\d+\\/\\d{2}$'); assert.equal(cab, '');
  const rx = new RegExp(re); assert.ok(rx.test('C3/77')); assert.ok(!rx.test('C2/123')); assert.ok(!rx.test('D2/04'));
  assert.equal(describeParts(sg.segs, ['const', 'any', 'const', 'num']), 'C (любое) / №(2 цифры)');
  const g = segment(['GA1/C-57', 'GB/C-1']); assert.ok(g.ok);  // GB has no digit — the part is optional
  const gb = buildPattern(g.segs, ['cab', 'cab', 'const', 'const', 'const', 'numAny']);
  assert.equal('GB/C-1'.match(new RegExp(gb.cab))[1], 'GB'); assert.equal('GA1/C-57'.match(new RegExp(gb.cab))[1], 'GA1');
  assert.equal(segment(['C2/04', 'TV140']).ok, false);
  const s2 = segment(['GA1/C-57', 'GA2/C-1']); const b2 = buildPattern(s2.segs, ['cab', 'cab', 'const', 'const', 'const', 'numAny']);
  assert.equal('GA2/C-1'.match(new RegExp(b2.cab))[1], 'GA2');
  const { buildPoints } = await import('../src/tohnit/engine.js');
  const sp = { t: 'C2/04', x0: 0, y0: 0, x1: 20, y1: 8, page: 0, c: 'c1' };
  const { points } = buildPoints([sp], [{ match: re, type: 'Камера', cab }], { cabinetRegex: '^([A-Za-z]+\\d*)/' });
  assert.equal(points[0].cabinet, '');  // «C2» is not a cabinet
});

test('тохнит: ответ с кабелями (RJ45 X2 → Точка, 2 кабеля) — у точек и в выученном правиле', () => {
  const span = (t, x) => ({ t, x0: x, y0: 0, x1: x + 20, y1: 8, color: 'ff0000', font: 'Arial', size: 7.8, page: 0 });
  const pages = [{ w: 1000, h: 1000, fills: [], annots: [], paths: [], layers: {}, spans: ['RJ45-1', 'RJ45-2', 'RJ45-3'].map((t, i) => span(t, i * 100)) }];
  const cat = { labels: [], skip: [], symbols: [] };
  const q = autoParse({ pages }, cat, {}).questions[0];
  const r = autoParse({ pages }, cat, { answers: { [q.cluster]: { type: 'Точка', cables: [{ cable: 'cat7', count: 2 }] } } });
  assert.ok(r.data.points.length >= 2 && r.data.points.every((p) => p.cableOverride?.[0]?.count === 2));
  assert.deepEqual(r.learned[0].cables, [{ cable: 'cat7', count: 2 }]);
});

test('тохнит: значки без номеров — такие же по надписи, нумерация цепочкой по соседям', async () => {
  const { pickSimilar, chainOrder, numberLabels } = await import('../src/tohnit/icons.js');
  const sp = (t, x, y, bg = 'ff0000') => ({ t, x0: x, y0: y, x1: x + 6, y1: y + 8, color: '', font: 'аннотация Square', size: 8, bg, page: 0 });
  const spans = [sp('A', 0, 0), sp('A', 100, 0), sp('A', 10, 50), sp('A', 500, 500, ''), sp('B', 20, 20)];
  const r = pickSimilar(spans, [{ paths: [] }], 0, 3, 4);
  assert.equal(r.kind, 'text'); assert.equal(r.items.length, 3);  // «A» without a background — another kind
  const o = chainOrder(r.items);
  assert.deepEqual(o.map((i) => [i.x, i.y]), [[3, 4], [13, 54], [103, 4]]);
  assert.deepEqual(numberLabels('W', 3), ['W01', 'W02', 'W03']);
  assert.deepEqual(numberLabels('A', 3, { step: 2 }), ['A01-02', 'A03-04', 'A05-06']);
  assert.deepEqual(numberLabels('A', 2, { from: 5, digits: 2, step: 3 }), ['A05-07', 'A08-10']);
});

test('тохнит: PDF с номерами — пометки у точек и страница-легенда', async () => {
  const mupdf = await import('mupdf');
  const src = new mupdf.PDFDocument(); src.insertPage(-1, src.addPage([0, 0, 400, 300], 0, src.addObject(src.newDictionary()), '')); const data = src.saveToBuffer('').asUint8Array();
  const { numberedPdf } = await import('../src/tohnit/numbered.js');
  const out = numberedPdf(mupdf, data, [{ label: 'W01', typeId: 'Вайфай', pos: { page: 0, x: 50, y: 50, w: 10, h: 10 } }, { label: 'C01', typeId: 'Камера', pos: { page: 0, x: 100, y: 80, w: 10, h: 10 } }]);
  const doc = mupdf.Document.openDocument(out, 'application/pdf').asPDF();
  assert.equal(doc.countPages(), 2); assert.equal(doc.loadPage(0).getAnnotations().length, 6);  // each one: circle + label frame + text
  assert.ok(doc.loadPage(1).getAnnotations().some((a) => /Камера: 1/.test(a.getContents())));
  // a point on a drawing label: only the frame around the label; two points on one mark — one label «TV13-14»
  const out2 = numberedPdf(mupdf, data, [{ label: 'A1', typeId: 'T', pos: { page: 0, x: 50, y: 50, w: 30, h: 8 } }, { label: 'TV13', typeId: 'TV', pos: { page: 0, x: 200, y: 150, w: 10, h: 10 } }, { label: 'TV14', typeId: 'TV', pos: { page: 0, x: 200, y: 150, w: 10, h: 10 } }]);
  const an = mupdf.Document.openDocument(out2, 'application/pdf').asPDF().loadPage(0).getAnnotations();
  assert.equal(an.length, 4); assert.ok(an.some((a) => a.getType() === 'FreeText' && a.getContents() === 'TV13-14'));
});

// A drawing of two pages (the second rotated) whose fonts come from the parent node, with a note and a link of its own on the first page
async function ownedPdf(mupdf) {
  const body = 'BT /F1 20 Tf 60 150 Td (PAGE) Tj ET';
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 /MediaBox [0 0 400 300] /Resources << /Font << /F1 6 0 R >> >> >>',
    '<< /Type /Page /Parent 2 0 R /Contents 5 0 R >>', '<< /Type /Page /Parent 2 0 R /Rotate 90 /Contents 5 0 R >>', `<< /Length ${body.length} >>\nstream\n${body}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  let out = '%PDF-1.4\n'; const off = []; objs.forEach((b, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${b}\nendobj\n`; }); const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((v) => `${String(v).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  const doc = mupdf.Document.openDocument(Buffer.from(out, 'latin1'), 'application/pdf').asPDF(); const page = doc.loadPage(0);
  const a = page.createAnnotation('Square'); a.setRect([300, 30, 340, 60]); a.setContents('own note'); a.update(); page.createLink([300, 70, 340, 90], 'https://own.example/');
  return doc.saveToBuffer('').asUint8Array().slice();
}
const pixelsOf = (mupdf, page) => Buffer.from(page.toPixmap(mupdf.Matrix.identity, mupdf.ColorSpace.DeviceRGB).getPixels());
const linksOf = (page) => page.getLinks().map((l) => [l.getURI(), l.getBounds().map((v) => Math.round(v * 10) / 10)]);

test('тохнит: копия для руководства — пометки впечатаны в страницу, клик по рамке, кружку и подписи открывает строку', async () => {
  const mupdf = await import('mupdf'); const { numberedPdf } = await import('../src/tohnit/numbered.js');
  const data = await ownedPdf(mupdf); const pos = (page, x, y, w, h) => ({ page, x, y, w, h });
  const points = [
    { label: 'A1', typeId: 'T', pos: pos(0, 60, 50, 30, 8), url: 'https://s/a1' },       // a text frame, no tag
    { label: 'C01', typeId: 'Камера', pos: pos(0, 150, 60, 10, 10), url: 'https://s/c1' }, // a circle with a tag
    { label: 'TV13', typeId: 'TV', pos: pos(0, 200, 200, 10, 10) },                        // a shared mark: the first point has no row
    { label: 'TV14', typeId: 'TV', pos: pos(0, 200, 200, 10, 10), url: 'https://s/tv14' },
    { label: 'X9', typeId: 'T', pos: pos(0, 60, 250, 10, 10) },                            // no row, no link
    { label: 'C02', typeId: 'Камера', pos: pos(1, 100, 100, 10, 10), url: 'https://s/c2' }, // the rotated page
  ];
  const opts = { lang: 'he', title: 'T', updated: 'X', hidden: [{ pos: pos(0, 320, 200, 20, 20) }] };
  const open = (out) => mupdf.Document.openDocument(out, 'application/pdf').asPDF();
  const plain = open(numberedPdf(mupdf, data, points, opts)); const flat = open(numberedPdf(mupdf, data, points, { ...opts, flat: true }));
  // without flat: annotations and no links of ours, even when the points carry an address
  assert.equal(plain.loadPage(0).getAnnotations().length, 12); assert.deepEqual(linksOf(plain.loadPage(0)), [['https://own.example/', [300, 70, 340, 90]]]);
  // with flat: only the drawing's own note is left, the pages look the same
  assert.deepEqual(flat.loadPage(0).getAnnotations().map((a) => a.getContents()), ['own note']); assert.equal(flat.loadPage(1).getAnnotations().length, 0);
  for (const i of [0, 1]) assert.ok(pixelsOf(mupdf, plain.loadPage(i)).equals(pixelsOf(mupdf, flat.loadPage(i))), `page ${i} looks the same`);
  // the marks first, the tags after them
  const links = linksOf(flat.loadPage(0));
  assert.deepEqual(links.slice(0, 4), [['https://own.example/', [300, 70, 340, 90]], ['https://s/a1', [43.8, 44.8, 76.2, 55.2]], ['https://s/c1', [143.8, 53.8, 156.2, 66.2]], ['https://s/tv14', [193.8, 193.8, 206.2, 206.2]]]);
  assert.deepEqual(links.slice(4).map(([u]) => u), ['https://s/c1', 'https://s/tv14']);
  const tag = plain.loadPage(0).getAnnotations().find((a) => a.getType() === 'FreeText' && a.getContents() === 'C01').getBounds(); const box = links[4][1];
  assert.ok(box[0] <= tag[0] && box[1] <= tag[1] && box[2] >= tag[2] && box[3] >= tag[3], 'the link covers the tag');
  const rot = linksOf(flat.loadPage(1)); assert.deepEqual(rot.map(([u]) => u), ['https://s/c2', 'https://s/c2']); assert.deepEqual(rot[0][1], [93.8, 93.8, 106.2, 106.2]);
  // every link of ours is in the layer of its mark; with the layers off only the drawing is left
  const annots = flat.loadPage(0).getObject().get('Annots'); const layerOf = (k) => annots.get(k).get('OC').get('Name').asString();
  assert.equal(annots.length, 2 + 5); assert.deepEqual([2, 3, 4, 5, 6].map(layerOf), ['Номера: T', 'Номера: Камера', 'Номера: TV', 'Номера: Камера', 'Номера: TV']);
  assert.ok(flat.countLayers() >= 4); for (let i = 0; i < flat.countLayers(); i++) flat.setLayerVisible(i, false);
  assert.ok(pixelsOf(mupdf, flat.loadPage(0)).equals(pixelsOf(mupdf, open(data).loadPage(0))), 'the marks are gone with their layers');
  // the Hebrew legend gets its line only when a point has a row
  const legend = (pts, o) => pixelsOf(mupdf, open(numberedPdf(mupdf, data, pts, { ...opts, ...o })).loadPage(2)); const bare = points.map(({ url, ...p }) => { void url; return p; });
  assert.ok(legend(bare, { flat: true }).equals(legend(points, {})), 'no links — the legend as before'); assert.ok(!legend(points, { flat: true }).equals(legend(points, {})));
});

test('тохнит: страницы ивритской легенды — своя копия байтов, а не вид в память MuPDF', async () => {
  const mupdf = await import('mupdf'); const { legendPdfHe } = await import('../src/tohnit/legendhe.js');
  const out = legendPdfHe(mupdf, [{ text: 'מקרא: T', size: 16 }]);
  // a view dies when the memory grows while numberedPdf opens these pages: «Cannot perform Construct on a detached ArrayBuffer»
  assert.equal(out.byteLength, out.buffer.byteLength);
  assert.equal(mupdf.Document.openDocument(out, 'application/pdf').countPages(), 1);
});

test('тохнит: нумерация по областям — сначала одна кучка строками, потом следующая', async () => {
  const { regionOrder } = await import('../src/tohnit/icons.js');
  const it = (x, y) => ({ page: 0, x, y });
  // left cluster 2×2 and right cluster 2×2 far apart
  const items = [it(510, 10), it(10, 30), it(30, 10), it(530, 30), it(10, 10), it(30, 30), it(510, 30), it(530, 10)];
  assert.deepEqual(regionOrder(items).map((i) => `${i.x},${i.y}`), ['10,10', '30,10', '10,30', '30,30', '510,10', '530,10', '510,30', '530,30']);
});

test('тохнит: подписи разного вида (Z7, M24, 30x20(h)) не запоминаются общим правилом', () => {
  const span = (t, x) => ({ t, x0: x, y0: 0, x1: x + 20, y1: 8, color: 'ff0000', font: 'Arial', size: 7.8, page: 0 });
  const pages = [{ w: 1000, h: 1000, fills: [], annots: [], paths: [], layers: {}, spans: ['Z7', 'M24', '30x20(h)', 'Z8', 'Z9'].map((t, i) => span(t, i * 100)) }];
  const cat = { labels: [], skip: [], symbols: [] };
  const q = autoParse({ pages }, cat, {}).questions[0];
  if (!q) return;  // the group does not look like labels — no question, nothing to remember
  const r = autoParse({ pages }, cat, { answers: { [q.cluster]: 'skip' } });
  assert.equal(r.learned.length, 0);
});

test('план: связывание — точные, похожие (разделители, лишнее начало) и не размеченные', async () => {
  const { matchLabels } = await import('../src/tohnit/linking.js');
  const P = (id, label) => ({ id, label });
  const f = (label) => ({ label, pos: { page: 0, x: 1, y: 1, w: 10, h: 5 } });
  const r = matchLabels([P('a', 'GA1/C-57'), P('b', '1A-01-02'), P('c', 'Solar-B3-4'), P('d', 'X-1')], [f('GA1/C-57'), f('1A/01-02'), f('B/03-04'), f('Z9-9')]);
  assert.deepEqual(r.exact.map((x) => x.p.id), ['a']);
  assert.deepEqual(r.similar.map((x) => `${x.p.id}:${x.kind}`), ['b:same', 'c:tail']);
  assert.deepEqual(r.unlinked.map((x) => x.label), ['Z9-9']);
});

test('план: одинаковое обозначение в разных шкафах — это разные точки', async () => {
  const { matchLabels } = await import('../src/tohnit/linking.js');
  const P = (id, label, cabinet) => ({ id, label, cabinet });
  const f = (label, cabinet) => ({ label, cabinet, pos: { page: 0, x: 1, y: 1, w: 10, h: 5 } });
  const r = matchLabels([P('a', 'C5', '1A'), P('b', 'C5', '2B'), P('c', 'C7', '1A')], [f('C5', '2B'), f('C5', '1A'), f('C7', '2B'), f('C7', '')]);
  assert.deepEqual(r.exact.map((x) => `${x.f.cabinet}:${x.p.id}`), ['2B:b', '1A:a', ':c']);   // C7 in 2B does not stick to C7 from 1A
  assert.deepEqual(r.unlinked.map((x) => `${x.label}/${x.cabinet}`), ['C7/2B']);
});

test('сервер: PDF с номерами пересобирается только при изменениях', async () => {
  const mupdf = await import('mupdf');
  const src = new mupdf.PDFDocument(); src.insertPage(-1, src.addPage([0, 0, 400, 300], 0, src.addObject(src.newDictionary()), '')); const pdf = src.saveToBuffer('').asUint8Array();
  const { updateProjectNumbered } = await import('../scripts/server-tables-lib.mjs');
  const d = { id: 'D1', name: 'a.pdf', fileId: 'SRC', numberedFileId: 'NUM' };
  const project = { id: 'P', name: 'P', drawings: [d] };
  const data = { points: [{ id: 'p1', label: 'C01', typeId: 'Камера', pos: { page: 0, x: 50, y: 50, w: 10, h: 10, sheet: 'a.pdf' } }], types: [{ id: 'Камера' }] };
  const up = []; const api = { download: async () => pdf, upload: async (id, b) => up.push([id, b.length]) };
  const r1 = await updateProjectNumbered(api, mupdf, project, data);
  assert.equal(up.length, 1); assert.equal(up[0][0], 'NUM'); assert.ok(r1.patches.D1.numberedHash);
  d.numberedHash = r1.patches.D1.numberedHash;
  await updateProjectNumbered(api, mupdf, project, data); assert.equal(up.length, 1);  // no changes — leave it
  data.points[0].label = 'C02';
  await updateProjectNumbered(api, mupdf, project, data); assert.equal(up.length, 2);
});

test('сервер: копия тохнита для руководства — своё название, обновляется отдельно', async () => {
  const mupdf = await import('mupdf');
  const src = new mupdf.PDFDocument(); src.insertPage(-1, src.addPage([0, 0, 400, 300], 0, src.addObject(src.newDictionary()), '')); const pdf = src.saveToBuffer('').asUint8Array();
  const { updateProjectNumbered, applyManagerPatches } = await import('../scripts/server-tables-lib.mjs');
  const d = { id: 'D1', name: 'a.pdf', fileId: 'SRC' };
  const project = { id: 'P', name: 'P', drawings: [d], managers: { drawings: { D1: { on: true, fileId: 'MGR', name: 'קומה 0', lang: 'he' } } } };
  const data = { points: [{ id: 'p1', label: 'C01', typeId: 'Камера', pos: { page: 0, x: 50, y: 50, w: 10, h: 10, sheet: 'a.pdf' } }], types: [{ id: 'Камера', nameHe: 'מצלמה' }] };
  const up = []; const api = { download: async () => pdf, upload: async (id) => up.push(id) };
  const r = await updateProjectNumbered(api, mupdf, project, data);
  assert.deepEqual(up, ['MGR']); assert.ok(r.mgrPatches.D1.hash);
  assert.equal(applyManagerPatches(project, r.mgrPatches).drawings.D1.name, 'קומה 0');
});

test('сервер: в копии для руководства точка ведёт в свою строку основной таблицы, в своём файле ссылок нет', async () => {
  const mupdf = await import('mupdf'); const pdf = await ownedPdf(mupdf);
  const { updateProjectNumbered, applyManagerPatches, applyDrawingPatches } = await import('../scripts/server-tables-lib.mjs');
  const { defaultTables } = await import('../src/domain/index.js');
  const d = { id: 'D1', name: 'a.pdf', fileId: 'SRC', numberedFileId: 'NUM' };
  const project = { id: 'P', name: 'P', drawings: [d], managers: { drawings: { D1: { on: true, fileId: 'MGR', lang: 'he' } } }, tables: [{ ...defaultTables()[0], fileId: 'SHEET', inFolder: true, placedKind: 'managers' }] };
  const point = (id, label, pos) => ({ id, label, typeId: 'Камера', projectId: 'P', ...(pos ? { pos } : {}) });
  const data = { points: [point('p1', 'C05', { page: 0, x: 50, y: 50, w: 10, h: 10, sheet: 'a.pdf' })], types: [{ id: 'Камера', stages: ['Протяжка'] }] };
  let up = {}; const api = { download: async () => pdf, upload: async (id, b) => { up[id] = mupdf.Document.openDocument(b.slice(), 'application/pdf').asPDF().loadPage(0); } };
  const run = async () => { up = {}; const r = await updateProjectNumbered(api, mupdf, project, data); project.drawings = applyDrawingPatches(project, r.patches); project.managers = applyManagerPatches(project, r.mgrPatches); return Object.keys(up).sort(); };
  const rowOf = (page) => linksOf(page).map(([u]) => u).filter((u) => u.includes('/SHEET/')).map((u) => Number(/range=(\d+):/.exec(u)[1]));
  assert.deepEqual(await run(), ['MGR', 'NUM']);
  const first = rowOf(up.MGR); assert.equal(first.length, 2); assert.equal(first[0], first[1]);  // the circle and its tag
  assert.deepEqual(rowOf(up.NUM), []); assert.equal(up.NUM.getAnnotations().length, 4); assert.equal(up.MGR.getAnnotations().length, 1);
  assert.deepEqual(await run(), [], 'nothing changed — nothing is uploaded');
  // a point that is not on the drawing is added above: the row moves, only the management copy is rebuilt
  data.points.push(point('p0', 'C01'));
  assert.deepEqual(await run(), ['MGR']); assert.equal(rowOf(up.MGR)[0], first[0] + 1);
  // the main sheet leaves the folder: rebuilt once without links
  project.tables[0].inFolder = false;
  assert.deepEqual(await run(), ['MGR']); assert.deepEqual(rowOf(up.MGR), []);
});

test('план: подпись без шкафа при одинаковом номере в двух шкафах — не привязывается сама, а идёт на распределение', async () => {
  const { matchLabels } = await import('../src/tohnit/linking.js');
  const P = (id, label, cabinet) => ({ id, label, cabinet });
  const f = (label, cabinet, x) => ({ label, cabinet, pos: { page: 0, x, y: 1, w: 10, h: 5 } });
  const r = matchLabels([P('a', 'C5', '1A'), P('b', 'C5', '2B'), P('c', 'C7', '1A')], [f('C5', '', 1), f('C5', '', 50), f('C7', '', 9)]);
  assert.deepEqual(r.ambiguous.map((x) => `${x.f.label}:${x.cands.length}`), ['C5:2', 'C5:2']);
  assert.deepEqual(r.exact.map((x) => x.p.id), ['c']);   // C7 exists in one cabinet only — bound at once
  const known = matchLabels([P('a', 'C5', '1A'), P('b', 'C5', '2B')], [f('C5', '2B', 1)]);   // the cabinet is known from the label — all clear
  assert.deepEqual(known.exact.map((x) => x.p.id), ['b']); assert.equal(known.ambiguous.length, 0);
});
