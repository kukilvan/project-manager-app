// The screen of the live page: the choice of the language, the texts of a page that cannot be shown, the top with the time of the data, the tabs and «Готовность» (spec 14 § 6.2, § 6.5).
// Every text and name gets onto the screen as text, never as markup (coding standard 19): names of projects and points are typed by people, and the page stands on the app's address.
// Only the tabs that are built are shown: «План» comes with ticket 14.3, «Проблемы» with 14.4. Draws what src/live/main.js gives; the words are in texts.js.
//
// Contents:
// - createView(root, { onLang, onRelang, onTab, onBack }) → { draw({ state, lang, tab, now, back }) }; back — the page took the window of the app, so every screen has a way back to it
import { h } from '../app/ui.js';
import { CHOICE, LANGS, dirOf, say } from './texts.js';
import { freshness } from './session.js';
import { progressOf } from './progress.js';

const ltr = (text) => h('bdi', { dir: 'ltr' }, text);
const projectName = (extract, lang) => (lang === 'he' ? extract.name.he : extract.name.ru) || extract.name.ru;
const inEach = (id) => h('div', { class: 'big' }, CHOICE.map(([l]) => h('div', { class: 'note', dir: dirOf(l), lang: l }, say(l, id))));

function timeLine(state, lang, now) {
  const f = freshness(state, now);
  const text = f.today ? say(lang, `${f.id}At`, f.time) : say(lang, `${f.id}On`, `${f.date}, ${f.time}`);
  return h('small', { class: f.id === 'updated' ? '' : 'old' }, `${text} · ${say(lang, 'viewOnly')}`);
}

const bar = (r) => h('div', { class: 'bar' }, h('i', { style: { width: `${r.total ? (r.done / r.total) * 100 : 0}%` } }));
function progressTab(extract, lang) {
  const p = progressOf(extract, lang);
  const rows = (list, title) => (list.length ? h('div', { class: 'card' }, list.map((r) => h('div', { class: 'row' },
    h('div', { class: 'head' }, h('b', {}, title(r.name)), h('span', { class: 'mut' }, say(lang, 'of', r.done, r.total))), bar(r)))) : null);
  return h('div', {},
    h('div', { class: 'card' }, h('b', {}, say(lang, 'ready', p.done, p.total)), bar(p)),
    rows(p.racks, (name) => (name ? [`${say(lang, 'rack')} `, ltr(name)] : say(lang, 'noRack'))),
    rows(p.types, (name) => (name ? h('bdi', {}, name) : say(lang, 'noType'))));
}

const TABS = [['progress', '📊', progressTab]];

export function createView(root, { onLang, onRelang, onTab, onBack }) {
  let drawn = ''; let top = null; let page = null;

  function head({ state, lang, now, back }) {
    return h('div', { class: 'top' },
      back ? h('button', { type: 'button', 'aria-label': say(lang, 'toApp').slice(2), onclick: onBack }, say(lang, 'toApp')[0]) : null,
      h('div', { class: 'grow' }, h('b', {}, h('bdi', {}, projectName(state.extract, lang))), timeLine(state, lang, now)),
      h('button', { type: 'button', onclick: onRelang }, `🌐 ${CHOICE.find(([l]) => l === lang)[2]}`));
  }
  function choice(extract) {
    return h('div', { class: 'big' }, h('h1', {}, h('bdi', {}, extract.name.ru)), extract.name.he && extract.name.he !== extract.name.ru ? h('h1', {}, h('bdi', {}, extract.name.he)) : null,
      h('div', { class: 'mut' }, CHOICE.map(([l]) => say(l, 'choose')).join(' · ')),
      CHOICE.map(([l, name]) => h('button', { type: 'button', class: 'main', lang: l, onclick: () => onLang(l) }, name)));
  }
  function screen(at) {
    const { state, lang } = at;
    if (state.phase === 'data' && lang) return tabs(at);
    const big = message(state, lang);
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
    top = head(at); page = h('div', { class: 'page' }, now[2](state.extract, lang));
    return [top, page, h('nav', {}, TABS.map(([id, icon, , label = id]) => h('button', { type: 'button', class: id === now[0] ? 'on' : '', onclick: () => onTab(id) }, h('i', {}, icon), say(lang, label))))];
  }

  return {
    /** lang — null while it is not chosen; now — the phone's clock */
    draw(at) {
      const { state, lang, tab } = at;
      const dir = lang && LANGS.includes(lang) && (state.phase === 'data' || state.phase === 'notReady') ? dirOf(lang) : 'ltr';
      document.documentElement.dir = dir; document.documentElement.lang = lang || 'he';
      const key = [state.phase, lang, tab, state.tag, at.back].join('|');
      if (key === drawn && top) { const fresh = head(at); top.replaceWith(fresh); top = fresh; return; }   // the same data: only its time has changed
      if (key === drawn) return;
      const place = page?.scrollTop || 0; const same = drawn.split('|').slice(0, 3).join() === key.split('|').slice(0, 3).join();
      top = null; page = null;
      root.replaceChildren(...screen(at)); drawn = key;
      if (same && page) page.scrollTop = place;   // new data does not throw the reader to the top
    },
    /** The name the browser's tab and the icon on the home screen get; '' — the neutral one of index.html */
    title: (state, lang) => (state.phase === 'data' ? projectName(state.extract, lang) : ''),
  };
}
