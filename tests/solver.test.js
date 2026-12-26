// Checks «Кому решать» (src/domain/solver.js): who a problem mark names, how it reads, the Hebrew name of a file, the day of a problem, equal descriptions,
// and that choosing and marking write only what they should (spec 13 § 1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { addedAt, buildContext, choiceOf, markOps, pdfName, sameText, solverFields, solverOf, solverOfChoice, solverOps, solverText, solverUses, EXAMPLE_PROBLEMS } from '../src/domain/index.js';

const ROLES = [{ id: 'role_el', name: 'Электрик', nameHe: 'חשמלאי' }, { id: 'role_alu', name: 'Алюминий', nameHe: '' }];
const CONTACTS = [
  { id: 'c_moshe', name: 'Моше', nameHe: 'משה', phone: '050-000-0002', roleId: 'role_el', roleName: 'Электрик', roleHe: 'חשמלאי' },
  { id: 'c_yosi', name: 'Йоси', phone: '*2700', note: 'в вагончике' },
];
const data = ({ marks = [], contacts = CONTACTS, roles = ROLES } = {}) => ({
  projects: [{ id: 'p1', name: 'P' }], points: [{ id: 'a', projectId: 'p1', label: 'A-01', typeId: 'Дверь' }, { id: 'b', projectId: 'p1', label: 'B-01', typeId: 'Дверь' }],
  contacts, problemMarks: marks, shared: { problems: EXAMPLE_PROBLEMS, roles },
});
const ctxOf = (opts) => buildContext(data(opts));

test('solverOf: a person that is alive — the present name, number and role', () => {
  const ctx = ctxOf();
  const s = solverOf({ solverId: 'c_moshe', solverRoleId: 'role_alu', solverRole: 'Алюминий' }, ctx);
  assert.equal(s.kind, 'person'); assert.equal(s.name, 'Моше'); assert.equal(s.nameHe, 'משה'); assert.equal(s.phone, '050-000-0002');
  assert.equal(s.role.name, 'Электрик');   // the contact's present role, not the copy
});

test('solverOf: a person deleted or missing leaves the role — the living one by id, else the copy', () => {
  const mark = { solverId: 'c_gone', solverRoleId: 'role_el', solverRole: 'Старое', solverRoleHe: 'ישן' };
  const s = solverOf(mark, ctxOf());
  assert.equal(s.kind, 'gone'); assert.equal(s.name, ''); assert.equal(s.phone, ''); assert.equal(s.role.name, 'Электрик');
  assert.equal(solverOf({ ...mark, solverRoleId: 'nope' }, ctxOf()).role.name, 'Старое');
  assert.equal(solverOf({ solverId: 'c_moshe' }, ctxOf({ contacts: [{ ...CONTACTS[0], deleted: true }] })).kind, 'gone');
});

test('solverOf: only a role; a renamed one by its new name, a deleted one by the copy; nothing chosen is null', () => {
  const mark = { solverId: null, solverRoleId: 'role_el', solverRole: 'Электрик', solverRoleHe: 'חשמלאי' };
  assert.deepEqual([solverOf(mark, ctxOf()).kind, solverOf(mark, ctxOf()).role.name], ['role', 'Электрик']);
  assert.equal(solverOf(mark, ctxOf({ roles: [{ ...ROLES[0], name: 'Монтажник' }] })).role.name, 'Монтажник');
  assert.equal(solverOf(mark, ctxOf({ roles: [{ ...ROLES[0], name: 'Монтажник', deleted: true }] })).role.name, 'Электрик');
  assert.equal(solverOf({}, ctxOf()), null); assert.equal(solverOf(null, ctxOf()), null);
});

test('solverText: role and name, without a role the name, a deleted person, both languages', () => {
  const ctx = ctxOf(); const person = solverOf({ solverId: 'c_moshe' }, ctx);
  assert.equal(solverText(person), 'Электрик, Моше'); assert.equal(solverText(person, 'he'), 'חשמלאי, משה');
  const yosi = solverOf({ solverId: 'c_yosi' }, ctx);
  assert.equal(solverText(yosi), 'Йоси'); assert.equal(solverText(yosi, 'he'), 'Йоси');   // no Hebrew name: as typed
  assert.equal(solverText(solverOf({ solverId: 'x', solverRoleId: 'role_el' }, ctx)), 'Электрик (человека нет в контактах)');
  assert.equal(solverText(solverOf({ solverId: 'x' }, ctx)), 'Человека нет в контактах');
  assert.equal(solverText(solverOf({ solverRoleId: 'role_el' }, ctx), 'he'), 'חשמלאי');
  assert.equal(solverText(null), '');
});

test('pdfName: the Hebrew name, else a name without Cyrillic, else empty', () => {
  assert.equal(pdfName({ name: 'Моше', nameHe: ' משה ' }), 'משה');
  assert.equal(pdfName({ name: 'Avner' }), 'Avner');
  assert.equal(pdfName({ name: 'אבנר' }), 'אבנר');
  assert.equal(pdfName({ name: 'Моше' }), '');
});

test('solverFields and choiceOf: a person with their role, only a role, not set, a person added a moment ago', () => {
  const ctx = ctxOf();
  assert.deepEqual(solverFields({ contactId: 'c_moshe' }, ctx), { solverId: 'c_moshe', solverRoleId: 'role_el', solverRole: 'Электрик', solverRoleHe: 'חשמלאי' });
  assert.deepEqual(solverFields({ contactId: 'c_yosi' }, ctx), { solverId: 'c_yosi', solverRoleId: null, solverRole: null, solverRoleHe: null });
  assert.deepEqual(solverFields({ roleId: 'role_alu' }, ctx), { solverId: null, solverRoleId: 'role_alu', solverRole: 'Алюминий', solverRoleHe: null });
  assert.deepEqual(solverFields(null, ctx), { solverId: null, solverRoleId: null, solverRole: null, solverRoleHe: null });
  const added = { id: 'c_new', name: 'Новый', roleId: 'role_el', roleName: 'Электрик' };
  assert.equal(solverFields({ contactId: 'c_new', contact: added }, ctx).solverId, 'c_new');
  assert.equal(solverOfChoice({ contactId: 'c_new', contact: added }, ctx).name, 'Новый');
  assert.equal(choiceOf({}), null);
  assert.deepEqual(choiceOf({ solverId: 'c_moshe', solverRoleId: 'role_el' }), { contactId: 'c_moshe', roleId: 'role_el' });
});

test('solverOps writes the four fields only; markOps writes them only when chosen', () => {
  const marks = [{ id: 'm1', pointId: 'a', problemId: 'pr_cable', markedAt: 10, createdAt: 10 }];
  const ctx = ctxOf({ marks });
  const [op] = solverOps(marks, { contactId: 'c_moshe' }, ctx);
  assert.equal(op.id, 'm1');
  assert.deepEqual(Object.keys(op.data).sort(), ['solverId', 'solverRole', 'solverRoleHe', 'solverRoleId']);
  const by = { uid: 'u', name: 'U' };
  const touched = markOps(['a', 'b'], { problemId: 'pr_cable', solver: solverFields({ roleId: 'role_el' }, ctx) }, by, 100, ctx);
  assert.equal(touched[0].data.solverRoleId, 'role_el'); assert.equal(touched[1].data.solverRoleId, 'role_el');
  const untouched = markOps(['a', 'b'], { problemId: 'pr_cable' }, by, 100, ctx);
  assert.ok(untouched.every((o) => !('solverId' in o.data) && !('solverRoleId' in o.data)));
});

test('solverUses counts the open problems that name a contact, once per point and problem', () => {
  const marks = [
    { id: 'm1', pointId: 'a', problemId: 'pr_cable', markedAt: 2, solverId: 'c_moshe' },
    { id: 'm2', pointId: 'a', problemId: 'pr_cable', markedAt: 1, solverId: 'c_moshe' },
    { id: 'm3', pointId: 'b', problemId: 'pr_lock', markedAt: 1, solverId: 'c_moshe' },
    { id: 'm4', pointId: 'b', problemId: 'pr_magnet', markedAt: 1, solverId: 'c_moshe', solvedAt: 5 },
  ];
  assert.equal(solverUses(ctxOf({ marks }), 'c_moshe'), 2);
  assert.equal(solverUses(ctxOf({ marks }), 'c_yosi'), 0);
});

test('addedAt: the earlier of creating and marking; a changed description and a second marking keep it; a copy carries it', () => {
  assert.equal(addedAt({ createdAt: 100, markedAt: 500 }), 100);   // marked again or described anew: the record keeps its day
  assert.equal(addedAt({ createdAt: 500, markedAt: 100 }), 100);
  assert.equal(addedAt({ markedAt: 100 }), 100);
  assert.equal(addedAt({ addedAt: 50, createdAt: 900, markedAt: 900 }), 50);
  assert.equal(addedAt({}), 0);
});

test('sameText: direction marks and double spaces do not make a difference', () => {
  assert.ok(sameText('‏אין צינור', 'אין  צינור '));
  assert.ok(sameText('‫אין‬ צינור', 'אין צינור'));
  assert.ok(!sameText('אין צינור', 'אין חשמל'));
  assert.ok(sameText(null, ''));
});
