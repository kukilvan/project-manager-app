// The icon of a work on the screen (idea 035): the square beside its name, the window «Иконка» with the whole set by groups, the field «Иконка» of a work's form.
// The pictures are src/domain/iconset.js, the choice of an icon for a work is iconOf() of src/domain/worklook.js; the shared list is written by the form (worklist.js, saveLook).
//
// Contents:
// - workIcon() — the square of a row: the picture in its color, or the first letter of the name
// - iconWindow() — six colors and «Без иконки» on top, the groups below; a long press says the name of a picture
// - iconField() — the button in the form of a work that opens the window
import { h, openModal, toast } from '../ui.js';
import { state, redrawWhileOpen } from '../store.js';
import { tr } from '../../i18n/index.js';
import { ICON_GROUPS, ICON_PATHS, WORK_COLORS, iconOf } from '../../domain/index.js';

const COLOR_NAMES = { blue: 'Синий', green: 'Зелёный', yellow: 'Жёлтый', red: 'Красный', violet: 'Фиолетовый', gray: 'Серый' };
const NAMES = new Map(ICON_GROUPS.flatMap((g) => g.icons.map(([id, name]) => [id, name])));
const svg = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON_PATHS.get(id)}"/></svg>`;

// look — { icon, color } or null; name — the work's name, for the letter
const square = (look, name) => (look
  ? h('i', { class: `wicon c-${look.color}`, 'aria-hidden': 'true', innerHTML: svg(look.icon) })
  // the letter of the name as it is shown, so not translated once more
  : h('i', { class: 'wicon letter', 'aria-hidden': 'true', 'data-notr': '' }, ([...tr(String(name || '').trim())][0] || '').toUpperCase()));

/** The square of a work's row */
export const workIcon = (work, looks) => square(iconOf(work, looks), work.name);

// A hint on a phone, which has no pointer to hover with: a long press says the name. → () true when the press that just ended was long
function holdHint(el, text) {
  let timer = 0; let held = false;
  const stop = () => clearTimeout(timer);
  el.addEventListener('pointerdown', () => { held = false; stop(); timer = setTimeout(() => { held = true; toast(text); }, 500); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((name) => el.addEventListener(name, stop));
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  return () => held;
}

/** icon — the chosen id or ''; color; choose({ icon, color }) — '' is «Без иконки». A tap on a color keeps the window, a tap on a picture closes it */
export function iconWindow({ icon, color, choose }) {
  let tint = WORK_COLORS.includes(color) ? color : WORK_COLORS[0]; let close = () => {};
  const swatches = WORK_COLORS.map((c) => h('button', { type: 'button', class: `swatch c-${c}`, 'aria-label': COLOR_NAMES[c], title: COLOR_NAMES[c], 'aria-pressed': String(c === tint), onclick: () => paint(c) }));
  const cell = ([id, name]) => {
    const el = h('button', { type: 'button', class: `icon-cell${id === icon ? ' on' : ''}`, 'aria-label': name, title: name, 'aria-pressed': String(id === icon), innerHTML: svg(id) });
    const held = holdHint(el, name);
    el.addEventListener('click', () => { if (held()) return; close(); choose({ icon: id, color: tint }); });
    return el;
  };
  const groups = h('div', { class: `icon-groups c-${tint}` }, ICON_GROUPS.flatMap((g) => [h('div', { class: 'icon-group' }, g.name), h('div', { class: 'icon-grid' }, g.icons.map(cell))]));
  function paint(c) {
    tint = c; groups.className = `icon-groups c-${c}`;
    swatches.forEach((s, i) => s.setAttribute('aria-pressed', String(WORK_COLORS[i] === c)));
    if (icon) choose({ icon, color: c });
  }
  close = openModal('Иконка', h('div', {},
    h('div', { class: 'icon-top' }, h('div', { class: 'swatches' }, swatches),
      h('button', { type: 'button', class: `sec${icon ? '' : ' on'}`, onclick: () => { close(); choose({ icon: '' }); } }, 'Без иконки')),
    groups));
  document.querySelector('.icon-cell.on')?.scrollIntoView({ block: 'center' });
}

/** The field «Иконка» of a work's form. work — null for a new one; get() → { icon, color }, icon '' — «Без иконки»; null — not touched */
export const iconField = (work) => ({ values, changed }) => {
  let chosen = null; let shown = '';
  const now = () => { if (chosen) return chosen.icon ? chosen : null; return work ? iconOf(work, state.ctx?.workLooks) : null; };
  const el = h('button', { type: 'button', class: 'sec choice icon-choice', onclick: () => iconWindow({ icon: now()?.icon || '', color: now()?.color, choose: (v) => { chosen = v; paint(); changed(); } }) });
  function paint(name = values().name) {
    const look = now();
    const key = JSON.stringify([look?.icon, look?.color, look ? '' : name]); if (key === shown) return; shown = key;
    el.replaceChildren(square(look, name), h('span', { class: 'val' }, look ? NAMES.get(look.icon) : 'Без иконки'), h('span', { class: 'mark' }, '▾'));
  }
  // values() is not complete while the form is being built
  paint(work?.name); redrawWhileOpen(el, () => paint());
  return { el, get: () => chosen, update: (v) => paint(v.name) };
};
