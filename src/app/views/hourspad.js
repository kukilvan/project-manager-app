// The «Дополнительные часы» field of the day form (idea 012): «−», the number, «+» and its own keypad, so the system keyboard does not pop up.
// The rules (step, word, keys, rounding) come from src/domain/extrahours.js; views/doh.js puts the field into the day form; the keypad repeats the look of the meters keypad of pullview.js.
import { lang as uiLang } from '../../i18n/index.js';
import { h, openModal, toast } from '../ui.js';
import { MAX_EXTRA_HOURS, hoursWord, stepHours, padKey, enteredHours } from '../../domain/index.js';

/** A custom field of formModal: value — the hours of the day (0 — none); get() → the number now */
export function hoursField(value) {
  let hours = value || 0;
  const minus = h('button', { type: 'button', class: 'sec step', onclick: () => set(stepHours(hours, -1)) }, '−');
  const plus = h('button', { type: 'button', class: 'sec step', onclick: () => set(stepHours(hours, 1)) }, '+');
  const middle = h('button', { type: 'button', class: 'sec val', dir: 'auto', onclick: () => keypad(hours, set) });
  function set(n) {
    hours = n;
    middle.textContent = `${hours} ${hoursWord(hours, uiLang())}`;
    minus.disabled = hours <= 0; plus.disabled = hours >= MAX_EXTRA_HOURS;
  }
  set(hours);
  return { el: h('div', { class: 'hours', dir: 'ltr' }, minus, middle, plus), get: () => hours };
}

function keypad(current, onEnter) {
  let text = String(current); let fresh = true;   // the first digit replaces the number the window opened with
  const shown = h('div', { class: 'padnum' });
  const paint = () => { shown.textContent = text || ' '; };
  const press = (k) => { text = padKey(text, k, fresh); fresh = false; paint(); };
  const enter = () => {
    const n = enteredHours(text);
    if (n === null) { toast('Не больше 24 часов'); return; }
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
  const close = openModal('Дополнительные часы', h('div', {},
    shown,
    h('div', { class: 'padgrid', dir: 'ltr' }, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'].map(key),
      h('button', { type: 'button', class: 'enter', onclick: enter }, '✓ Ввод'))),
  { onClose: () => document.removeEventListener('keydown', onKey, true) });
  paint();
}
