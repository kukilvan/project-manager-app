// «Кому решать»: who has to solve an open problem — a contact of the project or only a role — what a problem mark keeps of it, how it reads and the day a problem was added (spec 13 § 1).
// Pure; reached through src/domain/index.js. A mark keeps `solverId` (the contact) and a copy of the role, `solverRoleId`, `solverRole`, `solverRoleHe`;
// `addedAt` stands only on a copy made by a point merge. Contacts are `ctx.contacts` (living ones), roles `ctx.roles` (deleted ones too).
// Used by the problem views, the window of src/app/views/solverwindow.js, the management sheet (report.js) and the point merge (merge.js).
//
// Contents:
// - solverOf(mark, ctx) → who the mark names; solverText(solver, lang) → «<role>, <name>»
// - pdfName(contact) — the name a Hebrew file may print
// - choiceOf(), solverFields(), solverOfChoice() — a choice of the window «Кому решать»; solverOps(marks, choice, ctx) — the write
// - solverUses(ctx, contactId) — the open problems that name a contact
// - addedAt(mark), sameText(a, b) — the day of a problem and equal descriptions
import { phoneOf, roleOf, roleText } from './contacts.js';
import { hasCyrillic, openProblemsOf } from './problems.js';

const roleNames = (r) => ({ id: r.id, name: r.name || '', nameHe: r.nameHe || '' });
// The role the mark copied: a living one as it is called now, else the copy
function markRole(mark, ctx) {
  const id = mark.solverRoleId || null;
  const living = id ? ctx.roles?.get(id) : null;
  if (living && !living.deleted) return roleNames(living);
  return id || mark.solverRole ? { id, name: mark.solverRole || '', nameHe: mark.solverRoleHe || '' } : null;
}

/**
 * Who has to solve the problem of a mark → null or { kind, id, name, nameHe, phone, role }.
 * `person` — the contact is alive: its present name, number and role; `gone` — it was chosen and is deleted now: only the role; `role` — only a role
 */
export function solverOf(mark, ctx) {
  if (!mark) return null;
  const id = mark.solverId || null;
  const contact = id ? ctx.contacts?.get(id) : null;
  if (contact) return { kind: 'person', id, name: contact.name || '', nameHe: contact.nameHe || '', phone: phoneOf(contact.phone).call ? contact.phone : '', role: roleOf(contact, ctx) };
  const role = markRole(mark, ctx);
  if (id) return { kind: 'gone', id, name: '', nameHe: '', phone: '', role };
  return role ? { kind: 'role', id: null, name: '', nameHe: '', phone: '', role } : null;
}

// The words for a person deleted from the contacts, with the role and without one
const GONE = {
  ru: (role) => (role ? `${role} (человека нет в контактах)` : 'Человека нет в контактах'),
  he: (role) => (role ? `${role} (האדם לא נמצא באנשי הקשר)` : 'האדם לא נמצא באנשי הקשר'),
};
/** «Электрик, Моше»; without a role «Моше»; a deleted person «Электрик (человека нет в контактах)». roleLabel — how the screen names a role */
export function solverText(solver, lang = 'ru', roleLabel = (role) => roleText(role, lang)) {
  if (!solver) return '';
  const role = solver.role ? roleLabel(solver.role) : '';
  if (solver.kind === 'gone') return GONE[lang === 'he' ? 'he' : 'ru'](role);
  const name = (lang === 'he' && solver.nameHe) || solver.name;
  return [role, name].filter(Boolean).join(', ');
}

/** The name a Hebrew file may print: the Hebrew name, else the name when it has no Cyrillic letters, else '' */
export function pdfName(contact) {
  const he = String(contact?.nameHe || '').trim();
  if (he) return he;
  const name = String(contact?.name || '').trim();
  return hasCyrillic(name) ? '' : name;
}

/** A mark as a choice of the window «Кому решать»; null — «не указано» */
export const choiceOf = (mark) => (mark?.solverId || mark?.solverRoleId ? { contactId: mark.solverId || null, roleId: mark.solverRoleId || null } : null);

/**
 * What a mark keeps of a choice: { contactId } — a person, { roleId } — only a role, null — «не указано».
 * `choice.contact` — a person added a moment ago, whom the context may not hold yet
 */
export function solverFields(choice, ctx) {
  const contact = choice?.contactId ? choice.contact || ctx.contacts?.get(choice.contactId) : null;
  const role = contact ? roleOf(contact, ctx) : choice?.roleId ? ctx.roles?.get(choice.roleId) : null;
  return { solverId: contact?.id || null, solverRoleId: role?.id || null, solverRole: role?.name || null, solverRoleHe: role?.nameHe || null };
}
/** Who a choice names, before it is written → as solverOf */
export function solverOfChoice(choice, ctx) {
  const added = choice?.contact;
  return solverOf(solverFields(choice, ctx), added ? { ...ctx, contacts: new Map(ctx.contacts).set(added.id, added) } : ctx);
}
/** How many open problems of the project name the contact */
export const solverUses = (ctx, contactId) => [...ctx.points.values()].reduce((n, p) => n + openProblemsOf(p, ctx).filter((m) => m.solverId === contactId).length, 0);
/** Choosing for marks that exist: only the four fields are written, the time of marking stays */
export function solverOps(marks, choice, ctx) {
  const data = solverFields(choice, ctx);
  return marks.map((m) => ({ coll: 'problemMarks', id: m.id, data }));
}

/** The day a problem was added: a changed description rewrites `markedAt`, a point merge gives a new `createdAt` (spec 13, D7) */
export function addedAt(mark) {
  if (mark?.addedAt) return mark.addedAt;
  const times = [mark?.createdAt, mark?.markedAt].filter(Boolean);
  return times.length ? Math.min(...times) : 0;
}

// Invisible direction marks the phone's keyboard puts into Hebrew text
const MARKS = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const plain = (s) => String(s || '').replace(MARKS, '').replace(/\s+/g, ' ').trim();
/** Two descriptions are the same text: without invisible direction marks and double spaces */
export const sameText = (a, b) => plain(a) === plain(b);
