// A window of actions: a button with an explanation per action, shared by the plan's tools and «➕ Добавить точки» on «Точки».
// Opens a modal of ui.js; a tap on a line closes the window, then acts. Lines are { text, note, run, danger? }, empty ones are skipped.
import { h, openModal } from '../ui.js';

export function menuWindow(title, lines) {
  const close = openModal(title, h('div', {}, lines.filter(Boolean).map((l) => h('button', { type: 'button', class: l.danger ? 'menu-line del' : 'menu-line', onclick: () => { close(); l.run(); } },
    h('span', {}, l.text), h('small', {}, l.note)))));
}
