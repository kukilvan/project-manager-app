// The list of works on the screen (idea 035): the window «Работа» of the report form, «Каталог работ» with its sections and order, the field «Раздел» of a work's form, the form of a section.
// The icon of a row and the field «Иконка» are workicon.js.
// Reads `ctx.workLooks`, writes the shared list `workLooks` with repo.savePool (any member, for all projects at once); the order and the sections are rules of src/domain/worklook.js.
// The name of a section is shown as it was typed (`data-notr`); works are translated like everywhere.
//
// Contents:
// - workWindow() — the window «Работа»: closed sections, then the works without one; a tap on a work chooses it
// - sectionHead() — the heading of a section for «Несколько работ»
// - workCatalog(), orderButton(), leaveWorkCatalog() — the rows of «Каталог работ», its button and the end of the visit
// - sectionField(), saveLook() — «Раздел» in the form of a work; what that form writes into the shared list (the section and the icon)
import { h, openModal, formModal, confirmDialog, moveArrows } from '../ui.js';
import { state, getRepo, nav, redrawWhileOpen } from '../store.js';
import { newId } from '../repo.js';
import { looksRefused } from '../shared.js';
import { isPocketBase } from '../../edition.js';
import { workParts, sectionsOf, sectionOf, sectionByName, moveWork, moveSection, sectionPatch, iconPatch, newSection, REMOVED_SECTION } from '../../domain/index.js';
import { workIcon } from './workicon.js';

const typed = (text) => h('bdi', { 'data-notr': '' }, text);
const looks = () => state.ctx?.workLooks;
const write = (ops) => { if (ops.length) getRepo().savePool(ops.map(({ id, data }) => ({ coll: 'workLooks', id, data }))); };

// ---------- the window «Работа» ----------
/** works — of one type, the ones that can be chosen; value — the chosen id; choose(id) */
export function workWindow(works, { value, choose }) {
  const parts = workParts(works, looks(), works[0]?.workType);
  // closed at every opening, but the chosen work is seen
  const open = new Set(parts.filter((p) => p.section && p.works.some((w) => w.id === value)).map((p) => p.section.id));
  const body = h('div', { class: 'works' }); let close = () => {};
  const row = (w, inside) => h('button', { type: 'button', class: `work-row${inside ? ' inside' : ''}${w.id === value ? ' on' : ''}`, 'aria-pressed': String(w.id === value), onclick: () => { close(); choose(w.id); } },
    workIcon(w, looks()), h('span', { class: 'work-name' }, w.name), w.id === value ? h('span', { class: 'mark' }, '✓') : null);
  const paint = () => body.replaceChildren(...parts.flatMap(({ section, works: own }) => {
    if (!section) return own.map((w) => row(w, false));
    const isOpen = open.has(section.id);
    return [h('button', { type: 'button', class: 'work-row head', 'aria-expanded': String(isOpen), onclick: () => { if (isOpen) open.delete(section.id); else open.add(section.id); paint(); } },
      h('span', { class: 'mark' }, isOpen ? '▾' : '▸'), typed(section.name), h('small', {}, `· ${own.length}`)),
    ...(isOpen ? own.map((w) => row(w, true)) : [])];
  }));
  paint();
  close = openModal('Работа', body);
  body.querySelector('.on')?.scrollIntoView({ block: 'center' });
}

/** The heading of a part in a list where every work is seen; null — a type without sections needs none */
export const sectionHead = (part, parts) => (part.section ? typed(part.section.name) : parts.length > 1 ? h('span', {}, 'Без раздела') : null);

// ---------- «Каталог работ» ----------
let ordering = false;
/** Called by the shell whenever another screen is drawn: the next visit starts without the arrows */
export function leaveWorkCatalog() { ordering = false; }

const toggle = () => { ordering = !ordering; nav.ui?.render(); };
/** «↕ Порядок и разделы», or why the list cannot be changed (a database with older rules) */
export const orderButton = () => (looksRefused()
  ? h('div', { class: 'mut' }, isPocketBase() ? 'Порядок и разделы недоступны: сервер отказал в доступе' : 'Порядок и разделы недоступны: правила базы устарели')
  : h('button', { type: 'button', class: 'sec', onclick: toggle }, ordering ? '✔ Готово' : '↕ Порядок и разделы'));

/** The rows of the catalog: types — their order, line(work) → [name, text under it], onOpen(work) — its form */
export function workCatalog({ works, types, line, onOpen }) {
  const now = [...new Set(works.map((w) => w.workType))].sort((a, b) => types.indexOf(a) - types.indexOf(b));
  const arrows = (list, x, move) => (ordering ? moveArrows({ first: list[0] === x, last: list[list.length - 1] === x, move }) : null);
  const workRow = (w, list) => {
    const [name, sub] = line(w);
    return h('div', { class: 'item', onclick: () => onOpen(w) }, workIcon(w, looks()), h('div', { class: 'name' }, name, h('div', { class: 'sub' }, sub)), arrows(list, w, (step) => write(moveWork(works, looks(), w.id, step))));
  };
  const headRow = (part, parts, sections) => {
    const text = sectionHead(part, parts); if (!text) return null;
    const s = part.section;
    if (!s || !ordering) return h('div', { class: 'work-sec' }, h('div', { class: 'name' }, text));
    return h('div', { class: 'work-sec tap', onclick: () => sectionForm(s.workType, s) }, h('div', { class: 'name' }, text, ' ✏️'), arrows(sections, s, (step) => write(moveSection(looks(), s.id, step))));
  };
  const rows = now.flatMap((type) => {
    const parts = workParts(works, looks(), type, { empty: true }); const sections = parts.map((p) => p.section).filter(Boolean);
    return [h('div', { class: 'group', style: { padding: '10px 14px 4px' } }, type || 'Без типа'),
      ...parts.flatMap((p) => [headRow(p, parts, sections), ...(p.works.length ? p.works.map((w) => workRow(w, p.works)) : [h('div', { class: 'work-none mut' }, 'В разделе пока нет работ')])]),
      ordering && type ? h('div', { class: 'work-add' }, h('button', { type: 'button', class: 'sec', onclick: () => sectionForm(type, null) }, '➕ Раздел')) : null].filter(Boolean);
  });
  // the button on top is far away at the end of a long catalog
  return ordering ? [...rows, h('div', { class: 'work-add' }, h('button', { type: 'button', onclick: toggle }, '✔ Готово'))] : rows;
}

// ---------- a section ----------
function sectionForm(workType, section, { onSaved } = {}) {
  formModal({
    title: section ? 'Раздел' : 'Новый раздел',
    values: section || {},
    fields: [{ key: 'name', label: 'Название', placeholder: 'например: Установки' }],
    extra: section ? [{ label: 'Удалить', kind: 'danger', onClick: async () => {
      if (!(await confirmDialog(`Удалить раздел «${section.name}» во всех проектах? Его работы останутся в каталоге без раздела.`, { yes: 'Удалить', danger: true }))) return false;
      write([{ id: section.id, data: REMOVED_SECTION }]); return true;
    } }] : [],
    onSubmit: (v, { fail }) => {
      const name = String(v.name || '').trim();
      if (!name) return fail('Впишите название');
      if (sectionByName(looks(), workType, name, section?.id)) return fail('Такой раздел уже есть');
      const id = section?.id || `sec_${newId(8)}`;
      write([{ id, data: section ? { name } : newSection(looks(), workType, name) }]);
      onSaved?.({ id, workType });
      return true;
    },
  });
}

/** The field «Раздел» of a work's form: a button per section of the chosen type. work — null for a new one; get() → the id of a section or '' */
export const sectionField = (work) => ({ values, changed }) => {
  const now = work && sectionOf(work, looks());
  let chosen = now ? { id: now.id, workType: now.workType } : null; let type = work?.workType; let shown = '';
  const el = h('div', { class: 'daychips' });
  // a section belongs to its type: another type is without one
  const id = () => (chosen && chosen.workType === type ? chosen.id : '');
  const chip = (value, text, next) => h('button', { type: 'button', class: id() === value ? 'sec on' : 'sec', 'aria-pressed': String(id() === value), onclick: () => { chosen = next; paint(); changed(); } }, text);
  function paint() {
    const list = sectionsOf(looks(), type);
    const key = JSON.stringify([type, id(), list.map((s) => [s.id, s.name])]); if (key === shown) return; shown = key;
    el.replaceChildren(chip('', 'Без раздела', null), ...list.map((s) => chip(s.id, typed(s.name), { id: s.id, workType: s.workType })),
      h('button', { type: 'button', class: 'sec', onclick: () => sectionForm(type, null, { onSaved: (s) => { chosen = s; paint(); changed(); } }) }, '➕ Новый раздел'));
  }
  paint(); redrawWhileOpen(el, paint);
  return { el, get: id, update: (v = values()) => { type = v.workType; paint(); } };
};
/** What the form of a work writes for «Раздел» and «Иконка», when they were changed — one record of the shared list */
export function saveLook(work, { sectionId, icon }) {
  const data = { ...sectionPatch(work, looks(), sectionId), ...iconPatch(work, looks(), icon) };
  if (Object.keys(data).length) write([{ id: work.id, data }]);
}
