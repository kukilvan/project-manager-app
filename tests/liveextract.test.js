// Checks the extract of the live page (src/domain/liveextract.js, spec 14 § 2): that nothing but the listed fields leaves the records, statuses and legend against the app's rules,
// works, solvers, problems with duplicates and photos, names in three languages, the drawings and their marks, the fingerprint.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildContext, CATALOG, CABLES, DEVICES, POINT_TYPES, composedTypes, planColor, markColor, readinessByCabinet, PLAN_LEGEND, pointInfo } from '../src/domain/index.js';
import { testPlanData } from '../src/domain/testplan.js';
import { liveExtract, liveTag, statusCode, legendKind, shownDrawings, pageKey, LIVE_V } from '../src/domain/liveextract.js';

const dict = Object.fromEntries(['en', 'he'].map((l) => [l, JSON.parse(fs.readFileSync(new URL(`../src/i18n/${l}.json`, import.meta.url), 'utf8'))]));
const AT = Date.parse('2026-12-30T10:00:00Z');
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

// The test drawings as a project with the lists of the app; change(data, project) may alter anything before the context is built
function site(change = () => {}) {
  const plan = testPlanData();
  const project = {
    id: 'P', name: 'Склад', nameHe: 'מחסן', typeIcons: {},
    drawings: [{ ...plan.drawing, fileId: 'F1', order: 2 }, { ...plan.drawing2, fileId: 'F2', order: 1 }], managers: { drawings: { DR_test: { on: true }, DR_test2: { on: true, name: 'קומה 2' } } },
  };
  const data = {
    points: plan.points, journal: plan.journal, problemMarks: plan.marks, cableFaults: plan.faults, configs: plan.configs, days: [], entries: [], contacts: [], photos: [],
    catalog: CATALOG.map((x) => ({ ...x })), types: composedTypes(POINT_TYPES), devices: DEVICES, cables: CABLES,
    shared: { problems: [{ id: 'pr_cable', name: 'Кабель', nameHe: 'כבל', descs: [{ id: 'd_damaged', ru: 'Кабель повреждён', he: 'כבל פגום' }] }, { id: 'pr_own', name: 'Своё' }], roles: [{ id: 'r1', name: 'Электрик', nameHe: 'חשמלאי' }] },
  };
  change(data, project);
  const ctx = buildContext({ ...data, projects: [project] });
  return { ctx, project, ...liveExtract(ctx, project, { dict }) };
}
const point = (x, label) => x.extract.points.find((p) => p.label === label);
const mark = (id, pointId, more = {}) => ({ id, pointId, problemId: 'pr_cable', descId: 'd_damaged', text: null, markedAt: AT, createdAt: AT, solvedAt: null, ...more });
const photo = (id, more) => ({ id, file: `ph_${id}_000000`, pointId: null, markId: null, w: 1600, h: 1200, takenAt: AT, createdAt: AT, arrows: [], ...more });
const place = (id, more = {}) => ({ id, movedAt: 1, pos: { sheet: 'test-plan.pdf', page: 0, x: 300.04, y: 200, pw: 600, ph: 400, ...more } });

// ---------- what may go out ----------

// Every object of the extract with the fields spec 14 § 2.1 allows it
const PHOTO = ['file', 'w', 'h', 'arrows', 'day'];
const ALLOWED = {
  extract: ['v', 'name', 'types', 'works', 'kinds', 'roles', 'icons', 'drawings', 'points', 'marks', 'places'], name: ['ru', 'he'], icons: ['type', 'png', 'w', 'h'],
  drawings: ['id', 'name', 'pages'], pages: ['page', 'w', 'h', 'pack', 'size'], points: ['id', 'label', 'type', 'rack', 'floor', 'status', 'kind', 'color', 'works', 'problems', 'photos'],
  problems: ['id', 'kind', 'text', 'desc', 'role', 'name', 'nameHe', 'phone', 'call', 'since', 'photos'], photos: PHOTO,
  marks: ['drawing', 'page', 'x', 'y', 'w', 'h', 'kind', 'color', 'full', 'label', 'icon', 'points'], places: ['drawing', 'page', 'x', 'y', 'photos'],
};
function walk(value, part, seen) {
  if (Array.isArray(value)) { value.forEach((v) => walk(v, part, seen)); return; }
  if (!value || typeof value !== 'object') return;
  Object.entries(value).forEach(([k, v]) => { assert.ok(ALLOWED[part]?.includes(k), `${part}.${k} is not in the list of spec 14 § 2.1`); seen.add(`${part}.${k}`); walk(v, k, seen); });
}

test('nothing but the listed fields leaves the records: a marked word in every other field of every record stays inside', () => {
  const SECRET = 'SECRETWORD';
  // the fields the extract or the rules behind it read; every other one, known or not invented yet, gets the marked word
  const READ = {
    points: ['id', 'label', 'typeId', 'cabinet', 'floor', 'pos', 'configId', 'length', 'deleted', 'devices', 'cables', 'cableOverride', 'ownWorks', 'extraCables'], journal: ['id', 'pointId', 'entryId', 'editDate', 'editWorkId', 'editCableId', 'editDeviceIds', 'deleted'],
    entries: ['id', 'dayId', 'workType', 'workId', 'cableId', 'deviceIds', 'result', 'portQty', 'portIdx', 'deleted', 'createdAt', 'checkedAt'], days: ['id', 'date', 'deleted', 'projectId'],
    problemMarks: ['id', 'pointId', 'problemId', 'descId', 'text', 'markedAt', 'createdAt', 'addedAt', 'solvedAt', 'solverId', 'solverRoleId', 'solverRole', 'solverRoleHe', 'deleted'],
    cableFaults: ['id', 'pointId', 'i', 'markedAt', 'solvedAt', 'deleted'], contacts: ['id', 'name', 'nameHe', 'phone', 'roleId', 'roleName', 'roleHe', 'deleted'],
    photos: ['id', 'file', 'pointId', 'markId', 'place', 'w', 'h', 'takenAt', 'createdAt', 'arrows', 'deleted', 'gone'],
  };
  const KNOWN = ['length2', 'mac', 'serial', 'port', 'panel', 'panelU', 'note', 'planName', 'delayReasonId', 'delayReason', 'delayCulprit', 'delayNote', 'createdBy', 'createdByName', 'updatedBy', 'markedBy', 'markedByName', 'solvedBy', 'solvedByName',
    'projectId', 'editDate2', 'snap', 'email', 'whatsapp', 'size', 'std', 'shorts', 'name', 'nameHe', 'fieldOfTomorrow'];
  const poison = (rec, read) => { KNOWN.filter((k) => !read.includes(k)).forEach((k) => { rec[k] = `${SECRET}-${k}`; }); return rec; };
  const x = site((d, p) => {
    d.contacts.push({ id: 'c1', name: 'OPEN-name', nameHe: 'OPEN-nameHe', phone: '050-000-0001', roleId: 'r1' });
    d.problemMarks.push(mark('m1', 'FA_C_01', { solverId: 'c1', descId: null, text: 'OPEN-text' }), mark('m2', 'FA_C_01', { descId: null, text: `${SECRET}-solved`, solvedAt: AT }));
    d.photos.push(photo('p1', { pointId: 'FA_C_01', markId: 'm1', arrows: [{ ax: 0.1, ay: 0.2, bx: 0.3, by: 0.4, who: SECRET }] }), photo('p2', { pointId: 'FA_C_01' }), photo('p3', { place: { ...place('pl'), by: SECRET } }),
      photo(`${SECRET}1`, { pointId: 'FA_C_01', markId: 'm2' }), photo(`${SECRET}2`, { pointId: 'FA_C_01', deleted: true }));
    d.days.push({ id: 'D', date: '2026-12-01' }); d.entries.push({ id: 'E', dayId: 'D', workType: 'Протяжка', workId: 'PR_PTS', pointIds: ['FC_C_01'], result: 'Работает' }); d.journal.push({ id: 'J', entryId: 'E', pointId: 'FC_C_01' });
    Object.entries(READ).forEach(([coll, read]) => { d[coll] = d[coll].map((r) => poison({ ...r, ...(coll === 'points' ? { floor: 'OPEN-floor', length: 777123, pos: r.pos && { ...r.pos, by: SECRET, [SECRET]: 1 } } : {}) }, read)); });
    ['todos', 'notes', 'pulls', 'culprits', 'delayReasons', 'cabinetSettings', 'units'].forEach((c) => { d[c] = [poison({ id: `${SECRET}-${c}`, text: SECRET }, [])]; });
    d.shared = { ...d.shared, problems: d.shared.problems.map((k) => ({ ...k, note: SECRET, types: [SECRET] })), culprits: [{ id: SECRET, name: SECRET }] };
    d.catalog = d.catalog.map((w) => ({ ...w, unit: SECRET, note: SECRET })); d.types = d.types.map((t) => ({ ...t, note: SECRET })); d.devices = d.devices.map((v) => ({ ...v, name: `${SECRET}-device` })); d.configs = d.configs.map((c) => ({ ...c, name: `${SECRET}-door` }));
    p.typeIcons = { Бакар: { png: PNG, w: 9, h: 9, by: SECRET } }; d.points.find((q) => q.typeId === 'Бакар').pos.icon = true;
    Object.assign(p, { memberEmails: [`${SECRET}@x.test`], memberNames: { a: SECRET }, memberUids: [SECRET], address: SECRET, contractor: SECRET, object: SECRET, rackTable: { fileId: SECRET }, serverEmail: SECRET, field: SECRET });
    p.drawings = p.drawings.map((dr) => ({ ...dr, fileId: SECRET, numberedFileId: SECRET, addedBy: SECRET, hidden: [{ label: SECRET, pos: {} }] })); p.managers = { ...p.managers, folderId: SECRET, link: SECRET, drawings: Object.fromEntries(Object.entries(p.managers.drawings).map(([k, v]) => [k, { ...v, fileId: SECRET, server: SECRET }])) };
  });
  const text = JSON.stringify(x.extract) + JSON.stringify(x.names);
  assert.ok(!text.includes(SECRET), text.slice(Math.max(0, text.indexOf(SECRET) - 120), text.indexOf(SECRET) + 60)); assert.ok(!text.includes('777123'), 'the length of a cable');
  for (const w of ['OPEN-name', 'OPEN-nameHe', 'OPEN-text', 'OPEN-floor', '050-000-0001', 'ph_p1_000000', 'ph_p2_000000', 'ph_p3_000000']) assert.ok(text.includes(w), w);
  const seen = new Set(); walk(x.extract, 'extract', seen);
  const all = Object.entries(ALLOWED).flatMap(([part, keys]) => keys.map((k) => `${part}.${k}`));
  assert.deepEqual(all.filter((k) => !seen.has(k)), [], 'every allowed field is met in this test');
  assert.deepEqual(x.names, ['ph_p1_000000', 'ph_p2_000000', 'ph_p3_000000']);
});

// ---------- the rules ----------

test('a point has the color of the plan, the legend line of that color, and «готово» only when it is dark green', () => {
  const x = site(); assert.equal(x.extract.points.length, 27); assert.equal(x.extract.v, LIVE_V);
  x.extract.points.forEach((p) => {
    const own = x.ctx.points.get(p.id); const c = planColor(own, x.ctx);
    assert.equal(p.color, c.color, p.label); assert.equal(p.kind === 'ready', c.full, p.label); assert.equal(p.kind === 'problem', c.red, p.label); assert.deepEqual(p.status[0] === 'ready', c.full, p.label);
  });
  // the six lines of the legend, and the count of «Готовность» is that of «Проект»
  assert.deepEqual([...new Set(x.extract.points.map((p) => p.kind))].sort(), ['after', 'measured', 'new', 'problem', 'pulled', 'ready']);
  assert.equal(x.extract.points.filter((p) => p.kind === 'ready').length, readinessByCabinet(x.ctx).reduce((n, r) => n + r.done, 0));
  assert.deepEqual(PLAN_LEGEND.filter((l) => !l.circles).map((l) => legendKind({ color: l.color, full: !!l.thick, red: l.ru.startsWith('проблема') })), ['new', 'measured', 'pulled', 'after', 'ready', 'problem']);
});

test('the table of statuses knows every status status.js and compose.js can give', () => {
  const found = new Set();
  for (const f of ['status.js', 'compose.js']) {
    const src = fs.readFileSync(new URL(`../src/domain/${f}`, import.meta.url), 'utf8');
    [...src.matchAll(/\bstatus = (?:'([^']+)'|`([^`]+)`|(install);)/g)].forEach((m) => found.add(m[1] || (m[2] || 'Установлено ${a}/${b}').replace(/\$\{[^}]+\}/g, '1')));
  }
  assert.ok(found.size >= 9, [...found].join()); [...found].forEach((s) => assert.ok(statusCode(s), `no code for «${s}»`));
  assert.deepEqual(statusCode('Протянуто 1/2'), ['pullPart', 1, 2]); assert.deepEqual(statusCode('Установлено 2/3'), ['instPart', 2, 3]); assert.equal(statusCode('Новый статус'), null); assert.equal(statusCode('constructor'), null);
  const x = site(); x.extract.points.forEach((p) => assert.ok(statusCode(pointInfo(x.ctx.points.get(p.id), x.ctx).status), p.label));
});

const worksIn = (x, p) => p.works.map(([w, ...n]) => [x.extract.works[w][0], ...n]);

test('works: the pull is one line over the cables, a work of several devices is added up, a work out of readiness and a failed check', () => {
  const own = (d) => {
    d.types.push({ id: 'Сдвоенная', devices: [{ deviceId: 'DV', count: 2 }], cables: [{ cable: '6005', count: 1 }] }); d.devices = [...d.devices, { id: 'DV', name: 'Прибор', cables: [{ cable: 'cat7', count: 1 }], workIds: ['INS_CAM'] }];
    d.cables = [{ id: 'cat7', workIds: ['HIV_KEY', 'HIV_DEV', 'CHK_FLUKE'] }, { id: '6005', workIds: [] }];
    d.points.push({ id: 'two', label: 'ZZ-01', typeId: 'Сдвоенная' }); d.journal.push({ id: 'z1', pointId: 'two', editDate: '2026-12-01', editWorkId: 'PR_PTS', editCableId: 'cat7' }, { id: 'z2', pointId: 'two', editDate: '2026-12-01', editWorkId: 'INS_CAM' });
  };
  const x = site(own); const p = point(x, 'ZZ-01');
  assert.deepEqual(worksIn(x, p), [['Протяжка', 2, 3], ['Хивут кистона', 0, 2], ['Подключение в шкафу', 0, 2], ['Проверка кабеля Fluke', 0, 2], ['Установка камеры', 2, 2]]);
  const without = site((d) => { own(d); d.catalog.find((w) => w.id === 'HIV_DEV').planColour = false; });
  assert.deepEqual(worksIn(without, point(without, 'ZZ-01')).map(([w]) => w), ['Протяжка', 'Хивут кистона', 'Проверка кабеля Fluke', 'Установка камеры']);
  // the test drawing has a point whose cable failed its check: every work recorded, the check not done
  const bad = x.extract.points.find((q) => q.status[0] === 'faulty'); assert.equal(bad.label, 'FB/B-05-06'); assert.equal(bad.kind, 'problem');
  assert.deepEqual(worksIn(x, bad).find(([w]) => w === 'Проверка кабеля Fluke').slice(1), [0, 2]);
  // a green point has nothing left on its list
  x.extract.points.filter((q) => q.kind === 'ready').forEach((q) => q.works.forEach(([, done, total]) => assert.equal(done, total, q.label)));
});

test('an old point shows its stages, the pull in cables', () => {
  const old = (works, results = {}) => {
    const x = site((d) => {
      d.types.push({ id: 'Старая', defaultCable: '6005', defaultCables: 1, extraCables: [{ cable: 'cat7', count: 2 }], stages: ['Протяжка', 'Хивут', 'Проверка'] }); d.points.push({ id: 'o', label: 'OLD-1', typeId: 'Старая' }); d.days.push({ id: 'D', date: '2026-12-01' });
      works.forEach(([id, type, cableId], i) => { d.entries.push({ id: `e${i}`, dayId: 'D', workId: id, workType: type, cableId, result: results[id] || 'Работает', createdAt: i }); d.journal.push({ id: `j${i}`, entryId: `e${i}`, pointId: 'o' }); });
    });
    return [point(x, 'OLD-1').status, worksIn(x, point(x, 'OLD-1'))];
  };
  assert.deepEqual(old([]), [['new'], [['Протяжка', 0, 3], ['Хивут', 0, 1], ['Проверка', 0, 1]]]);
  assert.deepEqual(old([['PR_PTS', 'Протяжка', 'cat7']]), [['pullPart', 1, 2], [['Протяжка', 2, 3], ['Хивут', 0, 1], ['Проверка', 0, 1]]]);
  assert.deepEqual(old([['PR_PTS', 'Протяжка'], ['HIV_KEY', 'Хивут'], ['CHK_DOOR', 'Проверка']], { CHK_DOOR: 'Не работает' }), [['faulty'], [['Протяжка', 3, 3], ['Хивут', 1, 1], ['Проверка', 0, 1]]]);
});

test('problems: a duplicate once, solved ones and their photos not at all, a green point with an open one reads its status and is red', () => {
  const ready = site().extract.points.find((p) => p.kind === 'ready');
  const x = site((d) => {
    d.problemMarks = [mark('a', ready.id, { markedAt: AT + 5 }), mark('b', ready.id), mark('c', ready.id, { descId: null, text: 'התקרה\u200f סגורה', addedAt: Date.parse('2026-12-20T23:30:00Z') }), mark('s', ready.id, { descId: null, text: 'решено', solvedAt: AT })];
    d.photos = [photo('1', { pointId: ready.id, markId: 'a' }), photo('2', { pointId: ready.id, markId: 'b', takenAt: AT + 1 }), photo('3', { pointId: ready.id, markId: 's' }), photo('4', { pointId: ready.id }), photo('5', { pointId: ready.id, gone: true })];
  });
  const p = point(x, ready.label); assert.equal(p.kind, 'problem'); assert.equal(p.status[0], 'checked'); assert.equal(p.problems.length, 2);
  const [a, c] = [p.problems.find((m) => m.id === 'a'), p.problems.find((m) => m.id === 'c')];
  assert.deepEqual(a.desc, ['Кабель повреждён', 'כבל פגום', dict.en['Кабель повреждён'] || 'Кабель повреждён']); assert.equal(a.text, undefined); assert.equal(x.extract.kinds[a.kind][1], 'כבל');
  assert.deepEqual(a.photos.map((f) => f.file), ['ph_1_000000', 'ph_2_000000']); assert.equal(a.photos[0].day, '2026-12-30');
  assert.equal(c.text, 'התקרה סגורה', 'without the invisible marks'); assert.equal(c.desc, undefined); assert.equal(c.since, '2026-12-21', "the day of Israel's clock");
  assert.deepEqual(p.photos.map((f) => f.file), ['ph_4_000000']); assert.deepEqual(x.names, ['ph_1_000000', 'ph_2_000000', 'ph_4_000000']);
});

test('who solves a problem: a person, one without a number to call, one deleted from the contacts, only a role, nobody', () => {
  const one = (fields, contacts = []) => {
    const x = site((d) => { d.problemMarks = [mark('a', 'FA_C_01', fields)]; d.contacts = contacts; }); const { role, name, nameHe, phone, call } = x.extract.points.find((p) => p.id === 'FA_C_01').problems[0];
    return { role: role === undefined ? null : x.extract.roles[role], name, nameHe, phone, call };
  };
  const ROLE = ['Электрик', 'חשמלאי', dict.en['Электрик'] || 'Электрик'];
  assert.deepEqual(one({ solverId: 'c' }, [{ id: 'c', name: 'Дани', nameHe: 'דני', phone: '050-000-0001', roleId: 'r1' }]), { role: ROLE, name: 'Дани', nameHe: 'דני', phone: '050-000-0001', call: '+972500000001' });
  assert.deepEqual(one({ solverId: 'c' }, [{ id: 'c', name: 'Дани', phone: 'спросить у Йоси' }]), { role: null, name: 'Дани', nameHe: undefined, phone: undefined, call: undefined });
  assert.deepEqual(one({ solverId: 'c', solverRoleId: 'r1', solverRole: 'Электрик' }, [{ id: 'c', name: 'Дани', phone: '050-000-0001', deleted: true }]), { role: ROLE, name: undefined, nameHe: undefined, phone: undefined, call: undefined });
  assert.deepEqual(one({ solverRoleId: 'r1', solverRole: 'Электрик' }), { role: ROLE, name: undefined, nameHe: undefined, phone: undefined, call: undefined });
  assert.deepEqual(one({}), { role: null, name: undefined, nameHe: undefined, phone: undefined, call: undefined });
});

test('names: the own Hebrew and English, else the dictionary, else Russian; the names of the project, the drawings and people are never looked up', () => {
  const x = site((d, p) => {
    d.types.push({ id: 'Труба', nameHe: 'צינור', nameEn: 'Pipe', devices: [] }, { id: 'Никому не известный тип', devices: [] }, { id: 'constructor', devices: [] }); ['Труба', 'Никому не известный тип', 'constructor'].forEach((t, i) => d.points.push({ id: `n${i}`, label: `N-${i}`, typeId: t }));
    d.points.push({ id: 'n9', label: 'N-9' }); p.name = 'Точки'; p.nameHe = ''; p.drawings[0].title = 'Отчёты.pdf';
  });
  const type = (label) => x.extract.types[point(x, label).type];
  assert.deepEqual(type('N-0'), ['Труба', 'צינור', 'Pipe']); assert.deepEqual(type('N-1'), Array(3).fill('Никому не известный тип')); assert.deepEqual(type('N-2'), Array(3).fill('constructor')); assert.equal(point(x, 'N-9').type, undefined);
  assert.deepEqual(x.extract.works[0], ['Протяжка', dict.he['Протяжка'], dict.en['Протяжка']]); assert.ok(dict.en['Протяжка'] && dict.he['Протяжка']);
  assert.deepEqual(x.extract.name, { ru: 'Точки', he: 'Точки' }); assert.deepEqual(x.extract.drawings.map((d) => d.name), ['קומה 2', 'Отчёты']);
});

// ---------- the drawings ----------

test('drawings: the ticked ones in their order; not one without a tick, deleted, never sent to Drive or gone from the project', () => {
  const x = site((d, p) => {
    p.drawings.push({ id: 'off', name: 'a.pdf', fileId: 'x' }, { id: 'del', name: 'b.pdf', fileId: 'x', deleted: true }, { id: 'local', name: 'c.pdf' }, { id: 'bare', name: 'd.pdf', fileId: 'x', pages: [{ w: 100, h: 50 }, { w: 1, h: 1 }] });
    Object.assign(p.managers.drawings, { off: { on: false, name: 'x' }, del: { on: true }, local: { on: true }, ghost: { on: true }, bare: { on: true } });
  });
  assert.deepEqual(x.extract.drawings.map((d) => d.id), ['DR_test2', 'DR_test', 'bare']); assert.deepEqual(shownDrawings(x.project).map((d) => d.id), ['DR_test2', 'DR_test', 'bare']);
  assert.deepEqual(x.extract.drawings[2].pages, [{ page: 0, w: 100, h: 50, pack: null, size: 0 }], 'a drawing without points shows its first page');
  assert.deepEqual(x.extract.drawings[1].pages, [{ page: 0, w: 600, h: 400, pack: null, size: 0 }]);
  assert.deepEqual(liveExtract(x.ctx, { id: 'P', name: 'x' }, {}).extract.drawings, []); assert.deepEqual(shownDrawings({}), []);
});

test('a drawing of several pages shows the pages with a point or a place, and the packs that are ready', () => {
  let drawing;
  const x = site((d, p) => {
    drawing = p.drawings[0]; drawing.pages = [{ w: 600, h: 400 }, { w: 1, h: 1 }, { w: 700, h: 500 }]; d.points.push({ id: 'far', label: 'FAR', typeId: 'Камера', pos: { sheet: drawing.name, page: 2, x: 1, y: 2, w: 10, h: 10 } });
    d.photos.push(photo('x', { place: place('pl', { page: 3, pw: 800, ph: 900 }) }));
  });
  const packs = new Map([[pageKey(drawing, 2), { name: 'dw_000000000002', size: 1234 }]]); const { extract, names } = liveExtract(x.ctx, x.project, { packs, dict });
  assert.deepEqual(extract.drawings[1].pages.map((p) => [p.page, p.w, p.h, p.pack, p.size]), [[0, 600, 400, null, 0], [2, 700, 500, 'dw_000000000002', 1234], [3, 800, 900, null, 0]]);
  assert.deepEqual(names, ['dw_000000000002', 'ph_x_000000']);
  assert.deepEqual(extract.places, [{ drawing: 1, page: 3, x: 300, y: 200, photos: [{ file: 'ph_x_000000', w: 1600, h: 1200, day: '2026-12-30' }] }]);
});

test('marks: one per mark of a shown sheet with the color of the plan, its points, and whether it needs a label or an icon', () => {
  const x = site((d, p) => { p.typeIcons = { Галай: { png: PNG, w: 12, h: 8 }, Камера: { png: 'javascript:alert(1)', w: 1, h: 1 }, Дверь: { png: PNG } }; d.points.filter((q) => ['G-02', 'FA/C-01'].includes(q.label)).forEach((q) => { q.pos = { ...q.pos, icon: true, w: 10, h: 10 }; }); d.points.find((q) => q.label === 'FA/C-02').label = 'FA/C-22'; });
  const at = (label) => { const n = x.extract.points.findIndex((p) => p.label === label); return x.extract.marks.find((m) => m.points.includes(n)); };
  const pair = at('FB/C-10'); assert.equal(pair, at('FB/C-11')); assert.equal(pair.points.length, 2); assert.equal(pair.label, true); assert.equal(pair.color, markColor(['FB/C-10', 'FB/C-11'].map((l) => [...x.ctx.points.values()].find((p) => p.label === l)), x.ctx).color);
  assert.equal(at('FA/C-03').label, undefined, 'the drawing names it'); assert.equal(at('FA/C-22').label, true, 'named otherwise on the drawing');
  const icon = at('G-02'); assert.equal(icon.label, true); assert.equal(x.extract.types[icon.icon][0], 'Галай'); assert.equal(at('FA/C-01').icon, undefined, 'not a picture');
  assert.deepEqual(x.extract.icons, [{ type: icon.icon, png: PNG, w: 12, h: 8 }], 'only of types that are drawn by it');
  assert.equal(at('FC/C-01'), undefined, 'a point without a place'); assert.equal(x.extract.marks.filter((m) => m.full).length > 0, true);
  const off = site((d, p) => { p.managers.drawings.DR_test.on = false; }); assert.deepEqual([off.extract.points.length, off.extract.marks.length], [27, 3], 'the points of a drawing that is not shown stay in the list');
});

// ---------- the fingerprint ----------

test('the fingerprint: 16 letters, the same whatever the order of the records, another after a change; no clock in the extract', async () => {
  const tag = await liveTag(site().extract); assert.match(tag, /^[0-9a-f]{16}$/);
  assert.equal(await liveTag(site((d) => { ['points', 'problemMarks', 'catalog', 'types', 'photos'].forEach((c) => d[c].reverse()); }).extract), tag);
  assert.notEqual(await liveTag(site((d) => { d.points[0].floor = '7'; }).extract), tag);
  const now = Date.now; try { Date.now = () => now() + 400 * 864e5; assert.equal(await liveTag(site().extract), tag); } finally { Date.now = now; }
});
