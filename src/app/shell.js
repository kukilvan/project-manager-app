// The shell: top bar, bottom bar of 5 tabs, the menu, screen switching, and the status badges (waiting to send, waiting to read, rejected by the server).
// Subscribes to store.js and repo.js status callbacks, starts the shared pool, the shared lists, door pool, manuals, the starter set and the urgent to-dos (the circle on their tab), and resumes the Drive/Sheets action after an iPhone return from Google.
// Created by main.js once the user is known; every screen of src/app/views is opened from here.
import { racksView } from './views/racks.js';
import { sheetsView } from './views/sheetslist.js';
import { projectWizard } from './views/wizard.js';
import { startPool } from './pool.js';
import { seedStarterPool } from './starter.js';
import { APP_NAME, connection, isLocal, setAdminEmail } from '../edition.js';
import { LANGS, lang, setLang, addTranslations, addOwnNames } from '../i18n/index.js';
import { startManuals } from './manuals.js';
import { startDoorPool } from './doorpool.js';
import { startShared } from './shared.js';
import { h, openModal, toast, confirmDialog, setShortcutsProvider } from './ui.js';
import { currentShortcuts } from './views/latinfix.js';
setShortcutsProvider(() => currentShortcuts());
setSnapProvider((id, data) => entryLine({ ...(state.ctx?.entries.get(id) || {}), ...data, id }, state.ctx, 'ru'));
import { nav, demo, state, subscribe, currentProject, ready, getRepo, setCurrentProject, pendingCount } from './store.js';
import { projectsView, projectForm } from './views/projects.js';
import { settingsView, refView, REFS, auditModal, refreshApp } from './views/settings.js';
import { membersView } from './views/members.js';
import { PENDING } from './google.js';
import { onPendingChange, onReadChange, readStatus, readsResetAt, setSnapProvider, rejectedList, onRejectedChange, dropRejected, onWriteWarn, DAILY_WRITE_LIMIT } from './repo.js';
import { asText } from '../log.js';
import { entryLine, rejectReason, ownNameMap } from '../domain/index.js';
import { ownRejected } from '../domain/sync.js';
import { makeWorker } from './views/tohnitview.js';
import { assignOnPlan } from './views/planassign.js';
// for browser checks (like window.__pz)
if (typeof window !== 'undefined') window.__pzPlanTools = { assignOnPlan, makeWorker };
// test mode (?mem=1): access to the data for browser checks
if (typeof window !== 'undefined' && new URLSearchParams(location.search).has('mem')) window.__pzTest = { state, getRepo, currentProject, setCurrentProject, setAdminEmail };
import { themeLabel, setTheme, nextTheme } from './theme.js';
import { projectView, updateManagerTable, updateTable, backupNow, organizeDrive } from './views/project.js';
import { meterView } from './views/points.js';
import { logView } from './views/log.js';
import { dohView } from './views/doh.js';
import { todosView, repaintTodos } from './views/todos.js';
import { urgentWindow } from './views/urgenttodos.js';
import { startUrgent, urgentCircle, paintIcon, onTick } from './urgent.js';
import { journalView } from './views/journal.js';
import { importView } from './views/import.js';
import { historyView } from './views/history.js';
import { monthView } from './views/month.js';
import { tablesView } from './views/tables.js';
import { contactsView, leaveContacts } from './views/contacts.js';
import { leaveWorkCatalog } from './views/worklist.js';
import { photosView } from './views/photos.js';
import { makePhotoFiles, ensurePhotoFiles } from './photocopy.js';
import { maybeOfferTour, withCreatorGuide, startTour } from './tour/index.js';
import { guideView, guideTitle, openGuide, maybeWelcome } from './views/guide.js';
import { exportExcel } from './excel.js';
import { mainTable } from '../domain/index.js';

const TABS = [
  ['project', 'Проект', '🏗'], ['meter', 'Точки', '📏'], ['todos', 'Дела и заметки', '✅'], ['doh', 'Отчёты', '📝'], ['settings', 'Ещё', '⚙️'],
];
const SCREEN_TITLES = { projects: 'Все проекты', month: 'Отчёт за месяц', journal: 'История', history: 'Откат записей', import: 'Импорт', ref: 'Справочник', members: 'Участники', tables: 'Для руководства', contacts: 'Контакты', photos: 'Фото проекта', racks: 'Шкафы и шилют', sheets: 'Таблицы', guide: 'Как пользоваться', log: 'Журнал событий' };

// server (the NAS copy only, src/app/pb/screens.js): { banner — an element shown under the top bar on every screen, openConnection(),
// readStatus(), onReadChange(fn) }; without it the Firestore texts, counters and read state are used
export function createShell({ user, onLogout, diag, server = null }) {
  const root = document.getElementById('app');
  const ui = { tab: 'project', screen: null, go, open, back: () => { ui.screen = null; render(); }, render };
  nav.ui = ui;
  function go(tab) { ui.tab = tab; ui.screen = null; render(); window.scrollTo(0, 0); }
  function open(screen) { ui.screen = screen; render(); window.scrollTo(0, 0); }

  function menu() {
    const p = currentProject();
    const item = (label, fn) => h('button', { class: 'menu-item', onclick: () => { close(); fn(); } }, label);
    // sections are collapsed by default; a tap on the heading expands / collapses
    const section = (title, items) => {
      const list = h('div', { style: { display: 'none' } }, ...items.filter(Boolean));
      const mark = h('span', {}, '▸ ');
      const head = h('div', { class: 'group', style: { position: 'static', paddingInlineStart: '4px', cursor: 'pointer', userSelect: 'none' },
        onclick: () => { const on = list.style.display === 'none'; list.style.display = on ? '' : 'none'; mark.textContent = on ? '▾ ' : '▸ '; } }, mark, title);
      return h('div', {}, head, list);
    };
    const close = openModal('Меню', h('div', {},
      section('Проект', [
      item('📁 Все проекты', () => open('projects')),
      p ? item('✏️ Редактировать проект', () => projectForm(p, ui)) : null,
      p ? item('👥 Участники', () => open('members')) : null,
      item('➕ Новый проект', () => withCreatorGuide(() => projectWizard(ui))),
      p ? item('📒 История', () => open('journal')) : null,
      p ? item('🕘 Откат записей', () => open('history')) : null,
      p ? item('📅 Отчёт за месяц', () => open('month')) : null]),
      section('Руководства', [
      item('🎓 Тур по приложению', () => startTour(ui, 'all')),
      item('📖 Как пользоваться приложением', () => openGuide(ui)),
      item('📚 Шпаргалка (инструкции)', () => openGuide(ui, null, 'manuals')),
      item('🔤 Словарик', () => openGuide(ui, null, 'dict'))]),
      section('Настройки', [
      item(`🎨 Тема: ${themeLabel()} → ${themeLabel(nextTheme())}`, () => { setTheme(nextTheme()); render(); }),
      item(`🌐 Язык: ${LANGS.find(([k]) => k === lang())[1]}`, langModal),
      item(`🔄 Обновить приложение (версия ${typeof __VERSION__ !== 'undefined' ? __VERSION__ : 'dev'}, сборка ${typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev'})`, refreshApp)]),
      section('Данные', [
      isLocal() ? item('☁️ Своя база: работа с коллегами', () => import('./setup.js').then((m) => m.openWizardScreen())) : null,
      server ? item('🔌 Подключение к базе', server.openConnection) : connection() ? item('🔌 Подключение к базе', () => import('./setup.js').then((m) => m.connectionModal(onLogout))) : null,
      item('🧾 Журнал событий', () => open('log')),
      p ? item('🔄 Обновить таблицу для руководства', updateManagerTable) : null,
      p && mainTable(p).link ? item('📊 Открыть таблицу руководства', () => window.open(mainTable(p).link, '_blank')) : null,
      p ? item(p.backupAt ? `💾 Резервная копия на Диск (последняя: ${new Date(p.backupAt).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })})` : '💾 Резервная копия на Диск', backupNow) : null,
      p ? item('📁 Разложить файлы на Диске по папкам', organizeDrive) : null,
      p ? item('📊 Выгрузить всё в Excel', exportExcel) : null,
      p ? item('🩺 Проверка справочников', auditModal) : null,
      p ? item('📥 Импорт данных (замена всего проекта)', () => open('import')) : null]),
      h('div', { class: 'mut', style: { padding: '10px 4px' } }, user.displayName || user.email),
      item(isLocal() ? '🔄 Сменить режим работы' : '🚪 Выйти', onLogout)));
  }

  function langModal() {
    const close = openModal('Язык', h('div', {}, ...LANGS.map(([k, name]) => h('button', { class: k === lang() ? '' : 'sec', style: { display: 'block', width: '100%', marginBottom: '8px' }, onclick: () => { close(); if (k !== lang()) setLang(k); } }, name))));
  }

  function invitesBanner() {
    if (!state.invitations.length) return null;
    return h('div', {}, state.invitations.map((p) => h('div', { class: 'card', style: { borderColor: 'var(--accent, #0ea5e9)' } },
      h('b', {}, `Вас приглашают в проект «${p.name}»`),
      h('div', { class: 'mut' }, `От: ${p.memberEmails?.[0] || '—'}${p.object ? ` · ${p.object}` : ''}`),
      h('div', { class: 'btns' },
        h('button', { onclick: () => { getRepo().acceptInvite(p); setCurrentProject(p.id, { pending: true }); ui.go('project'); } }, 'Принять'),
        h('button', { class: 'sec', onclick: () => getRepo().declineInvite(p) }, 'Отклонить')))));
  }

  function content() {
    if (ui.screen !== 'contacts') leaveContacts();
    if (ui.screen !== 'ref') leaveWorkCatalog();
    if (ui.screen === 'log') return logView(ui, diag);
    if (!state.projectsLoaded) return h('div', { class: 'empty' }, 'Загрузка…');
    if (ui.screen === 'projects') return projectsView(ui);
    if (ui.screen === 'guide') return guideView(ui);   // the guide needs no project (KI-21)
    if (!currentProject()) return projectView(ui); // «Создать проект»
    if (!ready()) return h('div', { class: 'empty' }, 'Загрузка данных проекта…');
    if (ui.screen === 'sheets') return sheetsView(ui);
    if (ui.screen === 'ref') return refView();
    if (ui.screen === 'members') return membersView(ui);
    if (ui.screen === 'tables') return tablesView(ui);
    if (ui.screen === 'contacts') return contactsView();
    if (ui.screen === 'photos') return photosView();
    if (ui.screen === 'racks') return racksView(ui);
    if (ui.screen === 'month') return monthView(ui);
    if (ui.screen === 'history') return historyView(ui);
    if (ui.screen === 'journal') return journalView(ui);
    if (ui.screen === 'import') return importView();
    switch (ui.tab) {
      case 'project': return projectView(ui);
      case 'meter': return meterView(ui);
      case 'doh': return dohView(ui);
      case 'settings': return settingsView(ui);
      case 'todos': return todosView();
      case 'journal': return journalView(ui);
      default: return h('div', {});
    }
  }

  // the «⬆ N» badge: records that have not reached the server yet. If online and they hang for more than a minute and a half — red
  let pendingSince = 0; let badge = null;
  const paintBadge = () => {
    const n = pendingCount();
    if (!n) { pendingSince = 0; if (badge) badge.style.display = 'none'; return n; }
    if (!pendingSince) pendingSince = Date.now();
    if (badge) {
      badge.style.display = ''; badge.textContent = `⬆ ${n}`; badge.title = `Ждут отправки на сервер: ${n}`;
      badge.className = `pill ${state.online && Date.now() - pendingSince > 90000 ? 'err' : 'warn'}`;
    }
    return n;
  };
  function pendingBadge() {
    badge = h('span', { class: 'pill warn', style: { display: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }, onclick: () => {
      const n = pendingCount();
      const stuck = server ? `Ждут отправки: ${n}. Если число не уменьшается — откройте ☰ → «🔌 Подключение к базе».` : `Ждут отправки: ${n}. Если число не уменьшается — проверьте связь или лимит базы (Проект → «Чтений базы»)`;
      toast(!n ? 'Всё отправлено на сервер' : state.online ? stuck : `Ждут отправки: ${n}. Они уйдут на сервер сами, когда появится интернет`);
    } });
    paintBadge();
    return badge;
  }
  // «⬇ N»: how many sections still wait for the server's answer (reading). Red — an error (e.g. the limit) or waiting more than 30 seconds online
  let rbadge = null;
  const LIMIT_CODES = ['resource-exhausted'];   // Firestore only: the NAS copy has no daily limit and never shows «⬇ лимит»
  const reading = () => (server ? server.readStatus() : readStatus());
  const paintRead = () => {
    if (!rbadge) return;
    const r = reading(); const n = r.waiting + r.failed.length;
    if (!n) { rbadge.style.display = 'none'; return; }
    const slow = state.online && r.waiting && Date.now() - r.since > 30000;
    const limit = r.failed.some((x) => LIMIT_CODES.includes(x.code));
    rbadge.style.display = ''; rbadge.textContent = limit ? '⬇ лимит' : r.failed.length ? `⬇ ошибка` : `⬇ ${r.waiting}`;
    rbadge.className = `pill ${r.failed.length || slow ? 'err' : 'warn'}`;
  };
  function readBadge() {
    rbadge = h('span', { class: 'pill warn', style: { display: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }, onclick: () => {
      const r = reading(); const hhmm = readsResetAt().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
      if (r.failed.some((x) => LIMIT_CODES.includes(x.code))) { toast(`Исчерпан суточный лимит чтения базы. Новые данные с сервера не приходят до ${hhmm}; приложение работает на том, что уже есть на устройстве, записи копятся и уйдут позже`); return; }
      if (r.failed.length) { toast(`Не удалось прочитать с сервера: ${r.failed.map((x) => `${x.label} (${x.code})`).join(', ')}`); return; }
      if (!r.waiting) { toast('Всё получено с сервера'); return; }
      const wait = server ? `Ждём данные с сервера: ${r.waiting} разд. Пока показано то, что есть на устройстве.` : `Ждём данные с сервера: ${r.waiting} разд. Пока показано то, что есть на устройстве. Если долго не уходит — слабая связь или лимит базы (сбросится в ${hhmm})`;
      toast(state.online ? wait : `Ждём данные с сервера: ${r.waiting} разд. Придут, когда появится интернет`);
    } });
    paintRead();
    return rbadge;
  }
  // «⚠ N»: records the server did not accept. They are kept on the phone — you can find the cause and retry
  let xbadge = null;
  const refusedList = () => ownRejected(rejectedList(), user.uid);   // another account's refused writes wait for it (KI-9)
  const paintRej = () => { if (!xbadge) return; const n = refusedList().length; xbadge.style.display = n ? '' : 'none'; xbadge.textContent = `⚠ ${n}`; xbadge.title = `Сервер не принял записей: ${n}`; };
  function rejectedModal() {
    const box = h('div', {}); const repo = getRepo();
    const when = (t) => new Date(t).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
    const colls = (it) => [...new Set(it.writes.map((w) => w.coll).filter((c) => c !== 'history'))].join(', ');
    const draw = () => {
      const list = refusedList();
      if (!list.length) { box.replaceChildren(h('div', { class: 'empty' }, 'Всё принято сервером.')); return; }
      box.replaceChildren(
        h('div', { class: 'mut' }, 'Эти записи сервер не принял: на телефоне они сохранены, но другие их не видят. Устраните причину и нажмите «Повторить».'),
        ...list.map((it) => { const r = rejectReason(it.code, repo.backend.kind); return h('div', { class: 'card', style: { margin: '8px 0' } },
          h('b', {}, r.title), h('div', { class: 'mut', style: { fontSize: '13px' } }, `${when(it.at)} · разделы: ${colls(it) || '—'} · код: ${it.code || '—'}`),
          h('div', { style: { margin: '6px 0' } }, r.fix),
          h('button', { class: 'sec', onclick: async () => { if (await confirmDialog('Удалить эту запись из списка? Она не попадёт на сервер никогда.', { yes: 'Удалить', danger: true })) { dropRejected(it.id); draw(); } } }, 'Не нужна — удалить')); }),
        h('div', { class: 'btns' },
          h('button', { onclick: () => { const n = repo.retryRejected(); toast(`Отправляю повторно: ${n}`); setTimeout(draw, 1500); } }, '🔁 Повторить все'),
          h('button', { class: 'sec', onclick: async () => { try { await navigator.clipboard.writeText(asText()); toast('Журнал скопирован — пришлите его'); } catch { toast('Не удалось скопировать — «Меню → Журнал событий»'); } } }, '📋 Скопировать журнал')));
    };
    draw(); const off = onRejectedChange(() => draw());
    openModal('⚠ Не принято сервером', box, { onClose: () => off() });
  }
  function rejectedBadge() {
    xbadge = h('span', { class: 'pill err', style: { display: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }, onclick: rejectedModal });
    paintRej(); return xbadge;
  }
  onRejectedChange(paintRej);
  if (!server) onWriteWarn((lvl, n) => toast(lvl >= 0.95 ? `⚠ Записей за сутки: ${n.toLocaleString('ru-RU')} из ${DAILY_WRITE_LIMIT.toLocaleString('ru-RU')} — лимит почти исчерпан. Дальше записи могут не приниматься до 10:00.` : `Записей за сутки: ${n.toLocaleString('ru-RU')} из ${DAILY_WRITE_LIMIT.toLocaleString('ru-RU')} (80% лимита). Большие операции лучше отложить до 10:00.`));
  setInterval(() => { paintBadge(); paintRead(); }, 5000);
  onPendingChange(paintBadge); if (server) server.onReadChange(paintRead); else onReadChange(paintRead);

  // «онлайн» / «офлайн»
  let opill = null;
  const paintOnline = () => { if (!opill) return; opill.className = `pill ${state.online ? 'ok' : 'warn'}`; opill.textContent = state.online ? 'онлайн' : 'офлайн'; };
  // the circle on «Дела и заметки»: the color of the nearest urgent to-do of all projects
  let todosTab = null; let circle = null;
  const paintCircle = () => {
    paintIcon();
    if (!todosTab) return;
    const c = urgentCircle();
    circle.style.display = c ? '' : 'none'; if (c) circle.style.background = c.color;
    if (c) todosTab.setAttribute('aria-label', `Дела и заметки. Срочных: ${c.count}`); else todosTab.removeAttribute('aria-label');
  };
  const tabButton = ([id, label, icon]) => {
    const dot = id === 'todos' ? h('span', { class: 'due-dot' }) : null;
    const b = h('button', { class: !ui.screen && ui.tab === id ? 'on' : '', onclick: () => go(id) }, h('span', { class: 'tab-ic' }, icon, dot), h('br'), h('small', {}, label));
    if (dot) { todosTab = b; circle = dot; }
    return b;
  };

  function render() {
    // the field of «Дела и заметки» is being typed in: only what is around it changes
    if (ui.tab === 'todos' && !ui.screen && repaintTodos()) { paintBadge(); paintRead(); paintRej(); paintOnline(); paintCircle(); return; }
    const p = currentProject();
    const title = ui.screen === 'ref' ? REFS[state.settingsRef]?.title : ui.screen === 'guide' ? guideTitle() : ui.screen ? SCREEN_TITLES[ui.screen] : (p?.name || APP_NAME);
    root.replaceChildren(
      h('div', { class: 'topbar' },
        ui.screen ? h('button', { class: 'sec', onclick: () => ui.back() }, '←') : h('button', { class: 'sec', onclick: menu }, '☰'),
        h('div', { class: 'title' }, title),
        rejectedBadge(),
        readBadge(),
        pendingBadge(),
        opill = h('span', {}),
        ui.screen ? null : h('button', { class: 'sec', onclick: menu }, '⋯')),
      h('div', { class: ui.screen === 'racks' ? 'wrap wide' : 'wrap' }, server?.banner, invitesBanner(), content()),
      h('nav', {}, TABS.map(tabButton)));
    paintOnline(); paintCircle();
  }

  window.addEventListener('online', () => { state.online = true; render(); });
  window.addEventListener('offline', () => { state.online = false; render(); });
  // Hebrew: names from the project's catalogs (including those added by hand) are taken from their Hebrew fields;
  // English: the owner's own English names (`nameEn`) go first, the dictionary stays the fallback
  let lastCtx = null;
  const ctxNames = () => {
    const c = state.ctx; if (!c || c === lastCtx || lang() === 'ru') return; lastCtx = c;
    if (lang() === 'en') { addOwnNames(ownNameMap(c)); return; }
    const m = {};
    // deleted works too: old records keep their names
    [c.goneWorks, c.catalog].forEach((l) => l?.forEach((x) => { if (x.name && x.nameHe) m[x.name] = x.nameHe; }));
    c.types?.forEach((x) => { if (x.nameHe) m[x.id] = x.nameHe; });
    c.devices?.forEach((x) => { if (x.name && x.nameHe) m[x.name] = x.nameHe; });
    c.cables?.forEach((x) => { if (x.nameHe) m[x.id] = x.nameHe; });
    [c.units, c.culprits, c.delayReasons].forEach((l) => l?.forEach((x) => { if (x.he) m[x.id] = x.he; }));
    // problems of the shared list: names and ready descriptions
    c.problems?.forEach((x) => { if (x.name && x.nameHe) m[x.name] = x.nameHe; (x.descs || []).forEach((d) => { if (d.ru && d.he) m[d.ru] = d.he; }); });
    c.roles?.forEach((x) => { if (x.name && x.nameHe) m[x.name] = x.nameHe; });
    addTranslations(m);
  };
  const unsub = subscribe(() => { ctxNames(); render(); if (ready() && !demo.on) { maybeWelcome(ui, user); maybeOfferTour(ui); if (currentProject()?.serverEmail) { import('./views/managersfolder.js').then((m) => m.ensureServerAccess()).catch(() => {}); ensurePhotoFiles(); } } });
  startPool(); startShared(); startDoorPool(); startManuals(); seedStarterPool();  // shared pool: listen, the administrator's inbox, sending what is new from the project
  render();
  const offTick = onTick(() => { if (ui.tab === 'todos' && !ui.screen) render(); else paintCircle(); });
  const stopUrgent = startUrgent({ show: urgentWindow, serverReading: server ? () => server.readStatus().waiting > 0 : undefined });

  // Return from Google after access was granted (iPhone): wait for the project to load and run the pending action (by default the management sheet update)
  try {
    if (localStorage.getItem(PENDING)) {
      let tries = 0;
      const timer = setInterval(() => {
        tries += 1;
        let ok = false; try { ok = !!JSON.parse(localStorage.getItem('pz_gtoken') || 'null'); } catch { /* ok */ }
        if (ok && state.projectsLoaded && currentProject() && ready()) { clearInterval(timer); const what = localStorage.getItem(PENDING); localStorage.removeItem(PENDING); (what === 'backup' ? backupNow : what === 'folders' ? organizeDrive : what === 'mfolder' ? () => import('./views/managersfolder.js').then((m) => m.updateManagersFolder()) : what === 'drawing' ? () => {} : what === 'racks' ? () => import('./views/racktable.js').then((m) => m.generateRackTable()) : what === 'photofiles' ? () => makePhotoFiles() : what === 'sheets' ? () => import('./views/sheetslist.js').then((m) => m.addSheetsFlow()) : what.startsWith('table:') ? () => updateTable(what.slice(6)) : updateManagerTable)(); }
        else if (tries > 60) { clearInterval(timer); localStorage.removeItem(PENDING); }
      }, 500);
    }
  } catch { /* no storage */ }
  return { destroy: () => { unsub(); offTick(); stopUrgent(); } };
}
