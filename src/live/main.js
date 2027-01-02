// The live page at /live/: takes the key from the address, opens its link (session.js) on what the phone keeps (keep.js), and puts the screen together (view.js) — spec 14 § 6, ADR 0026, 0036.
// A page apart from the app on the same address: it has its own build (vite.live.config.js), its own service worker (sw.js) and store, and takes from the app only src/domain/ and the drawing helpers (coding standard 19).
// The key stays after «#» in the address: the icon on the home screen needs it there. `history.state` remembers through a restart that the page was started anew for a format it does not know, and that it was opened by «🔗 Открыть» of the app.
import './style.css';
import { openKeep } from './keep.js';
import { createAsk, keyOf } from './server.js';
import { createSession } from './session.js';
import { createView } from './view.js';
import { LANGS } from './texts.js';
import { mousePc } from '../app/ui.js';

const BASE = import.meta.env.BASE_URL;
const NEUTRAL = document.title;
const ACTIVE_MS = 15000;
const visible = () => document.visibilityState !== 'hidden';

const ask = createAsk();
let keep = null; let session = null; let state = { phase: 'loading' }; let lang = null; let tab = 'progress';

const view = createView(document.getElementById('live'), {
  onLang(l) { lang = l; keep.put('lang', l); draw(); },
  onRelang() { lang = null; draw(); },
  onTab(id) { tab = id; draw(); },
  onBack() { location.href = '/'; },
});
function draw() {
  // the iPhone opens the page in the window of the app itself, where nothing leads back; a computer opens a tab of its own
  view.draw({ state, lang, tab, now: Date.now(), back: history.state?.fromApp === true && !mousePc() });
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

let opening = 0;
async function open() {
  const mine = ++opening; session?.stop(); session = null;
  state = { phase: 'loading' }; draw();
  let found = keyOf(location.hash);
  // «🔗 Открыть» of the app: a device of the owner, whose openings say nothing about the managers
  if (found?.own) { history.replaceState({ ...history.state, fromApp: true }, ''); await keep.put('own', true); }
  if (!found) { const last = (await keep.links()).sort((a, b) => b.opened - a.opened)[0]; if (last) found = { key: last.key, own: false }; }
  if (mine !== opening) return;
  if (!found?.key) { state = { phase: found ? 'dead' : 'noKey' }; draw(); return; }
  if (location.hash !== `#${found.key}`) history.replaceState(history.state, '', `${location.pathname}${location.search}#${found.key}`);
  const own = found.own || await keep.get('own') === true;
  if (mine !== opening) return;
  session = createSession({ key: found.key, own, keep, ask, restart, visible, onChange: (s) => { if (mine === opening) { state = s; draw(); } } });
  session.start();
}

async function start() {
  draw();
  keep = await openKeep();
  const kept = await keep.get('lang'); lang = LANGS.includes(kept) ? kept : null;
  window.addEventListener('hashchange', open);
  const wake = () => { if (visible()) session?.wake(); };
  document.addEventListener('visibilitychange', wake); window.addEventListener('pageshow', wake); window.addEventListener('online', wake);
  await open();
}
start();

// after the page itself, so that a first visitor sees it sooner; refused in a private window and in the browsers of some other apps
window.addEventListener('load', () => navigator.serviceWorker?.register(`${BASE}sw.js`, { scope: BASE, updateViaCache: 'none' }).catch(() => {}));
