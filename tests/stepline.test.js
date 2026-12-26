// The line under the point search of a drawing with one list of points (stepLine of src/app/views/searchfield.js, spec 12 § 7): its answers and what «‹» «›» hand over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { listAnswer } from '../src/domain/pointsearch.js';

// the module reaches src/i18n/index.js, whose dictionaries are imported as Vite does it, without the attribute Node asks for
register('data:text/javascript,export const load = (url, context, next) => next(url, url.endsWith(".json") ? { ...context, importAttributes: { type: "json" } } : context);');

// just enough of a document for h() of src/app/ui.js
class Node {}
class El extends Node {
  constructor(tag) { super(); this.tagName = tag; this.kids = []; this.on = {}; this.style = {}; this.attrs = {}; }
  appendChild(k) { this.kids.push(k); return k; }
  replaceChildren(...k) { this.kids = [...k]; }
  addEventListener(name, fn) { this.on[name] = fn; }
  setAttribute(k, v) { this.attrs[k] = v; }
}
class Text extends Node { constructor(t) { super(); this.text = t; } }
globalThis.Node = Node;
globalThis.document = { createElement: (t) => new El(t), createTextNode: (t) => new Text(t) };
globalThis.window ??= { addEventListener() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location ??= { search: '' };

const textOf = (n) => (n instanceof Text ? n.text : n.kids.map(textOf).join(''));
const buttons = (n, out = []) => { if (n.tagName === 'button') out.push(n); (n.kids || []).forEach((k) => buttons(k, out)); return out; };
const pt = (id, label = id) => ({ id, label });
const found = (points, more = {}) => ({ points, similar: false, missed: [], empty: false, ...more });
const draw = async (f, opts = {}, view = {}) => {
  const { stepLine } = await import('../src/app/views/searchfield.js');
  const box = new El('div'); const calls = [];
  stepLine(box, f, f && listAnswer(f.points, opts), { step: view.step ?? null, onStep: (n) => calls.push(n), onReset: () => calls.push('reset') });
  return { box, text: textOf(box), buttons: buttons(box), calls };
};

test('stepLine: no text — an empty box; nothing found', async () => {
  assert.equal((await draw(null)).text, '');
  assert.equal((await draw(found([]))).text, 'Ничего не нашлось');
});

test('stepLine: one found is named, without «‹» «›»', async () => {
  const { text, buttons: b } = await draw(found([pt('a', 'C12')]));
  assert.equal(text, 'Найдено: 1 · C12');
  assert.equal(b.length, 0);
});

test('stepLine: several — the number and the place of the step, «‹» «›» hand over the next point', async () => {
  const points = [pt('a'), pt('b'), pt('c')];
  const first = await draw(found(points));
  assert.equal(first.text, 'Найдено: 3‹›');
  first.buttons[1].on.click(); first.buttons[0].on.click();
  assert.deepEqual(first.calls, [{ id: 'a', at: 0 }, { id: 'c', at: 2 }]);
  const mid = await draw(found(points), {}, { step: { id: 'b', at: 1 } });
  assert.equal(mid.text, 'Найдено: 3 · 2 из 3‹›');
  mid.buttons[1].on.click();
  assert.deepEqual(mid.calls, [{ id: 'c', at: 2 }]);
});

test('stepLine: hidden by filters, not in this list, missed', async () => {
  const points = [pt('a', 'A1'), pt('b', 'B1'), pt('c', 'C1')];
  const all = await draw(found(points), { pass: () => false });
  assert.equal(all.text, 'Найдено: 3, все скрыты фильтрамиСбросить фильтры');
  all.buttons[0].on.click();
  assert.deepEqual(all.calls, ['reset']);
  const some = await draw(found(points, { missed: ['Z9'] }), { pass: (p) => p.id !== 'b', inList: (p) => p.id !== 'c' });
  assert.equal(some.text, 'Найдено: 1 · A1Ещё 1 скрыто фильтрамиСбросить фильтрыНет в этом списке: C1Не нашлись: Z9');
  assert.equal((await draw(found([pt('a', 'A1')]), { inList: () => false })).text, 'Нет в этом списке: A1');
});

test('stepLine: similar names say so; the box is rebuilt only when the answer changes', async () => {
  assert.equal((await draw(found([pt('a', 'C112')], { similar: true }))).text, 'Точного названия нет.Похожие: 1 · C112');
  const { stepLine } = await import('../src/app/views/searchfield.js');
  const box = new El('div'); const points = [pt('a'), pt('b')];
  const paint = (step) => stepLine(box, found(points), listAnswer(points), { step, onStep: () => {}, onReset: () => {} });
  paint(null); const kept = box.kids[0]; paint(null); assert.equal(box.kids[0], kept, 'the same answer keeps its buttons');
  paint({ id: 'b', at: 1 }); assert.notEqual(box.kids[0], kept);
});
