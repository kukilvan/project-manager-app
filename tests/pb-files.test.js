// Checks the file store of the NAS copy against a real PocketBase (spec 13 § 7.2, ADR 0030): a photo sent, sent again and twice at once, every refusal of the two routes, who may read it,
// the record API closed (coding-standards rule 14), files erased with their project, absent from the export; the night job's way to a photo and its problem list with one; schema 5 on a server that already holds data of schema 3.
// Needs `node tools/pb-dev.mjs fetch`; skipped without the binary, and fails then in CI (PB_TESTS_REQUIRED=1).
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createPocketBaseSource } from '../scripts/pb-source.mjs';
import { missingBinary, REQUIRED, startServer } from './pb-helper.js';
import * as mupdf from 'mupdf';
import { runTables } from '../scripts/server-tables-lib.mjs';
import { runPhotoCleanup } from '../scripts/server-backup-lib.mjs';
import { testPlanData, testPlanPdf } from '../src/domain/testplan.js';
import { stopPocketBase } from '../tools/pb-dev.mjs';

const missing = missingBinary();
if (missing && REQUIRED) test('PocketBase binary is present (PB_TESTS_REQUIRED=1)', () => assert.fail(missing));

// Bytes PocketBase takes for a JPEG: its first marks, then filling
const jpeg = (size, fill = 7) => { const b = Buffer.alloc(size, fill); Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0]).copy(b); return b; };
const FULL = jpeg(300 * 1024, 1); const SMALL = jpeg(12 * 1024, 2);
let n = 0; const newKey = () => `ph_${String(++n).padStart(16, 'a')}`;

async function send(srv, user, { key, pid = 'site', full = FULL, small = SMALL, name = 'photo.jpg' }) {
  const f = new FormData(); f.set('key', key); f.set('pid', pid);
  if (full) f.set('full', new Blob([full], { type: 'image/jpeg' }), name);
  if (small) f.set('small', new Blob([small], { type: 'image/jpeg' }), name);
  const r = await fetch(`${srv.url}/api/pm/file`, { method: 'POST', body: f, headers: user ? { Authorization: user.token } : {} });
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, json, text };
}
async function get(srv, user, key, q = '') {
  const r = await fetch(`${srv.url}/api/pm/file/${key}${q}`, { headers: user ? { Authorization: user.token } : {} });
  return { status: r.status, headers: r.headers, bytes: Buffer.from(await r.arrayBuffer()) };
}
const filesOnDisk = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((d) => d.isFile() && !d.name.endsWith('.attrs')).length : 0);
// PocketBase takes a deleted record's files off the disk a moment after it answers: wait for that number of files
async function filesBecome(d, n) {
  for (let i = 0; i < 100; i++) { try { if (filesOnDisk(d) === n) break; } catch (e) { if (e.code !== 'ENOENT') throw e; } await new Promise((r) => setTimeout(r, 50)); }
  assert.equal(filesOnDisk(d), n);
}
const project = (srv, id, members) => srv.save(members[0].token, [{ t: 'project', key: id, data: { id, name: id, memberUids: members.map((m) => m.id), memberEmails: members.map((m) => m.email), createdBy: members[0].id }, mode: 'deep' }]);

describe('the file store on a real PocketBase', { skip: missing || false }, () => {
  let srv; let A; let B; let C; let dir;
  before(async () => {
    dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pm-files-')), 'data');
    srv = await startServer({ dataDir: dir }); [A, B, C] = srv.users;
    await srv.su('/api/pm/save', { method: 'POST', body: { schema: 1, ops: ['a', 'b', 'c'].map((x) => ({ t: 'allowed', email: `${x}@pm.test` })) } });
    for (const [id, m] of [['site', [A, B]], ['foreign', [C]], ['gone', [A]]]) assert.equal((await project(srv, id, m)).status, 200);
  });
  after(async () => { await srv?.stop(); if (dir) fs.rmSync(path.dirname(dir), { recursive: true, force: true }); });

  test('a photo goes in once and both members get both pictures; the answer may be kept for a year', async () => {
    const key = newKey();
    const r = await send(srv, A, { key }); assert.equal(r.status, 200, r.text); assert.deepEqual(r.json, { ok: true });
    for (const u of [A, B]) {
      const full = await get(srv, u, key); const small = await get(srv, u, key, '?small=1');
      assert.deepEqual([full.status, small.status], [200, 200]); assert.ok(full.bytes.equals(FULL)); assert.ok(small.bytes.equals(SMALL));
      assert.equal(full.headers.get('cache-control'), 'private, max-age=31536000, immutable'); assert.equal(full.headers.get('content-type'), 'image/jpeg');
    }
    const [row] = await srv.all('files', `key = "${key}"`); assert.equal(row.by, A.id);
  });

  test('the same key again, by another member too, and twice at once: one file', async () => {
    const key = newKey(); await send(srv, A, { key });
    assert.deepEqual((await send(srv, B, { key, full: jpeg(1000) })).json, { ok: true, there: true });
    assert.ok((await get(srv, A, key)).bytes.equals(FULL), 'the first one stays');
    const twice = newKey(); const rs = await Promise.all([1, 2, 3].map(() => send(srv, A, { key: twice })));
    assert.deepEqual(rs.map((r) => r.status), [200, 200, 200]); assert.equal((await srv.all('files', `key = "${twice}"`)).length, 1);
  });

  test('the night job reads a photo as the superuser and puts it with its arrow into the problem list', async () => {
    const source = createPocketBaseSource({ url: srv.url, token: srv.superToken }); const pix = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, 1600, 1200], false); pix.clear(120); const real = Buffer.from(pix.asJPEG(80));
    const key = newKey(); assert.equal((await send(srv, A, { key, pid: 'night', full: real })).status, 404); assert.equal((await project(srv, 'night', [A])).status, 200); assert.equal((await send(srv, A, { key, pid: 'night', full: real })).status, 200);
    assert.ok(Buffer.from(await source.photoFile(key)).equals(real)); assert.equal(await source.photoFile('ph_nothingnothing'), null);
    const plan = testPlanData(); const pdf = testPlanPdf(); const rec = (coll, data) => ({ t: 'rec', pid: 'night', coll, key: data.id, data, mode: 'fields' }); const at = Date.now();
    const mark = { id: 'm1', pointId: 'FA_C_01', problemId: 'x', createdAt: at, markedAt: at, solvedAt: null }; const photo = { id: 'p1', file: key, pointId: 'FA_C_01', markId: 'm1', w: 1600, h: 1200, takenAt: at, arrows: [{ ax: 0.2, ay: 0.5, bx: 0.8, by: 0.5 }] };
    const saved = await srv.save(A.token, [{ t: 'project', key: 'night', data: { drawings: [{ ...plan.drawing, fileId: 'DRAWING' }], managers: { problems: { on: true, fileId: 'LIST' } } }, mode: 'deep' }, ...plan.points.slice(0, 5).map((p) => rec('points', p)), rec('problemMarks', mark), rec('photos', photo), rec('photos', { ...photo, id: 'p2', file: 'ph_nothingnothing' })]);
    assert.equal(saved.status, 200, saved.text); const files = []; const lines = [];
    const api = { fileInfo: async (id) => ({ id }), download: async () => pdf.slice(), upload: async (id, bytes) => files.push([id, bytes]) };
    assert.equal(await runTables({ ...source, projectIds: async () => ['night'] }, api, { loadMupdf: async () => mupdf, log: (l) => lines.push(l) }), 0); assert.equal(files.length, 1, lines.join('\n')); assert.match(lines.join('\n'), /проблем 1, фото 1\)[^]*нет на сервере: 1/);
    let seen = null; const dev = new mupdf.Device({ fillImage: (im) => { if (im.getWidth() === 1000) seen = im.toPixmap().getPixels().slice((375 * 1000 + 500) * 3, (375 * 1000 + 500) * 3 + 3); } }); mupdf.Document.openDocument(files[0][1], 'application/pdf').loadPage(0).run(dev, mupdf.Matrix.identity); dev.close();
    assert.ok(seen && seen[0] > 200 && seen[1] < 60, 'the photo with its red arrow');
    // the same photo in the drawing itself: asked for by «photos» alone, the other one is missing
    assert.equal((await srv.save(A.token, [{ t: 'project', key: 'night', data: { serverTablesAt: new Date().toISOString(), drawings: [{ ...plan.drawing, fileId: 'DRAWING', numberedFileId: 'OWN' }] }, mode: 'deep' }])).status, 200);
    files.length = 0; assert.equal(await runTables({ ...source, projectIds: async () => ['night'] }, api, { loadMupdf: async () => mupdf, log: (l) => lines.push(l) }), 0); const own = files.find(([id]) => id === 'OWN');
    assert.ok(own, lines.join('\n')); assert.equal(mupdf.Document.openDocument(own[1], 'application/pdf').countPages(), 3, 'the plan, the legend, the photo'); const [saved2] = (await source.head('night')).drawings; assert.equal(saved2.numberedLost, 1); assert.ok(saved2.numberedHash);
  });

  test('refusals: not signed in, a stranger, a key of another project, no project', async () => {
    const key = newKey(); await send(srv, C, { key, pid: 'foreign' });
    const code = async (u, o) => { const r = await send(srv, u, o); return [r.status, r.json?.code]; };
    assert.equal((await send(srv, null, { key: newKey() })).status, 401);
    assert.deepEqual(await code(C, { key: newKey() }), [403, 'forbidden']);
    assert.deepEqual(await code(A, { key }), [403, 'forbidden']);
    assert.deepEqual(await code(A, { key: newKey(), pid: 'nothing' }), [404, 'no_project']);
  });

  test('refusals: a wrong key, a missing picture, a page called .jpg, too large', async () => {
    const before = (await srv.all('files')).length;
    const code = async (o) => { const r = await send(srv, A, { key: newKey(), ...o }); return [r.status, r.json?.code]; };
    assert.deepEqual(await code({ key: 'short' }), [422, 'invalid']); assert.deepEqual(await code({ key: 'ph_../../etc/passwd' }), [422, 'invalid']);
    assert.deepEqual(await code({ small: null }), [422, 'invalid']); assert.deepEqual(await code({ full: null }), [422, 'invalid']);
    assert.deepEqual(await code({ full: Buffer.from('<!doctype html><script>alert(1)</script>') }), [422, 'invalid']);
    assert.deepEqual(await code({ full: jpeg(3.5 * 1024 * 1024) }), [422, 'invalid']); assert.deepEqual(await code({ small: jpeg(300 * 1024) }), [422, 'invalid']);
    assert.equal((await send(srv, A, { key: newKey(), full: jpeg(5 * 1024 * 1024) })).status, 413);
    assert.equal((await srv.all('files')).length, before);
  });

  test('reading: a stranger and an unknown key get the same 404, a guest 401; a member removed from the project loses the photos', async () => {
    const key = newKey(); await send(srv, A, { key });
    for (const [u, k] of [[C, key], [A, 'ph_unknownunknown1']]) { const r = await get(srv, u, k); assert.equal(r.status, 404); assert.equal(JSON.parse(r.bytes).code, 'no_file'); }
    assert.equal((await get(srv, null, key)).status, 401);
    await srv.save(A.token, [{ t: 'project', key: 'site', data: {}, mode: 'deep', arrayOps: { memberUids: { remove: [B.id] } } }]);
    assert.equal((await get(srv, B, key)).status, 404); assert.equal((await send(srv, B, { key: newKey() })).status, 403);
    await srv.save(A.token, [{ t: 'project', key: 'site', data: {}, mode: 'deep', arrayOps: { memberUids: { union: [B.id] } } }]);
    assert.equal((await get(srv, B, key)).status, 200);
  });

  test('the record API is closed for users, and PocketBase’s own address gives no file (rule 14)', async () => {
    const key = newKey(); await send(srv, A, { key }); const [row] = await srv.all('files', `key = "${key}"`);
    const cols = (await srv.su('/api/collections/files')).json; for (const r of ['listRule', 'viewRule', 'createRule', 'updateRule', 'deleteRule']) assert.equal(cols[r], null, r);
    for (const token of [A.token, undefined]) {
      assert.equal((await srv.call('/api/collections/files/records', { token })).status, 403);
      for (const method of ['GET', 'PATCH', 'DELETE']) assert.equal((await srv.call(`/api/collections/files/records/${row.id}`, { method, token, ...(method === 'PATCH' ? { body: {} } : {}) })).status, 403, method);
      assert.equal((await srv.call('/api/collections/files/records', { method: 'POST', token, body: { key: newKey() } })).status, 403);
      assert.equal((await srv.call(`/api/files/files/${row.id}/${row.full}`, { token })).status, 404);
    }
  });

  test('the job erases from the disk a photo deleted over 30 days ago and a file without a record after 60; a returnable and a shared one stay', async () => {
    const source = createPocketBaseSource({ url: srv.url, token: srv.superToken }); const storage = path.join(dir, 'storage'); const DAY = 86400000; const now = Date.now();
    assert.equal((await project(srv, 'clean', [A])).status, 200);
    const [old, young, shared, lonely] = [newKey(), newKey(), newKey(), newKey()];
    for (const key of [old, young, shared, lonely]) assert.equal((await send(srv, A, { key, pid: 'clean' })).status, 200);
    const rec = (id, file, days) => ({ t: 'rec', pid: 'clean', coll: 'photos', key: id, data: { id, file, pointId: 'x', markId: null, ...(days ? { deleted: true, deletedAt: now - days * DAY } : {}) }, mode: 'deep' });
    assert.equal((await srv.save(A.token, [rec('o', old, 31), rec('y', young, 29), rec('s1', shared, 90), rec('s2', shared)])).status, 200);
    const only = { ...source, projectIds: async () => ['clean'] }; const start = filesOnDisk(storage); const lines = [];
    const records = async () => Object.fromEntries((await source.readProject('clean', ['photos'])).data.photos.map((p) => [p.id, !!p.gone]));

    assert.deepEqual(await runPhotoCleanup(only, { now, dry: true, log: (l) => lines.push(l) }), { files: 1, records: 1 });
    assert.equal(filesOnDisk(storage), start); assert.deepEqual(await records(), { o: false, s1: false, s2: false, y: false });
    assert.deepEqual(await runPhotoCleanup(only, { now, log: (l) => lines.push(l) }), { files: 1, records: 1 });
    await filesBecome(storage, start - 2); assert.equal((await get(srv, A, old)).status, 404); assert.deepEqual(await records(), { o: true, s1: false, s2: false, y: false });
    // the file without a record is young by the server's clock: seen from two months later it goes, with the one whose 30 days have passed by then
    assert.deepEqual(await runPhotoCleanup(only, { now: now + 61 * DAY, log: (l) => lines.push(l) }), { files: 2, records: 1 });
    assert.deepEqual([(await get(srv, A, lonely)).status, (await get(srv, A, young)).status, (await get(srv, A, shared)).status], [404, 404, 200]);
    assert.match(lines.join('\n'), /стираю файлы фото — 2/);
  });

  test('a project erased for good takes its files off the disk; the export has the records of photos, not the files', async () => {
    const storage = path.join(dir, 'storage'); const key = newKey(); const start = filesOnDisk(storage);
    await send(srv, A, { key, pid: 'gone' }); assert.equal(filesOnDisk(storage), start + 2);
    await srv.save(A.token, [{ t: 'rec', pid: 'gone', coll: 'photos', key: 'r1', data: { id: 'r1', file: key, pointId: 'x', markId: null }, mode: 'deep' }]);
    const source = createPocketBaseSource({ url: srv.url, token: srv.superToken }); const { data } = await source.readProject('gone');
    assert.deepEqual(data.photos.map((p) => p.file), [key]); assert.equal(data.files, undefined);
    await source.deleteProject('gone');
    assert.equal((await srv.all('files', `key = "${key}"`)).length, 0); assert.equal(filesOnDisk(storage), start);
  });
});

test('schema 5 on a server with data: nothing else changes, a second start changes nothing', { skip: missing || false }, async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-schema5-')); const dataDir = path.join(root, 'data'); const old = path.join(root, 'migrations');
  fs.mkdirSync(old); const from = new URL('../pb/pb_migrations/', import.meta.url);
  for (const f of fs.readdirSync(from)) if (Number(/schema_(\d+)/.exec(f)[1]) < 5) fs.copyFileSync(new URL(f, from), path.join(old, f));
  const look = async (srv) => {
    const cols = (await srv.su('/api/collections?perPage=200')).json.items.filter((c) => c.name !== 'files' && !c.name.startsWith('live_')).sort((a, b) => (a.name < b.name ? -1 : 1))
      .map((c) => ({ ...c, updated: undefined }));   // the start of the test server switches the password sign-in on anew
    const rows = {}; for (const c of ['projects', 'records', 'history', 'allowed']) rows[c] = await srv.all(c);
    return JSON.stringify([cols, rows]);
  };
  let srv = await startServer({ dataDir, migrations: old });
  try {
    const [A] = srv.users; await srv.su('/api/pm/save', { method: 'POST', body: { schema: 1, ops: [{ t: 'allowed', email: 'a@pm.test' }] } });
    await project(srv, 'site', [A]); await srv.save(A.token, [{ t: 'rec', pid: 'site', coll: 'points', key: 'p', data: { id: 'p', label: 'C1' }, mode: 'fields' }, { t: 'history', pid: 'site', key: 'h', data: { id: 'h', at: 1 } }]);
    assert.equal((await srv.su('/api/collections/files')).status, 404); const was = await look(srv);
    for (let i = 0; i < 2; i++) {
      await stopPocketBase(srv); srv = await startServer({ dataDir });
      assert.equal(await look(srv), was); assert.equal((await srv.su('/api/collections/files')).status, 200);
    }
    const key = newKey(); assert.equal((await send(srv, srv.users[0], { key })).status, 200); assert.equal((await get(srv, srv.users[0], key)).status, 200);
  } finally { await srv.stop(); fs.rmSync(root, { recursive: true, force: true }); }
});
