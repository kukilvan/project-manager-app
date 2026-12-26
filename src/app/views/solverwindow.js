// The window «Кому решать» (spec 13 § 1.3): the people of the open project, the roles without a person, «Не указано» and «➕ Новый контакт»; and how a solver reads on the screen.
// Reads `ctx.contacts` and `ctx.roles`, writes nothing itself: the choice goes to onChoose (src/domain/solver.js turns it into the fields of a mark). A new contact is added by the form of contacts.js.
//
// Contents:
// - solverNode(solver) — the solver of a problem as an element, «не указано» when there is none
// - solverWindow({ current, onChoose }) — current: a choice of solver.js (null — «не указано»), undefined — nothing ticked
import { h, openModal } from '../ui.js';
import { state, subscribe } from '../store.js';
import { lang } from '../../i18n/index.js';
import { contactList, liveRoles, roleOf, solverText } from '../../domain/index.js';
import { contactForm } from './contacts.js';
import { roleName, rolesNotice } from './roles.js';

const typed = (text) => h('bdi', { 'data-notr': '' }, text);

export function solverNode(solver) {
  if (!solver) return h('span', {}, 'не указано');
  const text = solverText(solver, lang() === 'he' ? 'he' : 'ru', roleName);
  // the words about a deleted person are translated, names typed by a person are not
  return solver.kind === 'gone' ? h('bdi', {}, text) : typed(text);
}

export function solverWindow({ current, onChoose }) {
  const body = h('div', {}); let close = () => {};
  const choose = (choice) => { close(); onChoose(choice); };
  const item = (on, title, sub, choice) => h('div', { class: 'item', onclick: () => choose(choice) },
    h('div', { class: 'name' }, on ? '✓ ' : null, title, sub ? h('div', { class: 'sub' }, sub) : null));
  const paint = () => {
    const ctx = state.ctx; const people = contactList(ctx.contacts); const roles = liveRoles(ctx);
    const personOn = people.some((c) => c.id === current?.contactId);
    const person = (c) => {
      const role = roleOf(c, ctx);
      const sub = [role ? typed(roleName(role)) : null, role && c.phone ? ' · ' : null, c.phone ? h('bdi', { dir: 'ltr', 'data-notr': '' }, c.phone) : null];
      return item(current?.contactId === c.id, typed(c.name), role || c.phone ? sub : null, { contactId: c.id });
    };
    // the empty blocks are left out: replaceChildren writes null as a word (coding standards 9)
    body.replaceChildren(...[
      h('div', { class: 'mut', style: { marginBottom: '8px' } }, 'Люди — из «Контактов» проекта. Если человека нет, можно выбрать только роль.'),
      people.length ? h('div', { class: 'group' }, 'Люди') : null,
      ...people.map(person),
      roles.length || rolesNotice() ? h('div', { class: 'group' }, 'Только роль') : null,
      rolesNotice(),
      ...roles.map((r) => item(!personOn && current?.roleId === r.id, typed(roleName(r)), null, { roleId: r.id })),
      h('div', { class: 'btns' },
        h('button', { type: 'button', class: 'sec', onclick: () => choose(null) }, current === null ? '✓ Не указано' : 'Не указано'),
        h('button', { type: 'button', class: 'sec', onclick: () => contactForm(null, { onSaved: (contact) => choose({ contactId: contact.id, contact }) }) }, '➕ Новый контакт')),
    ].filter(Boolean));
  };
  const off = subscribe(paint);
  close = openModal('Кому решать', body, { onClose: off });
  paint();
}
