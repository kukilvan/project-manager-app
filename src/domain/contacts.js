// Contacts of a project: what a typed phone number calls and writes to, the order of the people, roles, the road to the site and copying people between projects (spec 12 § 4, § 5).
// Pure; reached through src/domain/index.js. Contacts are the project subcollection `contacts` (`ctx.contacts`), roles the shared list `pool_roles` (`ctx.roles`, deleted ones too); `address`, `place` and `mapLink` are on the project.
// Used by src/app/views/contacts.js, contactcopy.js, siteaddress.js, roles.js and the seeding of src/app/shared.js.
//
// Contents:
// - EXAMPLE_ROLES — written into an empty list of roles
// - phoneOf(text) — a typed number → what «📞» calls and what «💬» opens
// - contactList(), nextOrder(), moveContact(), starPatch() — the order of the people and the favourites
// - liveRoles(), roleOf(), roleText(), roleCopy(), roleByName(), roleUses() — roles and their names
// - placeOf(), isRough() — the remembered place of the site
// - coordsIn(), pointOf(), siteRoad() — a pasted map link and the road to the site
// - copySources(), isHere(), contactsToCopy() — «Взять из другого проекта»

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
/** Living contacts as the screen shows them: the favourites (`fav`, idea 034) first, then `order`, then the time of adding */
export const contactList = (contacts) => [...(contacts instanceof Map ? contacts.values() : contacts || [])].filter((c) => !c.deleted)
  .sort((a, b) => !!b.fav - !!a.fav || orderOf(a) - orderOf(b) || (a.createdAt || 0) - (b.createdAt || 0) || (a.id < b.id ? -1 : 1));
/** The place of a new contact: the last one */
export const nextOrder = (contacts) => contactList(contacts).reduce((n, c) => Math.max(n, orderOf(c)), 0) + 1;

/** «▲» (step -1) and «▼» (step 1): the contact changes places with a neighbor of its own part, favourites or the others → [{ id, order }], [] — it is at the edge of the part or not there. Two phones may have left equal numbers: then the whole list is numbered anew */
export function moveContact(contacts, id, step) {
  const list = contactList(contacts); const i = list.findIndex((c) => c.id === id);
  const own = list[i]; const other = list[i + step];
  if (!own || !other || !!own.fav !== !!other.fav) return [];
  const wanted = list.map((c) => (c === own ? other : c === other ? own : c));
  const swapped = list.map((c) => (c === other ? { ...c, order: orderOf(own) } : c === own ? { ...c, order: orderOf(other) } : c));
  if (contactList(swapped).every((c, n) => c.id === wanted[n].id)) return [{ id: own.id, order: orderOf(other) }, { id: other.id, order: orderOf(own) }];
  return wanted.map((c, n) => ({ id: c.id, order: n + 1, was: c.order })).filter((c) => c.order !== c.was).map(({ id: key, order }) => ({ id: key, order }));
}

/** «☆» and «★»: what is written to the contact whose star changes. It goes to the end of its new part */
export const starPatch = (contacts, on) => ({ fav: on, order: nextOrder(contacts) });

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

// ---------- the site ----------
const coord = (n) => Math.round(n * 1e6) / 1e6;
/** What `place` of a project holds, from the answer of getCurrentPosition: { lat, lng, acc (meters), at } */
export const placeOf = ({ coords }, at) => ({ lat: coord(coords.latitude), lng: coord(coords.longitude), acc: Math.round(coords.accuracy), at });
/** Worse than 100 m: the person is asked before it is remembered */
export const isRough = (place) => !(place.acc <= 100);
// A pair of coordinates as maps write it: «32.0853, 34.7818»
const PAIR = String.raw`(-?\d{1,3}\.\d+)\s*,\s*\+?(-?\d{1,3}\.\d+)`;
// Where a link keeps them, the surest first: the pin of a Google Maps place, a parameter of the address, the path or the middle of the view
const IN_LINK = [/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, new RegExp(String.raw`[?&](?:ll|q|query|daddr|destination|to)=(?:ll\.|loc:)?${PAIR}`), new RegExp(String.raw`(?:/@|/search/|/place/)${PAIR}`)];
const BARE = new RegExp(`^${PAIR}$`);
const isLink = (text) => /^https?:\/\//i.test(text);
const decoded = (text) => { try { return decodeURIComponent(text); } catch { return text; } };
/** Coordinates written in a map link, or typed by themselves → { lat, lng }, null — none */
export function coordsIn(value) {
  const text = String(value || '').trim();
  const m = isLink(text) ? IN_LINK.map((re) => re.exec(decoded(text))).find(Boolean) : BARE.exec(text);
  if (!m) return null;
  const lat = Number(m[1]); const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
/** What `mapLink` of a project keeps of a pasted text: the link inside it (apps share it with words around), or bare coordinates; '' — neither */
export function pointOf(value) {
  const link = /https?:\/\/[^\s<>"«»]+/i.exec(String(value || ''))?.[0];
  if (link) return link.replace(/[.,;:)\]]+$/, '');
  const bare = String(value || '').trim();
  return coordsIn(bare) ? bare : '';
}
const waze = (query) => ({ href: `https://waze.com/ul?${query}&navigate=yes`, waze: true });
/**
 * The road to the site → { href, waze }, null — nothing to go by. The point first (the remembered place, else the pasted link), then the typed address.
 * A link without coordinates (a short one of Google Maps) is opened as it is: waze is false unless it is Waze's own
 */
export function siteRoad(project) {
  const link = pointOf(project?.mapLink);
  const place = project?.place;
  const at = Number.isFinite(place?.lat) && Number.isFinite(place?.lng) ? place : coordsIn(link);
  if (at) return waze(`ll=${encodeURIComponent(`${at.lat},${at.lng}`)}`);
  if (link) return { href: link, waze: /^https?:\/\/([\w-]+\.)*waze\.com([/?#]|$)/i.test(link) };
  const address = String(project?.address || '').trim();
  return address ? waze(`q=${encodeURIComponent(address)}`) : null;
}

// ---------- from another project ----------
const recent = (p) => p.lastWorkDate || p.createdAt || 0;
/** The projects people can be taken from: every other one that is not deleted, the archived ones last (D16), each part by the latest work */
export const copySources = (projects, currentId) => (projects || []).filter((p) => !p.deleted && p.id !== currentId)
  .sort((a, b) => !!a.archived - !!b.archived || recent(b) - recent(a));
/** Is the person among these contacts: the same number to call, or — without a number — the same name */
export function isHere(person, here) {
  const { call } = phoneOf(person.phone);
  return contactList(here).some((c) => (call ? phoneOf(c.phone).call === call : same(c.name, person.name)));
}
/** The new contacts for the ticked people, at the end of the list; those already here are left out. ctx — for the names of the roles */
export function contactsToCopy(picked, here, ctx) {
  const first = nextOrder(here);
  return picked.filter((c) => !isHere(c, here))
    .map((c, i) => ({ name: c.name || '', ...(c.nameHe ? { nameHe: c.nameHe } : {}), phone: c.phone || '', note: c.note || '', ...roleCopy(roleOf(c, ctx)), order: first + i }));
}
