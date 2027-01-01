// Checks the copy of photos on Google Drive (spec 13 § 10, ticket 13.9): the months, what a night writes into a project and what the screen says of it (src/domain/photocopy.js); the resumable
// upload over a real HTTP server that cuts it (scripts/drive-resumable.mjs); the night step with a fake Drive (scripts/photo-copy.mjs); the archive read by `unzip`; the files the app makes.
// The last part runs the job `backup` and `pb-restore.mjs --photos` against a real PocketBase (skipped without the binary, fails then in CI).
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as mupdf from 'mupdf';
import { monthOf, monthsToMake, archiveName, copyState, copySummary, filesMade, needFiles, copyLine } from '../src/domain/photocopy.js';
import { photoArchives } from '../src/app/drivefolders.js';
import { zipFile, unzip } from '../scripts/zip-lib.mjs';
import { uploadResumable } from '../scripts/drive-resumable.mjs';
import { runPhotoCopy, openPhotoDrive, fingerprint } from '../scripts/photo-copy.mjs';
import { runServerBackup } from '../scripts/server-backup-lib.mjs';
import { runRestore, main as restoreMain } from '../scripts/pb-restore.mjs';
import { createPocketBaseSource } from '../scripts/pb-source.mjs';
import { missingBinary, REQUIRED, startServer } from './pb-helper.js';
import { SUPERUSER } from '../tools/pb-dev.mjs';

const DAY = 864e5; const NOW = Date.parse('2027-02-10T01:31:00Z');
const temp = (name) => fs.mkdtempSync(path.join(os.tmpdir(), `${name}-`));
const remove = (dir) => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
const at = (s) => Date.parse(s);

// ---------- rules ----------
test('months: from December 2026 to eleven months ahead, by the server clock; an older one the server asks for', () => {
  const list = monthsToMake(at('2027-01-01T05:00:00Z'));
  assert.deepEqual([list[0], list[1], list.at(-1), list.length], ['2026-12', '2027-01', '2027-12', 13]);
  assert.equal(monthsToMake(NOW, ['2026-10'])[0], '2026-10');
  assert.equal(monthOf(at('2027-01-01T01:30:00+02:00')), '2026-12'); assert.equal(archiveName('2027-01'), 'Фото 2027-01.zip');
});

const F = (key, created) => ({ key, created: at(created) });
const jan = F('j', '2027-01-05T10:00:00Z'); const feb = F('f', '2027-02-09T10:00:00Z'); const feb0 = F('f0', '2027-02-01T10:00:00Z');
const has = (...k) => ({ ok: true, has: new Set(k) });

test('what a night writes: all copied, no file for a month, a failed upload, a photo that was not read', () => {
  const was = { at: '2027-02-09T01:31:00.000Z' }; const run = new Date(NOW).toISOString();
  const s = (results, before = was) => copyState(before, [jan, feb0, feb], new Map(Object.entries(results)), NOW);
  assert.deepEqual(s({ '2027-01': has('j'), '2027-02': has('f', 'f0') }), { at: run, run, files: 3, missing: 0, months: [], error: '' });
  assert.deepEqual(s({ '2027-01': has('j'), '2027-02': { noFile: true } }), { at: was.at, run, files: 1, missing: 2, months: ['2027-02'], error: '' }, 'without a file nothing of the month is there');
  assert.deepEqual(s({ '2027-01': has('j'), '2027-02': { ok: false, error: 'http 503' } }), { at: was.at, run, files: 2, missing: 1, months: [], error: 'http 503' }, 'the old archive still holds the older photo');
  assert.deepEqual(s({ '2027-01': has('j'), '2027-02': { ok: false, error: 'network' } }, null), { at: null, run, files: 1, missing: 2, months: [], error: 'network' });
  assert.deepEqual(s({ '2027-01': has('j'), '2027-02': has('f0') }), { at: was.at, run, files: 2, missing: 1, months: [], error: 'files' });
});

test('the numbers for «Проверка копий»: the oldest copy of the projects with photos; one without a copy leaves the age of its first photo', () => {
  const a = { files: [jan, feb], copy: { at: '2027-02-09T01:31:00.000Z', files: 2 } }; const b = { files: [feb0], copy: { at: '2027-02-08T01:31:00.000Z', files: 1 } };
  assert.deepEqual(copySummary([a, b, { files: [], copy: undefined }]), { files: 3, copied: 3, at: '2027-02-08T01:31:00.000Z', since: null });
  assert.deepEqual(copySummary([a, { files: [feb, feb0] }]), { files: 4, copied: 2, at: null, since: '2027-02-01T10:00:00.000Z' });
  assert.deepEqual(copySummary([]), { files: 0, copied: 0, at: null, since: null });
});

test('the app’s files: made once for all projects, a new month added, lost ones made again, another server starts anew', () => {
  const made = { until: '2028-01', server: 's@x', at: '2027-02-01T00:00:00.000Z' }; const ps = [{ id: 'a' }, { id: 'b', photoFiles: made }, { id: 'c', photoFiles: { ...made, until: '2027-12' } }];
  assert.equal(filesMade(ps, 's@x'), made); assert.equal(filesMade(ps, 'other@x'), null); assert.equal(filesMade([{}], undefined), null);
  assert.deepEqual(needFiles(made, ps, NOW), []);
  assert.equal(needFiles(made, ps, NOW + 25 * DAY).at(-1), '2028-02');
  assert.equal(needFiles(null, ps, NOW).length, 14);
  const lost = (run) => [{ photoCopy: { run, months: ['2027-01'] } }];
  assert.equal(needFiles(made, lost('2027-01-31T01:30:00.000Z'), NOW).length, 0, 'the files were made after that night'); assert.equal(needFiles(made, lost('2027-02-09T01:30:00.000Z'), NOW).length, 14);
});

test('the line on the screen', () => {
  const made = { until: '2028-01', server: 's', at: '2027-02-09T12:00:00.000Z' }; const line = (photoCopy, m = made) => copyLine({ photoCopy }, m, NOW);
  const good = { at: '2027-02-10T01:31:00.000Z', run: '2027-02-10T01:31:00.000Z', files: 214, missing: 0, months: [], error: '' };
  assert.deepEqual(line(good), { ok: true, parts: ['Копия на Диске: 10.02, все 214'] });
  assert.equal(line({ ...good, files: 0 }), null);
  assert.deepEqual(line(undefined, null), { ok: false, parts: ['⚠ Копии на Диске нет: не заведены файлы'] });
  assert.equal(line(undefined).ok, true); assert.match(line(undefined).parts[0], /ночью$/);
  assert.deepEqual(line({ ...good, at: '2027-02-08T01:31:00.000Z', error: 'http 403', missing: 1 }).parts, ['⚠ Копия на Диске не обновилась: Google ответил ошибкой 403', 'Последняя полная копия: 08.02']);
  assert.deepEqual(line({ ...good, at: null, error: 'network' }).parts, ['⚠ Копия на Диске не обновилась: нет связи с Google']);
  assert.deepEqual(line({ ...good, at: null, files: 0, missing: 3, months: ['2027-02'] }).parts, ['⚠ Копии на Диске нет: не заведены файлы']);
  assert.deepEqual(line({ ...good, at: null, missing: 3, months: ['2027-02'] }).parts, ['⚠ Не все фото в копии на Диске: не заведены файлы (2027-02)']);
  assert.equal(line({ ...good, run: '2027-02-09T01:31:00.000Z', at: null, files: 0, missing: 3, months: ['2027-02'] }).ok, true, 'made after that night');
  assert.deepEqual(line({ ...good, run: '2027-02-06T01:31:00.000Z' }), { ok: false, parts: ['⚠ Копия на Диске не обновлялась с 06.02'] });
});

// ---------- the archive ----------
test('the archive written photo by photo opens with `unzip` and with our reader; the same photos give the same bytes', (t) => {
  const dir = temp('pc-zip'); const file = path.join(dir, 'Фото 2027-01.zip');
  try {
    const photos = { 'p1/ph_aaaaaaaaaaaaaaaa.jpg': Buffer.alloc(70000, 3), 'p1/ph_bbbbbbbbbbbbbbbb.jpg': Buffer.from('b'), 'p2/ph_cccccccccccccccc.jpg': Buffer.alloc(0) };
    const write = () => { const z = zipFile(file); Object.entries(photos).forEach(([n, b]) => z.add(n, b)); return z.finish(); };
    assert.equal(write(), fs.statSync(file).size); const first = fs.readFileSync(file); write(); assert.ok(first.equals(fs.readFileSync(file)));
    assert.deepEqual(unzip(first), photos);
    const z = zipFile(path.join(dir, 'bad.zip')); assert.throws(() => z.add('../x.jpg', Buffer.from('x')), /bad entry name/); z.close(); z.close();
    const r = spawnSync('unzip', ['-tq', file], { encoding: 'utf8' });
    if (r.error) { t.diagnostic('no unzip program here'); return; }
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(spawnSync('unzip', ['-q', file, '-d', path.join(dir, 'out')]).status, 0); assert.ok(fs.readFileSync(path.join(dir, 'out', 'p1', 'ph_aaaaaaaaaaaaaaaa.jpg')).equals(photos['p1/ph_aaaaaaaaaaaaaaaa.jpg']));
  } finally { remove(dir); }
});

// ---------- a fake Drive over HTTP ----------
// Speaks the Drive API as its guide says. files: id → { id, name, description, data }; `trouble` is asked before every part: 'cut' takes half of the part and breaks the connection,
// a number answers with it (nothing taken), 'lost' takes the part and breaks the answer. Fetch of the code under test is led here by `fetch`.
async function fakeDrive(files = []) {
  const d = { files: new Map(files.map((f) => [f.id, { description: '', data: Buffer.alloc(0), ...f }])), log: [], trouble: () => null, sessions: new Map(), searchStatus: 200 };
  const srv = http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c); const body = Buffer.concat(chunks); const u = new URL(req.url, 'http://x');
    const send = (status, json, headers = {}) => { res.writeHead(status, { 'Content-Type': 'application/json', ...headers }); res.end(json === undefined ? '' : JSON.stringify(json)); };
    if (req.headers.authorization !== 'Bearer token') return send(401, { error: 'auth' });
    if (req.method === 'GET') {
      d.log.push('search'); if (d.searchStatus !== 200) return send(d.searchStatus, { error: 'no' });
      const names = [...u.searchParams.get('q').matchAll(/name = '([^']+)'/g)].map((m) => m[1]);
      return send(200, { files: [...d.files.values()].filter((f) => names.includes(f.name)).map(({ data, ...f }) => ({ ...f, size: String(data.length) })) });
    }
    const id = u.pathname.split('/').pop(); const file = d.files.get(id);
    if (req.method === 'PATCH' && u.pathname.startsWith('/upload/')) {
      d.log.push('open'); if (file.status) return send(file.status, { error: 'refused' });
      const key = `s${d.sessions.size + 1}`; d.sessions.set(key, { id, total: Number(req.headers['x-upload-content-length']), got: Buffer.alloc(0) });
      return send(200, undefined, { Location: `https://www.googleapis.com/session/${key}` });
    }
    if (req.method === 'PATCH') { d.log.push('describe'); if (file.noDescribe) return send(403, {}); Object.assign(file, JSON.parse(body)); return send(200, { id }); }
    const s = d.sessions.get(id); const range = req.headers['content-range'];
    const state = () => {
      if (s.got.length === s.total) { d.files.get(s.id).data = s.got; return send(200, { id: s.id, size: String(s.got.length) }); }
      return send(308, undefined, s.got.length ? { Range: `bytes=0-${s.got.length - 1}` } : {});
    };
    if (range.startsWith('bytes */')) { d.log.push('ask'); return s.over ? send(404, {}) : state(); }
    d.log.push(range); const [, from] = /bytes (\d+)-/.exec(range); assert.equal(Number(from), s.got.length, 'a part must begin where Drive stopped');
    const what = d.trouble(range, s);
    if (what === 404) s.over = true;
    if (typeof what === 'number') return send(what, { error: 'trouble' });
    s.got = Buffer.concat([s.got, what === 'cut' ? body.subarray(0, body.length / 2) : body]);
    if (what) return req.socket.destroy();
    return state();
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
  d.fetch = (url, o) => fetch(String(url).replace('https://www.googleapis.com', base), o);
  d.close = () => new Promise((r) => { srv.closeAllConnections(); srv.close(r); });
  return d;
}
const waits = [0, 0, 0]; const token = async () => 'token';
const once = (...list) => () => list.shift() ?? null;

test('the resumable upload: parts one after another, going on after a cut, a lost answer and a 503, anew after the session is over', async () => {
  const d = await fakeDrive([{ id: 'A', name: 'x' }, { id: 'N', name: 'n', status: 403 }]); const dir = temp('pc-up'); const file = path.join(dir, 'a.zip'); const data = Buffer.from(Array.from({ length: 1000 }, (_x, i) => i % 251)); fs.writeFileSync(file, data);
  const up = (o = {}) => { d.log.length = 0; d.files.get('A').data = Buffer.alloc(0); return uploadResumable({ token, id: 'A', path: file, part: 400, fetch: d.fetch, waits, ...o }); };
  const arrived = () => d.files.get('A').data.equals(data);
  try {
    assert.equal(await up(), 1000); assert.ok(arrived()); assert.deepEqual(d.log, ['open', 'bytes 0-399/1000', 'bytes 400-799/1000', 'bytes 800-999/1000']);
    d.trouble = once(null, 'cut'); await up(); assert.ok(arrived()); assert.deepEqual(d.log, ['open', 'bytes 0-399/1000', 'bytes 400-799/1000', 'ask', 'bytes 600-999/1000']);
    d.trouble = once(null, null, 'lost'); await up(); assert.ok(arrived()); assert.equal(d.log.at(-1), 'ask', 'all had arrived: the question is answered with the file');
    d.trouble = once(503); await up(); assert.ok(arrived()); assert.deepEqual(d.log.slice(0, 4), ['open', 'bytes 0-399/1000', 'ask', 'bytes 0-399/1000']);
    d.trouble = once(null, 404); await up(); assert.ok(arrived()); assert.deepEqual(d.log.filter((l) => l === 'open').length, 2);
    const notes = []; d.trouble = () => 500; await assert.rejects(up({ onNote: (t) => notes.push(t) }), (e) => e.code === 'http 500' && /загрузка: HTTP 500/.test(e.message)); assert.equal(notes.length, 3); assert.equal(arrived(), false);
    d.trouble = () => 410; await assert.rejects(up(), (e) => e.code === 'http 410'); assert.equal(d.log.filter((l) => l === 'open').length, 3);
    await assert.rejects(up({ id: 'N' }), (e) => e.code === 'http 403' && /начало загрузки/.test(e.message));
    await assert.rejects(up({ fetch: async () => { throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } }); } }), (e) => e.code === 'network' && /ENOTFOUND/.test(e.message));
  } finally { await d.close(); remove(dir); }
});

// ---------- the night ----------
// A source with a file store: projects { id: { head, files: { key: [created, bytes | null] } } }
function fakeSource(projects) {
  const read = [];
  return { read, projects,
    projectIds: async () => Object.keys(projects), head: async (id) => projects[id].head,
    photoFiles: async (id) => Object.entries(projects[id].files).map(([key, [created]]) => ({ ref: key, key, created: at(created) })),
    photoFile: async (key) => { read.push(key); return Object.values(projects).find((p) => p.files[key]).files[key][1]; },
    setProject: async (id, fields) => Object.assign(projects[id].head, fields) };
}
const pic = (c) => Buffer.from(c.repeat(50));
const world = () => fakeSource({
  a: { head: { name: 'A' }, files: { ph_jan1: ['2027-01-05T10:00:00Z', pic('1')], ph_feb1: ['2027-02-05T10:00:00Z', pic('2')] } },
  b: { head: { name: 'B' }, files: { ph_jan2: ['2027-01-31T23:59:59Z', pic('3')] } },
  none: { head: { name: 'No photos' }, files: {} }, gone: { head: { name: 'Gone', deleted: true }, files: {} },
});
const MONTHS = () => [{ id: 'J', name: 'Фото 2027-01.zip' }, { id: 'B', name: 'Фото 2027-02.zip' }];

test('the night: a month — an archive; an unchanged month is not sent; a changed one is; the projects know', async () => {
  const d = await fakeDrive(MONTHS()); const root = temp('pc-night'); const dir = path.join(root, 'photo-copy'); const src = world(); const lines = [];
  const night = (now = NOW, o = {}) => { d.log.length = 0; src.read.length = 0; lines.length = 0; return runPhotoCopy(src, { dir, now: new Date(now), log: (l) => lines.push(l), openDrive: async () => openPhotoDrive({ token, fetch: d.fetch, waits, part: 100, ...o }) }); };
  const content = (id) => Object.keys(unzip(d.files.get(id).data));
  try {
    fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'left.zip'), 'x');
    assert.deepEqual(await night(), { months: 2, sent: 2, photos: 3 });
    assert.deepEqual([content('J'), content('B')], [['a/ph_jan1.jpg', 'b/ph_jan2.jpg'], ['a/ph_feb1.jpg']]); assert.ok(unzip(d.files.get('J').data)['b/ph_jan2.jpg'].equals(pic('3')));
    assert.match(d.files.get('J').description, /^Фото за 2027-01: 2\. Копия 2027-02-10 01:31 UTC\./); assert.equal(fs.existsSync(dir), false, 'nothing is left on the NAS');
    const run = new Date(NOW).toISOString(); assert.deepEqual(src.projects.a.head.photoCopy, { at: run, run, files: 2, missing: 0, months: [], error: '' }); assert.equal(src.projects.b.head.photoCopy.files, 1);
    assert.equal('photoCopy' in src.projects.none.head, false); assert.equal('photoCopy' in src.projects.gone.head, false);

    assert.equal((await night(NOW + DAY)).sent, 0); assert.deepEqual([d.log, src.read], [['search'], []]); assert.equal(src.projects.a.head.photoCopy.at, new Date(NOW + DAY).toISOString());

    src.projects.b.files.ph_feb2 = ['2027-02-11T10:00:00Z', pic('4')]; assert.equal((await night(NOW + 2 * DAY)).sent, 1); assert.deepEqual(content('B'), ['a/ph_feb1.jpg', 'b/ph_feb2.jpg']); assert.deepEqual(src.read, ['ph_feb1', 'ph_feb2']);

    d.files.get('J').data = Buffer.alloc(0); assert.equal((await night(NOW + 3 * DAY)).sent, 1, 'a file emptied by somebody is filled again'); assert.equal(content('J').length, 2);
    d.files.get('B').noDescribe = true; src.projects.a.files.ph_feb3 = ['2027-02-12T10:00:00Z', pic('5')]; await night(NOW + 4 * DAY); assert.match(d.files.get('B').description, /байт: \d+/); assert.equal((await night(NOW + 4 * DAY)).sent, 1, 'without its description the archive goes again');

    // all photos of January lost on the server: its archive is the only copy and stays
    const january = d.files.get('J').data; delete src.projects.a.files.ph_jan1; delete src.projects.b.files.ph_jan2; await night(NOW + 5 * DAY); assert.ok(d.files.get('J').data.equals(january));
  } finally { await d.close(); remove(root); }
});

test('the night with trouble: a month without a file, a photo without its picture, a refused upload, no Google', async () => {
  const d = await fakeDrive(MONTHS().slice(1)); const root = temp('pc-bad'); const src = world(); const lines = []; const copy = (id) => src.projects[id].head.photoCopy;
  const night = (openDrive = async () => openPhotoDrive({ token, fetch: d.fetch, waits }), now = NOW) => runPhotoCopy(src, { dir: path.join(root, 'x'), now: new Date(now), log: (l) => lines.push(l), openDrive });
  try {
    assert.equal((await night()).sent, 1, 'a missing file is a warning, not a failure'); assert.match(lines.join('\n'), /::warning::Фото за 2027-01 \(2\): на Диске нет файла «Фото 2027-01\.zip»/);
    assert.deepEqual([copy('a').files, copy('a').missing, copy('a').months, copy('b').months, copy('a').at], [1, 1, ['2027-01'], ['2027-01'], null]);

    d.files.set('J', { id: 'J', name: 'Фото 2027-01.zip', description: '', data: Buffer.alloc(0) }); src.projects.a.files.ph_jan1[1] = null;
    assert.equal((await night()).sent, 1); assert.deepEqual(Object.keys(unzip(d.files.get('J').data)), ['b/ph_jan2.jpg']); assert.deepEqual([copy('a').error, copy('a').missing, copy('b').error, copy('b').missing], ['files', 1, '', 0]);
    assert.equal((await night()).sent, 0, 'the same archive without that photo is not sent every night');

    src.projects.a.files.ph_jan1[1] = pic('1'); d.files.get('J').status = 403; src.projects.a.files.ph_feb9 = ['2027-02-09T10:00:00Z', pic('9')];
    await assert.rejects(night(), /^Error: 2027-01: начало загрузки: HTTP 403/); assert.equal(Object.keys(unzip(d.files.get('B').data)).length, 2, 'the other month went'); assert.equal(copy('a').error, 'http 403'); assert.equal(copy('b').missing, 0, 'its photo was in the last whole copy');

    d.searchStatus = 500; await assert.rejects(night(), /поиск файлов: HTTP 500/); assert.equal(copy('a').error, 'http 500');
    await assert.rejects(night(async () => { throw new Error('Нет сервисного аккаунта Google'); }), /Нет сервисного аккаунта/); assert.equal(copy('a').error, 'other');
    assert.equal(fingerprint([{ pid: 'a', key: '1' }, { pid: 'b', key: '2' }]), fingerprint([{ pid: 'b', key: '2' }, { pid: 'a', key: '1' }]));
  } finally { await d.close(); remove(root); }
});

// ---------- the app ----------
test('the app’s files: one folder, one file per month, each shared with the server; a second press makes none', async () => {
  const files = new Map(); let n = 0; const shared = [];
  const req = async (method, url, body) => {
    if (method === 'POST') { const id = `F${++n}`; files.set(id, { id, ...body }); return { id }; }
    const q = new URL(url).searchParams.get('q'); const parent = /'([^']+)' in parents/.exec(q)?.[1]; const props = [...q.matchAll(/key='(\w+)' and value='([^']*)'/g)];
    return { files: [...files.values()].filter((f) => (parent ? f.parents?.includes(parent) : props.every(([, k, v]) => f.appProperties?.[k] === v))) };
  };
  const names = ['2026-12', '2027-01'].map(archiveName); const share = async (id) => shared.push(files.get(id).name);
  assert.equal(await photoArchives(req, names, share), 2); assert.equal(await photoArchives(req, [...names, 'Фото 2027-02.zip'], share), 1);
  const folder = [...files.values()].find((f) => f.name === 'Копия фото'); assert.equal(files.get(folder.parents[0]).name, 'Менеджер проектов');
  assert.deepEqual([...files.values()].filter((f) => f.parents?.includes(folder.id)).map((f) => f.name), ['Фото 2026-12.zip', 'Фото 2027-01.zip', 'Фото 2027-02.zip']);
  assert.deepEqual(shared, [...names, ...names, 'Фото 2027-02.zip']);
});

// ---------- a real PocketBase ----------
const missing = missingBinary();
if (missing && REQUIRED) test('PocketBase binary is present (PB_TESTS_REQUIRED=1)', () => assert.fail(missing));

describe('the copy and the restore on a real PocketBase', { skip: missing || false }, () => {
  let srv; let fresh; let d; let root;
  before(async () => { srv = await startServer(); d = await fakeDrive([{ id: 'M', name: archiveName(monthOf(Date.now())) }]); root = temp('pc-live'); });
  after(async () => { await srv?.stop(); await fresh?.stop(); await d?.close(); if (root) remove(root); });

  test('photos go to the Drive, and come back under their keys into an empty server with a new small picture', async () => {
    const [A] = srv.users; const key = (c) => `ph_${c.repeat(16)}`; const pix = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, 1600, 1200], false); pix.clear(120); const full = Buffer.from(pix.asJPEG(80));
    const rec = (id, file, more = {}) => ({ t: 'rec', pid: 'p1', coll: 'photos', key: id, data: { id, file, pointId: 'x', markId: null, createdBy: A.id, ...more }, mode: 'deep' });
    await srv.su('/api/pm/save', { method: 'POST', body: { schema: 1, ops: [{ t: 'allowed', email: A.email }] } });
    assert.equal((await srv.save(A.token, [{ t: 'project', key: 'p1', mode: 'deep', data: { id: 'p1', name: 'One', memberUids: [A.id], memberEmails: [A.email], createdBy: A.id } }, rec('1', key('a')), rec('2', key('b')), rec('3', key('c'), { gone: true }), rec('4', key('e'))])).status, 200);
    for (const k of ['a', 'b', 'c', 'd']) {
      const f = new FormData(); f.set('key', key(k)); f.set('pid', 'p1'); f.set('full', new Blob([full]), 'x.jpg'); f.set('small', new Blob([full.subarray(0, 20000)]), 'x.jpg');
      assert.equal((await fetch(`${srv.url}/api/pm/file`, { method: 'POST', body: f, headers: { Authorization: A.token } })).status, 200);
    }
    const src = createPocketBaseSource({ url: srv.url, token: srv.superToken }); const copy = () => runPhotoCopy(src, { dir: path.join(root, 'tmp'), log() {}, openDrive: async () => openPhotoDrive({ token, fetch: d.fetch, waits }) });
    assert.deepEqual(await copy(), { months: 1, sent: 1, photos: 4 }); assert.equal((await copy()).sent, 0);
    const state = (await src.head('p1')).photoCopy; assert.deepEqual([state.files, state.missing, state.months, state.error], [4, 0, [], '']);
    // the export after that night tells the weekly check about the copy
    const { dir } = await runServerBackup(src, path.join(root, 'backups'), { log() {} });
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'ИТОГ.json'), 'utf8')).photos, { files: 4, copied: 4, at: state.at, since: null });

    const photos = path.join(root, 'Копия фото'); for (const [name, data] of Object.entries(unzip(d.files.get('M').data))) { const to = path.join(photos, 'Фото 2027-01', name); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, data); }
    fresh = await startServer({ users: false }); const lines = []; const opts = { url: fresh.url, email: SUPERUSER.email, password: SUPERUSER.password, photos, log: (l) => lines.push(l) };
    const r = await runRestore({ ...opts, dir, admin: A.email, write: true, verify: true }); assert.equal(r.code, 0, lines.join('\n'));
    assert.deepEqual(r.photos, { written: 2, there: 0, unnamed: 2, failed: 0, absent: 1 }, 'an erased photo and one no record names are not loaded; one never came');
    const rows = await fresh.all('files'); assert.deepEqual(rows.map((x) => x.key).sort(), [key('a'), key('b')]);
    const [user] = await fresh.all('users'); assert.ok(rows.every((x) => x.by === user.id), 'the sender under the new number');
    const back = createPocketBaseSource({ url: fresh.url, token: fresh.superToken }); assert.ok(Buffer.from(await back.photoFile(key('a'))).equals(full));
    const pass = (await fresh.su('/api/files/token', { method: 'POST' })).json.token; const small = new mupdf.Image(new Uint8Array(await (await fetch(`${fresh.url}/api/files/files/${rows[0].id}/${rows[0].small}?token=${pass}`)).arrayBuffer()));
    assert.deepEqual([small.getWidth(), small.getHeight()], [320, 240]);
    // once more, the photos alone: nothing twice
    assert.deepEqual((await runRestore({ ...opts, write: true })).photos, { written: 0, there: 2, unnamed: 2, failed: 0, absent: 1 });
  });

  test('the command line: --photos without a folder, and a folder without photos, write nothing', async () => {
    const error = console.error; console.error = () => {}; try { assert.equal(await restoreMain(['--photos'], {}), 1); assert.equal(await restoreMain([], {}), 1); } finally { console.error = error; }
    const empty = path.join(root, 'empty'); fs.mkdirSync(empty); await assert.rejects(runRestore({ photos: empty, write: true, log() {} }), /архивы надо распаковать/);
  });
});
