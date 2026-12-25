// The shared list «Роли» (spec 12 § 4.1): the list itself for «Выпадающие списки» and for the window opened from the contact form, and the form of one role.
// Written with repo.savePool into `pool_roles`: any member adds and edits, only the pool administrator deletes. Names and their order come from src/domain/contacts.js.
//
// Contents:
// - rolesNotice() — why the list is not available (a database with older rules), or null
// - rolesList() — the hint, the roles and «➕ Новая роль»; rolesWindow() — the same in a window, live while open
// - roleForm(role) — add and edit one role
import { h, openModal, formModal, confirmDialog, toast } from '../ui.js';
import { state, getRepo, subscribe } from '../store.js';
import { newId } from '../repo.js';
import { isPoolAdmin } from '../pool.js';
import { rolesRefused } from '../shared.js';
import { isPocketBase } from '../../edition.js';
import { lang, tr } from '../../i18n/index.js';
import { liveRoles, roleByName, roleText, roleUses } from '../../domain/index.js';

/** A role's name on the screen, ready in the language (put it under `data-notr`): the two examples have an English name in the dictionary */
export const roleName = (role) => (lang() === 'en' ? tr(roleText(role, 'en')) : roleText(role, lang()));

export const rolesNotice = () => (!rolesRefused() ? null : h('div', { class: 'mut' },
  isPocketBase() ? 'Список ролей недоступен: сервер отказал в доступе' : 'Список ролей недоступен: правила базы устарели'));

export function rolesList() {
  const c = state.ctx; const he = lang() === 'he';
  const rows = liveRoles(c).map((r) => h('div', { class: 'item', onclick: () => roleForm(r) },
    h('div', { class: 'name' }, h('bdi', { 'data-notr': '' }, roleName(r)),
      h('div', { class: 'sub' }, r.nameHe ? h('bdi', { 'data-notr': '' }, he ? r.name : r.nameHe) : h('span', {}, 'без иврита'), ' · ', h('span', {}, `в этом проекте: ${roleUses(c, r.id)}`)))));
  return h('div', {},
    h('div', { class: 'mut', style: { marginBottom: '6px' } }, '🔗 Общий список для всех проектов этой базы. Удаляет только администратор.'),
    h('div', { class: 'mut', style: { marginBottom: '10px' } }, 'Кто этот человек на объекте: электрик, охрана, склад. Роль выбирают у контакта.'),
    rolesNotice() || h('div', { class: 'btns', style: { marginTop: 0 } }, h('button', { type: 'button', onclick: () => roleForm(null) }, '➕ Новая роль')),
    h('div', { class: 'card', style: { padding: 0, marginTop: '12px' } }, rows.length ? rows : h('div', { class: 'empty' }, 'Список пуст.')));
}

export function rolesWindow() {
  const body = h('div', {}); let close = () => {};
  const paint = () => body.replaceChildren(rolesList(), h('div', { class: 'btns' }, h('button', { type: 'button', class: 'sec', onclick: () => close() }, 'Готово')));
  const off = subscribe(paint);
  close = openModal('Роли', body, { onClose: off });
  paint();
}

export function roleForm(role) {
  const repo = getRepo(); const save = (id, data) => repo.savePool([{ coll: 'roles', id, data }]);
  formModal({
    title: role ? 'Роль' : 'Новая роль',
    values: role || {},
    fields: [
      { key: 'name', label: 'Название', placeholder: 'например: Алюминий' },
      { key: 'nameHe', label: 'На иврите', hint: 'Можно оставить пустым.' },
    ],
    extra: role && isPoolAdmin() ? [{ label: 'Удалить', kind: 'danger', onClick: async () => {
      if (!(await confirmDialog(`Удалить роль «${roleName(role)}» из общего списка? У контактов, где она стоит, она останется.`, { yes: 'Удалить', danger: true }))) return false;
      save(role.id, { deleted: true }); toast('Удалено из общего списка'); return true;
    } }] : [],
    onSubmit: (v, { fail }) => {
      const name = String(v.name || '').trim();
      if (!name) return fail('Впишите название');
      const twin = roleByName(state.ctx, name, role?.id);
      if (twin && !twin.deleted) return fail('Такая роль уже есть');
      // a deleted role added again comes back as itself, so the contacts that kept it follow it
      save(role?.id || twin?.id || `role_${newId(8)}`, { name, nameHe: String(v.nameHe || '').trim(), deleted: false });
      toast('Сохранено в общем списке');
      return true;
    },
  });
}
