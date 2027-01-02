// One link that is open on the live page: shows what is kept, asks the server, and decides what each answer means for the screen and for what is kept (spec 14 § 6.2).
// Erases only on «no such page» of our own server. No screen, no network of its own: the store (keep.js), the question (server.js), the clock and the timers are given, so tests/live-page.test.js runs it whole.
//
// Contents:
// - freshness(state, now) — which line stands under the name of the project, and its time
// - createSession({ key, keep, ask, … }) → { state, start, wake, stop }
import { KNOWN_V } from './server.js';
import { israelNow } from '../domain/urgent.js';

export const ASK_MS = 2 * 60000;       // while the page is on the screen
export const SOON_MS = 30000;          // while there is nothing to show yet
export const STALE_MS = 30 * 60000;    // older data is named as old: the job of the server looks every five minutes

/** → { id: 'updated' | 'data' | 'offline', today, time, date: '01.01' }; the time is Israel's, as everywhere in the project */
export function freshness({ at, offline, behind, skew = 0 }, now) {
  const mine = now + skew; const then = israelNow(at);
  const id = offline ? 'offline' : behind || mine - at > STALE_MS ? 'data' : 'updated';
  return { id, today: then.day === israelNow(mine).day, time: then.time, date: `${then.day.slice(8)}.${then.day.slice(5, 7)}` };
}

/**
 * onFresh(extract) — the server has just confirmed this very extract, and it is kept: its files may be loaded.
 * onReached() — the server has answered for the first time in this opening: the network is there (others.js).
 * own — the openings of this device are not reported; restart(v) — the extract is of a format this build does not know: starts the page anew once and answers true, or false when that was done already.
 * state.phase: 'loading' | 'data' | 'notReady' | 'dead' | 'noServer'; with 'data' also extract, tag, at, offline, behind (the server has something newer that cannot be shown), skew (the server's clock minus the phone's).
 */
export function createSession({ key, own = false, keep, ask, restart = async () => false, onChange = () => {}, onFresh = () => {}, onReached = () => {}, now = Date.now, visible = () => true, timers = { set: (f, ms) => setTimeout(f, ms), clear: (t) => clearTimeout(t) } }) {
  let state = { phase: 'loading' }; let timer = null; let asking = false; let stopped = false; let told = own; let reached = false; let opened = 0;
  const set = (next) => { state = next; onChange(state); };
  const save = () => keep.putLink({ key, extract: state.extract, tag: state.tag, at: state.at, opened });
  const shown = () => state.phase === 'data';

  async function take(a) {
    if (a.kind === 'data' || (a.kind === 'same' && shown() && a.tag === state.tag)) {
      set({ phase: 'data', extract: a.extract || state.extract, tag: a.tag, at: a.at, offline: false, behind: false, skew: a.date ? a.date - now() : 0 });
      await save(); if (!stopped) onFresh(state.extract);
    } else if (a.kind === 'dead') {
      set({ phase: 'dead' });
      await keep.dropLink(key);
    } else if (a.kind === 'unknown' && await restart(a.v)) {
      stop();
    } else if (a.kind === 'unknown' || a.kind === 'notReady') {
      set(shown() ? { ...state, offline: false, behind: true } : { phase: 'notReady' });
    } else if (shown()) {
      set({ ...state, offline: true });
    } else if (state.phase === 'loading') {
      set({ phase: 'noServer' });   // a page that is dead or not ready stays so until the server says something else
    }
  }

  async function look() {
    if (asking || stopped) return;
    asking = true; timers.clear(timer);
    const a = await ask(key, { have: shown() ? state.tag : '', open: !told });
    if (!stopped) {
      if (a.kind !== 'offline') told = true;
      await take(a);
      if (a.kind !== 'offline' && !reached && !stopped) { reached = true; onReached(); }
    }
    asking = false;
    if (!stopped) timer = timers.set(() => { if (visible()) look(); }, shown() || state.phase === 'dead' ? ASK_MS : SOON_MS);
  }
  function stop() { stopped = true; timers.clear(timer); }

  return {
    get state() { return state; },
    async start() {
      opened = now();
      const row = await keep.link(key);
      if (stopped) return;
      if (row?.extract?.v === KNOWN_V) { set({ phase: 'data', extract: row.extract, tag: row.tag, at: row.at, offline: false, behind: false, skew: 0 }); await save(); }
      await look();
    },
    /** The page is on the screen again, or the network is back */
    wake: look,
    stop,
  };
}
