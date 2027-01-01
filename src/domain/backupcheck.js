// Rules of the copy check: the seven weekly checks of the off-site copies in `polevoy-backups` and their Russian summary (stage 5 spec § 2.2, § 2.3; photos: spec 13 § 10).
// Pure: no files, no network. scripts/backup-check.mjs reads the folders, runs the throwaway PocketBase for check 4 and hands the results here;
// tests/backup-check.test.js checks the rules on synthetic folders. The summary carries names, collection names, keys and counts, never document values.
//
// Contents:
// - folders — FOLDER_RE, folderTime, folderLabel, newestFolder, weekEarlierFolder
// - the checks — checkFresh (1), checkSource (2), checkReadable (3), restoreResult (4), liveCounts and checkShrink (5), checkSize (6), checkPhotos (7)
// - the summary — summarize (lines and the overall state), toMarkdown, numbers num / mb / gb

import { COPY_DAYS } from './photocopy.js';

export const FOLDER_RE = /^\d{4}-\d{2}-\d{2}_\d{4}$/;
export const FRESH_HOURS = 30;
export const WEEK_DAYS = 6;
export const SHRINK_SHARE = 0.1;
export const SHRINK_DOCS = 20;
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const MAX_REPO_KB = 4 * 1024 * 1024;
export const MAX_DIFF_LINES = 20;
export const SOURCE = 'pocketbase';
export const PHOTO_DAYS = COPY_DAYS;

const HOUR = 3600e3;
const DAY = 24 * HOUR;

export const TITLES = ['Свежая копия', 'С домашнего сервера', 'Читается', 'Восстанавливается', 'Не стала меньше', 'Помещается в GitHub', 'Фото на Диске'];

// ---------- numbers ----------

// 17912 → «17 912» (a no-break space between groups)
export const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const dec = (x) => (x < 10 ? (Math.round(x * 10) / 10) : Math.round(x)).toString().replace('.', ',');
export const mb = (bytes) => `${dec(bytes / (1024 * 1024))} МБ`;
// a repository size in KB: in GB, below 0.1 GB in MB («45 МБ», «0,7 ГБ»)
export const gb = (kb) => (kb < 0.1 * 1024 * 1024 ? mb(kb * 1024) : `${dec(kb / (1024 * 1024))} ГБ`);

// ---------- folders ----------

// UTC time (ms) of a backup folder name «2026-12-13_0130»; NaN for another name
export function folderTime(name) {
  if (!FOLDER_RE.test(String(name))) return NaN;
  const s = String(name);
  return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), +s.slice(11, 13), +s.slice(13, 15));
}
// «2026-12-13 01:30»
export const folderLabel = (name) => `${name.slice(0, 10)} ${name.slice(11, 13)}:${name.slice(13, 15)}`;

const dated = (names) => names.filter((n) => FOLDER_RE.test(n)).sort();
// the newest backup folder among names, or null
export function newestFolder(names) { const d = dated(names); return d.length ? d[d.length - 1] : null; }
// the newest folder at least WEEK_DAYS days older than `newest`, or null
export function weekEarlierFolder(names, newest) {
  const limit = folderTime(newest) - WEEK_DAYS * DAY;
  const d = dated(names).filter((n) => folderTime(n) <= limit);
  return d.length ? d[d.length - 1] : null;
}

// ---------- the checks: each returns { state: 'ok' | 'bad' | 'skip', text } ----------

const ok = (i, text) => ({ state: 'ok', text: `${TITLES[i]}: ${text}` });
const bad = (i, text) => ({ state: 'bad', text: `${TITLES[i]}: ${text}` });
export const skip = (i, why) => ({ state: 'skip', text: `${TITLES[i]}: пропущено, ${why}` });

// 1. The newest folder is at most FRESH_HOURS hours old at `now` (ms)
export function checkFresh(newest, now) {
  const h = Math.max(0, Math.floor((now - folderTime(newest)) / HOUR));
  const at = `${folderLabel(newest)} UTC`;
  return now - folderTime(newest) > FRESH_HOURS * HOUR
    ? bad(0, `последняя — ${at}, ${h} ч назад. Ночные копии не делаются`)
    : ok(0, `${at} (${h} ч назад)`);
}

// 2. Every full copy of the newest folder was made by the NAS. fulls: [{ name, json }] (parsed «(полная).json» files)
// (a file that did not parse is check 3's)
export function checkSource(fulls) {
  if (!fulls.length) return bad(1, 'нет — в папке нет копий проектов');
  const read = fulls.filter((f) => !f.error);
  if (!read.length) return skip(1, 'копии не читаются (проверка 3)');
  const other = read.find((f) => !f.json || f.json.source !== SOURCE);
  return other
    ? bad(1, `нет — файл «${other.name}» сделан не домашним сервером. Не включена ли задача «Server backup» на GitHub?`)
    : ok(1, 'да');
}

const countsOf = (data) => { const c = {}; Object.keys(data || {}).sort().forEach((k) => { c[k] = Array.isArray(data[k]) ? data[k].length : 0; }); return c; };
const sameCounts = (a, b) => {
  const ka = Object.keys(a || {}).sort(); const kb = Object.keys(b).sort();
  return ka.length === kb.length && ka.every((k, i) => k === kb[i] && a[k] === b[k]);
};

// 3. Every JSON file parses and «ИТОГ.json» names the projects and counts the full copies hold.
// files: [{ name, json | undefined, error: bool }] — every *.json of the folder; «ИТОГ.json» is { at, projects: [{ id, name, counts }] }
export function checkReadable(files) {
  const broken = files.find((f) => f.error);
  if (broken) return bad(2, `файл «${broken.name}» повреждён`);
  const fulls = files.filter((f) => f.name.endsWith('(полная).json'));
  if (!fulls.length) return bad(2, 'в папке нет копий проектов');
  const sum = files.find((f) => f.name === 'ИТОГ.json');
  if (!sum) return bad(2, 'нет файла «ИТОГ.json»');
  const listed = new Map(((sum.json && sum.json.projects) || []).map((p) => [String(p.id), p]));
  for (const f of fulls) {
    const p = f.json && f.json.project;
    if (!f.json || f.json.format !== 'polevoy-full-1' || !p || !p.id) return bad(2, `файл «${f.name}» повреждён`);
    const l = listed.get(String(p.id));
    if (!l || l.name !== p.name || !sameCounts(l.counts, countsOf(f.json.data))) return bad(2, `ИТОГ.json не совпадает с файлами (${p.name || p.id})`);
    listed.delete(String(p.id));
  }
  if (listed.size) { const [l] = listed.values(); return bad(2, `ИТОГ.json не совпадает с файлами (${l.name || l.id})`); }
  const projects = fulls.length;
  return ok(2, `${files.length} ${plural(files.length, 'файл', 'файла', 'файлов')}, ${projects} ${plural(projects, 'проект', 'проекта', 'проектов')}`);
}

export function plural(n, one, few, many) {
  const a = Math.abs(n) % 100; const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
}

// An e-mail inside a key (the `allowed` collection, invitations) is shown as «<почта>»: the summary names no people
const safeKey = (k) => String(k).replace(/[^\s@«»]+@[^\s@«»]+/g, '<почта>').slice(0, 80);
const WHAT = { missing: 'нет на сервере', extra: 'лишний', changed: 'отличается' };

// 4. The restore into a throwaway PocketBase. r: { docs, reason?, diffs: [{ where, key, what }] } — reason is the first failing step
// (the runner words it without server texts or values); no reason and no diffs = green. Returns the check with `lines` (at most MAX_DIFF_LINES).
export function restoreResult(r) {
  const diffs = r.diffs || [];
  if (!r.reason && !diffs.length) return ok(3, `${num(r.docs || 0)} ${plural(r.docs || 0, 'документ записан', 'документа записаны', 'документов записаны')} и совпали`);
  const c = bad(3, `нет — ${r.reason || 'документы отличаются от копии'}; различий: ${num(diffs.length)}`);
  c.lines = diffs.slice(0, MAX_DIFF_LINES).map((d) => `${safeKey(d.where)} ${safeKey(d.key)}: ${WHAT[d.what] || d.what}`);
  if (diffs.length > MAX_DIFF_LINES) c.lines.push(`… и ещё ${num(diffs.length - MAX_DIFF_LINES)}`);
  return c;
}

// The live documents of a project's data per collection: history left out (the cleanup removes year-old entries on purpose), `deleted: true` not counted
export function liveCounts(data) {
  const out = {};
  Object.keys(data || {}).forEach((k) => { if (k !== 'history') out[k] = (Array.isArray(data[k]) ? data[k] : []).filter((d) => !(d && d.deleted === true)).length; });
  return out;
}

// 5. Nothing got much smaller against the week-earlier folder. newest / older: [{ id, name, live: {coll: n} }]; olderName: its folder name or null
export function checkShrink(newest, older, olderName) {
  if (!olderName) return skip(4, 'нет копии недельной давности');
  const now = new Map(newest.map((p) => [String(p.id), p]));
  const problems = [];
  for (const o of older) {
    const n = now.get(String(o.id));
    if (!n) { problems.push(`проект «${o.name || o.id}» пропал из копии`); continue; }
    Object.keys(o.live || {}).sort().forEach((c) => {
      const was = o.live[c]; const is = (n.live || {})[c] || 0;
      if (was - is > SHRINK_DOCS && (was - is) / was > SHRINK_SHARE) problems.push(`«${n.name || n.id}», ${c}: было ${num(was)}, стало ${num(is)}`);
    });
  }
  return problems.length
    ? bad(4, `${problems.join('; ')}. Если вы удаляли это сами — всё в порядке`)
    : ok(4, `сравнено с копией ${folderLabel(olderName)}`);
}

// 6. The files and the repository fit GitHub. sizes: [{ name, bytes }] of the newest folder; repoKb: number or null (unknown)
export function checkSize(sizes, repoKb) {
  const big = sizes.reduce((m, f) => (!m || f.bytes > m.bytes ? f : m), null);
  if (big && big.bytes > MAX_FILE_BYTES) return bad(5, `файл «${big.name}» — ${mb(big.bytes)}, GitHub не примет больше 100 МБ`);
  const known = Number.isFinite(repoKb) && repoKb > 0;
  if (known && repoKb > MAX_REPO_KB) return bad(5, `репозиторий ${gb(repoKb)} — близко к пределу GitHub`);
  return ok(5, `самый большой файл ${mb(big ? big.bytes : 0)}, ${known ? `репозиторий ${gb(repoKb)}` : 'размер репозитория не узнать — пропущено'}`);
}

// 7. The photos have a fresh copy on the Drive. photos: the field of «ИТОГ.json» ({ files, copied, at, since }, src/domain/photocopy.js copySummary), written by the night
// of the folder about the copy of the night before; nothing in a copy made before that field, or by a source without photos
export function checkPhotos(photos, now) {
  if (!photos) return skip(6, 'в копии нет сведений о фото');
  const { files = 0, copied = 0, at = null, since = null } = photos;
  if (!files) return skip(6, 'фото нет');
  const late = (iso) => !(now - Date.parse(iso) <= PHOTO_DAYS * DAY);   // a broken date is late too
  const n = `${num(copied)} из ${num(files)}`;
  if (at) return late(at) ? bad(6, `копия не обновлялась с ${at.slice(0, 10)}, в ней ${n}`) : ok(6, `копия от ${at.slice(0, 10)}, в ней ${n}`);
  return late(since) ? bad(6, `в копии ${n}. Откройте в приложении «Ещё» → «Фото проекта»: там написано, чего не хватает`) : skip(6, 'первые фото появились меньше трёх дней назад');
}

// ---------- the summary ----------

export const HEAD = { ok: '✅ Копии в порядке', bad: '❌ С копиями проблема', error: '⚠️ Проверка не запустилась' };
export const TRIAL = '🧪 Пробный запуск: поломка показана нарочно, копии не трогались.';
export const TAIL = {
  bad: 'Что делать: откройте сессию проекта «Менеджер проектов» и пришлите снимок этой страницы (ВОССТАНОВЛЕНИЕ.md, § 3.4).',
  error: 'Копии не проверены из-за сбоя GitHub или сети. Проверка повторится в следующее воскресенье; если так два раза подряд — сообщите в сессию проекта.',
};
const MARK = { ok: '✓', bad: '✗', skip: '—' };

// { state: 'ok' | 'bad' | 'error', code: 0 | 1 | 2, trial, head, checks: [{ state, text, lines? }], why?, tail? } of the seven checks;
// error = (a part of) the check could not run (`why`: a short reason without values), then checks may be empty; a red check still wins
export function summarize({ checks = [], simulate = false, error = null }) {
  const state = checks.some((c) => c.state === 'bad') ? 'bad' : error ? 'error' : 'ok';
  return {
    state, code: state === 'ok' ? 0 : state === 'bad' ? 1 : 2,
    trial: simulate ? TRIAL : null, head: HEAD[state],
    checks: checks.map((c) => ({ ...c, mark: MARK[c.state] })),
    why: error || null, tail: TAIL[state] || null,
  };
}

// The summary as plain lines (the log)
export function toLines(s) {
  const out = [];
  if (s.trial) out.push(s.trial);
  out.push(s.head);
  if (s.why) out.push(`Причина: ${s.why}`);
  s.checks.forEach((c) => { out.push(`${c.mark} ${c.text}`); (c.lines || []).forEach((l) => out.push(`    ${l}`)); });
  if (s.tail) out.push(s.tail);
  return out;
}

const esc = (t) => String(t).replace(/[<>&]/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[ch]).replace(/([\\`*_[\]#|])/g, '\\$1');

// The summary as Markdown for GITHUB_STEP_SUMMARY (the run's page)
export function toMarkdown(s) {
  const out = [];
  if (s.trial) out.push(esc(s.trial), '');
  out.push(`### ${esc(s.head)}`, '');
  if (s.why) out.push(`Причина: ${esc(s.why)}`, '');
  s.checks.forEach((c) => { out.push(`- ${c.mark} ${esc(c.text)}`); (c.lines || []).forEach((l) => out.push(`  - ${esc(l)}`)); });
  if (s.checks.length) out.push('');
  if (s.tail) out.push(esc(s.tail), '');
  return out.join('\n');
}
