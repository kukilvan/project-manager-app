// Urgent to-dos over the projects: the list every screen shows, the circle on the tab «Дела и заметки», the number on the app's icon and when the morning window opens (spec 12 § 2.5).
// Reads the to-dos of every living project from store.js (on the Firebase copy — of the open one only) and the end of the working day from the user's prefs; the rules are src/domain/urgent.js,
// the rows and windows are views/urgenttodos.js. Started by shell.js. Holds the phone's reminders (src/app/pb/push.js), plugged in by pbstart.js on the NAS copy only. The day of the last morning window is kept in localStorage `pz.urgentShown.<uid>`.
import { allTodos, allTodosLoaded, demo, getRepo, liveProjects } from './store.js';
import { openUrgent, byDeadline, dueColor, dueCount, clockTime, morningDay, DEFAULT_DAY_END, DEFAULT_REMIND_AT } from '../domain/index.js';
import { isField } from './keyboard.js';
import { tourActive } from './tour/engine.js';

const REPAINT_MS = 5 * 60000;   // the words and the color change with the time
const SERVER_WAIT_MS = 10000;   // the first read after a start is waited for no longer
const RETRY_MS = 500;

/** The end of the working day of this person, «14:00» */
export const dayEnd = () => clockTime(getRepo()?.prefs?.dayEnd, DEFAULT_DAY_END);
/** The hour of this person's reminders, «07:30» */
export const remindAt = () => clockTime(getRepo()?.prefs?.remindAt, DEFAULT_REMIND_AT);

let phone = null;
/** The reminders on this phone: createPush() of src/app/pb/push.js; null on the copies that cannot send them (Firebase, on the device) */
export const setReminders = (r) => { phone = r; };
export const reminders = () => phone;

/** Open urgent to-dos of every living project, the nearest deadline first: [{ …to-do, projectId, projectName }] */
export function urgentTodos() {
  const names = new Map(liveProjects().map((p) => [p.id, p.name || '']));
  return byDeadline(openUrgent(allTodos()).filter((t) => names.has(t.projectId)), dayEnd()).map((t) => ({ ...t, projectName: names.get(t.projectId) }));
}
/** The circle on the tab: the color of the nearest deadline and how many there are; null — no urgent to-dos */
export function urgentCircle() {
  const list = urgentTodos();
  return list.length ? { color: dueColor(list[0], Date.now(), dayEnd()), count: list.length } : null;
}

// The number on the app's icon: to-dos of today and earlier days, over all projects. An iPhone shows it once notifications are allowed.
// `iconNumber` — what was set last; a reminder changes the icon behind our back, so a return to the app sets it anew
let iconNumber = null;
export function paintIcon() {
  if (!navigator.setAppBadge || demo.on || !allTodosLoaded()) return;
  const n = dueCount(urgentTodos(), Date.now());
  if (n === iconNumber) return;
  iconNumber = n;
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}

const ticks = new Set();
/** fn is called every 5 minutes and on a return to the app; returns the unsubscribe function */
export const onTick = (fn) => { ticks.add(fn); return () => ticks.delete(fn); };

// ---------- the morning window ----------
const shownKey = () => `pz.urgentShown.${getRepo()?.user.uid}`;
let shownHere = '';   // for a device without storage
const lastShown = () => { try { return localStorage.getItem(shownKey()) || shownHere; } catch { return shownHere; } };
const setShown = (day) => { shownHere = day; try { localStorage.setItem(shownKey(), day); } catch { /* no access */ } };

const busy = () => !!document.getElementById('modal-root')?.children.length || isField(document.activeElement) || tourActive();

/**
 * Starts the ticks and the morning window; returns the stop function. show() opens the window; serverReading() — the first read after the start is still going on (the NAS copy).
 * A start and a return to the app are the two moments the window may open at. Such a moment lasts until the data is there; then the window opens, or, when the person
 * is already busy, nothing happens until the next one. With nothing to show the day counts as shown all the same (D9).
 */
export function startUrgent({ show, serverReading = () => false }) {
  const startedAt = Date.now();
  let timer = null;
  const dataThere = () => allTodosLoaded() && (!serverReading() || Date.now() - startedAt >= SERVER_WAIT_MS);
  function look() {
    clearTimeout(timer); timer = null;
    if (demo.on || document.visibilityState === 'hidden') return;   // the next return comes here again
    const day = morningDay(Date.now());
    if (lastShown() === day) return;
    if (!dataThere()) { timer = setTimeout(look, RETRY_MS); return; }
    if (busy()) return;
    setShown(day);
    if (urgentTodos().length) show();
  }
  const tick = () => { paintIcon(); ticks.forEach((fn) => fn()); };
  const onVisible = () => { if (document.visibilityState !== 'visible') return; iconNumber = null; tick(); look(); };
  const every = setInterval(tick, REPAINT_MS);
  document.addEventListener('visibilitychange', onVisible);
  look();
  return () => { clearTimeout(timer); clearInterval(every); document.removeEventListener('visibilitychange', onVisible); };
}
