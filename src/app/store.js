// Application state: the user's projects, the data of the current project and the calculation context.
// Subscribes to the repo (repo.js listeners, cache-first) and rebuilds `state.ctx` with `buildContext` from src/domain; every screen reads from here.
// Also listens to `days` and `todos` of every living project: «Месяц» and the urgent to-dos (urgent.js) cover them all.
// The shared lists of the pool (delay reasons, culprits, problems, roles, looks of works) come in from shared.js through `setShared` and go into every context.
// The current project id is remembered in localStorage `pz.currentProject.<uid>`.
import { COLLECTIONS, collectionsOf, ownPendingCount } from './repo.js';
import { buildContext, pointInfo, comparePoints, sharedFrom } from '../domain/index.js';
import { info } from '../log.js';

const listeners = new Set();
let repo = null;
let unsubProjects = null;
let unsubColls = [];
let rebuildTimer = null;
const infoCache = new WeakMap();
let unsubInvites = null;
let unsubPrefs = null;
let unsubAllDays = new Map(); // days of all projects (for the «Месяц» tab)
const allDaysByProject = new Map();
let unsubAllTodos = new Map(); // to-dos of all projects (the urgent ones, urgent.js)
const allTodosByProject = new Map();

// `photos` stay empty where the repo has no file store: nobody listens to them there
function emptyData() { return Object.fromEntries([...COLLECTIONS, 'photos'].map((c) => [c, []])); }

export const state = {
  projects: [], currentProjectId: null, projectsLoaded: false,
  data: emptyData(), loaded: new Set(),
  ctx: null, online: navigator.onLine, pendingProjectId: null, invitations: [],
  shared: sharedFrom(),   // pool documents of the shared lists, deleted ones included (shared.js)
};

export const nav = { ui: null };
export const demo = { on: false };   // the tour's demo project is running (data in memory, not written to the server)   // app navigation (set by the shell) — for buttons in windows
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
/** A part of an open window that draws itself again when the data changes, for as long as it is on the screen */
export function redrawWhileOpen(el, paint) { const off = subscribe(() => { if (el.isConnected) paint(); else off(); }); }
const emit = () => listeners.forEach((fn) => fn());
export const notify = emit;
const storeKey = () => `pz.currentProject.${repo?.user.uid}`;

function rebuild() {
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(() => {
    const project = currentProject();
    state.ctx = project ? buildContext({ ...state.data, projects: [project], shared: state.shared }) : null;
    emit();
  }, 0);
}
// A shared list of the pool changed (shared.js): keep its documents and rebuild the context
export function setShared(kind, docs) { state.shared = { ...state.shared, [kind]: docs }; rebuild(); }

// How many records are not sent to the server yet: the largest of the live writes, the documents marked `_pending` (Firestore's hasPendingWrites)
// and the backend's own queue (the PocketBase write queue, which survives a restart; spec 4 § 3.6); on top of them the photos waiting to go (spec 13 § 7.3)
export const pendingCount = () => Math.max(ownPendingCount(),
  Object.values(state.data).reduce((n, arr) => n + arr.filter((d) => d._pending).length, 0) + (currentProject()?._pending ? 1 : 0),
  Number(repo?.backend?.queueCount?.()) || 0) + (repo?.files?.waiting() || 0);

export const liveProjects = () => state.projects.filter((p) => !p.deleted && !p.archived);
export const archivedProjects = () => state.projects.filter((p) => !p.deleted && p.archived);
export const deletedProjects = () => state.projects.filter((p) => p.deleted);
export const currentProject = () => state.projects.find((p) => p.id === state.currentProjectId && !p.deleted && !p.archived) || null;

function openProjectData(pid) {
  unsubColls.forEach((u) => u()); unsubColls = [];
  state.data = emptyData(); state.loaded = new Set();
  if (!pid) return;
  collectionsOf(repo).forEach((name) => {
    unsubColls.push(repo.listenColl(pid, name, (docs) => { state.data[name] = docs; state.loaded.add(name); rebuild(); }));
  });
}

export function setCurrentProject(pid, { pending = false } = {}) {
  if (pid === state.currentProjectId) return;
  state.currentProjectId = pid; state.pendingProjectId = pending ? pid : null;
  try { localStorage.setItem(storeKey(), pid || ''); } catch { /* storage not accessible */ }
  info(`Текущий проект: ${currentProject()?.name || '—'}`);
  openProjectData(pid); rebuild();
}

// One listener of a collection per living project; a project that went away takes its documents along
function syncAll(live, coll, unsubs, byProject, changed) {
  const ids = new Set(live.map((p) => p.id));
  unsubs.forEach((u, id) => { if (!ids.has(id)) { u(); unsubs.delete(id); byProject.delete(id); } });
  ids.forEach((id) => {
    if (unsubs.has(id)) return;
    unsubs.set(id, repo.listenColl(id, coll, (docs) => { byProject.set(id, docs); changed(id); }));
  });
}
export const allDays = () => [...allDaysByProject.entries()].flatMap(([pid, docs]) => docs.map((d) => ({ ...d, projectId: d.projectId || pid })));

// Firestore counts every read, so there only the open project's to-dos are known (coding-standards rule 6)
const onlyOpenProject = () => repo?.backend.kind === 'firestore';
let emitTimer = null;
const emitSoon = () => { clearTimeout(emitTimer); emitTimer = setTimeout(emit, 0); };
/** To-dos of every living project, deleted ones too: [{ …to-do, projectId }] */
export function allTodos() {
  const lists = onlyOpenProject() ? (currentProject() ? [[state.currentProjectId, state.data.todos]] : []) : [...allTodosByProject.entries()];
  return lists.flatMap(([pid, docs]) => docs.map((d) => ({ ...d, projectId: pid })));
}
/** The to-dos of every project allTodos() covers have been given at least once */
export const allTodosLoaded = () => state.projectsLoaded && (onlyOpenProject() ? !currentProject() || state.loaded.has('todos') : liveProjects().every((p) => allTodosByProject.has(p.id)));

export function start(r) {
  repo = r;
  unsubInvites = repo.listenInvitations((docs) => { state.invitations = docs; emit(); });
  unsubPrefs = repo.listenUserPrefs(() => emit());
  unsubProjects = repo.listenProjects((docs) => {
    state.projects = docs; state.projectsLoaded = true;
    const live = liveProjects();
    try { repo.allowEmails(live.flatMap((p) => [...(p.memberEmails || []), ...(p.invitedEmails || [])])); } catch { /* not critical */ }
    syncAll(live, 'days', unsubAllDays, allDaysByProject, emit);
    // a change of the open project repaints the screen by itself (rebuild)
    if (!onlyOpenProject()) syncAll(live, 'todos', unsubAllTodos, allTodosByProject, (id) => { if (id !== state.currentProjectId) emitSoon(); });
    // a project just created may not be in the list yet — do not leave it
    if (state.pendingProjectId && state.pendingProjectId === state.currentProjectId) {
      if (!live.some((p) => p.id === state.pendingProjectId)) { rebuild(); return; }
      state.pendingProjectId = null;
    }
    let saved = null; try { saved = localStorage.getItem(storeKey()); } catch { /* no access */ }
    const wanted = live.find((p) => p.id === state.currentProjectId)?.id || live.find((p) => p.id === saved)?.id
      || [...live].sort((a, b) => (b.lastWorkDate || b.createdAt || 0) - (a.lastWorkDate || a.createdAt || 0))[0]?.id || null;
    if (wanted !== state.currentProjectId) { state.currentProjectId = null; setCurrentProject(wanted); } else rebuild();
  });
}

export function stop() {
  unsubInvites?.(); unsubPrefs?.(); state.invitations = [];
  unsubProjects?.(); unsubColls.forEach((u) => u()); unsubColls = [];
  unsubAllDays.forEach((u) => u()); unsubAllDays = new Map(); allDaysByProject.clear();
  unsubAllTodos.forEach((u) => u()); unsubAllTodos = new Map(); allTodosByProject.clear();
  repo = null; state.projects = []; state.currentProjectId = null; state.projectsLoaded = false; state.ctx = null;
  state.data = emptyData(); state.loaded = new Set();
}

export const getRepo = () => repo;
export const ready = () => !!state.ctx && collectionsOf(repo).every((c) => state.loaded.has(c));

// Calculations for a point (cached for the lifetime of the context)
export function infoOf(point) {
  const ctx = state.ctx; if (!ctx) return null;
  let m = infoCache.get(ctx); if (!m) { m = new Map(); infoCache.set(ctx, m); }
  if (!m.has(point.id)) m.set(point.id, pointInfo(point, ctx));
  return m.get(point.id);
}
export const pointsSorted = () => (state.ctx ? [...state.ctx.points.values()].sort(comparePoints) : []);
