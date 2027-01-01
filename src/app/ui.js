// Small interface helpers: element creation (`h`), popup windows and forms, the «− 1 +» control, the arrows of an order, confirmation and message windows, toast notifications.
// Pure DOM with no storage or network; every screen imports it; shortcut expansion comes from src/domain/latin.js, the rules of the control from quantity.js and extrahours.js.
import { expandShortcut } from '../domain/latin.js';
import { padKey } from '../domain/extrahours.js';
import { stepQty, enteredQty, quantityOf, withoutHiddenQuantities } from '../domain/quantity.js';
// quick entry in Latin letters (T9): «тв » → «TV ». The list is taken from the app (setShortcutsProvider)
let shortcuts = () => [];
export const setShortcutsProvider = (fn) => { shortcuts = fn; };
const SEP = /[^A-Za-z\u0400-\u04FF]/;
export function attachShortcuts(inp) {
  let skip = false; let conv = null;   // the result was erased by hand — the word is not replaced next time
  inp.addEventListener('input', (e) => {
    const t = e.inputType || '';
    if (t.startsWith('delete')) { const c = inp.selectionStart; if (conv && c >= conv.from && c <= conv.to + 1) skip = true; return; }
    if (!t.startsWith('insert')) return;
    const c = inp.selectionStart; if (c < 1 || !SEP.test(inp.value[c - 1])) return;
    const r = expandShortcut(inp.value, c, shortcuts());
    if (skip) { skip = false; return; }
    if (!r) return;
    inp.value = r.text; inp.setSelectionRange(r.caret, r.caret); conv = { from: r.from, to: r.to };
  });
  return inp;
}
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = (kid) => {
    if (kid === null || kid === undefined || kid === false) return;
    if (Array.isArray(kid)) kid.forEach(add);
    else el.appendChild(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  };
  kids.forEach(add);
  return el;
}

// ---- popup window (from the bottom, as on a phone) ----
let modalRoot = null;
function root() {
  if (!modalRoot) { modalRoot = h('div', { id: 'modal-root' }); document.body.appendChild(modalRoot); }
  return modalRoot;
}
const opened = [];   // the windows on the screen, the top one last: how each is left
/** Closes every window, the top one first, before a screen is changed from inside one. A window with unsaved marks asks; false — it was kept */
export async function closeAllModals() {
  while (opened.length) if (!(await opened[opened.length - 1]())) return false;
  return true;
}
// a computer with a mouse (not a phone or a tablet)
export const mousePc = () => { try { return matchMedia('(hover: hover) and (pointer: fine)').matches; } catch { return false; } };
// sticky: a click outside the window does not close it (long work inside); mayClose: asked on ✕ and on a click outside, false (or a promise of it) keeps the window — close() itself does not ask
export function openModal(title, content, { onClose, mayClose, sticky = false, wide = false } = {}) {
  const leave = async () => { if (mayClose && !(await mayClose())) return false; close(); return true; };
  const sheet = h('div', { class: 'sheet', role: 'dialog', style: wide ? { maxWidth: '1200px' } : {} },
    h('div', { class: 'sheet-head' }, h('b', {}, title), h('button', { class: 'x', type: 'button', onclick: () => leave() }, '✕')),
    h('div', { class: 'sheet-body' }, content));
  // on a computer (mouse) a click outside does not close the window — only ✕ does; on a phone it works as before
  const back = h('div', { class: 'backdrop', onclick: (e) => { if (e.target === back && !sticky && !mousePc()) leave(); } }, sheet);
  // the mouse wheel beside the window scrolls the window itself, not the page under it
  back.addEventListener('wheel', (e) => {
    const body = sheet.querySelector('.sheet-body'); if (body?.contains(e.target)) return;
    e.preventDefault();
    if (!body) return;
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? body.clientHeight : 1;
    body.scrollTop += e.deltaY * k;
  }, { passive: false });
  root().appendChild(back);
  opened.push(leave);
  document.body.classList.add('noscroll');
  function close() {
    if (!back.isConnected) return;
    back.remove();
    opened.splice(opened.indexOf(leave), 1);
    if (!root().children.length) document.body.classList.remove('noscroll');
    onClose?.();
  }
  return close;
}

/** Something over the whole screen (a photo), above the windows; dialogs opened from it lie on top. onKey(e) — a key pressed while it is the top one; Escape closes it. Returns close() */
export function openFull(content, { className = '', onClose, onKey } = {}) {
  const el = h('div', { class: `full ${className}`, role: 'dialog' }, content);
  const key = (e) => { if (root().lastElementChild !== el) return; if (e.key === 'Escape') close(); else onKey?.(e); };
  const leave = async () => { close(); return true; };
  root().appendChild(el); opened.push(leave); document.body.classList.add('noscroll'); document.addEventListener('keydown', key);
  function close() {
    if (!el.isConnected) return;
    el.remove(); opened.splice(opened.indexOf(leave), 1); document.removeEventListener('keydown', key);
    if (!root().children.length) document.body.classList.remove('noscroll');
    onClose?.();
  }
  return close;
}

// ---- «−» number «+» (idea 036): the one control for a number of pieces and for the extra hours; the number opens the app's own keypad ----
// value — a number or null (an empty field, shown as `empty`); step(n, -1 | 1) — the next number, the same one greys the button;
// entered(text) — the number of the keypad's text, null — empty, undefined — refused with the toast `refused`. small — the size of a list row.
export function stepper({ value = null, step, entered, refused, title, show = String, empty = '—', digits = 2, small = false, onChange }) {
  let n = value;
  const minus = h('button', { type: 'button', class: 'sec step', onclick: () => change(step(n, -1)) }, '−');
  const plus = h('button', { type: 'button', class: 'sec step', onclick: () => change(step(n, 1)) }, '+');
  const middle = h('button', { type: 'button', class: 'sec val', dir: 'auto', onclick: () => keypad({ title, current: n, digits, entered, refused, onEnter: change }) });
  function set(v) {
    n = v;
    middle.textContent = n === null ? empty : show(n); middle.classList.toggle('unset', n === null);
    minus.disabled = step(n, -1) === n; plus.disabled = step(n, 1) === n;
  }
  function change(v) { set(v); onChange?.(v); }
  set(value);
  return { el: h('div', { class: small ? 'stepper small' : 'stepper', dir: 'ltr' }, minus, middle, plus), get: () => n, set };
}

/** «▲» and «▼» of an order set by hand: move(-1 | 1). At the edge of its part an arrow is pale, so the rows do not jump; a tap does not reach the row under them */
export const moveArrows = ({ first, last, move }) => h('div', { class: 'move-arrows', onclick: (e) => e.stopPropagation() },
  h('button', { type: 'button', 'aria-label': 'Выше', disabled: first, onclick: () => move(-1) }, '▲'),
  h('button', { type: 'button', 'aria-label': 'Ниже', disabled: last, onclick: () => move(1) }, '▼'));

/** The control for a number of pieces: 1 at the least by «−» (min: 0 — «−» reaches zero), a fraction is typed on the keypad */
export const quantityStepper = ({ min = 1, ...opts }) => stepper({ ...opts, step: (n, d) => stepQty(n, d, min), entered: enteredQty, digits: 4 });

function keypad({ title, current, digits, entered, refused, onEnter }) {
  let text = current === null ? '' : String(current); let fresh = true;   // the first digit replaces the number the window opened with
  const shown = h('div', { class: 'padnum' });
  const paint = () => { shown.textContent = text || ' '; };
  const press = (k) => { text = padKey(text, k, fresh, digits); fresh = false; paint(); };
  const enter = () => {
    const n = entered(text);
    if (n === undefined) { toast(refused); return; }
    close(); onEnter(n);
  };
  // a computer's keys; Enter must not press the focused button or submit the form under this window
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = /^[0-9]$/.test(e.key) ? e.key : e.key === '.' || e.key === ',' ? '.' : e.key === 'Backspace' ? '⌫' : null;
    if (k === null && e.key !== 'Enter') return;
    e.preventDefault(); e.stopPropagation();
    if (k === null) enter(); else press(k);
  };
  const key = (k) => h('button', { type: 'button', class: 'sec', onclick: () => press(k) }, k);
  document.activeElement?.blur?.();   // closes the system keyboard of a text field under the window
  document.addEventListener('keydown', onKey, true);
  const close = openModal(title, h('div', {},
    shown,
    h('div', { class: 'padgrid', dir: 'ltr' }, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'].map(key),
      h('button', { type: 'button', class: 'enter', onclick: enter }, '✓ Ввод'))),
  { onClose: () => document.removeEventListener('keydown', onKey, true) });
  paint();
}

// The field type 'quantity': pieces(values) true — «− 1 +», false — a plain number field (meters). start — the number of a new record,
// shown and saved for pieces while nobody typed one.
function quantityField({ value, start, pieces = () => true, title, changed }) {
  let typed = value !== undefined && value !== null; let n = value ?? null; let piece = null;
  const control = quantityStepper({ title, onChange: (v) => { n = v; typed = true; changed(); } });
  // its input events bubble to the field's element, where the form listens
  const plain = h('input', { type: 'text', inputMode: 'decimal', autocomplete: 'off', oninput: (e) => {
    const t = e.target.value.trim().replace(',', '.');
    typed = t !== ''; n = typed ? Number(t) : null;
  } });
  const el = h('div', {});
  return {
    el,
    update(v) {
      const now = !!pieces(v); if (now === piece) return;
      piece = now;
      if (piece) control.set(typed ? n : start ?? null); else plain.value = typed && n !== null ? String(n) : '';
      el.replaceChildren(piece ? control.el : plain);
    },
    get: () => quantityOf({ value: n, typed, pieces: piece, start }),
  };
}

const emptyText = (f, v) => (typeof f.emptyLabel === 'function' ? f.emptyLabel(v) : f.emptyLabel) ?? '—';
// What a dependent list holds after its options changed: the same value while it is among them, the only option by itself, else nothing
const keptValue = (opts, keep) => (opts.some((o) => String(o.value) === keep) ? keep : opts.length === 1 ? String(opts[0].value) : '');

// The field type 'choice': a dependent list (optionsFn, emptyLabel as in a select) shown as a button that opens a window of the app.
// choose({ options, value, choose(value) }) — opens that window.
function choiceField({ value, field, changed }) {
  let chosen = String(value ?? ''); let options = [];
  const text = h('span', { class: 'val' });
  const el = h('button', { type: 'button', class: 'sec choice', onclick: () => field.choose({ options, value: chosen, choose: (v) => { chosen = String(v); changed(); } }) }, text, h('span', { class: 'mark' }, '▾'));
  return {
    el, get: () => chosen || undefined,
    fill(v) {
      options = field.optionsFn(v) || []; chosen = keptValue(options, chosen);
      const label = options.find((o) => String(o.value) === chosen)?.label ?? emptyText(field, v);
      if (text.textContent !== label) text.textContent = label;
      el.disabled = !options.length;
    },
  };
}

// ---- a form built from a description of fields ----
// fields: [{key,label,type: text|tel|number|textarea|select|checkbox|date|time|quantity|choice|custom, options:[{value,label}], required, hint, placeholder, visible(values)}]; a select with noEmpty has no empty option, a text field may give `dir`.
// A text field begins with a capital letter; `caps: 'off'` for an address of mail or a site, a link, a key or a label (`latin`, `dir: 'rtl'` and numbers are off by themselves).
// A hidden 'quantity' field is not given to onSubmit.
export function formModal({ title, fields, values = {}, submitLabel = 'Сохранить', extra = [], preview, onSubmit }) {
  const inputs = {};
  const rows = {};
  const customs = {};
  const read = () => {
    const out = {};
    fields.forEach((f) => {
      const el = inputs[f.key]; if (!el) return;
      if (customs[f.key]) out[f.key] = customs[f.key].get();
      else if (f.type === 'checkbox') out[f.key] = el.checked;
      else if (f.type === 'number') { const t = el.value.trim().replace(',', '.'); out[f.key] = t === '' ? undefined : Number(t); }
      else out[f.key] = el.value.trim() === '' ? undefined : el.value.trim();
    });
    return out;
  };
  // dependent lists: the options are computed from the current values of other fields
  const fillOptions = (f, v) => {
    const el = inputs[f.key]; const opts = f.optionsFn(v) || [];
    const sig = JSON.stringify(opts.map((o) => o.value));
    if (el.dataset.sig === sig) return;
    const keep = el.value || el.dataset.init || '';
    delete el.dataset.init;
    el.replaceChildren(h('option', { value: '' }, emptyText(f, v)),
      ...opts.map((o) => h('option', { value: o.value }, o.label)));
    el.dataset.sig = sig;
    el.value = keptValue(opts, keep);
  };
  const previewBox = preview ? h('div', { class: 'preview' }) : null;
  const refresh = () => {
    // dependent lists first (in field order), then visibility by the fresh values
    fields.forEach((f) => { if (f.type === 'choice') customs[f.key].fill(read()); else if (f.optionsFn && f.type === 'select') fillOptions(f, read()); });
    const v = read();
    fields.forEach((f) => {
      if (f.visible) rows[f.key].style.display = f.visible(v) ? '' : 'none';
      customs[f.key]?.update?.(v);
    });
    if (previewBox) previewBox.textContent = preview(v);
  };

  fields.forEach((f) => {
    let input;
    const val = values[f.key];
    if (f.type === 'custom') {
      const c = f.build({ value: val, changed: () => refresh(), values: () => read() });
      customs[f.key] = c; input = c.el;
    } else if (f.type === 'quantity') {
      const c = quantityField({ value: val, start: f.start, pieces: f.pieces, title: f.label, changed: () => refresh() });
      customs[f.key] = c; input = c.el;
    } else if (f.type === 'choice') {
      const c = choiceField({ value: val, field: f, changed: () => refresh() });
      customs[f.key] = c; input = c.el;
    } else if (f.type === 'select') {
      input = h('select', f.optionsFn ? { 'data-init': String(val ?? '') } : {}, f.noEmpty ? null : h('option', { value: '' }, f.emptyLabel ?? '—'),
        (f.options || []).map((o) => h('option', { value: o.value, selected: String(val ?? '') === String(o.value) }, o.label)));
    } else if (f.type === 'textarea') input = h('textarea', { rows: 3, value: val ?? '', placeholder: f.placeholder, autocapitalize: f.caps ?? 'sentences' });
    else if (f.type === 'checkbox') input = h('input', { type: 'checkbox', checked: !!val });
    else if (f.type === 'tel') input = h('input', { type: 'tel', dir: 'ltr', value: val ?? '', placeholder: f.placeholder, autocomplete: 'off' });
    else if (f.type === 'date' || f.type === 'time') input = h('input', { type: f.type, value: val ?? '' });
    else {
      const autocapitalize = f.caps ?? (f.latin || f.dir === 'rtl' || f.type === 'number' ? 'off' : 'sentences');
      input = h('input', { type: 'text', inputMode: f.type === 'number' ? 'decimal' : undefined, value: val ?? '', placeholder: f.placeholder, dir: f.dir, autocomplete: 'off', autocapitalize });
      if (f.latin) attachShortcuts(input);
    }
    input.addEventListener('input', refresh); input.addEventListener('change', refresh);
    inputs[f.key] = input;
    // a field with buttons is no <label>: a tap on its caption would press the first of them
    rows[f.key] = customs[f.key] ? h('div', { class: 'field' }, h('span', {}, f.label, f.required ? ' *' : ''), input, f.hint && h('small', {}, f.hint))
      : f.type === 'checkbox'
      ? h('label', { class: 'field check' }, input, h('span', {}, f.label), f.hint && h('small', {}, f.hint))
      : h('label', { class: 'field' }, h('span', {}, f.label, f.required ? ' *' : ''), input, f.hint && h('small', {}, f.hint));
  });

  const errBox = h('div', { class: 'err' });
  let close;
  const submit = async (e) => {
    e?.preventDefault();
    const v = withoutHiddenQuantities(fields, read());
    const emptyVal = (x) => x === undefined || x === '' || (Array.isArray(x) && !x.length);
    const missing = fields.filter((f) => f.required && (!f.visible || f.visible(v)) && emptyVal(v[f.key]));
    if (missing.length) { errBox.textContent = `Заполните: ${missing.map((f) => f.label).join(', ')}`; return; }
    // fail(message) shows why the form is not accepted under its fields and keeps the window
    const res = await onSubmit(v, { close, fail: (message) => { errBox.textContent = message; return false; } });
    if (res !== false) close();
  };
  const form = h('form', { onsubmit: submit },
    fields.map((f) => rows[f.key]), previewBox, errBox,
    h('div', { class: 'row formbtns' },
      h('button', { type: 'submit', class: 'grow' }, submitLabel),
      extra.map((x) => h('button', { type: 'button', class: x.kind === 'danger' ? 'danger' : 'sec', onclick: async () => {
        const res = await x.onClick(read(), { close });
        if (res !== false && x.closes !== false) close();
      } }, x.label))));
  close = openModal(title, form);
  // programmatic setter for cross-field defaults
  close.set = (key, value) => { const el = inputs[key]; if (el && !customs[key]) { el.value = value ?? ''; refresh(); } };
  refresh();
  const first = form.querySelector('input[type=text], textarea');
  // autofocus on the first field, only if the user has not yet tapped another one
  if (first && !first.value) setTimeout(() => { if (!form.contains(document.activeElement)) first.focus(); }, 50);
  return close;
}

// ---- confirmation (our own dialog instead of window.confirm) ----
// dismissed — the answer when the window is closed with no button: pass it when «no» is not the same as giving up
export function confirmDialog(message, { yes = 'Да', no = 'Отмена', danger = false, dismissed = false } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    const close = openModal('Подтвердите', h('div', {},
      h('p', {}, message),
      h('div', { class: 'row' },
        h('button', { class: danger ? 'danger grow' : 'grow', onclick: () => { finish(true); close(); } }, yes),
        h('button', { class: 'sec', onclick: () => { finish(false); close(); } }, no))), { onClose: () => finish(dismissed) });
  });
}

// A message window with one button (nothing to decide): resolves when it is closed
export function messageDialog(title, message, { ok = 'Понятно' } = {}) {
  return new Promise((resolve) => {
    const close = openModal(title, h('div', {},
      h('p', {}, message),
      h('div', { class: 'row' }, h('button', { class: 'grow', onclick: () => close() }, ok))), { onClose: () => resolve() });
  });
}

export function toast(message, ms = 2400) {
  const t = h('div', { class: 'toast' }, message);
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, ms);
}

// ---- a list of «option × quantity» (a device's cables, the devices in a point type) ----
// options: [{value,label}]; get() → [{ value, count }]; an empty list is allowed
// onCreate(add): «🆕 Новое…» — open the creation form; add({value,label}) adds the option and a ×1 row
export function qtyList(options, { addLabel = '➕ Добавить', empty = 'Пусто', onChange, onCreate, createLabel = '🆕 Создать новое' } = {}) {
  let rows = [];
  const box = h('div', { class: 'qtylist' });
  const draw = () => {
    box.replaceChildren(
      ...(rows.length ? rows.map((r, i) => {
        const sel = h('select', { onchange: (e) => { r.value = e.target.value; onChange?.(); } },
          options.map((o) => h('option', { value: o.value, selected: String(o.value) === String(r.value) }, o.label)));
        const cnt = quantityStepper({ value: r.count, small: true, title: 'Количество', onChange: (n) => { r.count = n ?? 0; onChange?.(); } });
        return h('div', { class: 'qtyrow' }, sel, cnt.el,
          h('button', { type: 'button', class: 'sec x', onclick: () => { rows.splice(i, 1); draw(); onChange?.(); } }, '✕'));
      }) : [h('div', { class: 'mut', style: { padding: '4px 2px' } }, empty)]),
      h('div', { class: 'btns', style: { marginTop: '4px' } },
        options.length ? h('button', { type: 'button', class: 'sec', onclick: () => { rows.push({ value: options[0].value, count: 1 }); draw(); onChange?.(); } }, addLabel) : null,
        onCreate ? h('button', { type: 'button', class: 'sec', onclick: () => onCreate((o) => { if (!options.some((x) => x.value === o.value)) options.push(o); rows.push({ value: o.value, count: 1 }); draw(); onChange?.(); }) }, createLabel) : null));
  };
  draw();
  return {
    el: box,
    get: () => rows.filter((r) => r.value !== '' && r.count > 0).map((r) => ({ value: r.value, count: r.count })),
    set: (list) => { rows = (list || []).map((x) => ({ value: x.value, count: Number(x.count) || 1 })); draw(); },
  };
}
