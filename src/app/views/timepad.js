// The time field (idea 015): a button with the time and its own window with the boxes «часы» and «минуты», so the system keyboard does not pop up.
// The rules (split, keys, folding) come from src/domain/timepad.js and the shown text from dur(); views/doh.js puts the field into the entry form.
import { lang as uiLang } from '../../i18n/index.js';
import { h, openModal } from '../ui.js';
import { dur, openTimePad, chooseTimeBox, timeKey, enteredTime, timeValue } from '../../domain/index.js';

/** A custom field of formModal, usable outside a form too: value — minutes (empty or 0 — no time); get() → minutes or undefined; onChange(minutes) after «✓ Ввод» */
export function timeField(value, title, onChange) {
  let minutes = timeValue(value);
  const el = h('button', { type: 'button', class: 'sec timeval', dir: 'auto', onclick: () => timeWindow(title, minutes, (n) => { set(n); onChange?.(n); }) });
  function set(n) {
    minutes = n;
    el.textContent = n === undefined ? 'Не указано' : dur(n, uiLang());
    el.classList.toggle('unset', n === undefined);
  }
  set(minutes);
  return { el, get: () => minutes };
}

/** The window «часы» and «минуты» on its own; onEnter(minutes or undefined) after «✓ Ввод» */
export function timeWindow(title, current, onEnter) {
  let pad = openTimePad(current);
  const box = (id, caption) => {
    const shown = h('span', { class: 'padnum' });
    const el = h('button', { type: 'button', onclick: () => { pad = chooseTimeBox(pad, id); paint(); } }, shown, h('span', {}, caption));
    return { el, paint: () => { shown.textContent = pad[id] || '\u00a0'; el.classList.toggle('on', pad.box === id); } };
  };
  const hours = box('h', 'часы'); const mins = box('m', 'минуты');
  const paint = () => { hours.paint(); mins.paint(); };
  const press = (k) => { pad = timeKey(pad, k); paint(); };
  const enter = () => { close(); onEnter(enteredTime(pad, current)); };
  // a computer's keys (Tab is «▸»); Enter must not press the focused button or submit the form under this window
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = /^[0-9]$/.test(e.key) ? e.key : e.key === 'Backspace' ? '⌫' : e.key === 'Tab' ? '▸' : null;
    if (k === null && e.key !== 'Enter') return;
    e.preventDefault(); e.stopPropagation();
    if (k === null) enter(); else press(k);
  };
  const key = (k) => h('button', { type: 'button', class: 'sec', onclick: () => press(k) }, k);
  document.activeElement?.blur?.();   // closes the system keyboard of a text field under the window
  document.addEventListener('keydown', onKey, true);
  const close = openModal(title, h('div', {},
    h('div', { class: 'timeboxes', dir: 'ltr' }, hours.el, h('b', {}, ':'), mins.el),
    h('div', { class: 'padgrid', dir: 'ltr' }, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '▸', '0', '⌫'].map(key),
      h('button', { type: 'button', class: 'enter', onclick: enter }, '✓ Ввод'))),
  { onClose: () => document.removeEventListener('keydown', onKey, true) });
  paint();
}
