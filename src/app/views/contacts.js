// «Контакты» (spec 12 § 4.3): the people of the open project with «📞» and «💬», and the form of one contact with its role and its place in the list.
// Reads `ctx.contacts` and `ctx.roles`, writes the subcollection `contacts` through repo.save. Numbers, order and role names come from src/domain/contacts.js, the list of roles from roles.js;
// the address on top is siteaddress.js, «Взять из другого проекта» is contactcopy.js.
// Everything a person typed is `data-notr`: the translation does not touch it.
import { h, formModal, confirmDialog, toast, mousePc } from '../ui.js';
import { state, getRepo, currentProject, subscribe } from '../store.js';
import { copyText } from '../share.js';
import { contactList, hasCyrillic, liveRoles, moveUp, nextOrder, phoneOf, roleCopy, roleOf, solverUses } from '../../domain/index.js';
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

function row(c) {
  const { call, wa } = phoneOf(c.phone); const role = roleName(roleOf(c, state.ctx));
  return h('div', { class: 'item contact' },
    h('div', { class: 'name', onclick: () => contactForm(c) }, typed(c.name),
      role ? h('div', { class: 'sub' }, typed(role)) : null,
      numberLine(c.phone, !!call),
      c.note ? h('div', { class: 'sub' }, typed(c.note)) : null),
    call ? h('a', { class: 'contact-act', href: `tel:${call}`, 'aria-label': 'Позвонить' }, '📞') : null,
    wa ? h('a', { class: 'contact-act', href: `https://wa.me/${wa}`, target: '_blank', rel: 'noopener', 'aria-label': 'WhatsApp' }, '💬') : null);
}

export function contactsView() {
  const list = people();
  return h('div', {},
    addressCard(),
    h('div', { class: 'card', style: { padding: 0 } }, list.length ? list.map(row) : h('div', { class: 'empty' }, 'Контактов пока нет. Добавьте тех, кому звоните с объекта.')),
    h('div', { class: 'btns' }, h('button', { type: 'button', onclick: () => contactForm(null) }, '➕ Добавить'), copyButton()));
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

// «⬆ Поднять в списке» writes at once and leaves the form open; the first one has no button
const placeField = (contact) => () => {
  const el = h('div', {}); let shown = '';
  const paint = () => {
    const list = people(); const at = list.findIndex((c) => c.id === contact.id); const now = `${at}/${list.length}`;
    if (now === shown) return;
    shown = now;
    el.replaceChildren(...[at > 0 ? h('button', { type: 'button', class: 'sec', style: { width: '100%' }, onclick: () => {
      const ops = moveUp(state.ctx.contacts, contact.id).map(({ id, order }) => ({ coll: 'contacts', id, data: { order } }));
      if (ops.length) getRepo().save(currentProject().id, ops);
    } }, '⬆ Поднять в списке') : null, at >= 0 ? h('small', {}, `Место в списке: ${at + 1} из ${list.length}`) : null].filter(Boolean));
  };
  paint(); live(el, paint);
  return { el, get: () => undefined };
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
      ...(contact && people().length > 1 ? [{ key: 'place', type: 'custom', build: placeField(contact) }] : []),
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
