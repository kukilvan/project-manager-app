// Checks the server side of the live page against a real PocketBase (spec 14 § 3, § 4, § 5, ADR 0036): every row of the public routes and of the members' routes of the link, two people at once, the key in no log,
// the record API closed (coding-standards rule 14), the job `live` over pb-source.mjs, rows and files erased with their project, nothing of it in the export; schema 7 on a server that already holds data of schema 5.
// Needs `node tools/pb-dev.mjs fetch`; skipped without the binary, and fails then in CI (PB_TESTS_REQUIRED=1).
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createPocketBaseSource } from '../scripts/pb-source.mjs';
import { main } from '../scripts/nas-jobs.mjs';
import { missingBinary, REQUIRED, startServer } from './pb-helper.js';
import { stopPocketBase, SUPERUSER } from '../tools/pb-dev.mjs';
import { testPlanData, testPlanPdf } from '../src/domain/testplan.js';
import { POINT_TYPES, DEVICES, CATALOG, CABLES, composedTypes } from '../src/domain/index.js';

const missing = missingBinary();
if (missing && REQUIRED) test('PocketBase binary is present (PB_TESTS_REQUIRED=1)', () => assert.fail(missing));

const jpeg = (size, fill = 7) => { const b = Buffer.alloc(size, fill); Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0]).copy(b); return b; };
const RULES = ['listRule', 'viewRule', 'createRule', 'updateRule', 'deleteRule']; const LIVE = ['live_links', 'live_pages', 'live_files'];
const project = (srv, id, members, more = {}) => srv.save(members[0].token, [{ t: 'project', key: id, data: { id, name: id, memberUids: members.map((m) => m.id), memberEmails: members.map((m) => m.email), createdBy: members[0].id, ...more }, mode: 'deep' }]);

// A visitor: no sign-in, the key in the header
async function visit(srv, key, { file = '', have, open } = {}) {
  const r = await fetch(`${srv.url}/api/pm/live${file && `/file/${file}`}`, { headers: { ...(key !== undefined ? { 'X-Live-Key': key } : {}), ...(have ? { 'X-Live-Have': have } : {}), ...(open ? { 'X-Live-Open': '1' } : {}) } });
  const bytes = Buffer.from(await r.arrayBuffer()); let json = null; try { json = JSON.parse(bytes); } catch { /* a file */ }
  assert.equal(r.headers.get('cache-control'), 'no-store', `${r.status}`); assert.equal(r.headers.get('x-robots-tag'), 'noindex');
  return { status: r.status, json, bytes, tag: r.headers.get('x-live-tag'), at: Number(r.headers.get('x-live-at')), type: r.headers.get('content-type') };
}
const NO_PAGE = { status: 404, code: 'no_page' };
const link = (srv, user, pid, what) => srv.call(`/api/pm/live-link/${pid}`, what ? { method: 'POST', token: user?.token, body: { do: what } } : { token: user?.token });

describe('the live page on a real PocketBase', { skip: missing || false }, () => {
  let srv; let A; let B; let C; let dir; let source; const keys = [];
  const on = async (pid, user = A) => { const r = await link(srv, user, pid, 'on'); assert.equal(r.status, 200, r.text); keys.push(r.json.key); return r.json.key; };
  // a page as the job writes it, by hand
  const recOf = async (pid) => (await srv.all('projects', `key = "${pid}"`))[0].id;
  const put = async (pid, more = {}) => { const r = await srv.su('/api/collections/live_pages/records', { method: 'POST', body: { project: await recOf(pid), extract: { v: 1, name: { ru: pid } }, names: [], tag: 'aaaabbbbccccdddd', v: 1, checkedAt: 1700000000123, ...more } }); assert.equal(r.status, 200, r.text); return r.json.id; };
  const pack = async (pid, name, bytes) => { const f = new FormData(); f.set('project', await recOf(pid)); f.set('name', name); f.set('file', new Blob([bytes]), 'pack.bin'); const r = await fetch(`${srv.url}/api/collections/live_files/records`, { method: 'POST', body: f, headers: { Authorization: srv.superToken } }); assert.equal(r.status, 200, await r.text()); };
  const photo = async (pid, user, key, full, small) => { const f = new FormData(); f.set('key', key); f.set('pid', pid); f.set('full', new Blob([full], { type: 'image/jpeg' }), 'a.jpg'); f.set('small', new Blob([small], { type: 'image/jpeg' }), 'b.jpg'); assert.equal((await fetch(`${srv.url}/api/pm/file`, { method: 'POST', body: f, headers: { Authorization: user.token } })).status, 200); };

  before(async () => {
    dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pm-live-')), 'data');
    srv = await startServer({ dataDir: dir }); [A, B, C] = srv.users; source = createPocketBaseSource({ url: srv.url, token: srv.superToken });
    await srv.su('/api/pm/save', { method: 'POST', body: { schema: 1, ops: ['a', 'b', 'c'].map((x) => ({ t: 'allowed', email: `${x}@pm.test` })) } });
    for (const [id, m] of [['site', [A, B]], ['files', [A]], ['foreign', [C]], ['race', [A, B]], ['gone', [A]], ['real', [A]], ['quiet', [A]]]) assert.equal((await project(srv, id, m)).status, 200);
  });
  after(async () => { await srv?.stop(); if (dir) fs.rmSync(path.dirname(dir), { recursive: true, force: true }); });

  test('the link of a member: off at first, on, off and on again with the same key, a new one; the other member sees the same', async () => {
    assert.deepEqual((await link(srv, A, 'site')).json, { on: false }); for (const what of ['off', 'new']) assert.deepEqual((await link(srv, A, 'site', what)).json, { on: false }, what); assert.equal((await srv.all('live_links')).length, 0);
    const t = Date.now(); const first = (await link(srv, A, 'site', 'on')).json; keys.push(first.key);
    assert.match(first.key, /^[A-Za-z0-9]{22}$/); assert.ok(first.onAt >= t - 1000 && first.onAt <= Date.now() + 1000); assert.deepEqual({ ...first, key: '', onAt: 0 }, { on: true, key: '', onAt: 0, opened: 0, checkedAt: 0, drawings: [] });
    assert.deepEqual((await link(srv, B, 'site')).json, first); assert.deepEqual((await link(srv, B, 'site', 'on')).json, first, 'on again changes nothing');
    const off = (await link(srv, B, 'site', 'off')).json; assert.deepEqual([off.on, off.key], [false, first.key]); assert.deepEqual((await visit(srv, first.key)).json, NO_PAGE);
    const fresh = (await link(srv, A, 'site', 'new')).json; keys.push(fresh.key); assert.equal(fresh.on, false, 'a page that is off stays off'); assert.notEqual(fresh.key, first.key);
    const again = (await link(srv, A, 'site', 'on')).json; assert.deepEqual([again.on, again.key], [true, fresh.key]); assert.equal((await srv.all('live_links'))[0].by, A.id);
  });

  test('not a member, no such project, not signed in, another word', async () => {
    for (const [u, pid, what] of [[C, 'site'], [C, 'site', 'on'], [C, 'site', 'new'], [A, 'nothing'], [A, 'nothing', 'on']]) { const r = await link(srv, u, pid, what); assert.deepEqual([r.status, r.json], [404, { status: 404, code: 'no_project' }]); }
    for (const what of [undefined, 'on']) assert.equal((await link(srv, null, 'site', what)).status, 401);
    for (const body of [{ do: 'delete' }, {}, { do: { on: 1 } }]) assert.equal((await srv.call('/api/pm/live-link/site', { method: 'POST', token: A.token, body })).status, 422, JSON.stringify(body));
    assert.equal((await srv.su('/api/pm/live-link/site')).status, 403, 'a superuser is not a member');
  });

  test('two people switch on at once: one key', async () => {
    const got = await Promise.all([A, B, A, B, A, B].map((u) => link(srv, u, 'race', 'on'))); assert.deepEqual(got.map((r) => r.status), Array(6).fill(200)); assert.equal(new Set(got.map((r) => r.json.key)).size, 1); keys.push(got[0].json.key);
  });

  test('a visitor: no page for no key, a wrong, an old, a switched-off one; not ready before the job; then the extract, and nothing new for who has it', async () => {
    const key = await on('site'); for (const k of [undefined, '', 'short', 'A'.repeat(22), `${key}x`, key.slice(1), `' OR 1=1 --${key}`.slice(0, 22), key.toLowerCase() === key ? key.toUpperCase() : key.toLowerCase()]) { const r = await visit(srv, k); assert.deepEqual([r.status, r.json], [404, NO_PAGE], String(k)); }
    let r = await visit(srv, key); assert.deepEqual([r.status, r.json], [503, { status: 503, code: 'not_ready' }]);
    await put('site', { extract: { v: 1, name: { ru: 'Склад', he: 'מחסן' }, text: '<b>&"\u2028' } });
    r = await visit(srv, key); assert.deepEqual([r.status, r.json], [200, { v: 1, name: { ru: 'Склад', he: 'מחסן' }, text: '<b>&"\u2028' }]); assert.deepEqual([r.tag, r.at], ['aaaabbbbccccdddd', 1700000000123]); assert.match(r.type, /^application\/json/);
    r = await visit(srv, key, { have: 'aaaabbbbccccdddd' }); assert.deepEqual([r.status, r.bytes.length, r.tag, r.at], [204, 0, 'aaaabbbbccccdddd', 1700000000123]); assert.equal((await visit(srv, key, { have: 'other' })).status, 200);
    const fresh = (await link(srv, B, 'site', 'new')).json.key; keys.push(fresh); assert.deepEqual((await visit(srv, key)).json, NO_PAGE, 'the old key is dead at once'); assert.equal((await visit(srv, fresh)).status, 200);
    await link(srv, A, 'site', 'off'); assert.deepEqual((await visit(srv, fresh)).json, NO_PAGE); assert.deepEqual((await visit(srv, fresh, { file: 'anything' })).json, NO_PAGE); await link(srv, A, 'site', 'on');
  });

  test('«последний раз открывали»: only a page that has just been opened says so, at most once a minute; a new link was opened by nobody; the project is not touched', async () => {
    const key = (await link(srv, A, 'site')).json.key; const opened = async () => (await link(srv, A, 'site')).json.opened; const was = JSON.stringify(await srv.all('projects'));
    await visit(srv, key); assert.equal(await opened(), 0);
    const t = Date.now(); await visit(srv, key, { open: true }); const at = await opened(); assert.ok(at >= t - 1000 && at <= Date.now() + 1000); await visit(srv, key, { open: true }); assert.equal(await opened(), at);
    const [row] = await srv.all('live_links', `project = "${await recOf('site')}"`);   // not by the key: this very request would put it into the log await srv.su(`/api/collections/live_links/records/${row.id}`, { method: 'PATCH', body: { opened: at - 61000 } }); await visit(srv, key, { open: true }); assert.ok(await opened() > at - 61000);
    assert.equal(JSON.stringify(await srv.all('projects')), was); keys.push((await link(srv, A, 'site', 'new')).json.key); assert.equal(await opened(), 0);
  });

  test('a file: only what the extract of this very page names, a pack and both pictures of a photo; a name whose file has not come yet is not there', async () => {
    const key = await on('files'); const [PACK, FULL, SMALL] = [Buffer.concat([Buffer.from('PMT1'), Buffer.alloc(300000, 5)]), jpeg(200000, 1), jpeg(9000, 2)];
    await pack('files', 'dw_0000000001', PACK); await pack('files', 'dw_notnamed01', PACK); await photo('files', A, 'ph_shown_0000001', FULL, SMALL); await photo('files', A, 'ph_hidden_000001', FULL, SMALL); await photo('foreign', C, 'ph_foreign_00001', FULL, SMALL);
    assert.deepEqual((await visit(srv, key, { file: 'dw_0000000001' })).json, { status: 404, code: 'no_file' }, 'before the page is made');
    await put('files', { names: ['dw_0000000001', 'ph_shown_0000001', 'ph_foreign_00001', 'ph_onitsway_0001'] });
    let r = await visit(srv, key, { file: 'dw_0000000001' }); assert.equal(r.status, 200); assert.ok(r.bytes.equals(PACK));
    r = await visit(srv, key, { file: 'ph_shown_0000001' }); assert.ok(r.bytes.equals(FULL)); assert.equal(r.type, 'image/jpeg'); r = await visit(srv, key, { file: 'ph_shown_0000001?small=1' }); assert.ok(r.bytes.equals(SMALL));
    for (const file of ['dw_notnamed01', 'ph_hidden_000001', 'ph_foreign_00001', 'ph_onitsway_0001', 'nothing', '..%2F..%2Fdata.db']) { r = await visit(srv, key, { file }); assert.deepEqual([r.status, r.json], [404, { status: 404, code: 'no_file' }], file); }
    const other = await on('foreign', C); await put('foreign'); assert.equal((await visit(srv, other, { file: 'dw_0000000001' })).status, 404, 'the key of another project'); assert.deepEqual((await visit(srv, undefined, { file: 'dw_0000000001' })).json, NO_PAGE);
  });

  test('the record API is closed for users and guests, also the files under PocketBase’s own address (rule 14)', async () => {
    const [row] = await srv.all('live_files', 'name = "dw_0000000001"');
    for (const c of LIVE) {
      const col = (await srv.su(`/api/collections/${c}`)).json; RULES.forEach((r) => assert.equal(col[r], null, `${c}.${r}`)); const [rec] = await srv.all(c);
      for (const token of [A.token, undefined]) {
        for (const [p, method] of [['', 'GET'], ['', 'POST'], [`/${rec.id}`, 'GET'], [`/${rec.id}`, 'PATCH'], [`/${rec.id}`, 'DELETE']]) assert.equal((await srv.call(`/api/collections/${c}/records${p}`, { method, token, ...(method === 'POST' || method === 'PATCH' ? { body: {} } : {}) })).status, 403, `${c} ${method}`);
      }
    }
    for (const token of [A.token, undefined]) assert.equal((await srv.call(`/api/files/live_files/${row.id}/${row.file}`, { token })).status, 404);
  });

  test('the job over pb-source: a page from the records, silence when nothing changed, a new one after a change; a link changed meanwhile stays', async () => {
    const plan = testPlanData(); const rec = (coll, data) => ({ t: 'rec', pid: 'real', coll, key: data.id, data, mode: 'fields' });
    const all = { points: plan.points, journal: plan.journal, problemMarks: plan.marks, cableFaults: plan.faults, configs: plan.configs, types: composedTypes(POINT_TYPES), devices: DEVICES, catalog: CATALOG, cables: CABLES };
    assert.equal((await srv.save(A.token, [{ t: 'project', key: 'real', data: { name: 'Настоящий', drawings: [{ ...plan.drawing, fileId: 'DRIVE' }], managers: { drawings: { DR_test: { on: true } } } }, mode: 'deep' }, ...Object.entries(all).flatMap(([c, list]) => list.map((x) => rec(c, x)))])).status, 200);
    for (const l of await srv.all('live_links')) await srv.su(`/api/collections/live_links/records/${l.id}`, { method: 'PATCH', body: { on: false } });
    const lines = []; const state = path.join(path.dirname(dir), 'state'); const job = async () => { lines.length = 0; return main(['live'], { env: { PB_URL: srv.url, PB_JOBS_EMAIL: SUPERUSER.email, PB_JOBS_PASSWORD: SUPERUSER.password, PM_STATE: state, PM_SECRETS: path.join(state, 'none'), GOOGLE_SERVICE_ACCOUNT: '{}' }, deps: { tablesApi: async () => ({ download: async () => { if (refused) throw new Error('HTTP 404'); return testPlanPdf(); } }) }, log: (l) => lines.push(l) }); }; let refused = true;
    assert.equal(await job(), 0); assert.deepEqual(lines, [], 'no page is on');
    const key = await on('real'); assert.deepEqual(await source.livePageProjects(), ['real']); assert.equal((await visit(srv, key)).status, 503); assert.equal(await job(), 1, 'Drive refused the drawing'); assert.match(lines[0], /«Настоящий»: точек 27/);
    const first = await visit(srv, key); assert.equal(first.status, 200); assert.equal(first.json.points.length, 27); assert.equal(first.json.drawings[0].name, 'Test drawing');
    const card = (await link(srv, A, 'real')).json; assert.deepEqual(card.drawings, [{ name: 'Test drawing', ready: false, error: 'HTTP 404' }]); assert.equal(card.checkedAt, first.at);
    assert.equal(await job(), 0); assert.deepEqual(lines, []); let r = await visit(srv, key, { have: first.tag }); assert.equal(r.status, 204); assert.ok(r.at > first.at, 'the time moves on');
    // a phone that was offline sends a write with yesterday's clock: the server's own time counts, for a record and for the project
    assert.equal((await srv.save(A.token, [{ ...rec('points', { floor: '9', updatedAt: 1 }), key: plan.points[0].id, mode: 'deep' }])).status, 200); assert.equal(await job(), 0); r = await visit(srv, key, { have: first.tag }); assert.equal(r.status, 200); assert.notEqual(r.tag, first.tag); assert.ok(r.json.points.some((p) => p.floor === '9'));
    assert.equal(await source.projectChanged('real', Date.now() - 600e3), true); assert.equal(await source.projectChanged('real', Date.now() + 600e3), false);
    await link(srv, A, 'real', 'new'); const now = (await link(srv, A, 'real')).json.key; keys.push(now); await job(); assert.equal((await link(srv, A, 'real')).json.key, now); assert.equal((await visit(srv, key)).status, 404);
    assert.deepEqual(Object.keys(await source.livePage('real')).sort(), ['checkedAt', 'fullAt', 'madeAt', 'ref', 'report', 'tag', 'v']); assert.equal(await source.livePage('nothing'), null); assert.ok(!lines.join('').includes(now));
  });

  test('the drawing of a page over pb-source: once Drive gives the file, the pack is there for a visitor, whole and with its size; not made twice; a pack nobody names is erased', async () => {
    const [page] = await srv.all('live_pages', `project = "${await recOf('real')}"`); const key = (await link(srv, A, 'real')).json.key; const lines = [];
    const job = () => main(['live'], { env: { PB_URL: srv.url, PB_JOBS_EMAIL: SUPERUSER.email, PB_JOBS_PASSWORD: SUPERUSER.password, PM_STATE: path.join(path.dirname(dir), 'state'), PM_SECRETS: path.join(dir, 'none'), GOOGLE_SERVICE_ACCOUNT: '{}' }, deps: { tablesApi: async () => ({ download: async () => testPlanPdf() }) }, log: (l) => lines.push(l) });
    const report = { ...page.report, drawings: page.report.drawings.map((d) => ({ ...d, triedAt: d.triedAt - 3600e3 })) }; await srv.su(`/api/collections/live_pages/records/${page.id}`, { method: 'PATCH', body: { report } });
    assert.equal(await job(), 0, lines.join('\n')); assert.match(lines.join('\n'), /чертёж «Test drawing» готов/); assert.deepEqual((await link(srv, A, 'real')).json.drawings, [{ name: 'Test drawing', ready: true, error: '' }]);
    const sheet = (await visit(srv, key)).json.drawings[0].pages[0]; const file = await visit(srv, key, { file: sheet.pack }); assert.equal(file.status, 200); assert.equal(file.bytes.length, sheet.size); assert.equal(file.bytes.subarray(0, 4).toString('latin1'), 'PMT1');
    const [row] = await source.livePacks('real'); assert.deepEqual([row.name, row.size], [sheet.pack, sheet.size]); lines.length = 0; assert.equal(await job(), 0); assert.deepEqual(lines, []);
    await assert.rejects(source.addLivePack('real', sheet.pack, Buffer.from('x')), /HTTP 400/, 'one file a name'); await source.addLivePack('real', 'dw_unused_0001', Buffer.from('PMT1')); await source.removeLivePack((await source.livePacks('real')).find((r) => r.name === 'dw_unused_0001').ref); await source.removeLivePack(row.ref.replace(/^./, 'z'));
    assert.deepEqual((await source.livePacks('real')).map((r) => r.name), [sheet.pack]); assert.deepEqual(await source.livePacks('nothing'), []);
  });

  test('a deleted project is a dead link at once; erased for good it takes the link, the page and the packs along; the export has nothing of them', async () => {
    const key = await on('gone'); await put('gone', { names: ['dw_gone_00001'] }); await pack('gone', 'dw_gone_00001', Buffer.from('PMT1')); assert.equal((await visit(srv, key)).status, 200);
    const { project: p, data } = await source.readProject('gone'); const common = await source.readCommon(); const text = JSON.stringify([p, data, common]); assert.ok(!text.includes(key)); assert.ok(!/live_|dw_gone/.test(text));
    await srv.save(A.token, [{ t: 'project', key: 'gone', data: { deleted: true }, mode: 'deep' }]); assert.deepEqual((await visit(srv, key)).json, NO_PAGE); assert.deepEqual((await visit(srv, key, { file: 'dw_gone_00001' })).json, NO_PAGE); assert.equal((await link(srv, A, 'gone')).status, 404);
    const before = await Promise.all(LIVE.map(async (c) => (await srv.all(c)).length)); await source.deleteProject('gone'); assert.deepEqual(await Promise.all(LIVE.map(async (c) => (await srv.all(c)).length)), before.map((n) => n - 1));
  });

  test('the key is in no log of PocketBase', async () => {
    // the log is written in batches: wait for the last request of the visitor below
    await visit(srv, keys.at(-1), { file: 'last_request_of_all' }); let text = ''; let seen = [];
    for (let i = 0; i < 50 && !text.includes('last_request_of_all'); i++) {
      await new Promise((r) => setTimeout(r, 200)); seen = [];
      for (let page = 1; ; page++) { const r = await srv.su(`/api/logs?perPage=500&page=${page}`); assert.equal(r.status, 200, r.text); seen.push(...r.json.items); if (r.json.items.length < 500) break; }
      text = JSON.stringify(seen) + (srv.child.output || '');
    }
    assert.ok(text.includes('last_request_of_all'), 'the log is complete'); assert.ok(seen.length > 20 && text.includes('/api/pm/live'), `the requests are logged (${seen.length})`);
    assert.ok(keys.length > 8); keys.forEach((k) => assert.ok(!text.includes(k), 'a key is in the log'));
  });
});

test('schema 7 on a server with data: nothing else changes, a second start changes nothing', { skip: missing || false }, async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-schema7-')); const dataDir = path.join(root, 'data'); const old = path.join(root, 'migrations');
  fs.mkdirSync(old); const from = new URL('../pb/pb_migrations/', import.meta.url);
  for (const f of fs.readdirSync(from)) if (Number(/schema_(\d+)/.exec(f)[1]) < 7) fs.copyFileSync(new URL(f, from), path.join(old, f));
  const look = async (srv) => {
    const cols = (await srv.su('/api/collections?perPage=200')).json.items.filter((c) => !LIVE.includes(c.name)).sort((a, b) => (a.name < b.name ? -1 : 1)).map((c) => ({ ...c, updated: undefined }));
    const rows = {}; for (const c of ['projects', 'records', 'history', 'allowed', 'files']) rows[c] = await srv.all(c);
    return JSON.stringify([cols, rows]);
  };
  let srv = await startServer({ dataDir, migrations: old });
  try {
    const [A] = srv.users; await srv.su('/api/pm/save', { method: 'POST', body: { schema: 1, ops: [{ t: 'allowed', email: 'a@pm.test' }] } });
    await project(srv, 'site', [A]); await srv.save(A.token, [{ t: 'rec', pid: 'site', coll: 'points', key: 'p', data: { id: 'p', label: 'C1' }, mode: 'fields' }, { t: 'history', pid: 'site', key: 'h', data: { id: 'h', at: 1 } }]);
    for (const c of LIVE) assert.equal((await srv.su(`/api/collections/${c}`)).status, 404); const was = await look(srv);
    for (let i = 0; i < 2; i++) {
      await stopPocketBase(srv); srv = await startServer({ dataDir }); assert.equal(await look(srv), was);
      for (const c of LIVE) assert.equal((await srv.su(`/api/collections/${c}`)).status, 200);
    }
    assert.equal((await link(srv, srv.users[0], 'site', 'on')).json.on, true);
  } finally { await srv.stop(); fs.rmSync(root, { recursive: true, force: true }); }
});
