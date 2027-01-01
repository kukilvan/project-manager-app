#!/usr/bin/env node
// The copy check: restores the newest folder of the off-site copies into a throwaway PocketBase, compares every document and writes the Russian summary.
// Run every Sunday by GitHub Actions of the private `polevoy-backups` (.github/workflows/backup-check.yml, called by tools/check-copies.yml; stage 5 spec § 2).
// The rules and texts are in src/domain/backupcheck.js; the restore is scripts/pb-restore.mjs on tools/pb-dev.mjs startPocketBase (an empty temp folder,
// a free port, the migrations and hooks of this checkout), stopped and removed in every case. Node only, no npm install.
// Run: node scripts/backup-check.mjs <backups folder>
//   PM_CHECK_SIMULATE=broken — check 4 runs, then one record on the throwaway server is changed before the compare (the e-mail path's trial)
//   PM_REPO_SIZE_KB — the repository size from the GitHub API (empty: check 6 skips that part); GITHUB_STEP_SUMMARY — the run page's summary file
// Exit codes: 0 all green, 1 a check red, 2 the check could not run. The restore tool's own lines (people with e-mails, server error texts) go to
// this log only, which is private to the repository; the summary carries names, keys and counts.
//
// Contents:
// - readFolder(dir) — every file's size, every JSON file parsed (or marked broken)
// - restoreCheck(dir, opts) — check 4 on a throwaway PocketBase
// - runCheck(opts) — the seven checks and the summary
// - main(argv, env)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FOLDER_RE, newestFolder, weekEarlierFolder, checkFresh, checkSource, checkReadable, restoreResult, liveCounts, checkShrink, checkSize, checkPhotos,
  skip, summarize, toLines, toMarkdown,
} from '../src/domain/backupcheck.js';
import { planRestore } from '../src/domain/pbrestore.js';
import { readBackupFolder, writeRestore, countCheck, verifyRestore } from './pb-restore.mjs';
import { createPocketBaseClient } from './pb-source.mjs';
import { ROOT, binaryPath, startPocketBase, stopPocketBase } from '../tools/pb-dev.mjs';

const FULL = '(полная).json';

// The check could not run: a reason for the summary, without values
class CannotRun extends Error {}

// [{ name, bytes, json, error }] of every file of a folder; json only for *.json, error = it did not parse
export function readFolder(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isFile()).map((d) => d.name).sort().map((name) => {
    const file = path.join(dir, name);
    const f = { name, bytes: fs.statSync(file).size };
    if (name.endsWith('.json')) {
      try { f.json = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { f.error = true; }
    }
    return f;
  });
}

// The projects of a folder's full copies with their live counts: [{ id, name, live }]
const projectsOf = (files) => files.filter((f) => f.name.endsWith(FULL) && f.json && f.json.project && f.json.project.id)
  .map((f) => ({ id: f.json.project.id, name: f.json.project.name, live: liveCounts(f.json.data) }));

// The step of the restore tool named at the start of its error («записи: пакет не записан (…)»), without the server's text
const stepOf = (msg) => { const m = /^([а-яё ]{3,30}):/i.exec(String(msg)); return m ? m[1] : 'подробности в журнале запуска'; };

// Changes one record (or, with none, one project) on the throwaway server, so the compare finds exactly one difference
async function breakOne(client, log) {
  for (const coll of ['records', 'projects']) {
    const [r] = await client.listAll(coll, '', { max: 1 });
    if (!r) continue;
    await client.call(`/api/collections/${coll}/records/${r.id}`, { method: 'PATCH', body: { data: { ...(r.data || {}), pmCheckBroken: true } } });
    log(`Пробный запуск: на временном сервере нарочно изменён один документ (${coll}).`);
    return;
  }
}

// Check 4: { docs, reason?, diffs } of a restore of `dir` into a throwaway PocketBase. Throws CannotRun when there is no server to restore into.
export async function restoreCheck(dir, { root = ROOT, simulate = false, log = console.log } = {}) {
  let bin;
  try { bin = binaryPath(root); } catch (e) { log(e.message); throw new CannotRun('PocketBase не для этой системы'); }
  if (!fs.existsSync(bin)) throw new CannotRun('нет программы PocketBase (не скачалась)');
  let pb;
  try { pb = await startPocketBase({ root, users: false }); } catch (e) { log(e.message); throw new CannotRun('временный сервер PocketBase не запустился'); }
  try {
    const backup = readBackupFolder(dir);
    const plan = planRestore(backup);
    const docs = Object.values(plan.counts).reduce((n, v) => n + v, 0);
    if (plan.conflicts.length) { log(`Конфликтов в копии: ${plan.conflicts.length}`); return { docs, reason: `в копии конфликтов: ${plan.conflicts.length}`, diffs: [] }; }
    const client = createPocketBaseClient({ url: pb.url, token: pb.superToken });
    let map;
    log('Запись во временный сервер:');
    try { map = await writeRestore(plan, client, { log }); } catch (e) { log(e.message); return { docs, reason: `запись не прошла (${stepOf(e.message)})`, diffs: [] }; }
    if (simulate) await breakOne(client, log);
    const counted = await countCheck(plan, client, log);
    const diffs = await verifyRestore(plan, backup, client, map, log);
    return counted ? { docs, diffs } : { docs, reason: 'количество документов не совпало', diffs };
  } catch (e) {
    log(e.message);
    return { docs: 0, reason: 'восстановление оборвалось (подробности в журнале запуска)', diffs: [] };
  } finally {
    await stopPocketBase(pb, { removeData: true });
  }
}

// The whole check of a backups folder. opts: { dir, now (ms), simulate, repoKb, root, log }. Returns the summary of src/domain/backupcheck.js summarize.
export async function runCheck({ dir, now = Date.now(), simulate = false, repoKb = null, root = ROOT, log = console.log }) {
  try {
    if (!dir || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return summarize({ simulate, error: 'папка копий не найдена' });
    const names = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && FOLDER_RE.test(d.name)).map((d) => d.name);
    const newest = newestFolder(names);
    if (!newest) return summarize({ simulate, error: 'в папке копий нет ни одной копии' });
    const older = weekEarlierFolder(names, newest);
    log(`Новейшая копия: ${newest}; для сравнения: ${older || '—'}`);
    const files = readFolder(path.join(dir, newest));
    const fulls = files.filter((f) => f.name.endsWith(FULL));

    const checks = [checkFresh(newest, now), checkSource(fulls), checkReadable(files)];
    let error = null;
    if (checks[2].state !== 'ok') checks.push(skip(3, 'копия не читается (проверка 3)'));
    else {
      try { checks.push(restoreResult(await restoreCheck(path.join(dir, newest), { root, simulate, log }))); } catch (e) {
        if (!(e instanceof CannotRun)) throw e;
        error = e.message;
        checks.push(skip(3, 'проверка не запустилась'));
      }
    }
    if (older) {
      const old = readFolder(path.join(dir, older));
      checks.push(old.some((f) => f.error && f.name.endsWith(FULL)) ? skip(4, `копия ${older} не читается`) : checkShrink(projectsOf(files), projectsOf(old), older));
    } else checks.push(checkShrink([], [], null));
    checks.push(checkSize(files, repoKb));
    checks.push(checkPhotos(files.find((f) => f.name === 'ИТОГ.json')?.json?.photos, now));
    return summarize({ checks, simulate, error });
  } catch (e) {
    log(e.stack || e.message);
    return summarize({ simulate, error: 'сбой самой проверки (подробности в журнале запуска)' });
  }
}

export async function main(argv = process.argv.slice(2), env = process.env) {
  const dir = argv.find((a) => !a.startsWith('--'));
  const kb = Number(env.PM_REPO_SIZE_KB);
  const s = await runCheck({
    dir: dir ? path.resolve(dir) : null, simulate: env.PM_CHECK_SIMULATE === 'broken',
    repoKb: env.PM_REPO_SIZE_KB && Number.isFinite(kb) ? kb : null,
  });
  console.log('');
  toLines(s).forEach((l) => console.log(l));
  if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, toMarkdown(s) + '\n');
  return s.code;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => { process.exitCode = code; }, (e) => { console.error(e.message); process.exitCode = 2; });
}
