// «Проект» tab: the card of the current project, the readiness bars per rack and the Google Drive and Sheets actions of the project.
// Under the bars, a red button with the number of open problems on points opens the list «Открытые проблемы» (problemlist.js).
// Talks to Google Drive and Sheets through google.js, managers.js, drivefolders.js and drawings.js (a stub in test mode), to backup.js for backups and to repo.js for read and write counters; points come from store.js.
import { withCreatorGuide, startTour } from '../tour/index.js';
import { projectWizard } from './wizard.js';
import { readsCount, readsToday, readsResetAt, DAILY_READ_LIMIT, writesToday, DAILY_WRITE_LIMIT } from '../repo.js';
import { state, currentProject, pointsSorted, infoOf, getRepo, ready } from '../store.js';
import { projectForm } from './projects.js';
import { pointForm, generatorForm } from './points.js';
import { lengthTotals } from '../../domain/points.js';
import { openToday } from './doh.js';
import { h, formModal, confirmDialog, toast } from '../ui.js';
import { getToken, realApi, clearToken } from '../google.js';
import { syncTable } from '../managers.js';
import { tablesOf, mainTable, withTable, readinessByCabinet, problemCounts } from '../../domain/index.js';
import { backupCount, runBackup, BACKUP_FOLDER, backupName } from '../backup.js';
import { liveProjects } from '../store.js';
import { filesIn } from '../drivefolders.js';
import { cacheGet, pushDrawing } from '../drawings.js';
import { memberLabel, memberNameByUid } from './members.js';
import { hint } from './guide.js';
import { exportExcel } from '../excel.js';
import { tr } from '../../i18n/index.js';
import { isPocketBase } from '../../edition.js';
import { backupAge } from '../../domain/sync.js';

// Test mode (?mem=1): a stub instead of Google; calls are recorded in window.__gcalls
function testApi() {
  const calls = (window.__gcalls = window.__gcalls || []); const files = (window.__gfiles = window.__gfiles || {});
  return {
    fileInfo: async (id) => { calls.push(['fileInfo', id]); return files[id] || null; },
    create: async (title) => { const id = `FILE${Object.keys(files).length + 1}`; files[id] = { id, name: title }; calls.push(['create', title]); return files[id]; },
    share: async (id, email) => { calls.push(['share', id, email]); },
    rename: async (id, name) => { calls.push(['rename', id, name]); files[id].name = name; },
    sheetsOf: async (id) => { calls.push(['sheetsOf', id]); return [{ sheetId: 0, title: 'Sheet1', gridProperties: { rowCount: 1000, columnCount: 26 } }]; },
    batch: async (id, requests) => { calls.push(['batch', id, requests]); return {}; },
    write: async (id, data) => { calls.push(['write', id, data]); },
  };
}
let syncing = false;
export async function backupNow(retried = false) {
  const p = currentProject(); if (!p || syncing) return;
  if (!ready()) { toast('Данные проекта ещё загружаются — подождите немного и повторите'); return; }
  const n = backupCount(state.data);
  if (p.backupCount > 20 && n < p.backupCount * 0.5 && !(await confirmDialog(`В проекте сейчас записей ${n}, а в прошлой копии было ${p.backupCount}. Копия за сегодня заменит прошлую. Всё равно сохранить?`))) return;
  syncing = true;
  try {
    toast('Сохраняю резервную копию на Диск…');
    let api;
    if (new URLSearchParams(location.search).get('mem')) { const t = testApi(); api = { folder: async () => 'F', putJson: async (...a) => { window.__gcalls.push(['putJson', ...a]); return 'X'; } }; void t; }
    else api = realApi(await getToken('backup'));
    const res = await runBackup(api, p, state.data, new Date(), state.shared);
    getRepo().saveProject(p.id, res.patch);
    toast(res.message);
  } catch (e) {
    if (e.status === 401 && retried !== true) { clearToken(); syncing = false; toast('Доступ Google истёк — запрашиваю заново…'); return backupNow(true); }
    toast(`Не получилось: ${e.message || e}`); console.error('backup', e);
  } finally { syncing = false; }
}
// «📁 Разложить файлы по папкам»: drawings, sheets and backups of all projects go to «Менеджер проектов / <project> / …» on Drive.
// Drive does not let one move files created by other members — they stay with them.
export async function organizeDrive(retried = false) {
  if (syncing) return; syncing = true;
  try {
    toast('Раскладываю файлы на Диске по папкам проектов…');
    const api = realApi(await getToken('folders')); let moved = 0; let uploaded = 0; const missing = [];
    for (const p of liveProjects()) {
      // drawings that exist only on the device (not uploaded to Drive): upload them if the file is on this device
      for (const d of (p.drawings || []).filter((x) => !x.fileId && !x.deleted)) {
        const buf = await cacheGet(d.id);
        if (!buf) { missing.push(d.title || d.name); continue; }
        try { await pushDrawing(d, buf, p); uploaded++; } catch (e) { console.warn('push', e); missing.push(d.title || d.name); }
      }
      for (const d of (p.drawings || []).filter((x) => x.fileId && !x.deleted)) if (await api.placeIn(d.fileId, p, 'drawings')) moved++;
      for (const t of (p.tables || []).filter((x) => x.fileId)) if (await api.placeIn(t.fileId, p, t.inFolder ? 'managers' : '')) moved++; // the sheets for management stay in their shared folder
      const prefix = backupName(p, new Date()).replace(/ \d{4}-\d{2}-\d{2}\.json$/, ' ');
      const olds = (await filesIn(api.req, BACKUP_FOLDER, prefix)).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f.name.slice(prefix.length)));
      for (const f of olds) if (await api.placeIn(f.id, p, 'backups')) moved++;
      await api.projectFolder(p);  // every project has a folder, even without files
    }
    toast(`${tr(`Готово: переложено файлов — ${moved}`)}${uploaded ? `, ${tr(`загружено чертежей — ${uploaded}`)}` : ''}. ${tr('Всё в папке «Менеджер проектов» на Диске.')}${missing.length ? ` ${tr(`Нет на этом устройстве (загрузите с того, где добавляли): ${missing.join(', ')}`)}` : ''}`);
  } catch (e) {
    if (e.status === 401 && retried !== true) { clearToken(); syncing = false; return organizeDrive(true); }
    toast(`Не получилось: ${e.message || e}`); console.error('folders', e);
  } finally { syncing = false; }
}
// Updates one management sheet (by the id of its profile)
export async function updateTable(tableId, retried = false) {
  const p = currentProject(); if (!p || syncing) return;
  const table = tablesOf(p).find((t) => t.id === tableId) || mainTable(p);
  syncing = true;
  try {
    toast(`Обновляю таблицу «${table.name}»…`);
    const api = new URLSearchParams(location.search).get('mem') ? testApi() : realApi(await getToken(`table:${table.id}`));
    const res = await syncTable(api, p, state.ctx, table, { uid: getRepo().user.uid, nameOf: (u) => memberNameByUid(p, u), shareWith: p.serverEmail || '' });
    getRepo().saveProject(p.id, { tables: withTable(p, table.id, { ...res.patch, serverError: '' }) });
    toast(res.message);
  } catch (e) {
    if (e.status === 401 && retried !== true) { clearToken(); syncing = false; toast('Доступ Google истёк — запрашиваю заново…'); return updateTable(tableId, true); }
    const msg = e.code === 'auth/popup-blocked' ? 'Браузер заблокировал окно разрешения Google' : e.code === 'auth/popup-closed-by-user' ? 'Окно разрешения закрыто'
      : e.status === 403 ? `Нет доступа (${e.message}). Включены ли Google Drive API и Google Sheets API?` : e.message || String(e);
    if (e.patch && Object.keys(e.patch).length) getRepo().saveProject(p.id, { tables: withTable(p, table.id, e.patch) });
    toast(`Не получилось: ${msg}`); console.error('table sync', e);
  } finally { syncing = false; }
}
// The main sheet (the button on the «Проект» tab)
export const updateManagerTable = (retried) => updateTable(mainTable(currentProject()).id, retried);

export function statusClass(status) {
  if (status === 'Неисправна') return 'pill st-bad';
  if (status === 'Проверена' || status === 'Установлена') return 'pill st-ok';
  if (status === 'Новая') return 'pill';
  return 'pill st-mid';
}

// Readiness bars per rack: the color goes smoothly from red through yellow to green
function readiness() {
  const rows = readinessByCabinet(state.ctx, infoOf);
  if (!rows.length) return null;
  return h('div', { class: 'ready' }, rows.map((r) => {
    const k = r.total ? r.done / r.total : 0; const hue = Math.round(k * 120);
    const bar = h('div', { class: 'ready-bar' },
      h('div', { class: 'ready-fill', style: { width: `${Math.round(k * 100)}%` } }),
      h('span', { class: 'ready-name' }, r.cabinet ? `Шкаф ${r.cabinet}` : 'Без шкафа'),
      h('span', { class: 'ready-num' }, `${r.done} из ${r.total}`));
    bar.style.setProperty('--h', hue);
    return bar;
  }));
}

// Under the readiness bars: a button with the number of open problems of the project that opens their list (nothing when there are none)
function problemsLine() {
  const c = problemCounts([...state.ctx.points.values()], state.ctx);
  if (!c.marks) return null;
  return h('button', { type: 'button', class: 'prob-btn', onclick: () => import('./problemlist.js').then((m) => m.problemListModal()) },
    h('span', { class: 'grow' }, h('span', {}, '⚠ Открытые проблемы'), c.points < c.marks ? h('small', {}, `точек: ${c.points}`) : null),
    h('b', {}, c.marks), h('b', { 'aria-hidden': 'true' }, '›'));
}

function summary(ui) {
  const ctx = state.ctx; const rows = new Map();
  pointsSorted().forEach((pt) => {
    const info = infoOf(pt);
    const r = rows.get(pt.typeId) || { total: 0, pulled: 0, installed: 0, checked: 0, bad: 0 };
    r.total += 1; if (info.pulled) r.pulled += 1;
    if (info.install === 'Установлено' || info.checked) r.installed += 1;
    if (info.checked) r.checked += 1; if (info.status === 'Неисправна') r.bad += 1;
    rows.set(pt.typeId, r);
  });
  if (!rows.size) return hint(ui, 'Точек пока нет. Сначала создайте все точки проекта по плану заказчика: вкладка «Точки» → «➕ Добавить точки» → «Группа новых точек» создаёт их (например, 1A-01 … 1A-24).', 'points', '📖 Как добавить точки');
  const sum = [...rows.values()].reduce((a, r) => ({ total: a.total + r.total, pulled: a.pulled + r.pulled, installed: a.installed + r.installed, checked: a.checked + r.checked, bad: a.bad + r.bad }), { total: 0, pulled: 0, installed: 0, checked: 0, bad: 0 });
  const line = (name, r, bold) => h('tr', {}, h('td', {}, bold ? h('b', {}, name) : name), ...['total', 'pulled', 'installed', 'checked'].map((k) => h('td', {}, bold ? h('b', {}, r[k]) : r[k])));
  return h('div', {},
    h('table', { class: 'sum' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Тип'), h('th', {}, 'Всего'), h('th', {}, 'Протянуто'), h('th', {}, 'Установлено'), h('th', {}, 'Проверено'))),
      h('tbody', {}, [...rows.entries()].map(([t, r]) => line(t, r)), line('Итого', sum, true))),
    sum.bad ? h('div', { class: 'pill st-bad', style: { marginTop: '8px' } }, `Неисправных: ${sum.bad}`) : null,
    h('div', { class: 'mut', style: { marginTop: '6px' } }, ctxMetres(ctx)));
}
function ctxMetres() {
  const { withLength, total, meters } = lengthTotals(pointsSorted(), (pt) => infoOf(pt).metrage);
  return meters ? `Точек с длиной: ${withLength} из ${total} · метраж: ${meters} м` : `Точек с длиной: ${withLength} из ${total}`;
}

// Database reads: how much of the daily limit is left (for this device) and when the limit resets
function readsLine() {
  const used = readsToday(); const left = Math.max(0, DAILY_READ_LIMIT - used);
  const at = readsResetAt(); const hhmm = at.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const day = at.toDateString() === new Date().toDateString() ? 'сегодня' : 'завтра';
  const w = Math.max(0, DAILY_WRITE_LIMIT - writesToday());
  return `📈 Чтений базы: осталось ${left.toLocaleString('ru-RU')} из ${DAILY_READ_LIMIT.toLocaleString('ru-RU')} (с этого телефона; за этот запуск ${readsCount()}). Записей осталось ${w.toLocaleString('ru-RU')} из ${DAILY_WRITE_LIMIT.toLocaleString('ru-RU')}. Лимит сбросится ${day} в ${hhmm}`;
}

// The auto-backup on the server: when the last one was made; red if it is old — nightly on the NAS copy (red after 2 days), every 2 days on Firebase
// (red after 4)
function autoBackupLine(p) {
  const age = backupAge(p.serverBackupAt, Date.now(), { nas: isPocketBase() });
  if (!age) return h('div', { class: 'mut', style: { width: '100%' } }, 'Автокопия на сервере ещё не запускалась');
  const when = new Date(p.serverBackupAt).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
  return h('div', { class: age.stale ? 'pill st-bad' : 'mut', style: { width: '100%' } }, age.stale ? `⚠️ Автокопия не делалась ${Math.floor(age.days)} дн. (последняя: ${when})` : `🛡 Автокопия на сервере: ${when}`);
}

export function projectView(ui) {
  const p = currentProject();
  if (!p) {
    return h('div', { class: 'empty' }, h('p', {}, 'У вас пока нет проекта.'),
      h('button', { onclick: () => withCreatorGuide(() => projectWizard(ui)) }, '➕ Создать проект'),
      h('div', { style: { marginTop: '10px' } }, h('button', { class: 'sec', onclick: () => startTour(ui, 'all') }, '🎓 Пройти обучение')));
  }
  const go = (label, fn, extra = {}) => h('button', { class: 'sec', style: { margin: 0, ...extra }, onclick: fn }, label);
  return h('div', {},
    h('div', { class: 'card', style: { padding: '6px 12px' } }, h('div', { style: { fontSize: '16px', fontWeight: 700 } }, p.name)),
    h('div', { class: 'card' },
      h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' } },
        go('📝 Сегодня', () => openToday(ui)),
        go('🧵 Протяжки', () => import('./pullview.js').then((m) => m.openPulls())),
        go('🗺 План', () => import('./planmodal.js').then((m) => m.planModal()))),
      h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '8px' } },
        go('🧾 Что осталось', () => import('./points.js').then((m) => m.remainingModal())),
        go('📊 Таблицы', () => ui.open('sheets')),
        go('🗄 Шкафы и шилют', () => ui.open('racks')))),
    h('div', { class: 'card' }, h('b', {}, 'Точки'), readiness(), problemsLine(), h('div', { style: { marginTop: '8px' } }, summary(ui))),
    h('div', { class: 'btns' },
      autoBackupLine(p),
      // the NAS copy has no daily limits to count
      isPocketBase() ? null : h('div', { class: 'mut', style: { width: '100%' } }, readsLine())));
}
