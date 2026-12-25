// «Взять из другого проекта» (spec 12 § 5.2): the other project, its people with ticks and «Добавить отмеченных» into the open one.
// Reads the other project's `contacts` with repo.listenColl (the phone's own copy on the NAS copy, so it works offline) and writes through repo.save; which projects, who is already here and what is copied come from src/domain/contacts.js.
import { h, openModal, toast } from '../ui.js';
import { state, getRepo, currentProject, subscribe } from '../store.js';
import { contactList, contactsToCopy, copySources, isHere, roleOf } from '../../domain/index.js';
import { roleName } from './roles.js';

const typed = (text) => h('bdi', { 'data-notr': '' }, text);
const sources = () => copySources(state.projects, currentProject()?.id);

/** The button under the people; null when there is no other project */
export function copyButton() {
  if (!sources().length) return null;
  return h('button', { type: 'button', class: 'sec', onclick: () => {
    const list = sources();
    if (list.length === 1) peopleWindow(list[0]); else projectsWindow(list);
  } }, 'Взять из другого проекта');
}

function projectsWindow(list) {
  const close = openModal('Взять из другого проекта', h('div', { class: 'card', style: { padding: 0 } }, list.map((p) => h('div', { class: 'item', onclick: () => { close(); peopleWindow(p); } },
    h('div', { class: 'name' }, typed(p.name), p.object ? h('div', { class: 'sub' }, typed(p.object)) : null),
    p.archived ? h('span', { class: 'pill' }, 'архив') : null))));
}

function peopleWindow(source) {
  const pid = currentProject().id;
  const ticked = new Set();
  let theirs = null;   // null — not answered yet
  const body = h('div', {});
  let close = () => {};
  const chosen = () => contactList(theirs).filter((c) => ticked.has(c.id) && !isHere(c, state.ctx.contacts));
  const add = h('button', { type: 'button', onclick: () => {
    const people = contactsToCopy(chosen(), state.ctx.contacts, state.ctx);
    close();
    if (people.length) { getRepo().save(pid, people.map((data) => ({ coll: 'contacts', data }))); toast(`Добавлено людей: ${people.length}`); }
  } });
  const count = () => { const n = chosen().length; add.textContent = `Добавить отмеченных (${n})`; add.disabled = !n; };
  const row = (c) => {
    const had = isHere(c, state.ctx.contacts); const role = roleName(roleOf(c, state.ctx));
    const box = h('input', { type: 'checkbox', disabled: had, checked: !had && ticked.has(c.id), onchange: () => { if (box.checked) ticked.add(c.id); else ticked.delete(c.id); count(); } });
    return h('label', { class: had ? 'item pick had' : 'item pick' }, box,
      h('div', { class: 'name' }, typed(c.name),
        role || had ? h('div', { class: 'sub' }, role ? typed(role) : null, role && had ? ' · ' : null, had ? h('span', {}, 'уже есть') : null) : null));
  };
  const paint = () => {
    if (currentProject()?.id !== pid) return;
    const list = theirs && contactList(theirs);
    if (!list?.length) { body.replaceChildren(h('div', { class: 'empty' }, list ? 'В этом проекте контактов нет' : 'Загрузка…')); return; }
    body.replaceChildren(h('div', { class: 'card', style: { padding: 0 } }, list.map(row)), h('div', { class: 'btns' }, add));
    count();
  };
  // the open project's people may change while the window is open: «уже есть» follows
  const offs = [];
  close = openModal(`Взять из проекта «${source.name}»`, body, { onClose: () => offs.forEach((off) => off()) });
  offs.push(subscribe(paint), getRepo().listenColl(source.id, 'contacts', (docs) => { theirs = docs; paint(); }));
  paint();
}
