// The screen of the live page: the language, the list of kept links, the texts of a page that cannot be shown, the time of the data, the hint, the loading, the tabs, «Готовность» (spec 14 § 6, § 7).
// «Проблемы» is drawn by problems.js.
// Every text and name gets onto the screen as text, never as markup (coding standard 19): names of projects and points are typed by people, and the page stands on the app's address.
// «План» is a part of its own (plan.js) that stays in place while new data comes, so a finger on the drawing is not interrupted. Draws what src/live/main.js gives; the words are in texts.js.
//
// Contents:
// - firstTab(extract) — the tab a page opens on
// - createView(root, { plan, photos, onLang, onRelang, onTab, onOpen, onBack, onLink, onNoHint }) → { draw({ state, lang, tab, now, today, back, load, hint }) }; onOpen(id) — a point of «Проблемы»; onLink(key) — a project of the list; back — the page took the window of the app, so every screen has a way back to it; load — of loadLine(); hint — of hintOf()
import { h } from '../app/ui.js';
import { CHOICE, LANGS, dirOf, say } from './texts.js';
import { freshness } from './session.js';
import { progressOf } from './progress.js';
import { problemsTab } from './problems.js';

const ltr = (text) => h('bdi', { dir: 'ltr' }, text);
const projectName = (extract, lang) => (lang === 'he' ? extract.name.he : extract.name.ru) || extract.name.ru;
const inEach = (id) => h('div', { class: 'big' }, CHOICE.map(([l]) => h('div', { class: 'note', dir: dirOf(l), lang: l }, say(l, id))));

function timeLine(state, lang, now) {
  const f = freshness(state, now);
  const text = f.today ? say(lang, `${f.id}At`, f.time) : say(lang, `${f.id}On`, `${f.date}, ${f.time}`);
  return h('small', { class: f.id === 'updated' ? '' : 'old' }, `${text} · ${say(lang, 'viewOnly')}`);
}

const bar = (r) => h('div', { class: 'bar' }, h('i', { style: { width: `${r.total ? (r.done / r.total) * 100 : 0}%` } }));
function progressTab({ extract, lang }) {
  const p = progressOf(extract, lang);
  const rows = (list, title) => (list.length ? h('div', { class: 'card' }, list.map((r) => h('div', { class: 'row' },
    h('div', { class: 'head' }, h('b', {}, title(r.name)), h('span', { class: 'mut' }, say(lang, 'of', r.done, r.total))), bar(r)))) : null);
  return h('div', {},
    h('div', { class: 'card' }, h('b', {}, say(lang, 'ready', p.done, p.total)), bar(p)),
    rows(p.racks, (name) => (name ? [`${say(lang, 'rack')} `, ltr(name)] : say(lang, 'noRack'))),
    rows(p.types, (name) => (name ? h('bdi', {}, name) : say(lang, 'noType'))));
}

const TABS = [['plan', '🗺'], ['problems', '⚠', problemsTab], ['progress', '📊', progressTab]];
// « 33» after «Проблемы»
const openCount = (extract) => { const n = extract.points.reduce((sum, p) => sum + (p.problems?.length || 0), 0); return n ? ` ${n}` : ''; };
export const firstTab = (extract) => (extract.drawings.length ? 'plan' : 'problems');

function hintLine(hint, lang, onClose) {
  if (!hint) return h('div', { hidden: true });
  return h('div', { class: 'hint' }, h('div', { class: 'grow' }, say(lang, hint)), h('button', { type: 'button', 'aria-label': say(lang, 'close'), onclick: onClose }, '✕'));
}

// several links on this phone and no key in the address: the projects, each with the time of what is kept of it
function linkList({ state, lang, now }, onLink) {
  return h('div', { class: 'big', dir: dirOf(lang) }, h('h1', {}, say(lang, 'projects')), state.links.map((row) => {
    const f = freshness({ at: row.at, behind: true }, now);
    return h('button', { type: 'button', class: 'link', onclick: () => onLink(row.key) }, h('b', {}, h('bdi', {}, row.extract ? projectName(row.extract, lang) : '')),
      h('span', { class: 'mut' }, say(lang, f.today ? 'dataAt' : 'dataOn', f.today ? f.time : `${f.date}, ${f.time}`)));
  }));
}

function loadingLine(load, lang) {
  if (!load) return h('div', { hidden: true });
  if (load.id === 'all' || load.id === 'noRoom') return h('div', { class: 'load' }, say(lang, load.id === 'all' ? 'gotAll' : 'noRoom'));
  return h('div', { class: 'load' }, say(lang, load.id === 'photos' ? 'gotPhotos' : 'gotDrawings', load.done, load.total), h('div', { class: 'bar' }, h('i', { style: { width: `${Math.round(load.part * 100)}%` } })));
}

export function createView(root, { plan, photos, onLang, onRelang, onTab, onOpen, onBack, onLink, onNoHint }) {
  let drawn = ''; let top = null; let line = null; let tip = null; let page = null; let number = null;

  function head({ state, lang, now, back }) {
    return h('div', { class: 'top' },
      back ? h('button', { type: 'button', 'aria-label': say(lang, 'toApp').slice(2), onclick: onBack }, say(lang, 'toApp')[0]) : null,
      h('div', { class: 'grow' }, h('b', {}, h('bdi', {}, projectName(state.extract, lang))), timeLine(state, lang, now)),
      h('button', { type: 'button', onclick: onRelang }, `🌐 ${CHOICE.find(([l]) => l === lang)[2]}`));
  }
  function choice(extract) {
    return h('div', { class: 'big' }, extract ? [h('h1', {}, h('bdi', {}, extract.name.ru)), extract.name.he && extract.name.he !== extract.name.ru ? h('h1', {}, h('bdi', {}, extract.name.he)) : null] : null,
      h('div', { class: 'mut' }, CHOICE.map(([l]) => say(l, 'choose')).join(' · ')),
      CHOICE.map(([l, name]) => h('button', { type: 'button', class: 'main', lang: l, onclick: () => onLang(l) }, name)));
  }
  function screen(at) {
    const { state, lang } = at;
    if (state.phase === 'data' && lang) return tabs(at);
    const big = state.phase === 'list' ? (lang ? linkList(at, onLink) : choice(null)) : message(state, lang);
    if (at.back) big.append(h('button', { type: 'button', dir: dirOf(lang || 'ru'), onclick: onBack }, say(lang || 'ru', 'toApp')));
    return [big];
  }
  function message(state, lang) {
    if (state.phase === 'loading') return h('div', { class: 'big' }, h('div', { class: 'wait' }));
    if (state.phase === 'notReady' && lang) return h('div', { class: 'big' }, h('div', { class: 'note' }, say(lang, 'notReady')));
    return state.phase === 'data' ? choice(state.extract) : inEach(state.phase);
  }
  function tabs(at) {
    const { state, lang, tab } = at;
    const now = TABS.find(([id]) => id === tab) || TABS[0];
    top = head(at); tip = hintLine(at.hint, lang, onNoHint); line = loadingLine(at.load, lang); page = now[2] ? h('div', { class: 'page' }, now[2]({ extract: state.extract, lang, today: at.today, photos, onOpen })) : plan.el; number = h('span', {}, openCount(state.extract));
    return [top, tip, line, page, h('nav', {}, TABS.map(([id, icon]) => h('button', { type: 'button', class: id === now[0] ? 'on' : '', onclick: () => onTab(id) }, h('i', {}, icon), say(lang, id), id === 'problems' ? number : null)))];
  }

  return {
    /** lang — null while it is not chosen; now — the phone's clock */
    draw(at) {
      const { state, lang, tab } = at;
      const dir = lang && LANGS.includes(lang) && ['data', 'notReady', 'list'].includes(state.phase) ? dirOf(lang) : 'ltr';
      document.documentElement.dir = dir; document.documentElement.lang = lang || 'he';
      const onPlan = state.phase === 'data' && !!lang && tab === 'plan'; if (onPlan) plan.show(state.extract, lang, at.load?.id === 'drawings');
      const key = [state.phase, lang, tab, onPlan ? '' : state.tag, at.back, tab === 'problems' ? at.today : '', state.links?.map((l) => l.key).join()].join('|');
      if (key === drawn && top) {   // the same data, or the plan, which shows new data by itself: only the time and the loading have changed
        const fresh = [head(at), hintLine(at.hint, lang, onNoHint), loadingLine(at.load, lang)]; top.replaceWith(fresh[0]); tip.replaceWith(fresh[1]); line.replaceWith(fresh[2]); [top, tip, line] = fresh; number.textContent = openCount(state.extract); return;
      }
      if (key === drawn) return;
      const place = page?.scrollTop || 0; const same = drawn.split('|').slice(0, 3).join() === key.split('|').slice(0, 3).join();
      top = null; tip = null; line = null; page = null;
      root.replaceChildren(...screen(at)); drawn = key; if (onPlan) plan.shown();
      if (same && page) page.scrollTop = place;   // new data does not throw the reader to the top
    },
    /** The name the browser's tab and the icon on the home screen get; '' — the neutral one of index.html */
    title: (state, lang) => (state.phase === 'data' ? projectName(state.extract, lang) : ''),
  };
}
