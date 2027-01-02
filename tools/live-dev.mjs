#!/usr/bin/env node
// Runs the job `live` of the NAS once against the local PocketBase of tools/pb-dev.mjs, so that the live page has data on this PC.
// For the self-check of stage 14: `node tools/pb-dev.mjs up --serve dist-nas`, switch a link on (POST /api/pm/live-link/<project>, signed in as a member), then `node tools/live-dev.mjs` after every change.
// The drawings come from this PC instead of Google Drive: a drawing with the fileId `test-plan.pdf` or `test-plan-2.pdf` is a test drawing (src/domain/testplan.js); `--drawings <folder>` — other ones, each as `<fileId>.pdf`.
// It is the real runner (scripts/nas-jobs.mjs) with the local superuser; its state.json is in .cache/live-dev/. It refuses to work with anything but the PocketBase that `up` started, which is always 127.0.0.1.
import fs from 'node:fs';
import path from 'node:path';
import { main } from '../scripts/nas-jobs.mjs';
import { testPlanPdf, TEST_SHEET, TEST_SHEET_2 } from '../src/domain/testplan.js';
import { ROOT, DEV_DIR, SUPERUSER } from './pb-dev.mjs';

const STATE = path.join(ROOT, '.cache', 'live-dev');
const running = path.join(ROOT, DEV_DIR, 'state.json');
if (!fs.existsSync(running)) { console.error('live-dev: nothing is running; start it: node tools/pb-dev.mjs up'); process.exit(1); }
const { url } = JSON.parse(fs.readFileSync(running, 'utf8'));

const args = process.argv.slice(2); const folder = args[0] === '--drawings' ? args[1] : '';
if (args.length && !folder) { console.error('Usage: node tools/live-dev.mjs [--drawings <folder with <fileId>.pdf files>]'); process.exit(1); }
async function download(id) {
  if ([TEST_SHEET, TEST_SHEET_2].includes(id)) return testPlanPdf(id);
  const file = folder && /^[\w.-]+$/.test(id) ? path.join(folder, `${id}.pdf`) : '';
  if (!file || !fs.existsSync(file)) throw new Error(`Чертёж не скачать: нет файла ${id}.pdf (--drawings)`);
  return new Uint8Array(fs.readFileSync(file));
}

const t0 = Date.now(); let lines = 0;
const code = await main(['live'], {
  env: { PB_URL: url, PB_JOBS_EMAIL: SUPERUSER.email, PB_JOBS_PASSWORD: SUPERUSER.password, PM_STATE: STATE, PM_SECRETS: path.join(STATE, 'none'), GOOGLE_SERVICE_ACCOUNT: '{}' },
  deps: { tablesApi: async () => ({ download }) },
  log: (line) => { lines += 1; console.log(line); },
});
console.log(`${lines ? '' : 'Nothing to do: no page is on, or nothing changed. '}${((Date.now() - t0) / 1000).toFixed(1)} s, peak memory ${Math.round(process.resourceUsage().maxRSS / 1024)} MB`);
process.exitCode = code;
