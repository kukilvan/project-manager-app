// The live page at /live/: takes the key from the address, opens its link, loads its files and puts the screen together (spec 14 § 6, ADR 0026, 0036).
// The link is session.js, the other kept links others.js, what the phone keeps keep.js, the files loading.js, the screen view.js, plan.js (with the search), card.js, photos.js and hint.js.
// A page apart from the app on the same address: it has its own build (vite.live.config.js), its own service worker (sw.js) and store, and takes from the app only src/domain/ and the drawing helpers (coding standard 19).
// The key stays after «#» in the address: the icon on the home screen needs it there. `history.state` remembers through a restart that the page was started anew for a format it does not know, and that it was opened by «🔗 Открыть» of the app.
import './style.css';
import { openKeep } from './keep.js';
import { createAsk, createTake, keyOf } from './server.js';
import { createSession } from './session.js';
import { askOthers, keptLinks } from './others.js';
import { hintOf } from './hint.js';
import { createLoader, loadLine } from './loading.js';
import { readPack } from './pack.js';
import { createPlan } from './plan.js';
import { createCard } from './card.js';
import { createPhotos, isPhoto } from './photos.js';
import { createView, firstTab } from './view.js';
import { LANGS } from './texts.js';
import { mousePc } from '../app/ui.js';
import { israelNow } from '../domain/urgent.js';

const BASE = import.meta.env.BASE_URL;
const NEUTRAL = document.title;
const ACTIVE_MS = 15000;
const visible = () => document.visibilityState !== 'hidden';

const ask = createAsk(); const take = createTake();
let keep = null; let session = null; let loader = null; let state = { phase: 'loading' }; let lang = null; let tab = '';   // tab: '' — not chosen yet
let noHint = false; let noWorker = !navigator.serviceWorker;   // noWorker — this browser cannot keep the page itself, as many browsers inside other apps
let ids = []; let onTop = [];   // the points of the open card, [] — none; of several points on a mark the list comes first. onTop — the points with the blue frame
const over = document.body.appendChild(document.createElement('div')); over.className = 'over';   // the card and the photos, above the screen
const photos = createPhotos({ root: over, load: async (file, small) => (loader ? loader.photo(file, small) : { lost: 'offline' }) });
const plan = createPlan({ file: async (name) => loader?.get(name) || null, onSheet: (name) => loader?.first(name), onMark: (list) => openCard(list), onPhotos: (shots) => photos.open(shots, shots.length - 1, lang),
  onFind: (id) => openPlace(id), covered: () => card.height() });
const card = createCard({ root: over, photos, onPick: (id) => openCard([id], onTop), onClose: () => openCard([]) });
function openCard(list, marked = list) { ids = list; onTop = marked; draw(); }
// «Проблемы» and the search: the place on the plan with the card; without a place the card alone
function openPlace(id) {
  const n = state.extract.points.findIndex((p) => p.id === id); ids = [id]; onTop = ids;
  if (state.extract.marks.some((m) => m.points.includes(n))) { tab = 'plan'; draw(); plan.go(n); } else draw();
}

const view = createView(document.getElementById('live'), {
  plan, photos,
  onLang(l) { lang = l; keep.put('lang', l); draw(); },
  onRelang() { lang = null; draw(); },
  onTab(id) { tab = id; openCard([]); },
  onOpen: openPlace,
  onBack() { location.href = '/'; },
  onLink(key) { location.hash = key; },
  onNoHint() { noHint = true; keep.put('noHint', true); draw(); },
});
// the phone and how the page was opened
const hintNow = () => hintOf({ ua: navigator.userAgent, touch: navigator.maxTouchPoints, standalone: navigator.standalone === true || matchMedia('(display-mode: standalone)').matches,
  pc: mousePc(), fromApp: history.state?.fromApp === true, noOffline: noWorker || keep?.kept === false, closed: noHint });
function draw() {
  if (state.phase === 'data') tab ||= firstTab(state.extract);
  // the iPhone opens the page in the window of the app itself, where nothing leads back; a computer opens a tab of its own
  const today = israelNow(Date.now() + (state.skew || 0)).day; const shown = state.phase === 'data' && !!lang;
  view.draw({ state, lang, tab, now: Date.now(), today, back: history.state?.fromApp === true && !mousePc(), load: loader && loadLine(loader.state), hint: shown ? hintNow() : null });
  plan.select(shown ? onTop : []);
  if (shown && ids.length) card.show({ extract: state.extract, tag: state.tag, lang, today, ids }); else card.hide();
  if (!shown) photos.close();
  const title = view.title(state, lang) || NEUTRAL;
  document.title = title;
  document.querySelector('meta[name="apple-mobile-web-app-title"]').content = title;
}

// A newer extract than this build can read: the new build first, then the page once more. The second time there is nothing better to wait for
async function restart(v) {
  if (history.state?.liveFormat === v) return false;
  history.replaceState({ ...history.state, liveFormat: v }, '');
  try {
    const reg = await navigator.serviceWorker?.getRegistration(BASE);
    await reg?.update();
    const next = reg?.installing || reg?.waiting;
    if (next) await new Promise((done) => { setTimeout(done, ACTIVE_MS); next.addEventListener('statechange', () => { if (next.state !== 'installed') done(); }); });
  } catch { /* the page comes from the server then */ }
  location.reload();
  return true;
}

// Whether the page itself opens without a network: its service worker has the files. It starts beside the first loading, so it gets a moment
const WORKER_MS = 10000;
async function offline() {
  const worker = navigator.serviceWorker; if (!worker) return false;
  return Promise.race([worker.ready.then(() => true, () => false), new Promise((done) => { setTimeout(() => done(false), WORKER_MS); })]);
}

// Another link, or a dead one: nothing of it stays on the screen
function forget() { plan.reset(); photos.reset(); ids = []; onTop = []; }

let opening = 0;
async function open() {
  const mine = ++opening; session?.stop(); session = null; loader?.stop(); loader = null; forget(); tab = '';
  state = { phase: 'loading' }; draw();
  let found = keyOf(location.hash);
  // «🔗 Открыть» of the app: a device of the owner, whose openings say nothing about the managers
  if (found?.own) { history.replaceState({ ...history.state, fromApp: true }, ''); await keep.put('own', true); }
  const links = await keptLinks(keep, { except: found?.key });
  if (mine !== opening) return;
  if (!found && links.length === 1) found = { key: links[0].key, own: false };
  if (!found && links.length) { state = { phase: 'list', links }; draw(); await askAll(mine); return; }
  if (!found?.key) { state = { phase: found ? 'dead' : 'noKey' }; draw(); return; }
  if (location.hash !== `#${found.key}`) history.replaceState(history.state, '', `${location.pathname}${location.search}#${found.key}`);
  const own = found.own || await keep.get('own') === true;
  if (mine !== opening) return;
  const { key } = found;
  const files = () => {
    const one = createLoader({ key, keep, take, offline, saveData: () => navigator.connection?.saveData === true, good: (bytes, kind) => (kind === 'pack' ? !!readPack(bytes) : isPhoto(bytes)), onFile: (name) => { plan.arrived(name); photos.arrived(name); }, onChange: () => { if (loader === one) draw(); } });
    return one;
  };
  loader = files();   // from the start: without a network it gives what is kept
  const load = (extract) => {
    if (mine !== opening) return;
    if (!loader || loader.stopped) loader = files();   // a page that was off and is on again
    loader.run(extract);
  };
  session = createSession({ key, own, keep, ask, restart, visible, onFresh: load, onReached: () => askOthers(keep, ask, { except: key, stopped: () => mine !== opening }), onChange: (s) => {
    if (mine !== opening) return;
    if (s.phase === 'dead') { loader?.stop(); loader = null; forget(); }   // before the store forgets the link
    state = s; draw();
  } });
  session.start();
}

// on the list of projects nothing else asks the server: the dead ones leave it
async function askAll(mine) {
  if (!(await askOthers(keep, ask, { stopped: () => mine !== opening })) || mine !== opening) return;
  const links = await keptLinks(keep);
  if (mine !== opening) return;
  state = links.length ? { phase: 'list', links } : { phase: 'noKey' }; draw();
}

async function start() {
  draw();
  keep = await openKeep();
  const kept = await keep.get('lang'); lang = LANGS.includes(kept) ? kept : null;
  noHint = await keep.get('noHint') === true;
  window.addEventListener('hashchange', open);
  const wake = () => { if (!visible()) return; session?.wake(); if (state.phase === 'list') askAll(opening); };
  document.addEventListener('visibilitychange', wake); window.addEventListener('pageshow', wake); window.addEventListener('online', wake);
  await open();
}
start();

// after the page itself, so that a first visitor sees it sooner; refused in a private window and in the browsers of some other apps
window.addEventListener('load', () => navigator.serviceWorker?.register(`${BASE}sw.js`, { scope: BASE, updateViaCache: 'none' }).catch(() => { noWorker = true; draw(); }));
