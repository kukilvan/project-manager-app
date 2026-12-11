#!/usr/bin/env node
// NAS live check: waits until the NAS copy serves the pushed build, by its /build.json and the schema in GET /api/pm/info (ADR 0022).
// Run by a session right after `git push origin HEAD:main`; read only, no sign-in; the address of the NAS never appears in the output.
// Spec: .scratch/05-nas-move/spec.md § 1.3.
//
// Contents:
// - normalizeHost(), hostFrom(), mainCheckout(), readHostFile() — the address: --host, PM_NAS_HOST or .nas-host of the main checkout
// - scrub() — replaces the address with <host> in any text
// - judge(), lineFor() — pure: what one pair of answers means and the line that says it
// - containsCommit() — whether a served commit contains the expected one (fetches origin/main when git does not know it)
// - runLive() — the loop: both requests every 15 s until the build is served or the wait is over
// - main() and the CLI: node tools/nas-live.mjs [--commit <sha>] [--wait <minutes>] [--host <https://…>]
// Exit codes: 0 — the NAS serves the build (or a newer one that contains it); 1 — it does not; 2 — no address or the tool could not run.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { PB_SCHEMA } from '../src/domain/pbwrite.js';

export const USER_AGENT = 'pm-nas-live';
export const HOST_FILE = '.nas-host';
export const INTERVAL_MS = 15000;
export const TIMEOUT_MS = 10000;
export const DEFAULT_WAIT_MIN = 10;
export const NO_HOST = `No NAS address: put https://<host> into ${HOST_FILE} in the main checkout (git-ignored)`;

// ---------- the address ----------

// 'https://<host>' (a bare host gets https://), null for an empty value; throws for http:// or anything else.
// The messages never repeat the value.
export function normalizeHost(value) {
  const line = String(value ?? '').replace(/^\uFEFF/, '').split('\n').map((l) => l.trim()).find(Boolean);
  if (!line) return null;
  const text = /^[a-z][a-z0-9+.-]*:\/\//i.test(line) ? line : `https://${line}`;
  let url;
  try { url = new URL(text); } catch { throw new Error('the NAS address is not an address: expected https://<host>'); }
  if (url.protocol !== 'https:') throw new Error('the NAS address must start with https:// (plain http:// is refused)');
  return url.origin;
}

// --host, else PM_NAS_HOST, else what readFile() gives (the text of .nas-host, or null). The result of normalizeHost().
export function hostFrom(argv, env, readFile) {
  const at = argv.findIndex((a) => a === '--host' || a.startsWith('--host='));
  const flag = at === -1 ? '' : argv[at] === '--host' ? argv[at + 1] : argv[at].slice('--host='.length);
  return normalizeHost(flag) ?? normalizeHost(env.PM_NAS_HOST) ?? normalizeHost(readFile());
}

function git(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

// The folder of the main checkout, also from a worktree of it
export function mainCheckout(cwd) {
  return path.dirname(git(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir']));
}

export function readHostFile(cwd) {
  try { return fs.readFileSync(path.join(mainCheckout(cwd), HOST_FILE), 'utf8'); } catch { return null; }
}

// ---------- output ----------

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Replaces host:port, the host name and (for a name of three or more labels) every parent domain of two or more labels, longest first, which
// certificate errors name: so under a two-label suffix (pm.example.co.il) «example.co.il» goes too, not only «co.il» (review 5, F3)
export function scrub(text, base) {
  let out = String(text);
  if (!base) return out;
  const { host, hostname } = new URL(base);
  const labels = hostname.split('.');
  const parents = labels.length > 2 && !/^[\d.]+$/.test(hostname) ? labels.slice(1, -1).map((_, i) => labels.slice(i + 1).join('.')) : [];
  for (const secret of [host, hostname, ...parents]) {
    out = out.replace(new RegExp(escape(secret), 'gi'), '<host>');
  }
  return out;
}

// ---------- what the answers mean ----------
// An answer is the parsed JSON object, null when the server answered something else (404, or the index.html that
// PocketBase serves for an unknown path), or { error } when there was no usable answer (network, timeout, 5xx).

const short = (sha) => String(sha || '').slice(0, 7) || 'unknown';

// expected: { commit, schema, contains(served) }. Result: { kind, build?, schema? } with kind
// ok | newer (both mean done) | schema | noinfo | old | nobuild | down.
export function judge(build, info, expected) {
  if (build?.error) return { kind: 'down', error: build.error };
  if (!build || build.app !== 'pm' || typeof build.commit !== 'string') return { kind: 'nobuild' };
  const same = Boolean(build.commit) && build.commit === expected.commit;
  const newer = !same && Boolean(build.commit) && expected.contains(build.commit);
  if (!same && !newer) return { kind: 'old', build };
  // the site answers with the build, so the NAS does: a failing /api/pm/info is told as such, not as an old build (review 5, F2)
  if (info?.error) return { kind: 'noinfo', build, error: info.error };
  if (!info || !Number.isInteger(info.schema)) return { kind: 'noinfo', build };
  if (info.schema < expected.schema) return { kind: 'schema', build, schema: info.schema };
  return { kind: same ? 'ok' : 'newer', build, schema: info.schema };
}

export const isDone = (result) => result.kind === 'ok' || result.kind === 'newer';

export function lineFor(result, expected, waitMin) {
  const b = result.build;
  const served = b ? `version ${b.version}, build ${b.build}, commit ${short(b.commit)}, schema ${result.schema}` : '';
  switch (result.kind) {
    case 'ok': return `NAS serves the build: ${served}.`;
    case 'newer': return `NAS serves a newer build that contains ${short(expected.commit)}: ${served}.`;
    case 'schema': return `NAS serves the new site but the database is at schema ${result.schema}, the build needs ${expected.schema}: the NAS holds the migration — tell the owner to ask the NAS project.`;
    case 'noinfo': return `NAS serves the new site but /api/pm/info does not answer as the app's server${result.error ? ` (${result.error})` : ''}: tell the owner to ask the NAS project.`;
    case 'old': return `NAS did not install ${short(expected.commit)} in ${waitMin} min: it serves build ${b.build} (commit ${short(b.commit)}).`;
    case 'nobuild': return 'NAS serves a build without build.json (older than ticket 5.1).';
    default: return `NAS does not answer (${result.error}): the owner checks later.`;
  }
}

// ---------- git ----------

// Whether commit `served` contains commit `expected` (a later push, such as the pool bot's). A commit git does not
// know yet is fetched from origin/main once.
export function containsCommit(cwd, expected, run = git) {
  const fetched = new Set();
  const ok = (args) => { try { run(cwd, args); return true; } catch { return false; } };
  return (served) => {
    if (!/^[0-9a-f]{40}$/.test(served)) return false;
    if (!ok(['cat-file', '-e', `${served}^{commit}`]) && !fetched.has(served)) {
      fetched.add(served);
      ok(['fetch', '-q', 'origin', 'main']);
    }
    return ok(['merge-base', '--is-ancestor', expected, served]);
  };
}

// ---------- the loop ----------

async function ask(url, { fetchImpl, timeoutMs }) {
  try {
    const res = await fetchImpl(url, { cache: 'no-store', headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(timeoutMs) });
    const text = await res.text();
    if (res.status === 404) return null;
    if (res.status !== 200) return { error: `HTTP ${res.status}` };
    try {
      const json = JSON.parse(text);
      return json && typeof json === 'object' && !json.error ? json : null;
    } catch { return null; }
  } catch (e) {
    if (e.name === 'TimeoutError' || e.name === 'AbortError') return { error: 'timeout' };
    return { error: e.cause?.message || e.cause?.code || e.message };
  }
}

// { code, line }: asks until the build is served or waitMs is over. The line is scrubbed.
// When the wait ends, the line tells the last answer that came; «does not answer» only when none ever did.
export async function runLive({ base, expected, waitMs, intervalMs = INTERVAL_MS, timeoutMs = TIMEOUT_MS, fetchImpl = fetch }) {
  const deadline = Date.now() + waitMs;
  const opts = { fetchImpl, timeoutMs };
  let answered = null;
  let result;
  for (;;) {
    const [build, info] = await Promise.all([ask(`${base}/build.json?t=${Date.now()}`, opts), ask(`${base}/api/pm/info`, opts)]);
    result = judge(build, info, expected);
    if (result.kind !== 'down') answered = result;
    if (isDone(result) || Date.now() + intervalMs > deadline) break;
    await new Promise((resolve) => { setTimeout(resolve, intervalMs); });
  }
  const last = isDone(result) ? result : answered ?? result;
  const waitMin = Math.round((waitMs / 60000) * 10) / 10;
  return { code: isDone(last) ? 0 : 1, line: scrub(lineFor(last, expected, waitMin), base) };
}

// ---------- command line ----------

export async function main(argv, { env = process.env, cwd = process.cwd(), log = console.log } = {}) {
  let base = null;
  try {
    const { values } = parseArgs({ args: argv, options: { commit: { type: 'string' }, wait: { type: 'string' }, host: { type: 'string' } } });
    const wait = values.wait === undefined ? DEFAULT_WAIT_MIN : Number(values.wait);
    if (!Number.isFinite(wait) || wait < 0) throw new Error('--wait needs a number of minutes, 0 or more');
    base = hostFrom(argv, env, () => readHostFile(cwd));
    if (!base) { log(NO_HOST); return 2; }
    const commit = git(cwd, ['rev-parse', '--verify', `${values.commit || 'HEAD'}^{commit}`]);
    const expected = { commit, schema: PB_SCHEMA, contains: containsCommit(cwd, commit) };
    const { code, line } = await runLive({ base, expected, waitMs: wait * 60000 });
    log(line);
    return code;
  } catch (e) {
    log(scrub(`nas-live: ${e.message.split('\n')[0]}`, base));
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
