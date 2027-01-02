// Management folder «Для руководства»: a view-only shared Google Drive folder of a project with its management sheets, numbered drawings and problem list.
// Anyone with the link can view it. The drawings are separate copies with their own names and a Hebrew legend, where a click on a point opens its row of the main sheet. Updated by the «🔄 Обновить всё сейчас» button and by the server every night (when something changed; the problem list while problems are open).
// Talks to Google Drive through google.js and drawings.js, builds the sheets with managers.js and racktablecore.js and the problem list with src/domain/problemfolder.js and the tohnit worker, and keeps its state in project.managers (repo.saveProject).
// The drawings carry their photos only with the box «Фото на чертежах» (`managers.photos`, ADR 0032): whoever has the link sees them.
import { h, toast } from '../ui.js';
import { state, getRepo, currentProject } from '../store.js';
import { tablesOf, withTable, rowLinks, PROBLEMS_FILE, folderProblems, folderHash, folderInput, withPresentChoices, managerName } from '../../domain/index.js';
import { getToken, realApi, clearToken, storedTokenValid } from '../google.js';
import { syncTable } from '../managers.js';
import { syncRackTable, rackAuto, RACK_TITLE } from '../racktablecore.js';
import { memberNameByUid } from './members.js';
import { drawingsOf, drawingTitle, loadDrawing, putNumbered, shareWithServer, updateDrawing } from '../drawings.js';
import { build, withLost } from './plannumbers.js';
import { liveCard } from './livecard.js';
import { makeWorker } from './tohnitview.js';
import { info, warn } from '../../log.js';

// Hebrew legend for the management folder
export const HE_LEGEND = true;  // translations checked by Ivan on 2026-10-17
const D = 'https://www.googleapis.com/drive/v3/files';
const mgr = (p) => p.managers || {};
const when = (iso) => new Date(iso).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });

function saveMgr(patch) { const p = currentProject(); getRepo().saveProject(p.id, { managers: { ...mgr(p), ...patch } }); }
function saveMgrDrawing(id, patch) { const p = currentProject(); const ds = { ...(mgr(p).drawings || {}) }; ds[id] = { ...(ds[id] || {}), ...patch }; saveMgr({ drawings: ds }); }

// The night makes the problem list anew: the server writes the file and reads every drawing, a problem may be marked on any of them. → { server, read: [fileId] } of managers.problems
async function shareProblems(p, mp) {
  const read = new Set(mp.server === p.serverEmail ? mp.read || [] : []);
  if (mp.server !== p.serverEmail) await shareWithServer(mp.fileId, p.serverEmail, 'writer');
  for (const d of drawingsOf(p)) {
    if (!d.fileId || read.has(d.fileId)) continue;
    try { await shareWithServer(d.fileId, p.serverEmail, 'reader'); read.add(d.fileId); } catch (e) { console.warn('server access', e); }
  }
  return { server: p.serverEmail, read: [...read] };
}
const unshared = (p, mp) => !!(mp?.on && mp.fileId) && (mp.server !== p.serverEmail || drawingsOf(p).some((d) => d.fileId && !(mp.read || []).includes(d.fileId)));

// «תקלות פתוחות.pdf» with every open problem of the project, made here and put into the folder. → the fields of managers.problems
async function makeProblemList(p, mp) {
  const ctx = state.ctx; const now = Date.now(); const t0 = performance.now();
  const list = folderProblems(ctx, p); const hash = folderHash(list, { ctx, project: p, now });
  const wk = makeWorker(); let open = null; let lost = 0; const { files } = getRepo();
  try {
    const input = await folderInput(list, { ctx, project: p, now,
      // a drawing that was never sent to Drive and is not on this phone: its cards say so
      bytesOf: async (d) => { try { return await loadDrawing(d); } catch (e) { if (!d.fileId) return null; throw e; } },
      roomsOf: async (d, bytes, page, height, marks) => {
        if (open !== d.id) { await wk.call('openDoc', { data: bytes }); open = d.id; }
        return (await wk.call('rooms', { page, height, marks })).found;
      },
      // a photo that has not come from its phone yet is left out; the night makes the file anew
      photoOf: async (ph, side) => {
        const blob = await files?.get(ph.file).catch(() => null);
        try { if (blob) return await wk.call('photo', { data: await blob.arrayBuffer(), arrows: ph.arrows, side }); } catch (e) { warn('Список проблем: фото не прочитано', e.message); }
        lost += 1; return null;
      },
      onError: (d, e) => warn('Список проблем: комнаты не найдены', `${drawingTitle(d)}: ${e.message}`) });
    const bytes = await wk.call('problems', { input });
    const id = await putNumbered(PROBLEMS_FILE, bytes, p, mp.fileId || '', 'managers');
    if (!id) return mp;
    info(`Список проблем в папке: проблем ${list.rows.length}, ${Math.round(performance.now() - t0)} мс, ${Math.round(bytes.length / 1024)} КБ${lost ? `, без фото: ${lost}` : ''}`);
    return { ...mp, fileId: id, hash, at: new Date().toISOString(), error: '', ...(id === mp.fileId ? {} : { server: '', read: [] }) };
  } finally { wk.stop(); }
}

// Quietly give the server (the nightly update) access to files placed before the server wrote its address into the project
// (for example, the project was made by the wizard and the management folder was made the same day). Only if Google permission is already granted.
const accessDone = new Set();
export async function ensureServerAccess(p = currentProject()) {
  if (!p?.serverEmail || !storedTokenValid()) return;
  const ds = drawingsOf(p); const key = `${p.id}:${p.serverEmail}:${ds.map((d) => d.fileId || '').join()}`; if (accessDone.has(key)) return;
  const mds = { ...(mgr(p).drawings || {}) };
  const needNum = ds.filter((d) => d.numberedFileId && d.numberedServer !== p.serverEmail);
  const needMgr = ds.filter((d) => mds[d.id]?.fileId && mds[d.id].server !== p.serverEmail);
  const needList = unshared(p, mgr(p).problems);
  accessDone.add(key); if (!needNum.length && !needMgr.length && !needList) return;
  let changed = false;
  for (const d of needNum) { try { await shareWithServer(d.numberedFileId, p.serverEmail, 'writer'); await shareWithServer(d.fileId, p.serverEmail, 'reader'); updateDrawing(d.id, { numberedServer: p.serverEmail }); } catch (e) { console.warn('server access', e); } }
  for (const d of needMgr) { try { await shareWithServer(mds[d.id].fileId, p.serverEmail, 'writer'); await shareWithServer(d.fileId, p.serverEmail, 'reader'); mds[d.id] = { ...mds[d.id], server: p.serverEmail }; changed = true; } catch (e) { console.warn('server access', e); } }
  let got = null;
  if (needList) { try { got = await shareProblems(p, mgr(p).problems); } catch (e) { console.warn('server access', e); } }
  // one write: a second one could be built on the project as it was before the first
  if (changed || got) {
    const m = mgr(currentProject());
    getRepo().saveProject(p.id, { managers: { ...m, ...(changed ? { drawings: mds } : {}), ...(got ? { problems: { ...m.problems, ...got } } : {}) } });
  }
}

let busy = false;
export async function updateManagersFolder(retried = false) {
  const p = currentProject(); if (!p || busy) return; busy = true;
  try {
    toast('Обновляю папку для руководства…');
    const api = realApi(await getToken('mfolder'));
    // folder and public link
    const folder = await api.projectFolder(p, 'managers');
    const m = { ...mgr(p) };
    if (m.folderId !== folder || !m.shared) { await api.req('POST', `${D}/${folder}/permissions?fields=id`, { role: 'reader', type: 'anyone' }); m.shared = true; }
    m.folderId = folder; m.link = `https://drive.google.com/drive/folders/${folder}`;
    getRepo().saveProject(p.id, { managers: m });
    // sheets
    let nt = 0; const synced = {};
    for (const t of tablesOf(p)) {
      if (!t.inFolder && !t.fileId) continue;
      if (!t.inFolder && (t.placedKind ?? '') !== 'managers') continue;
      try {
        const res = await syncTable(api, p, state.ctx, t, { uid: getRepo().user.uid, nameOf: (u) => memberNameByUid(p, u), shareWith: p.serverEmail || '' });
        synced[t.id] = res.patch; getRepo().saveProject(p.id, { tables: withTable(currentProject(), t.id, { ...res.patch, serverError: '' }) }); if (t.inFolder) nt++;
      } catch (e) {
        // a file made before the failure is remembered, so the next press does not make another; it is still empty, so no links to it in this run
        if (e.patch && Object.keys(e.patch).length) getRepo().saveProject(p.id, { tables: withTable(currentProject(), t.id, e.patch) });
        if (e.patch?.fileId) synced[t.id] = { fileId: '' };
        toast(`Таблица «${t.name}»: ${e.message}`);
      }
    }
    // rack and shilut sheet (plan + shilut)
    let nr = 0;
    if (rackAuto(currentProject())) {
      try {
        const cur = currentProject(); const pf = getRepo().prefs || {};
        const rt = { ...cur.rackTable, prefs: { models: pf.panelModels || [], colors: pf.shilutColors || [] } };
        const r = await syncRackTable(api, { ...cur, rackTable: rt }, state.ctx, { uid: getRepo().user.uid, nameOf: (u) => memberNameByUid(cur, u), shareWith: cur.serverEmail || '' });
        getRepo().saveProject(p.id, { rackTable: { ...rt, ...r.patch, serverError: '' } }); nr = 1;
      } catch (e) { if (e.patch) getRepo().saveProject(p.id, { rackTable: { ...currentProject().rackTable, ...e.patch } }); toast(`«${RACK_TITLE}»: ${e.message}`); }
    }
    // drawings; the sheets just made or moved above are put in by hand: the saved project may reach `state` a moment later
    const cur = currentProject(); const links = rowLinks({ ...cur, tables: tablesOf(cur).map((t) => ({ ...t, ...synced[t.id] })) }, state.ctx);
    let nd = 0; let lost = 0; const ds = { ...(m.drawings || {}) };
    for (const d of drawingsOf(p)) {
      const md = ds[d.id]; if (!md?.on) continue;
      try {
        const name = managerName(d, md); const buf = await loadDrawing(d);
        const r = await build(d, buf, { title: name, lang: HE_LEGEND ? 'he' : 'ru', quiet: true, manager: true, links, withPhotos: !!mgr(currentProject()).photos }); if (!r) continue;
        const id = await putNumbered(`${name}.pdf`, r.out, p, md.fileId || '', 'managers');
        const patch = { fileId: id, hash: r.hash, at: new Date().toISOString(), error: '', lang: HE_LEGEND ? 'he' : 'ru', lost: r.lost }; lost += r.lost;
        if (p.serverEmail && md.server !== p.serverEmail) { try { await shareWithServer(id, p.serverEmail, 'writer'); await shareWithServer(d.fileId, p.serverEmail, 'reader'); patch.server = p.serverEmail; } catch (e) { console.warn('share', e); } }
        ds[d.id] = { ...md, ...patch }; nd++;
      } catch (e) { ds[d.id] = { ...md, error: String(e.message || e).slice(0, 200) }; toast(`«${drawingTitle(d)}»: ${e.message}`); }
    }
    // the problem list
    let mp = mgr(p).problems; let np = 0;
    if (mp?.on) {
      try {
        mp = await makeProblemList(p, mp); np = 1;
        if (p.serverEmail && unshared(p, mp)) { try { mp = { ...mp, ...await shareProblems(p, mp) }; } catch (e) { console.warn('share', e); } }
      } catch (e) { mp = { ...mp, error: String(e.message || e).slice(0, 200) }; toast(`«Список проблем (PDF)»: ${e.message}`); warn('Список проблем: не получился', e.message); }
    }
    saveMgr(withPresentChoices({ ...m, drawings: ds, ...(mp ? { problems: mp } : {}) }, mgr(currentProject())));   // the boxes may have been changed meanwhile
    toast(withLost(`Папка для руководства обновлена: таблиц ${nt}${nr ? ' + шкафы и шилют' : ''}, тохнитов ${nd}${np ? ' + список проблем' : ''}`, lost), lost ? 6000 : undefined);
  } catch (e) {
    if (e.status === 401 && retried !== true) { clearToken(); busy = false; return updateManagersFolder(true); }
    toast(`Не получилось: ${e.message || e}`); console.error('managers folder', e);
  } finally { busy = false; }
}

/** The block on the «Для руководства» screen, with the card of the live page on top */
export function managersFolderCard(ui) {
  const p = currentProject(); const m = mgr(p);
  const copy = async () => { try { await navigator.clipboard.writeText(m.link); toast('Ссылка скопирована'); } catch { prompt('Скопируйте ссылку', m.link); } };
  const rows = drawingsOf(p).map((d) => {
    const md = (m.drawings || {})[d.id] || {};
    const cb = h('input', { type: 'checkbox', checked: !!md.on, disabled: !d.fileId, onchange: () => saveMgrDrawing(d.id, { on: cb.checked }) });
    const name = h('input', { value: md.name || '', placeholder: drawingTitle(d).replace(/\.pdf$/i, ''), style: { flex: 1, minWidth: '160px' }, onchange: () => saveMgrDrawing(d.id, { name: name.value.trim() }) });
    return h('div', { style: { padding: '8px 0', borderTop: '1px solid var(--line)' } },
      h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } }, h('label', { class: 'pickrow', style: { margin: 0 } }, cb, h('span', {}, drawingTitle(d))), name),
      h('small', { class: md.error ? '' : 'mut', style: md.error ? { color: '#ff453a' } : {} },
        !d.fileId ? 'Сначала отправьте чертёж на Диск (в плане «⬆ На Диск»)' : md.error ? `Ошибка: ${md.error}` : md.at ? `В папке, обновлён ${when(md.at)}` : md.on ? 'Появится в папке после «🔄 Обновить всё сейчас»' : 'Не в папке'));
  });
  // photos are there only with a file store
  const photoBox = h('input', { type: 'checkbox', checked: !!m.photos, onchange: () => saveMgr({ photos: photoBox.checked }) });
  const mp = m.problems || {};
  const listBox = h('input', { type: 'checkbox', checked: !!mp.on, onchange: () => saveMgr({ problems: { ...mgr(currentProject()).problems, on: listBox.checked } }) });
  const listState = !mp.on ? (mp.fileId ? 'Больше не обновляется, но файл остался в папке. Если он там не нужен, удалите его на Диске.' : 'Не в папке')
    : mp.error ? `Ошибка: ${mp.error}` : mp.at ? `В папке, обновлён ${when(mp.at)}` : 'Появится в папке после «🔄 Обновить всё сейчас»';
  return h('div', {},
    liveCard(),
    h('div', { class: 'card' },
      h('div', { style: { fontWeight: 700, fontSize: '16px' } }, '📁 Папка для руководства'),
      h('div', { class: 'mut', style: { margin: '4px 0' } }, 'Одна ссылка на папку Google Диска: в ней отмеченные ниже таблицы, тохниты с номерами и список проблем. ⚠ Таблицы при каждом обновлении пересобираются заново: то, что вы добавили в них руками, пропадёт. Смотреть может любой, у кого есть ссылка. Каждую ночь сервер обновляет их, если что-то поменялось.'),
      m.link ? h('div', { style: { wordBreak: 'break-all', margin: '6px 0', fontSize: '13px' } }, m.link) : h('div', { class: 'mut' }, 'Папка появится после первого «🔄 Обновить всё сейчас».'),
      h('div', { class: 'btns' },
        h('button', { onclick: () => updateManagersFolder() }, '🔄 Обновить всё сейчас'),
        m.link ? h('button', { class: 'sec', onclick: copy }, '📋 Скопировать ссылку') : null,
        m.link ? h('button', { class: 'sec', onclick: () => window.open(m.link, '_blank') }, '🔗 Открыть') : null)),
    h('div', { class: 'card' },
      h('div', { style: { fontWeight: 700 } }, '🗺 Тохниты в папке'),
      h('div', { class: 'mut', style: { margin: '4px 0' } }, 'Отметьте, какие тохниты с номерами положить в папку, и задайте им название (можно на иврите). Это отдельные копии — ваши «Чертежи с номерами» не меняются.'),
      getRepo().live ? h('div', { class: 'mut', style: { margin: '4px 0' } }, 'Эти же чертежи и названия видны на живой странице.') : null,
      rows.length && getRepo().files ? h('div', { style: { padding: '8px 0', borderTop: '1px solid var(--line)' } },
        h('label', { class: 'pickrow', style: { margin: 0 } }, photoBox, h('span', { style: { fontWeight: 700 } }, 'Фото на чертежах')),
        h('small', { class: 'mut' }, 'Фото увидит каждый, у кого есть ссылка на папку.')) : null,
      rows.length ? rows : h('div', { class: 'mut' }, 'В проекте пока нет чертежей')),
    h('div', { class: 'card' },
      h('label', { class: 'pickrow', style: { margin: 0 } }, listBox, h('span', { style: { fontWeight: 700 } }, 'Список проблем (PDF)')),
      h('small', { class: mp.on && mp.error ? '' : 'mut', style: mp.on && mp.error ? { color: '#ff453a' } : {} }, listState),
      h('div', { class: 'mut', style: { margin: '4px 0' } }, 'Со всеми открытыми проблемами, именами, телефонами и фото. Видят все, у кого есть ссылка на папку.')),
    p.rackTable?.fileId ? h('div', { class: 'card' }, h('div', { style: { fontWeight: 700 } }, `🗄 ${RACK_TITLE}`),
      h('div', { class: 'mut', style: { margin: '4px 0' } }, `Планы шкафов и шилют (создаётся в «Ещё → Шкафы и шилют»). ${p.rackTable.auto === false ? 'Автообновление выключено.' : 'Обновляется вместе с папкой и каждую ночь.'}${p.rackTable.at ? ` Обновлена ${when(p.rackTable.at)}.` : ''}`),
      p.rackTable.serverError ? h('div', { style: { color: '#ff453a', fontSize: '13px' } }, `Сервер: ${p.rackTable.serverError}`) : null,
      h('div', { class: 'btns' }, h('button', { class: 'sec', onclick: () => window.open(p.rackTable.link, '_blank') }, '🔗 Открыть'))) : null,
    h('div', { style: { fontWeight: 700, margin: '14px 2px 6px' } }, '📊 Таблицы'),
    void ui);
}
export const toggleTableInFolder = (t, on) => { const p = currentProject(); getRepo().saveProject(p.id, { tables: withTable(p, t.id, { inFolder: on }) }); };
