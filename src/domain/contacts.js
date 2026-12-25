// Contacts of a project: what a typed phone number calls and writes to, the order of the people, and a contact's role with its name (spec 12 § 4).
// Pure; reached through src/domain/index.js. Contacts are the project subcollection `contacts` (`ctx.contacts`), roles the shared list `pool_roles` (`ctx.roles`, deleted ones too).
// Used by src/app/views/contacts.js, src/app/views/roles.js and the seeding of src/app/shared.js.
//
// Contents:
// - EXAMPLE_ROLES — written into an empty list of roles
// - phoneOf(text) — a typed number → what «📞» calls and what «💬» opens
// - contactList(), nextOrder(), moveUp() — the order of the people
// - liveRoles(), roleOf(), roleText(), roleCopy(), roleByName(), roleUses() — roles and their names

// Fixed ids, so two devices seeding at once make one set
export const EXAMPLE_ROLES = [
  { id: 'role_pm', name: 'Менеджер проекта', nameHe: 'מנהל הפרויקט' },
  { id: 'role_electrician', name: 'Электрик', nameHe: 'חשמלאי' },
];

// ---------- numbers ----------
// Dropped from a typed number: spaces, hyphens and dashes, dots, brackets, and the invisible direction marks the phone puts around a copied number
const NOISE = /[\s\-\u2010-\u2015\u2212.()\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const NONE = { call: '', wa: '' };
const world = (digits) => ({ call: `+${digits}`, wa: digits });
// An Israeli number without its 0: a city and seven digits, or a mobile one
const israeli = (rest) => (/^[1-9]\d{7,8}$/.test(rest) ? world(`972${rest}`) : NONE);

/** A typed number → { call, wa }: the number for `tel:` and the one for `https://wa.me/`, '' — there is none. Short numbers and Israel's 1-700, 1-800 have no WhatsApp */
export function phoneOf(text) {
  const raw = String(text ?? '');
  // «+972 (0)50…»: the 0 is dialed inside the country only
  const s = (/^[^\d]*(\+|00)/.test(raw) ? raw.replace(/\(0\)/, '') : raw).replace(NOISE, '');
  if (/^\*\d{3,5}$/.test(s) || /^\d{3,4}$/.test(s) || /^1[5-9]\d{8}$/.test(s)) return { call: s, wa: '' };
  const m = /^(\+|00)?(\d+)$/.exec(s); if (!m) return NONE;
  const [, abroad, digits] = m;
  if (/^972/.test(digits)) return israeli(digits.slice(3).replace(/^0/, ''));
  if (abroad) return /^[1-9]\d{7,14}$/.test(digits) ? world(digits) : NONE;
  return digits[0] === '0' ? israeli(digits.slice(1)) : NONE;
}

// ---------- the order ----------
const orderOf = (c) => (Number.isFinite(c.order) ? c.order : 0);
/** Living contacts as the screen shows them: `order`, then the time of adding */
export const contactList = (contacts) => [...(contacts instanceof Map ? contacts.values() : contacts || [])].filter((c) => !c.deleted)
  .sort((a, b) => orderOf(a) - orderOf(b) || (a.createdAt || 0) - (b.createdAt || 0) || (a.id < b.id ? -1 : 1));
/** The place of a new contact: the last one */
export const nextOrder = (contacts) => contactList(contacts).reduce((n, c) => Math.max(n, orderOf(c)), 0) + 1;

/** «⬆ Поднять в списке»: the contact changes places with the one above → [{ id, order }], [] — it is the first or not there. Two phones may have left equal numbers: then the whole list is numbered anew */
export function moveUp(contacts, id) {
  const list = contactList(contacts); const i = list.findIndex((c) => c.id === id);
  if (i < 1) return [];
  const above = list[i - 1]; const own = list[i];
  const wanted = [...list.slice(0, i - 1), own, above, ...list.slice(i + 1)];
  const swapped = list.map((c) => (c === above ? { ...c, order: orderOf(own) } : c === own ? { ...c, order: orderOf(above) } : c));
  if (contactList(swapped).every((c, n) => c.id === wanted[n].id)) return [{ id: own.id, order: orderOf(above) }, { id: above.id, order: orderOf(own) }];
  return wanted.map((c, n) => ({ id: c.id, order: n + 1, was: c.order })).filter((c) => c.order !== c.was).map(({ id: key, order }) => ({ id: key, order }));
}

// ---------- roles ----------
const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
/** The roles that can be chosen, by name */
export const liveRoles = (ctx) => [...(ctx.roles?.values() || [])].filter((r) => !r.deleted).sort((a, b) => String(a.name).localeCompare(String(b.name), 'ru'));
/** The role of a contact → { id, name, nameHe }: a living one as it is called now, a deleted or unknown one by the contact's copy; null — no role */
export function roleOf(contact, ctx) {
  if (!contact?.roleId) return null;
  const role = ctx.roles?.get(contact.roleId);
  return role && !role.deleted ? { id: role.id, name: role.name || '', nameHe: role.nameHe || '' } : { id: contact.roleId, name: contact.roleName || role?.name || '', nameHe: contact.roleHe || role?.nameHe || '' };
}
/** The name of a role in the interface language: in Hebrew the Hebrew one, when there is one */
export const roleText = (role, lang) => (!role ? '' : (lang === 'he' && role.nameHe) || role.name || '');
/** What a contact keeps of its role (null — none) */
export const roleCopy = (role) => ({ roleId: role?.id || null, roleName: role?.name || '', roleHe: role?.nameHe || '' });
/** The role with this name, whatever its case: a living one first, else a deleted one; exceptId — the role being renamed */
export function roleByName(ctx, name, exceptId) {
  const found = [...(ctx.roles?.values() || [])].filter((r) => r.id !== exceptId && same(r.name, name));
  return found.find((r) => !r.deleted) || found[0] || null;
}
/** How many contacts of the project have the role */
export const roleUses = (ctx, id) => contactList(ctx.contacts).filter((c) => c.roleId === id).length;
