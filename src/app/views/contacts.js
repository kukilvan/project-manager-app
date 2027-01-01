// «Контакты» (spec 12 § 4.3): the people of the open project with «📞», «💬» and a star, the favourites on top, the order by «↕ Порядок», and the form of one contact with its role.
// Reads `ctx.contacts` and `ctx.roles`, writes the subcollection `contacts` through repo.save. Numbers, order and role names come from src/domain/contacts.js, the list of roles from roles.js;
// the address on top is siteaddress.js, «Взять из другого проекта» is contactcopy.js.
// Everything a person typed is `data-notr`: the translation does not touch it.
import { h, formModal, confirmDialog, toast, mousePc } from '../ui.js';
import { state, getRepo, currentProject, subscribe } from '../store.js';
import { copyText } from '../share.js';
import { contactList, hasCyrillic, liveRoles, moveContact, nextOrder, phoneOf, roleCopy, roleOf, solverUses, starPatch } from '../../domain/index.js';
import { roleName, rolesNotice, rolesWindow } from './roles.js';
import { addressCard } from './siteaddress.js';
import { copyButton } from './contactcopy.js';

const typed = (text) => h('bdi', { 'data-notr': '' }, text);
const people = () => contactList(state.ctx.contacts);

// The number under the role: on a computer always, a tap copies it; on a phone only one that cannot be called
function numberLine(phone, callable) {
  if (!phone || (callable && !mousePc())) return null;
  const number = h('bdi', { dir: 'ltr', 'data-notr': '' }, phone);
  if (!mousePc()) return h('div', { class: 'sub' }, number);
  return h('div', { class: 'sub' }, h('span', { class: 'contact-num', title: 'Скопировать', onclick: async (e) => {
    e.stopPropagation(); toast((await copyText(phone)) ? 'Скопировано' : 'Не удалось скопировать');
  } }, number));
}

// The state of the screen while it is open: it survives the redraws that data brings
let ordering = false;
let restOpen = false;
/** Called by the shell whenever another screen is drawn: the next visit starts without the arrows and with «Остальные» closed */
export function leaveContacts() { ordering = false; restOpen = false; }

const save = (writes) => { if (writes.length) getRepo().save(currentProject().id, writes.map(({ id, data }) => ({ coll: 'contacts', id, data }))); };
const move = (c, step) => save(moveContact(state.ctx.contacts, c.id, step).map(({ id, order }) => ({ id, data: { order } })));

const star = (c) => h('button', { type: 'button', class: c.fav ? 'contact-act contact-star on' : 'contact-act contact-star', 'aria-label': c.fav ? 'Убрать из избранного' : 'В избранное', onclick: () => save([{ id: c.id, data: starPatch(state.ctx.contacts, !c.fav) }]) }, c.fav ? '★' : '☆');

// «▲» and «▼»; at the edge of its part an arrow is pale, so the cards do not jump
const arrows = (c, first, last) => h('div', { class: 'contact-move' },
  h('button', { type: 'button', 'aria-label': 'Выше', disabled: first, onclick: () => move(c, -1) }, '▲'),
  h('button', { type: 'button', 'aria-label': 'Ниже', disabled: last, onclick: () => move(c, 1) }, '▼'));

function row(c, i, part) {
  const { call, wa } = phoneOf(c.phone); const role = roleName(roleOf(c, state.ctx));
  return h('div', { class: 'item contact' },
    h('div', { class: ordering ? 'name still' : 'name', onclick: () => { if (!ordering) contactForm(c); } }, typed(c.name),
      role ? h('div', { class: 'sub' }, typed(role)) : null,
      numberLine(c.phone, !!call),
      c.note ? h('div', { class: 'sub' }, typed(c.note)) : null),
    call ? h('a', { class: 'contact-act', href: `tel:${call}`, 'aria-label': 'Позвонить' }, '📞') : null,
    wa ? h('a', { class: 'contact-act', href: `https://wa.me/${wa}`, target: '_blank', rel: 'noopener', 'aria-label': 'WhatsApp' }, '💬') : null,
    star(c),
    ordering ? arrows(c, i === 0, i === part.length - 1) : null);
}

const card = (part) => h('div', { class: 'card', style: { padding: 0 } }, part.map(row));

export function contactsView() {
  const el = h('div', {});
  const paint = () => {
    const list = people();
    const favourites = list.filter((c) => c.fav); const rest = list.filter((c) => !c.fav);
    // the others fold away only under favourites
    const folded = favourites.length && rest.length;
    if (list.length < 2) ordering = false;
    el.replaceChildren(...[
      addressCard(),
      !list.length ? h('div', { class: 'card' }, h('div', { class: 'empty' }, 'Контактов пока нет. Добавьте тех, кому звоните с объекта.')) : card(folded ? favourites : list),
      folded ? h('button', { type: 'button', class: 'contacts-rest', 'aria-expanded': String(restOpen), onclick: () => { restOpen = !restOpen; paint(); } },
        h('span', { class: 'mark' }, restOpen ? '▾' : '▸'), h('span', {}, `Остальные: ${rest.length}`)) : null,
      folded && restOpen ? card(rest) : null,
      h('div', { class: 'btns' },
        h('button', { type: 'button', onclick: () => contactForm(null) }, '➕ Добавить'),
        list.length > 1 ? h('button', { type: 'button', class: 'sec', onclick: () => { ordering = !ordering; if (ordering) restOpen = true; paint(); } }, ordering ? '✔ Готово' : '↕ Порядок') : null,
        copyButton()),
    ].filter(Boolean));
  };
  paint();
  return el;
}

// A field that draws itself again when the data changes, for as long as its form is open
function live(el, paint) { const off = subscribe(() => { if (el.isConnected) paint(); else off(); }); }

// «Роль»: a button per role, a second tap takes it off. A deleted role of this contact stays among them
const roleField = (contact) => ({ value, changed }) => {
  let id = value || null; let shown = '';
  const el = h('div', { class: 'daychips' });
  const paint = () => {
    const own = roleOf(contact, state.ctx); const list = liveRoles(state.ctx);
    if (own?.name && !list.some((r) => r.id === own.id)) list.push(own);
    const now = JSON.stringify([id, list.map((r) => [r.id, roleName(r)]), !!rolesNotice()]);
    if (now === shown) return;
    shown = now;
    el.replaceChildren(...[...list.map((r) => h('button', { type: 'button', class: id === r.id ? 'sec on' : 'sec', 'aria-pressed': String(id === r.id), onclick: () => { id = id === r.id ? null : r.id; changed(); } }, typed(roleName(r)))),
      rolesNotice() || h('button', { type: 'button', class: 'sec', onclick: rolesWindow }, '✏️ Список ролей')]);
  };
  paint(); live(el, paint);
  return { el, get: () => id, update: paint };
};

// onSaved(contact) — after a new contact is added (the window «Кому решать» chooses them)
export function contactForm(contact, { onSaved } = {}) {
  const pid = currentProject().id; const repo = getRepo();
  formModal({
    title: contact ? 'Контакт' : 'Новый контакт',
    values: contact || {},
    fields: [
      { key: 'name', label: 'Имя' },
      { key: 'nameHe', label: 'Имя на иврите (для PDF)', dir: 'rtl' },
      { key: 'roleId', label: 'Роль', type: 'custom', build: roleField(contact) },
      { key: 'phone', label: 'Номер телефона', type: 'tel', placeholder: '050-…' },
      { key: 'note', label: 'Заметка' },
    ],
    extra: contact ? [{ label: 'Удалить', kind: 'danger', onClick: async () => {
      // each sentence in its own element: the translation takes them one by one
      const named = solverUses(state.ctx, contact.id);
      const question = h('span', {}, h('span', {}, `Удалить контакт «${contact.name}»? Вернуть его можно в «Откат записей» → «Удалённое».`),
        named ? [' ', h('span', {}, `Он указан в «Кому решать» у открытых проблем: ${named}. Там останется только роль.`)] : null);
      if (!(await confirmDialog(question, { yes: 'Удалить', danger: true }))) return false;
      repo.remove(pid, 'contacts', contact.id); return true;
    } }] : [],
    onSubmit: (v, { fail }) => {
      if (!v.name) return fail('Впишите имя');
      if (hasCyrillic(v.nameHe)) return fail('Имя на иврите пишется без русских букв');
      const now = contact ? state.ctx.contacts.get(contact.id) || contact : null;
      const data = {};
      // only what was changed here: another phone may have changed the rest while the form was open
      ['name', 'nameHe', 'phone', 'note'].forEach((k) => { const value = v[k] || ''; if (!contact || value !== (contact[k] || '')) data[k] = value; });
      // the names of the role are written on every save: they outlive the role
      const chosen = !contact || v.roleId !== (contact.roleId || null) ? { ...contact, roleId: v.roleId } : now;
      const role = roleCopy(roleOf(chosen, state.ctx));
      if (!now || Object.keys(role).some((k) => (role[k] || '') !== (now[k] || ''))) Object.assign(data, role);
      if (!contact) {
        const added = { ...data, order: nextOrder(state.ctx.contacts) };
        const [id] = repo.save(pid, [{ coll: 'contacts', data: added }]);
        onSaved?.({ ...added, id });
      } else if (Object.keys(data).length) repo.save(pid, [{ coll: 'contacts', id: contact.id, data }]);
      return true;
    },
  });
}
