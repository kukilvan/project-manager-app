// Tests of the NAS live check (tools/nas-live.mjs): where the address comes from, what each pair of answers means, the loop and that the address is never printed.
// Offline: temporary git repositories and a local HTTP server on 127.0.0.1 (spec 5 § 1.3 and § 11, ticket 5.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { normalizeHost, hostFrom, mainCheckout, readHostFile, scrub, judge, lineFor, containsCommit, runLive, NO_HOST } from '../tools/nas-live.mjs';

const TOOL = fileURLToPath(new URL('../tools/nas-live.mjs', import.meta.url));
const OLD = 'a'.repeat(40);
const NEW = 'b'.repeat(40);
const LATER = 'c'.repeat(40);
const buildOf = (commit, build = '2026-12-10 14:05') => ({ app: 'pm', version: '1.2.0', build, commit, backend: 'pocketbase' });
const expected = (over = {}) => ({ commit: NEW, schema: 2, contains: (c) => c === LATER, ...over });
const INFO = { app: 'pm', schema: 2 };

function tmp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-nas-live-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.test', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
function repo(dir) {
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'one');
  return dir;
}

test('normalizeHost: a bare host gets https, only the origin stays, http is refused without repeating the address', () => {
  assert.equal(normalizeHost('pm.example.test'), 'https://pm.example.test');
  assert.equal(normalizeHost('  https://PM.example.test/some/path?x=1 \r\n'), 'https://pm.example.test');
  assert.equal(normalizeHost('\uFEFFhttps://pm.example.test\n'), 'https://pm.example.test', 'a file saved with a byte-order mark');
  assert.equal(normalizeHost(''), null);
  assert.equal(normalizeHost(undefined), null);
  for (const bad of ['http://pm.example.test', 'ftp://pm.example.test', 'https://']) {
    assert.throws(() => normalizeHost(bad), (e) => !e.message.includes('example'), bad);
  }
});

test('hostFrom: the flag, then PM_NAS_HOST, then the file', () => {
  const file = () => 'file.example.test\n';
  const env = { PM_NAS_HOST: 'https://env.example.test' };
  assert.equal(hostFrom(['--host', 'https://flag.example.test'], env, file), 'https://flag.example.test');
  assert.equal(hostFrom(['--wait', '1', '--host=flag.example.test'], env, file), 'https://flag.example.test');
  assert.equal(hostFrom([], env, file), 'https://env.example.test');
  assert.equal(hostFrom([], {}, file), 'https://file.example.test');
  assert.equal(hostFrom([], {}, () => null), null);
});

test('.nas-host is read from the main checkout, also from a worktree', (t) => {
  const dir = tmp(t);
  const main = repo(fs.mkdirSync(path.join(dir, 'main'), { recursive: true }));
  const tree = path.join(dir, 'tree');
  git(main, 'worktree', 'add', '-q', '-b', 'side', tree);
  assert.equal(readHostFile(tree), null, 'no file yet');
  fs.writeFileSync(path.join(main, '.nas-host'), 'https://pm.example.test\n');
  assert.equal(fs.realpathSync.native(mainCheckout(tree)), fs.realpathSync.native(main));
  assert.equal(hostFrom([], {}, () => readHostFile(tree)), 'https://pm.example.test');
  assert.equal(hostFrom([], {}, () => readHostFile(main)), 'https://pm.example.test');
});

test('the repo ignores .nas-host', () => {
  assert.match(fs.readFileSync(new URL('../.gitignore', import.meta.url), 'utf8'), /^\.nas-host\r?$/m);
});

test('scrub: host, port, any letter case and the parent domain of a certificate error', () => {
  assert.equal(scrub('getaddrinfo ENOTFOUND pm.home.example', 'https://pm.home.example'), 'getaddrinfo ENOTFOUND <host>');
  assert.equal(scrub('PM.Home.Example is not in the cert: DNS:*.home.example', 'https://pm.home.example'), '<host> is not in the cert: DNS:*.<host>');
  assert.equal(scrub('connect ECONNREFUSED 127.0.0.1:8090, version 1.2.0', 'http://127.0.0.1:8090'), 'connect ECONNREFUSED <host>, version 1.2.0');
  assert.equal(scrub('no address yet', null), 'no address yet');
  // a two-label suffix: the registrable domain goes, not only «co.il» (review 5, F3)
  assert.equal(scrub('not in the cert: DNS:nas.example.co.il, DNS:example.co.il', 'https://pm.example.co.il'), 'not in the cert: DNS:nas.<host>, DNS:<host>');
});

test('judge and lineFor: every row of the results table', () => {
  const line = (build, info, over) => {
    const r = judge(build, info, expected(over));
    return [r.kind, lineFor(r, expected(over), 10)];
  };
  assert.deepEqual(line(buildOf(NEW), INFO), ['ok', 'NAS serves the build: version 1.2.0, build 2026-12-10 14:05, commit bbbbbbb, schema 2.']);
  assert.deepEqual(line(buildOf(LATER), INFO), ['newer', 'NAS serves a newer build that contains bbbbbbb: version 1.2.0, build 2026-12-10 14:05, commit ccccccc, schema 2.']);
  assert.deepEqual(line(buildOf(NEW), { app: 'pm', schema: 1 }), ['schema', 'NAS serves the new site but the database is at schema 1, the build needs 2: the NAS holds the migration — tell the owner to ask the NAS project.']);
  assert.deepEqual(line(buildOf(OLD, '2026-12-01 09:00'), INFO), ['old', 'NAS did not install bbbbbbb in 10 min: it serves build 2026-12-01 09:00 (commit aaaaaaa).']);
  assert.deepEqual(line(null, INFO), ['nobuild', 'NAS serves a build without build.json (older than ticket 5.1).']);
  assert.deepEqual(line({ error: 'HTTP 522' }, INFO), ['down', 'NAS does not answer (HTTP 522): the owner checks later.']);
  assert.deepEqual(line(buildOf(NEW), { error: 'timeout' }), ['noinfo', 'NAS serves the new site but /api/pm/info does not answer as the app\'s server (timeout): tell the owner to ask the NAS project.']);
  assert.equal(line(buildOf(NEW), null)[0], 'noinfo');
  assert.equal(line(buildOf(LATER), { app: 'pm', schema: 3 })[0], 'newer', 'a later push may bring a migration');
  assert.equal(line(buildOf(''), INFO, { commit: '' })[0], 'old', 'a build without a commit is never taken for the pushed one');
});

test('containsCommit: a later commit contains the pushed one, an earlier one does not; an unknown one is fetched once', (t) => {
  const dir = repo(tmp(t));
  const first = git(dir, 'rev-parse', 'HEAD');
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'two');
  const second = git(dir, 'rev-parse', 'HEAD');
  assert.equal(containsCommit(dir, first)(second), true);
  assert.equal(containsCommit(dir, second)(first), false);
  const calls = [];
  const contains = containsCommit(dir, first, (_cwd, args) => {
    calls.push(args[0]);
    if (args[0] !== 'fetch') throw new Error('unknown');
  });
  assert.equal(contains(LATER), false);
  assert.equal(contains(LATER), false);
  assert.equal(calls.filter((c) => c === 'fetch').length, 1);
  assert.equal(contains('not a sha'), false);
});

// A server that gives the n-th pair of answers to the n-th request of each path, then repeats the last
async function nas(t, builds, info = [[200, INFO]]) {
  const seen = { '/build.json': 0, '/api/pm/info': 0 };
  const agents = new Set();
  const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    const list = pathname === '/build.json' ? builds : info;
    const [status, body] = list[Math.min(seen[pathname]++, list.length - 1)];
    agents.add(req.headers['user-agent']);
    res.writeHead(status, { 'content-type': typeof body === 'string' ? 'text/html' : 'application/json' });
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  t.after(() => { server.closeAllConnections(); server.close(); });
  return { base: `http://127.0.0.1:${server.address().port}`, seen, agents };
}
const loop = (base, over = {}) => runLive({ base, expected: expected(), waitMs: 2000, intervalMs: 20, timeoutMs: 1000, ...over });

test('the loop waits through the HTML fallback, 5xx and the old build until the new one is served', async (t) => {
  const s = await nas(t, [[200, '<!DOCTYPE html>'], [502, 'bad gateway'], [200, buildOf(OLD)], [200, buildOf(NEW)]]);
  const r = await loop(s.base);
  assert.equal(r.code, 0, r.line);
  assert.match(r.line, /^NAS serves the build: .* commit bbbbbbb, schema 2\.$/);
  assert.equal(s.seen['/build.json'], 4);
  assert.deepEqual([...s.agents], ['pm-nas-live']);
});

test('the loop, at the end of the wait: old build, no build.json, held migration', async (t) => {
  const short = { waitMs: 100 };
  assert.match((await loop((await nas(t, [[200, buildOf(OLD)]])).base, short)).line, /^NAS did not install bbbbbbb .*commit aaaaaaa\)\.$/);
  assert.match((await loop((await nas(t, [[404, 'not found']])).base, short)).line, /without build\.json/);
  const held = await loop((await nas(t, [[200, buildOf(NEW)]], [[200, { app: 'pm', schema: 1 }]])).base, short);
  assert.equal(held.code, 1);
  assert.match(held.line, /database is at schema 1, the build needs 2/);
  const wentDown = await loop((await nas(t, [[200, buildOf(OLD)], [503, 'restarting']])).base, short);
  assert.match(wentDown.line, /^NAS did not install/, 'the last answer that came is told');
  // the new build is served but /api/pm/info keeps failing: never «did not install» (review 5, F2)
  const noInfo = await loop((await nas(t, [[200, buildOf(OLD)], [200, buildOf(NEW)]], [[502, 'bad gateway']])).base, short);
  assert.equal(noInfo.code, 1);
  assert.match(noInfo.line, /^NAS serves the new site but \/api\/pm\/info does not answer as the app's server \(HTTP 502\)/);
});

test('the loop when nothing answers: 5xx, a refused connection, a fetch error that names the host', async (t) => {
  const busy = await loop((await nas(t, [[522, 'x']])).base, { waitMs: 60 });
  assert.deepEqual(busy, { code: 1, line: 'NAS does not answer (HTTP 522): the owner checks later.' });
  const failing = async () => { throw Object.assign(new TypeError('fetch failed'), { cause: new Error('getaddrinfo ENOTFOUND pm.home.example') }); };
  const named = await loop('https://pm.home.example', { waitMs: 0, fetchImpl: failing });
  assert.equal(named.line, 'NAS does not answer (getaddrinfo ENOTFOUND <host>): the owner checks later.');
});

test('command line: no address → exit 2; the address is never printed', (t) => {
  const dir = repo(tmp(t));
  const env = { ...process.env, PM_NAS_HOST: '' };
  const none = spawnSync(process.execPath, [TOOL, '--wait', '0'], { cwd: dir, env, encoding: 'utf8' });
  assert.equal(none.status, 2);
  assert.equal(none.stdout.trim(), NO_HOST);
  fs.writeFileSync(path.join(dir, '.nas-host'), 'https://127.0.0.1:1\n');
  const refused = spawnSync(process.execPath, [TOOL, '--wait', '0'], { cwd: dir, env, encoding: 'utf8' });
  assert.equal(refused.status, 1, refused.stdout + refused.stderr);
  assert.match(refused.stdout, /^NAS does not answer \(.*\): the owner checks later\./);
  assert.ok(!`${refused.stdout}${refused.stderr}`.includes('127.0.0.1'), refused.stdout);
  const plain = spawnSync(process.execPath, [TOOL, '--host', 'http://pm.home.example'], { cwd: dir, env, encoding: 'utf8' });
  assert.equal(plain.status, 2);
  assert.ok(!plain.stdout.includes('home.example'), plain.stdout);
});
