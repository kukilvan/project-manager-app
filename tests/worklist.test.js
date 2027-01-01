// The window «Работа» of the report form and its field (src/app/views/worklist.js, the type 'choice' of src/app/ui.js, idea 035), over a small stand-in for the page:
// closed sections, the chosen work in the entry, the options that follow the type, a single one chosen by itself, the text of an empty list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// src/i18n/index.js imports its dictionaries as Vite does it, without the attribute Node asks for
register('data:text/javascript,export const load = (url, context, next) => next(url, url.endsWith(".json") ? { ...context, importAttributes: { type: "json" } } : context);');

// ---- just enough of a page for h(), openModal() and formModal() of src/app/ui.js ----
class Node {
  kids = []; up = null;
  get isConnected() { return this === document.body || !!this.up?.isConnected; }
  get children() { return this.kids.filter((k) => k instanceof El); }
  get lastElementChild() { return this.children.at(-1) || null; }
  get textContent() { return this.kids.map((k) => k.textContent).join(''); }
  set textContent(t) { this.replaceChildren(new Text(t)); }
  append(...k) { k.forEach((x) => { const n = x instanceof Node ? x : new Text(x); n.up = this; this.kids.push(n); }); }
  appendChild(k) { this.append(k); return k; }
  replaceChildren(...k) { this.kids.forEach((x) => { x.up = null; }); this.kids = []; this.append(...k); }
  remove() { if (this.up) { this.up.kids = this.up.kids.filter((k) => k !== this); this.up = null; } }
  contains(n) { for (let x = n; x; x = x.up) if (x === this) return true; return false; }
  all() { return this.kids.flatMap((k) => [k, ...k.all()]); }
}
class Text extends Node { constructor(t) { super(); this.t = String(t); } get textContent() { return this.t; } all() { return []; } }
class El extends Node {
  constructor(tag) { super(); this.tagName = tag; this.on = {}; this.style = {}; this.attrs = {}; this.dataset = {}; this.className = ''; this.value = ''; this.disabled = false; this.type = ''; this.checked = false; }
  get classList() { const has = () => this.className.split(' ').filter(Boolean); return { add: (c) => { this.className = [...has(), c].join(' '); }, remove: (c) => { this.className = has().filter((x) => x !== c).join(' '); }, toggle() {}, contains: (c) => has().includes(c) }; }
  addEventListener(name, fn) { (this.on[name] ??= []).push(fn); }
  removeEventListener() {}
  setAttribute(k, v) { this.attrs[k] = v; if (k.startsWith('data-')) this.dataset[k.slice(5)] = v; }
  querySelector(s) { return s.startsWith('.') ? this.all().find((x) => x instanceof El && x.classList.contains(s.slice(1))) || null : null; }
  querySelectorAll() { return []; }
  scrollIntoView() { this.seen = true; }
  focus() {} blur() {}
  async fire(name) { for (const fn of this.on[name] || []) await fn({ target: this, preventDefault() {}, stopPropagation() {} }); }
}
globalThis.Node = Node;
globalThis.document = { createElement: (t) => new El(t), createTextNode: (t) => new Text(t), body: new El('body'), documentElement: new El('html'), addEventListener() {}, removeEventListener() {}, querySelector: () => null };
globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location ??= { search: '' };

const X = 'Доп. работа';
const work = (id, name, workType = X) => ({ id, name, nameHe: name, workType, unit: 'шт', forTypes: [] });
const catalog = [work('a', 'Анкер'), work('g', 'Гофра'), work('s', 'Установка шкафа'), work('one', 'Ожидание', 'Перенос')];
const LOOKS = [{ id: 'sec_1', section: true, workType: X, name: 'Установки', order: 1 }, { id: 's', sectionId: 'sec_1' }, { id: 'g', order: 1 }];

const { createMemoryBackend, createRepo } = await import('../src/app/repo.js');
const store = await import('../src/app/store.js');
const { closeAllModals } = await import('../src/app/ui.js');
const { addWorkForPoints, openEntry } = await import('../src/app/views/doh.js');
const tick = () => new Promise((r) => setTimeout(r, 5));

async function start(t, looks) {
  const backend = createMemoryBackend();
  await backend.commit(null, [{ coll: 'projects', id: 'P', data: { id: 'P', name: 'P', memberUids: ['u'] } }]);
  await backend.commit('P', catalog.map((w) => ({ coll: 'catalog', id: w.id, data: w })));
  const repo = createRepo(backend, { uid: 'u', displayName: 'U', email: 'u@x.y' });
  store.start(repo); store.setCurrentProject('P'); store.setShared('workLooks', looks); await tick();
  t.after(async () => { await closeAllModals(); store.stop(); });
}
const sheets = () => document.body.all().filter((x) => x instanceof El && x.className === 'sheet');
const field = (label) => sheets()[0].all().find((x) => x instanceof El && x.className === 'field' && x.kids[0].textContent.startsWith(label));
const control = (label) => field(label).kids[1];
const pickType = async (type) => { control('Тип работы').value = type; await control('Тип работы').fire('change'); };
const rows = () => sheets().at(-1).all().filter((x) => x instanceof El && x.className.startsWith('work-row'));
const tap = (text) => rows().find((r) => r.textContent.includes(text)).fire('click');
// a row without its square (the icon or the letter), and the square
const square = (r) => r.kids.find((k) => k.className?.startsWith('wicon'));
const said = (r) => r.kids.filter((k) => k !== square(r)).map((k) => k.textContent).join('');

test('the work chosen in the window is written: closed sections first, then the works without one', async (t) => {
  await start(t, LOOKS);
  addWorkForPoints([]); await pickType(X);
  assert.equal(control('Работа').textContent, 'Выберите…▾');
  await control('Работа').fire('click');
  assert.deepEqual(rows().map(said), ['▸Установки· 1', 'Гофра', 'Анкер'], 'the section is closed, the placed work first');
  await tap('Установки');
  assert.deepEqual(rows().map(said), ['▾Установки· 1', 'Установка шкафа', 'Гофра', 'Анкер']);
  // no icon for these works: the square holds the first letter; the heading of a section has no square
  // the letter is of the name as it is shown, and the page of this test is English (Node's navigator): «Установка шкафа» is translated, the others have no translation
  assert.deepEqual(rows().map((r) => square(r)?.textContent), [undefined, 'C', 'Г', 'А']);
  await tap('Установка шкафа');
  assert.equal(sheets().length, 1, 'the window is closed, the form stays'); assert.equal(control('Работа').textContent, 'Установка шкафа▾');
  // opened again: the section with the chosen work is open
  await control('Работа').fire('click');
  assert.deepEqual(rows().map((r) => [said(r), r.classList.contains('on')]), [['▾Установки· 1', false], ['Установка шкафа✓', true], ['Гофра', false], ['Анкер', false]]);
  await tap('Установка шкафа');
  await sheets()[0].all().find((x) => x.tagName === 'form').fire('submit'); await tick();
  assert.equal(sheets().length, 0);
  const [entry] = store.state.data.entries;
  assert.deepEqual([entry.workType, entry.workId, entry.quantity], [X, 's', 1]);
  // the saved entry shows its work
  openEntry(entry.dayId, entry.id);
  assert.equal(control('Работа').textContent, 'Установка шкафа▾');
});

test('the options follow the type; a single one is chosen by itself; without the list — by name, no sections', async (t) => {
  await start(t, []);
  addWorkForPoints([]); await pickType(X);
  await control('Работа').fire('click');
  assert.deepEqual(rows().map(said), ['Анкер', 'Гофра', 'Установка шкафа']);
  await tap('Гофра'); assert.equal(control('Работа').textContent, 'Гофра▾');
  await pickType('Перенос'); assert.equal(control('Работа').textContent, 'Ожидание▾');
  await pickType(X); assert.equal(control('Работа').textContent, 'Выберите…▾', 'the work of another type is not kept');
  await pickType('Протяжка'); assert.equal(control('Работа').textContent, 'Выберите…▾'); assert.equal(control('Работа').disabled, true, 'nothing to choose from');
});
