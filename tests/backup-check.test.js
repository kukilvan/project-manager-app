// Checks the copy check (stage 5 spec § 2, § 10, § 11): the rules of src/domain/backupcheck.js on synthetic folders and numbers; the runner
// scripts/backup-check.mjs on temporary backup folders built from tests/fixtures/restore-backup (green, `broken` red with one difference, a missing
// binary → exit 2, a missing folder, an unreadable copy skipping check 4); a value planted in a record and the e-mails never reach the summary;
// the two workflow files (only `workflow_call` and no secret; the caller's permissions, Sunday cron and target).
// The live runs need `node tools/pb-dev.mjs fetch`; skipped with a message without the binary, failing then in CI (PB_TESTS_REQUIRED=1).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { missingBinary, REQUIRED } from './pb-helper.js';
import {
  folderTime, newestFolder, weekEarlierFolder, checkFresh, checkSource, checkReadable, restoreResult, liveCounts, checkShrink, checkSize, checkPhotos,
  summarize, toLines, toMarkdown, num, mb, gb, plural, HEAD, TRIAL, TAIL,
} from '../src/domain/backupcheck.js';
import { runCheck, main } from '../scripts/backup-check.mjs';
import { stamp, COMMON_FILE } from '../scripts/server-backup-lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURE = path.join(ROOT, 'tests', 'fixtures', 'restore-backup');
const H = 3600e3; const D = 24 * H;
const PLANTED = 'PLANTED-VALUE-7731';

// ---------- folders ----------

test('folder names: time in UTC, the newest, the week-earlier one', () => {
  assert.equal(folderTime('2026-12-13_0130'), Date.UTC(2026, 11, 13, 1, 30));
  assert.ok(Number.isNaN(folderTime('.github')));
  const names = ['.github', '2026-12-06_0130', '2026-12-07_0130', '2026-12-12_0130', '2026-12-13_0130', 'notes'];
  assert.equal(newestFolder(names), '2026-12-13_0130');
  assert.equal(newestFolder(['.github']), null);
  assert.equal(weekEarlierFolder(names, '2026-12-13_0130'), '2026-12-07_0130', 'exactly 6 days older counts');
  assert.equal(weekEarlierFolder(['2026-12-07_0131', '2026-12-13_0130'], '2026-12-13_0130'), null, 'a minute less than 6 days does not');
});

// ---------- the checks ----------

test('check 1: fresh up to 30 hours', () => {
  const at = folderTime('2026-12-13_0130');
  assert.deepEqual(checkFresh('2026-12-13_0130', at + 3 * H + 5 * 60e3), { state: 'ok', text: 'Свежая копия: 2026-12-13 01:30 UTC (3 ч назад)' });
  assert.equal(checkFresh('2026-12-13_0130', at + 30 * H).state, 'ok');
  assert.deepEqual(checkFresh('2026-12-10_0130', folderTime('2026-12-10_0130') + 75 * H), { state: 'bad', text: 'Свежая копия: последняя — 2026-12-10 01:30 UTC, 75 ч назад. Ночные копии не делаются' });
  assert.equal(checkFresh('2026-12-13_0130', at + 30 * H + 60e3).state, 'bad');
  assert.equal(checkFresh('2026-12-13_0130', at - 2 * H).text, 'Свежая копия: 2026-12-13 01:30 UTC (0 ч назад)', 'a wrong clock is not negative');
});

test('check 2: every full copy carries source pocketbase', () => {
  assert.deepEqual(checkSource([{ name: 'A (полная).json', json: { source: 'pocketbase' } }]), { state: 'ok', text: 'С домашнего сервера: да' });
  const r = checkSource([{ name: 'A (полная).json', json: { source: 'pocketbase' } }, { name: 'B (полная).json', json: {} }]);
  assert.equal(r.state, 'bad');
  assert.equal(r.text, 'С домашнего сервера: нет — файл «B (полная).json» сделан не домашним сервером. Не включена ли задача «Server backup» на GitHub?');
  assert.equal(checkSource([]).state, 'bad');
  assert.equal(checkSource([{ name: 'A (полная).json', json: { source: 'pocketbase' } }, { name: 'B (полная).json', error: true }]).state, 'ok', 'a broken file is check 3\'s');
  assert.equal(checkSource([{ name: 'B (полная).json', error: true }]).state, 'skip');
});

const full = (id, name, data) => ({ name: `${name} (полная).json`, json: { format: 'polevoy-full-1', project: { id, name }, data, source: 'pocketbase' } });
const itog = (projects) => ({ name: 'ИТОГ.json', json: { at: 'x', projects } });

test('check 3: files parse and ИТОГ.json matches the full copies', () => {
  const a = full('p1', 'Alpha', { points: [{}, {}], history: [{}] });
  const b = full('p2', 'Beta', { points: [{}] });
  const files = [a, b, { name: 'Alpha (импорт).json', json: {} }, { name: COMMON_FILE, json: {} },
    itog([{ id: 'p1', name: 'Alpha', counts: { history: 1, points: 2 } }, { id: 'p2', name: 'Beta', counts: { points: 1 } }])];
  assert.deepEqual(checkReadable(files), { state: 'ok', text: 'Читается: 5 файлов, 2 проекта' });
  assert.equal(checkReadable([...files, { name: 'X (импорт).json', error: true }]).text, 'Читается: файл «X (импорт).json» повреждён');
  assert.equal(checkReadable(files.filter((f) => f.name !== 'ИТОГ.json')).text, 'Читается: нет файла «ИТОГ.json»');
  const wrongCount = [a, b, itog([{ id: 'p1', name: 'Alpha', counts: { history: 1, points: 3 } }, { id: 'p2', name: 'Beta', counts: { points: 1 } }])];
  assert.equal(checkReadable(wrongCount).text, 'Читается: ИТОГ.json не совпадает с файлами (Alpha)');
  const extra = [a, itog([{ id: 'p1', name: 'Alpha', counts: { history: 1, points: 2 } }, { id: 'p2', name: 'Beta', counts: { points: 1 } }])];
  assert.equal(checkReadable(extra).text, 'Читается: ИТОГ.json не совпадает с файлами (Beta)');
  const missing = [a, b, itog([{ id: 'p1', name: 'Alpha', counts: { history: 1, points: 2 } }])];
  assert.equal(checkReadable(missing).text, 'Читается: ИТОГ.json не совпадает с файлами (Beta)');
  assert.equal(checkReadable([itog([])]).text, 'Читается: в папке нет копий проектов');
});

test('check 4: the restore line, at most 20 difference lines, keys only, e-mails hidden', () => {
  assert.deepEqual(restoreResult({ docs: 17912, diffs: [] }), { state: 'ok', text: 'Восстанавливается: 17\u00a0912 документов записаны и совпали' });
  assert.equal(restoreResult({ docs: 1, diffs: [] }).text, 'Восстанавливается: 1 документ записан и совпали');
  const diffs = Array.from({ length: 23 }, (_x, i) => ({ where: 'p1/points', key: `k${i}`, what: i % 2 ? 'changed' : 'missing' }));
  diffs.push({ where: 'allowed', key: 'tester.a@example.test', what: 'extra' });
  const r = restoreResult({ docs: 10, diffs });
  assert.equal(r.state, 'bad');
  assert.equal(r.text, 'Восстанавливается: нет — документы отличаются от копии; различий: 24');
  assert.equal(r.lines.length, 21);
  assert.equal(r.lines[0], 'p1/points k0: нет на сервере');
  assert.equal(r.lines[1], 'p1/points k1: отличается');
  assert.equal(r.lines[20], '… и ещё 4');
  assert.equal(restoreResult({ docs: 3, diffs: [diffs[23]] }).lines[0], 'allowed <почта>: лишний');
  assert.equal(restoreResult({ docs: 3, reason: 'запись не прошла (записи)', diffs: [] }).text, 'Восстанавливается: нет — запись не прошла (записи); различий: 0');
});

test('check 5: live counts leave history and deleted out; drops over 10 % and over 20 documents', () => {
  assert.deepEqual(liveCounts({ points: [{}, { deleted: true }, { deleted: false }], history: [{}, {}] }), { points: 2 });
  const p = (live) => [{ id: 'p1', name: 'Alpha', live }];
  assert.deepEqual(checkShrink(p({ points: 79 }), p({ points: 100 }), '2026-12-06_0130'),
    { state: 'bad', text: 'Не стала меньше: «Alpha», points: было 100, стало 79. Если вы удаляли это сами — всё в порядке' });
  assert.equal(checkShrink(p({ points: 80 }), p({ points: 100 }), '2026-12-06_0130').state, 'ok', '20 lost is not more than 20');
  assert.equal(checkShrink(p({ points: 899 }), p({ points: 1000 }), '2026-12-06_0130').state, 'bad');
  assert.equal(checkShrink(p({ points: 900 }), p({ points: 1000 }), '2026-12-06_0130').state, 'ok', '10 % is not more than 10 %');
  assert.equal(checkShrink(p({ points: 0 }), p({ points: 20 }), '2026-12-06_0130').state, 'ok', 'a small collection may empty');
  assert.equal(checkShrink(p({}), p({ points: 608 }), '2026-12-06_0130').text, 'Не стала меньше: «Alpha», points: было 608, стало 0. Если вы удаляли это сами — всё в порядке');
  assert.deepEqual(checkShrink(p({ points: 100 }), p({ points: 100 }), '2026-12-06_0130'), { state: 'ok', text: 'Не стала меньше: сравнено с копией 2026-12-06 01:30' });
  assert.equal(checkShrink([], [{ id: 'p9', name: 'Gamma', live: {} }], '2026-12-06_0130').text, 'Не стала меньше: проект «Gamma» пропал из копии. Если вы удаляли это сами — всё в порядке');
  assert.deepEqual(checkShrink(p({}), [], null), { state: 'skip', text: 'Не стала меньше: пропущено, нет копии недельной давности' });
});

test('check 7: the copy of photos at most three days old; a copy never made is red when the photos are older; no photos or an older folder — skipped', () => {
  const now = Date.UTC(2027, 0, 10, 4, 17); const c = (p) => checkPhotos({ files: 214, copied: 214, at: null, since: null, ...p }, now);
  assert.deepEqual(c({ at: '2027-01-09T01:31:00.000Z' }), { state: 'ok', text: 'Фото на Диске: копия от 2027-01-09, в ней 214 из 214' });
  assert.equal(c({ at: '2027-01-09T01:31:00.000Z', files: 220 }).state, 'ok', 'photos of the last day are not there yet');
  assert.deepEqual(c({ at: '2027-01-06T01:31:00.000Z', copied: 200 }), { state: 'bad', text: 'Фото на Диске: копия не обновлялась с 2027-01-06, в ней 200 из 214' });
  assert.deepEqual(c({ copied: 0, since: '2026-12-27T17:00:00.000Z' }), { state: 'bad', text: 'Фото на Диске: в копии 0 из 214. Откройте в приложении «Ещё» → «Фото проекта»: там написано, чего не хватает' });
  assert.deepEqual(c({ copied: 0, since: '2027-01-08T17:00:00.000Z' }), { state: 'skip', text: 'Фото на Диске: пропущено, первые фото появились меньше трёх дней назад' });
  assert.equal(c({}).state, 'bad', 'without any date it is not silent');
  assert.equal(c({ files: 0 }).text, 'Фото на Диске: пропущено, фото нет'); assert.equal(checkPhotos(undefined, now).state, 'skip');
});

test('check 6: files up to 50 MB, the repository up to 4 GB, unknown size skipped', () => {
  const MB = 1024 * 1024;
  assert.deepEqual(checkSize([{ name: 'a', bytes: 14 * MB }, { name: 'b', bytes: 1 }], 0.7 * 1024 * 1024), { state: 'ok', text: 'Помещается в GitHub: самый большой файл 14 МБ, репозиторий 0,7 ГБ' });
  assert.equal(checkSize([{ name: 'a', bytes: 50 * MB }], null).text, 'Помещается в GitHub: самый большой файл 50 МБ, размер репозитория не узнать — пропущено');
  assert.deepEqual(checkSize([{ name: 'Alpha (полная).json', bytes: 57 * MB }], 1), { state: 'bad', text: 'Помещается в GitHub: файл «Alpha (полная).json» — 57 МБ, GitHub не примет больше 100 МБ' });
  assert.deepEqual(checkSize([{ name: 'a', bytes: 1 }], 4.2 * 1024 * 1024), { state: 'bad', text: 'Помещается в GitHub: репозиторий 4,2 ГБ — близко к пределу GitHub' });
  assert.equal(checkSize([{ name: 'a', bytes: 1 }], 4 * 1024 * 1024).state, 'ok');
});

test('numbers and plurals', () => {
  assert.equal(num(1234567), '1\u00a0234\u00a0567');
  assert.equal(num(999), '999');
  assert.equal(mb(2.34 * 1024 * 1024), '2,3 МБ');
  assert.equal(gb(12 * 1024 * 1024), '12 ГБ');
  assert.equal(gb(45 * 1024), '45 МБ', 'a small repository in MB');
  assert.deepEqual([1, 2, 5, 11, 21, 22, 25, 112].map((n) => plural(n, 'файл', 'файла', 'файлов')), ['файл', 'файла', 'файлов', 'файлов', 'файл', 'файла', 'файлов', 'файлов']);
});

test('summary: first line, trial line, last line, codes', () => {
  const okc = { state: 'ok', text: 'Свежая копия: x' };
  const badc = { state: 'bad', text: 'Читается: y' };
  const green = summarize({ checks: [okc] });
  assert.equal(green.code, 0);
  assert.deepEqual(toLines(green), [HEAD.ok, '✓ Свежая копия: x']);
  const red = summarize({ checks: [okc, { ...badc, lines: ['p1/points a: отличается'] }, { state: 'skip', text: 'Не стала меньше: пропущено, z' }], simulate: true });
  assert.equal(red.code, 1);
  assert.deepEqual(toLines(red), [TRIAL, HEAD.bad, '✓ Свежая копия: x', '✗ Читается: y', '    p1/points a: отличается', '— Не стала меньше: пропущено, z', TAIL.bad]);
  const err = summarize({ error: 'нет программы PocketBase (не скачалась)' });
  assert.equal(err.code, 2);
  assert.deepEqual(toLines(err), [HEAD.error, 'Причина: нет программы PocketBase (не скачалась)', TAIL.error]);
  assert.equal(summarize({ checks: [badc], error: 'x' }).code, 1, 'a red check wins over a part that did not run');
  const md = toMarkdown(red);
  assert.ok(md.startsWith(`${TRIAL}\n\n### ${HEAD.bad}\n\n- ✓ Свежая копия: x\n- ✗ Читается: y\n  - p1/points a: отличается\n`), md);
  assert.equal(toMarkdown(summarize({ checks: [{ state: 'ok', text: 'a_b <c> *d*' }] })).split('\n')[2], '- ✓ a\\_b &lt;c&gt; \\*d\\*');
});

// ---------- the runner on temporary folders ----------

// A backups root with the fixture as a PocketBase export (source mark, «ИТОГ.json», a planted value) in a folder `ageH` hours before `now`
// and the same a week earlier. Returns the root.
function makeBackups(now, { ageH = 3, week = true, mutate } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-bkcheck-'));
  fs.mkdirSync(path.join(root, '.github', 'workflows'), { recursive: true });
  const folder = (at) => {
    const dir = path.join(root, stamp(new Date(at)));
    fs.mkdirSync(dir);
    const projects = [];
    for (const f of fs.readdirSync(FIXTURE)) {
      const j = JSON.parse(fs.readFileSync(path.join(FIXTURE, f), 'utf8'));
      if (j.format === 'polevoy-full-1') {
        j.source = 'pocketbase';
        if (j.project.id === 'p1') j.data.points[0].note = PLANTED;
        projects.push({ id: j.project.id, name: j.project.name, counts: Object.fromEntries(Object.entries(j.data).map(([k, v]) => [k, v.length])) });
      }
      fs.writeFileSync(path.join(dir, f), JSON.stringify(j));
    }
    fs.writeFileSync(path.join(dir, 'ИТОГ.json'), JSON.stringify({ at: new Date(at).toISOString(), projects }, null, 2));
    return dir;
  };
  if (week) folder(now - ageH * H - 7 * D);
  const newest = folder(now - ageH * H);
  if (mutate) mutate(newest);
  return root;
}
const NOW = Date.UTC(2026, 11, 13, 4, 17);
const quiet = () => {};
const clean = (dir) => fs.rmSync(dir, { recursive: true, force: true });
const noValues = (lines) => {
  const text = lines.join('\n');
  assert.ok(!text.includes(PLANTED), 'the planted value is not in the summary');
  assert.ok(!text.includes('@'), 'no e-mail in the summary');
};

describe('the runner without a server', () => {
  test('a missing PocketBase binary → «Проверка не запустилась», exit 2, the other checks done', async () => {
    const bk = makeBackups(NOW);
    const fake = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-nobin-'));
    try {
      const s = await runCheck({ dir: bk, now: NOW, root: fake, log: quiet });
      assert.equal(s.code, 2);
      const lines = toLines(s);
      assert.equal(lines[0], HEAD.error);
      assert.equal(lines[1], 'Причина: нет программы PocketBase (не скачалась)');
      assert.equal(s.checks.length, 7);
      assert.deepEqual(s.checks.map((c) => c.state), ['ok', 'ok', 'ok', 'skip', 'ok', 'ok', 'skip']);
      assert.equal(lines.at(-1), TAIL.error);
      noValues(lines);
    } finally { clean(bk); clean(fake); }
  });

  test('a missing or empty backups folder → exit 2', async () => {
    assert.equal((await runCheck({ dir: path.join(os.tmpdir(), 'pm-no-such-folder-xyz'), now: NOW, log: quiet })).code, 2);
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-bkempty-'));
    try {
      const s = await runCheck({ dir: empty, now: NOW, log: quiet });
      assert.equal(s.code, 2);
      assert.equal(s.why, 'в папке копий нет ни одной копии');
    } finally { clean(empty); }
  });

  test('an unreadable copy is red in check 3 and check 4 is skipped; an old copy fails check 1; no week-old folder skips check 5', async () => {
    const bk = makeBackups(NOW, { ageH: 40, week: false, mutate: (dir) => fs.writeFileSync(path.join(dir, 'Beta (полная).json'), '{"format":') });
    try {
      const s = await runCheck({ dir: bk, now: NOW, log: quiet });
      assert.equal(s.code, 1);
      assert.deepEqual(s.checks.map((c) => c.state), ['bad', 'ok', 'bad', 'skip', 'skip', 'ok', 'skip']);
      assert.equal(s.checks[2].text, 'Читается: файл «Beta (полная).json» повреждён');
      assert.equal(s.checks[3].text, 'Восстанавливается: пропущено, копия не читается (проверка 3)');
      assert.equal(toLines(s).at(-1), TAIL.bad);
    } finally { clean(bk); }
  });

  test('main writes the summary file and returns the code', async () => {
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pm-sum-')), 'summary.md');
    const log = console.log; console.log = quiet;
    try {
      assert.equal(await main([path.join(os.tmpdir(), 'pm-no-such-folder-xyz')], { GITHUB_STEP_SUMMARY: out, PM_CHECK_SIMULATE: 'broken' }), 2);
    } finally { console.log = log; }
    const md = fs.readFileSync(out, 'utf8');
    assert.ok(md.startsWith(`${TRIAL}\n\n### ${HEAD.error}\n`), md);
    clean(path.dirname(out));
  });
});

const missing = missingBinary();
if (missing && REQUIRED) test('PocketBase binary is present (PB_TESTS_REQUIRED=1)', () => assert.fail(missing));
if (missing && !REQUIRED) console.log(`# ${missing}`);

describe('the runner against PocketBase', { skip: missing ? missing : false }, () => {
  test('green: seven checks, «✅ Копии в порядке», exit 0; no value and no e-mail in the summary', async () => {
    const bk = makeBackups(NOW, { mutate: (dir) => { const f = path.join(dir, 'ИТОГ.json'); fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), photos: { files: 214, copied: 214, at: '2026-12-12T01:31:00.000Z', since: null } })); } });
    const log = [];
    try {
      const s = await runCheck({ dir: bk, now: NOW, repoKb: 700 * 1024, log: (l) => log.push(l) });
      const lines = toLines(s);
      assert.equal(s.code, 0, `${lines.join('\n')}\n${log.join('\n')}`);
      assert.equal(lines[0], HEAD.ok);
      assert.equal(lines.length, 8);
      assert.equal(lines[7], '✓ Фото на Диске: копия от 2026-12-12, в ней 214 из 214');
      assert.match(lines[4], /^✓ Восстанавливается: \d+ документ(ов|а)? записаны? и совпали$/);
      assert.match(lines[5], /^✓ Не стала меньше: сравнено с копией \d{4}-\d{2}-\d{2} \d\d:\d\d$/);
      assert.equal(lines[6], '✓ Помещается в GitHub: самый большой файл 0 МБ, репозиторий 0,7 ГБ');
      noValues(lines);
      noValues([toMarkdown(s)]);
    } finally { clean(bk); }
  });

  test('broken: the trial line, check 4 red with one difference, exit 1; the copies untouched', async () => {
    const bk = makeBackups(NOW);
    const before = fs.readdirSync(bk, { recursive: true }).map((f) => [f, fs.statSync(path.join(bk, f)).mtimeMs]);
    try {
      const s = await runCheck({ dir: bk, now: NOW, simulate: true, log: quiet });
      const lines = toLines(s);
      assert.equal(s.code, 1, lines.join('\n'));
      assert.equal(lines[0], TRIAL);
      assert.equal(lines[1], HEAD.bad);
      const c4 = s.checks[3];
      assert.equal(c4.state, 'bad');
      assert.equal(c4.text, 'Восстанавливается: нет — документы отличаются от копии; различий: 1');
      assert.equal(c4.lines.length, 1);
      assert.match(c4.lines[0], /: отличается$/);
      assert.deepEqual(s.checks.filter((c) => c.state === 'bad').length, 1);
      noValues(lines);
      assert.deepEqual(fs.readdirSync(bk, { recursive: true }).map((f) => [f, fs.statSync(path.join(bk, f)).mtimeMs]), before);
    } finally { clean(bk); }
  });
});

// ---------- the workflows ----------

test('workflows: the steps only by workflow_call and without secrets; the caller reads only, on Sundays, from main', () => {
  const steps = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'backup-check.yml'), 'utf8');
  const on = steps.split(/\r?\n/).slice(steps.split(/\r?\n/).findIndex((l) => /^on:/.test(l)) + 1);
  const triggers = on.slice(0, on.findIndex((l) => /^\S/.test(l))).filter((l) => /^ {2}\S/.test(l)).map((l) => l.trim());
  assert.deepEqual(triggers, ['workflow_call:']);
  assert.ok(!/secrets\./.test(steps), 'no secret is used');
  assert.match(steps, /PM_CHECK_SIMULATE: \$\{\{ inputs\.simulate \}\}/);
  assert.match(steps, /node scripts\/backup-check\.mjs \.\.\/backups/);

  const caller = fs.readFileSync(path.join(ROOT, 'tools', 'check-copies.yml'), 'utf8');
  assert.match(caller, /^name: Проверка копий$/m);
  assert.match(caller, /^permissions:\r?\n {2}contents: read\r?\n(?! )/m);
  assert.match(caller, /cron: '17 4 \* \* 0'/);
  assert.match(caller, /uses: kukilvan\/project-manager-app\/\.github\/workflows\/backup-check\.yml@main/);
  assert.match(caller, /workflow_dispatch:/);
  assert.ok(!/secrets/.test(caller));
});
