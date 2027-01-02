// Checks the job `live` (scripts/live-job.mjs, spec 14 § 5) on a fake source and through the runner (scripts/nas-jobs.mjs): which pages are made, which are only looked at, a project that fails among good ones,
// the packs of the drawings (missing, refused by Drive, of another version, no longer named), two runs at once, silence when there is nothing to do, state.json. The same job on a real PocketBase is in tests/pb-live.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runLive, readDict, LIVE_NEED, LIVE_SHARED } from '../scripts/live-job.mjs';
import { main, readState, withLock, config } from '../scripts/nas-jobs.mjs';
import { packName } from '../src/tohnit/livepack.js';
import { LIVE_V } from '../src/domain/liveextract.js';
import { testPlanData, testPlanPdf } from '../src/domain/testplan.js';
import { POINT_TYPES, DEVICES, CATALOG, CABLES, composedTypes } from '../src/domain/index.js';

const HOUR = 3600e3; const T0 = Date.parse('2027-01-02T10:00:00Z');

// A database in memory with the methods of pb-source.mjs the job uses; what it was asked for is in `asked`, the written pages in `pages`, the packs in `files`. drive.fails — what Google Drive answers for a file; a pack is its name and the number of its page
function fake(ids = ['a']) {
  const plan = testPlanData(); const asked = []; const pages = new Map(); const writes = []; const files = new Map(); const drive = { asked: [], fails: {} };
  const projects = new Map(ids.map((id) => [id, {
    project: { id, name: `Объект ${id}`, drawings: [{ ...plan.drawing, fileId: 'F' }], managers: { drawings: { DR_test: { on: true } } } }, changedAt: 0, recordsAt: 0, fails: '',
    data: { points: structuredClone(plan.points), journal: plan.journal, problemMarks: plan.marks, cableFaults: plan.faults, configs: plan.configs, types: composedTypes(POINT_TYPES), devices: DEVICES, catalog: CATALOG, cables: CABLES },
  }]));
  const at = (id) => { const p = projects.get(id); if (p.fails) throw new Error(p.fails); return p; };
  const source = {
    async livePacks(id) { return [...(files.get(id) || [])].map(([name, bytes]) => ({ ref: `${id}/${name}`, name, size: bytes.length })); },
    async addLivePack(id, name, bytes) { const own = files.get(id) || files.set(id, new Map()).get(id); assert.ok(!own.has(name)); own.set(name, bytes); },
    async removeLivePack(ref) { const [id, name] = ref.split('/'); files.get(id).delete(name); },
    async livePageProjects() { return ids.slice(); },
    async livePage(id) { return pages.has(id) ? { ref: id, ...pages.get(id) } : null; },
    async saveLivePage(id, page, fields) { assert.equal(!!page, pages.has(id)); writes.push([id, Object.keys(fields).sort()]); pages.set(id, { ...pages.get(id), ...structuredClone(fields) }); },
    async projectChanged(id, since) { asked.push(['project', since]); return at(id).changedAt > since; },
    async changedSince(id, colls, kinds, since) { asked.push(['records', colls, kinds, since]); return at(id).recordsAt > since; },
    async head(id) { return at(id).project; },
    async readPool(kind) { asked.push(['pool', kind]); return []; },
    async readProject(id, only) { asked.push(['read', id, only]); const p = at(id); return { project: p.project, data: p.data }; },
  };
  const reads = () => asked.filter(([w]) => w === 'read').map(([, id]) => id);
  const openDrive = async () => ({ async download(id) { drive.asked.push(id); if (drive.fails[id]) throw new Error(drive.fails[id]); return Buffer.from(`pdf ${id}`); } });
  const pack = async (_mupdf, pdf, { page }) => { if (drive.bad === page) throw new Error(`нет страницы ${page + 1}`); return Buffer.from(`${pdf} ${page}`); };
  const run = async (now, lines = []) => { asked.length = 0; writes.length = 0; drive.asked.length = 0; return { ...await runLive(source, { now: () => now, log: (l) => lines.push(l), openDrive, loadMupdf: async () => ({}), pack }), lines, reads: reads() }; };
  return { source, projects, pages, asked, writes, files, drive, openDrive, run };
}

test('the first look makes the page; the next one only notes the time and prints nothing', async () => {
  const db = fake(); const first = await db.run(T0);
  assert.deepEqual([first.made, first.errors], [1, []]); assert.equal(first.lines.length, 2); assert.match(first.lines[0], /^Живая страница «Объект a»: точек 27, чертежей 1, \d+ КБ$/); assert.match(first.lines[1], /^Живая страница «Объект a»: чертёж «Test drawing» готов, 0\.0 МБ, 0 с$/);
  const page = db.pages.get('a'); assert.equal(page.extract.points.length, 27); assert.match(page.tag, /^[0-9a-f]{16}$/); assert.deepEqual([page.v, page.checkedAt, page.madeAt, page.fullAt], [LIVE_V, T0, T0, T0]); const name = packName(db.projects.get('a').project.drawings[0], 0); assert.deepEqual(page.names, [name]);
  assert.deepEqual(page.report, { drawings: [{ id: 'DR_test', name: 'Test drawing', ready: true, error: '' }], unused: {} }); assert.deepEqual([page.extract.drawings[0].pages[0].pack, page.extract.drawings[0].pages[0].size], [name, 7]); assert.deepEqual(db.drive.asked, ['F']);
  assert.deepEqual(db.asked.find(([w]) => w === 'read')[2], LIVE_NEED); assert.deepEqual(db.asked.filter(([w]) => w === 'pool').map(([, k]) => k), LIVE_SHARED);

  const second = await db.run(T0 + 5 * 60e3); assert.deepEqual([second.made, second.lines, second.reads], [0, [], []]); assert.deepEqual(db.writes, [['a', ['checkedAt']]]);
  assert.deepEqual([db.pages.get('a').checkedAt, db.pages.get('a').madeAt, db.pages.get('a').tag], [T0 + 5 * 60e3, T0, page.tag]);
  assert.ok(db.asked.every(([w, ...rest]) => w !== 'records' || rest[2] === T0 - 10 * 60e3), 'changes are looked for from ten minutes before the last look'); assert.ok(!db.asked.some(([w]) => w === 'pool'));
});

test('a changed point makes the page anew; a change nobody sees only notes that everything was read', async () => {
  const db = fake(); await db.run(T0); const { tag } = db.pages.get('a'); const p = db.projects.get('a');
  p.recordsAt = T0 + 60e3; p.data.points[0].note = 'никому не видно';
  let r = await db.run(T0 + 5 * 60e3); assert.deepEqual([r.made, r.reads, r.lines], [0, ['a'], []]); assert.deepEqual(db.writes, [['a', ['checkedAt', 'fullAt', 'report']]]); assert.equal(db.pages.get('a').tag, tag);
  p.recordsAt = T0 + 6 * 60e3; p.data.points[0].floor = '3';
  r = await db.run(T0 + 10 * 60e3); assert.equal(r.made, 1); assert.notEqual(db.pages.get('a').tag, tag); assert.equal(db.pages.get('a').madeAt, T0 + 10 * 60e3);
  // a tick taken off a drawing is a change of the project itself
  p.changedAt = T0 + 11 * 60e3; p.project.managers.drawings.DR_test.on = false;
  r = await db.run(T0 + 15 * 60e3); assert.equal(r.made, 1); assert.deepEqual(db.pages.get('a').extract.drawings, []); assert.deepEqual(db.pages.get('a').report.drawings, []);
});

test('made anew without asking: another format, a full look over a day old; a clock that jumped back does not stop it', async () => {
  const db = fake(); await db.run(T0); const page = db.pages.get('a');
  page.v = LIVE_V - 1; assert.equal((await db.run(T0 + 60e3)).made, 1); assert.equal(db.pages.get('a').v, LIVE_V);
  assert.deepEqual((await db.run(T0 + 23 * HOUR)).reads, []); assert.deepEqual((await db.run(T0 + 25 * HOUR)).reads, ['a']); assert.equal(db.pages.get('a').fullAt, T0 + 25 * HOUR);
  Object.assign(db.pages.get('a'), { fullAt: T0 + 90 * 24 * HOUR, checkedAt: T0 + 90 * 24 * HOUR }); assert.deepEqual((await db.run(T0 + 25 * HOUR)).reads, ['a']);
  db.pages.get('a').checkedAt = T0 + 30 * HOUR; await db.run(T0 + 26 * HOUR); assert.equal(db.asked.find(([w]) => w === 'project')[1], T0 + 26 * HOUR - 10 * 60e3);
  db.pages.get('a').fullAt = undefined; assert.deepEqual((await db.run(T0 + 25 * HOUR + 60e3)).reads, ['a']);
});

test('no page is on: nothing is read; a deleted project is left alone, an archived one goes on', async () => {
  const none = fake([]); const r = await none.run(T0); assert.deepEqual([r.made, r.errors, r.lines, none.asked], [0, [], [], []]);
  const db = fake(['a', 'b', 'c']); db.projects.get('a').project.deleted = true; db.projects.get('b').project.archived = true;
  const s = await db.run(T0); assert.deepEqual([s.made, s.reads, [...db.pages.keys()]], [2, ['b', 'c'], ['b', 'c']]);
});

test('a project that fails does not stop the others, and the next look tries it again', async () => {
  const db = fake(['a', 'b', 'c']); db.projects.get('b').fails = 'HTTP 500';
  const r = await db.run(T0); assert.deepEqual([r.made, r.reads], [2, ['a', 'c']]); assert.equal(r.errors.length, 1); assert.match(r.errors[0], /«b»: HTTP 500/); assert.equal(r.lines.filter((l) => l.startsWith('::error::')).length, 1);
  db.projects.get('b').fails = ''; assert.deepEqual((await db.run(T0 + 60e3)).made, 1);
});

// ---------- the drawings ----------
const HALF = 30 * 60e3; const drawing = (db) => db.projects.get('a').project.drawings[0]; const report = (db) => db.pages.get('a').report.drawings[0];

test('the points go out before the drawing is ready, and again after it; a pack that is there is not made twice', async () => {
  const db = fake(); const seen = []; const { saveLivePage } = db.source; db.source.saveLivePage = async (id, page, f) => { if (f.extract) seen.push([f.extract.drawings[0].pages[0].pack, f.names.length]); return saveLivePage(id, page, f); };
  await db.run(T0); const name = packName(drawing(db), 0); assert.deepEqual(seen, [[null, 0], [name, 1]]);
  db.projects.get('a').recordsAt = T0 + 60e3; db.projects.get('a').data.points[0].floor = '7'; const r = await db.run(T0 + 5 * 60e3); assert.equal(r.made, 1); assert.deepEqual(db.drive.asked, []); assert.deepEqual(db.pages.get('a').names, [name]);
  // the pack was lost together with its row: the full look of the next day makes it again
  db.files.get('a').clear(); await db.run(T0 + 25 * HOUR); assert.deepEqual(db.drive.asked, ['F']); assert.equal(report(db).ready, true);
});

test('a job that was killed before the drawing was ready goes on with it at the next look', async () => {
  const db = fake(); const { addLivePack } = db.source; db.source.addLivePack = async () => { throw Object.assign(new Error('x')); }; await db.run(T0); db.source.addLivePack = addLivePack;
  Object.assign(report(db), { error: '', triedAt: undefined, entry: undefined }); const r = await db.run(T0 + 5 * 60e3); assert.deepEqual(db.drive.asked, ['F']); assert.deepEqual([r.made, report(db).ready], [1, true]);
});

test('Drive refuses: the page is there without the drawing, the card knows why; the next try after an hour, or at once when the entry of the drawing changed', async () => {
  const db = fake(); db.drive.fails.F = 'HTTP 404';
  let r = await db.run(T0); assert.deepEqual([r.made, r.errors], [1, ['живая страница «Объект a», чертёж «Test drawing»: HTTP 404']]); assert.equal(db.pages.get('a').extract.drawings[0].pages[0].pack, null); assert.deepEqual([report(db).ready, report(db).error, report(db).triedAt], [false, 'HTTP 404', T0]);
  r = await db.run(T0 + HALF); assert.deepEqual([r.errors, r.reads, db.drive.asked], [[], [], []], 'not every five minutes');
  db.projects.get('a').recordsAt = T0 + HALF; await db.run(T0 + HALF + 60e3); assert.deepEqual(db.drive.asked, [], 'a changed point is no reason'); assert.equal(report(db).error, 'HTTP 404');
  r = await db.run(T0 + HOUR); assert.deepEqual([r.errors.length, db.drive.asked], [1, ['F']]); assert.equal(report(db).triedAt, T0 + HOUR);
  // «🔄 Обновить всё сейчас» opens the file to the server and writes that down
  db.projects.get('a').project.managers.drawings.DR_test.server = 'job@x'; db.projects.get('a').changedAt = T0 + HOUR + 60e3; delete db.drive.fails.F;
  r = await db.run(T0 + HOUR + 2 * 60e3); assert.deepEqual([r.made, r.errors, db.drive.asked], [1, [], ['F']]); assert.deepEqual(report(db), { id: 'DR_test', name: 'Test drawing', ready: true, error: '' });
});

test('a drawing of several pages: one download, a pack a page; a page that cannot be made leaves the others', async () => {
  const db = fake(); const p = db.projects.get('a'); Object.assign(p.data.points[3].pos, { page: 1 }); Object.assign(p.data.points[4].pos, { page: 2 }); db.drive.bad = 2;
  const r = await db.run(T0); assert.deepEqual(db.drive.asked, ['F']); assert.equal(r.errors.length, 1); assert.match(r.lines.join('\n'), /«Test drawing», лист 2 готов/);
  assert.deepEqual(db.pages.get('a').extract.drawings[0].pages.map((x) => !!x.pack), [true, true, false]); assert.match(report(db).error, /нет страницы 3/);
  db.drive.bad = undefined; await db.run(T0 + HOUR); assert.equal(db.files.get('a').size, 3); assert.equal(report(db).ready, true);
});

test('a drawing that fails does not stop the next one', async () => {
  const db = fake(); const { project } = db.projects.get('a'); project.drawings.push({ id: 'DR_2', name: 'two.pdf', fileId: 'F2' }); project.managers.drawings.DR_2 = { on: true }; db.drive.fails.F = 'HTTP 403';
  const r = await db.run(T0); assert.deepEqual(db.drive.asked, ['F', 'F2']); assert.equal(r.errors.length, 1); assert.deepEqual(db.pages.get('a').report.drawings.map((d) => d.ready), [false, true]);
});

test('a pack nobody names any more stays for a day after that, however old it is; a tick put back finds it', async () => {
  const db = fake(); await db.run(T0); const p = db.projects.get('a'); const old = packName(drawing(db), 0); const DAY = 24 * HOUR; const change = (at) => { p.changedAt = at; };
  drawing(db).fileId = 'F2'; change(T0 + 90 * DAY); await db.run(T0 + 90 * DAY + 1); const now = packName(drawing(db), 0); assert.notEqual(now, old);
  assert.deepEqual([...db.files.get('a').keys()], [old, now]); assert.deepEqual(db.pages.get('a').names, [now], 'the old sheet is given to nobody'); assert.deepEqual(db.pages.get('a').report.unused, { [old]: T0 + 90 * DAY + 1 });
  drawing(db).fileId = 'F'; change(T0 + 90 * DAY + HOUR); await db.run(T0 + 90 * DAY + HOUR + 1); assert.deepEqual(db.drive.asked, []); assert.deepEqual(db.pages.get('a').names, [old]); assert.deepEqual(Object.keys(db.pages.get('a').report.unused), [now]);
  await db.run(T0 + 91 * DAY + HOUR + 2); assert.deepEqual([...db.files.get('a').keys()], [old]); assert.deepEqual(db.pages.get('a').report.unused, {});
});

test('the dictionaries come with the job and hold the names of the works', () => { const d = readDict(); assert.deepEqual(Object.keys(d), ['en', 'he']); assert.ok(d.en['Протяжка'] && d.he['Протяжка']); });

// ---------- through the runner ----------

function runner(db) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'live-job-')); const env = { PM_STATE: root, PM_SECRETS: path.join(root, 'none'), PB_JOBS_PASSWORD: 'jobs-password-1', GOOGLE_SERVICE_ACCOUNT: '{}' };
  const run = async (deps = {}) => { const lines = []; const code = await main(['live'], { env, log: (l) => lines.push(l), deps: { now: () => new Date(T0), openSource: async () => db.source, tablesApi: async () => ({ download: async () => testPlanPdf() }), lock: { pollMs: 10 }, ...deps } }); return { code, lines }; };
  return { run, cfg: config(env), state: () => readState(path.join(root, 'state.json')), done: () => fs.rmSync(root, { recursive: true, force: true }) };
}

test('runner: a page made is a line, a real pack another; nothing to do is none, and okAt moves on', async () => {
  const db = fake(); const box = runner(db); const iso = (ms) => new Date(ms).toISOString();
  try {
    const first = await box.run(); assert.equal(first.code, 0); assert.deepEqual([first.lines.length, first.lines[2]], [3, 'live: ok']); assert.equal([...db.files.get('a').values()][0].subarray(0, 4).toString('latin1'), 'PMT1'); assert.deepEqual(box.state(), { live: { ok: true, at: iso(T0), error: '', okAt: iso(T0) } });
    const second = await box.run({ now: () => new Date(T0 + 60e3) }); assert.deepEqual(second, { code: 0, lines: [] }); assert.equal(box.state().live.okAt, iso(T0 + 60e3));
  } finally { box.done(); }
});

test('runner: a failure is exit code 1 with its reason in state.json; the last success and the other jobs stay there; no password is printed', async () => {
  const db = fake(['a', 'b']); const box = runner(db);
  try {
    fs.writeFileSync(path.join(box.cfg.state, 'state.json'), JSON.stringify({ backup: { ok: true, okAt: 'x' } })); await box.run();
    db.projects.get('a').fails = 'отказ jobs-password-1'; db.projects.get('b').recordsAt = T0 + HOUR;
    const r = await box.run({ now: () => new Date(T0 + 60e3) }); assert.equal(r.code, 1); const s = box.state(); assert.equal(s.live.ok, false); assert.match(s.live.error, /ошибок: 1, первая — живая страница «a»: отказ \*\*\*/); assert.equal(s.live.okAt, new Date(T0).toISOString()); assert.equal(s.backup.okAt, 'x');
    assert.ok(r.lines.some((l) => l.startsWith('ERROR: '))); assert.ok(!r.lines.join('\n').includes('jobs-password-1'));
    const down = await box.run({ openSource: async () => { throw new Error('fetch failed'); } }); assert.equal(down.code, 1); assert.match(down.lines.join('\n'), /live: failed — вход в PocketBase: fetch failed/);
  } finally { box.done(); }
});

test('runner: a second run at the same time ends at once with 0, without a line and without touching state.json; a running backup does not hold it', async () => {
  const db = fake(); const box = runner(db);
  try {
    let open; const busy = withLock(box.cfg.liveLock, () => new Promise((r) => { open = r; })); const t = Date.now();
    assert.deepEqual(await box.run(), { code: 0, lines: [] }); assert.ok(Date.now() - t < 2000); assert.deepEqual(box.state(), {}); assert.equal(db.pages.size, 0); open(); await busy;
    const backup = withLock(box.cfg.lock, () => new Promise((r) => { open = r; })); assert.equal((await box.run()).code, 0); assert.equal(db.pages.size, 1); open(); await backup;
  } finally { box.done(); }
});
