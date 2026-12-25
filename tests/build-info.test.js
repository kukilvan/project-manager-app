// Tests of build.json: both real builds write it with the five fields, honour PM_BUILD_STAMP and PM_BUILD_COMMIT and keep it out of the service worker.
// The NAS build's service worker takes in push-sw.js by an address with its hash; the Pages build has none of it (spec 12 § 3.2).
// Offline: Vite builds the Pages and the NAS variant into temporary folders (spec 5 § 1.2 and § 11, ticket 5.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const STAMP = '2001-02-03 04:05';
const COMMIT = 'd'.repeat(40);

// The same variables as `npm run build` and scripts/build-nas.mjs; the others are cleared so the surrounding shell or CI does not leak in
async function build(t, env) {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-build-'));
  t.after(() => fs.rmSync(outDir, { recursive: true, force: true }));
  const clean = { ...process.env, VITE_BASE: '', VITE_BACKEND: '', PM_BUILD_STAMP: '', PM_BUILD_COMMIT: '', GITHUB_SHA: '', ...env };
  await promisify(execFile)(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', outDir, '--emptyOutDir', '--logLevel', 'error'], { cwd: ROOT, env: clean });
  const read = (f) => fs.readFileSync(path.join(outDir, f), 'utf8');
  return { info: JSON.parse(read('build.json')), sw: read('sw.js'), pushSw: fs.existsSync(path.join(outDir, 'push-sw.js')) ? read('push-sw.js') : null, js: fs.readdirSync(path.join(outDir, 'assets')).filter((f) => f.endsWith('.js')).map((f) => read(`assets/${f}`)) };
}

test('the Pages build: build.json with the overrides; sw.js does not name it', async (t) => {
  const b = await build(t, { PM_BUILD_STAMP: STAMP, PM_BUILD_COMMIT: COMMIT });
  assert.deepEqual(b.info, { app: 'pm', version: VERSION, build: STAMP, commit: COMMIT, backend: 'firebase' });
  assert.ok(b.sw.includes('index.html'), 'the service worker lists the precached files');
  assert.ok(!b.sw.includes('build.json'));
  assert.ok(!b.sw.includes('push-sw') && b.pushSw === null && !b.js.some((text) => text.includes('/api/pm/push')), 'no reminders on GitHub Pages');
});

test('the NAS build: backend pocketbase, its own time and HEAD, the same time as the menu line', async (t) => {
  const b = await build(t, { VITE_BASE: '/', VITE_BACKEND: 'pocketbase' });
  assert.match(b.info.build, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  assert.deepEqual(b.info, { app: 'pm', version: VERSION, build: b.info.build, commit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(), backend: 'pocketbase' });
  assert.ok(b.js.some((text) => text.includes(b.info.build)), '__BUILD__ is the same string');
  const hash = crypto.createHash('sha256').update(b.pushSw).digest('hex').slice(0, 12);
  assert.ok(b.sw.includes(`importScripts("/push-sw.js?v=${hash}")`)); assert.ok(!b.sw.includes('url:"push-sw'), 'not precached');
  assert.ok(!b.sw.includes('build.json'));
});
