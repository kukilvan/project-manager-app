// Checks contacts and roles (src/domain/contacts.js, spec 12 § 4): the numbers for «📞» and «💬», the order of the people and «⬆», a role's name on a contact.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildContext, contactList, EXAMPLE_ROLES, liveRoles, moveUp, nextOrder, phoneOf, roleByName, roleCopy, roleOf, roleText, roleUses } from '../src/domain/index.js';

const ids = (list) => list.map((x) => x.id);

test('phoneOf: every way to type a number (§ 4.4)', () => {
  const mobile = { call: '+972501234567', wa: '972501234567' };
  for (const t of ['050-123-4567', '0501234567', '050 123 45 67', '(050) 123.4567', '+972 50 123 4567', '972501234567', '00972 50 123 4567', '+972 (0)50 123 4567', '+972 (0)50-123-4567', '+9720501234567', '050–123–4567', ' 050-1234567 '])
    assert.deepEqual(phoneOf(t), mobile, t);
  assert.deepEqual(phoneOf('\u202a+972 50\u2011123\u20114567\u202c'), mobile, 'as iPhone contacts copy it, with invisible marks');
  assert.deepEqual(phoneOf('03-123-4567'), { call: '+97231234567', wa: '97231234567' });
  assert.deepEqual(phoneOf('+7 912 345-67-89'), { call: '+79123456789', wa: '79123456789' });
  assert.deepEqual(phoneOf('+44 (0)20 7946 0958'), { call: '+442079460958', wa: '442079460958' });
});

test('phoneOf: short and service numbers are called as typed, without WhatsApp (D17)', () => {
  for (const t of ['*2700', '*100', '*12345', '100', '1201', '1800123456']) assert.deepEqual(phoneOf(t), { call: t, wa: '' }, t);
  assert.deepEqual(phoneOf('1-700-123-456'), { call: '1700123456', wa: '' });
});

test('phoneOf: what cannot be read has neither', () => {
  for (const t of ['', null, undefined, 'спросить у Моше', '050-123-4567 доб. 3', '050-123-4567, 052-123-4567', '12', '12345', '*12', '*123456', '050-1234', '050-123-45678', '501234567', '+97250123', '+1234567', '+1234567890123456', '00', '+'])
    assert.deepEqual(phoneOf(t), { call: '', wa: '' }, String(t));
});

test('the order: `order`, then the time of adding; a new contact is the last', () => {
  const people = [{ id: 'c', order: 2, createdAt: 9 }, { id: 'b', order: 2, createdAt: 5 }, { id: 'a', order: 1, createdAt: 7 }, { id: 'gone', order: 8, deleted: true }];
  assert.deepEqual(ids(contactList(people)), ['a', 'b', 'c']);
  assert.equal(nextOrder(people), 3); assert.equal(nextOrder([]), 1);
  assert.deepEqual(ids(contactList(new Map(people.map((p) => [p.id, p])))), ['a', 'b', 'c']);
});

test('moveUp: changes places with the one above; the first and an unknown one stay', () => {
  const people = [{ id: 'a', order: 1 }, { id: 'b', order: 3 }, { id: 'c', order: 7 }];
  assert.deepEqual(moveUp(people, 'c'), [{ id: 'c', order: 3 }, { id: 'b', order: 7 }], 'only two are written');
  assert.deepEqual(moveUp(people, 'a'), []); assert.deepEqual(moveUp(people, 'x'), []);
});

test('moveUp: equal numbers left by two phones, every place moves exactly one up', () => {
  const cases = [
    [{ id: 'a', order: 1, createdAt: 1 }, { id: 'b', order: 1, createdAt: 2 }, { id: 'c', order: 1, createdAt: 3 }],
    [{ id: 'a', order: 1, createdAt: 5 }, { id: 'b', order: 1, createdAt: 6 }, { id: 'c', order: 2, createdAt: 1 }],
    [{ id: 'a', createdAt: 1 }, { id: 'b', createdAt: 2 }, { id: 'c', order: 0, createdAt: 3 }],
  ];
  for (const people of cases) for (let i = 1; i < 3; i++) {
    const was = ids(contactList(people)); const want = [...was]; [want[i - 1], want[i]] = [want[i], want[i - 1]];
    const ops = new Map(moveUp(people, was[i]).map((o) => [o.id, o.order]));
    assert.deepEqual(ids(contactList(people.map((p) => (ops.has(p.id) ? { ...p, order: ops.get(p.id) } : p)))), want, JSON.stringify([people, i]));
  }
});

const ctxOf = (roles, contacts = []) => buildContext({ points: [], contacts, shared: { roles } });

test('a role: the present name of a living one, the copy of a deleted, erased or refused one', () => {
  const contact = { id: 'k', roleId: 'r', roleName: 'Электрик', roleHe: 'חשמלאי' };
  assert.deepEqual(roleOf(contact, ctxOf([{ id: 'r', name: 'Главный электрик', nameHe: '' }])), { id: 'r', name: 'Главный электрик', nameHe: '' });
  const copy = { id: 'r', name: 'Электрик', nameHe: 'חשמלאי' };
  assert.deepEqual(roleOf(contact, ctxOf([{ id: 'r', name: 'Другое', nameHe: 'x', deleted: true }])), copy);
  assert.deepEqual(roleOf(contact, ctxOf([])), copy);
  assert.equal(roleOf({ id: 'k' }, ctxOf([])), null);
  assert.deepEqual(roleCopy(copy), { roleId: 'r', roleName: 'Электрик', roleHe: 'חשמלאי' });
  assert.deepEqual(roleCopy(null), { roleId: null, roleName: '', roleHe: '' });
});

test('a role in the interface language; the list to choose from; names and uses', () => {
  assert.equal(roleText({ name: 'Электрик', nameHe: 'חשמלאי' }, 'he'), 'חשמלאי');
  assert.equal(roleText({ name: 'Склад', nameHe: '' }, 'he'), 'Склад', 'no Hebrew name');
  assert.equal(roleText({ name: 'Электрик', nameHe: 'חשמלאי' }, 'ru'), 'Электрик'); assert.equal(roleText(null, 'ru'), '');
  const c = ctxOf([...EXAMPLE_ROLES, { id: 'old', name: 'Охрана', deleted: true }, { id: 'new', name: 'Охрана' }, { id: 'd', name: 'Склад', deleted: true }],
    [{ id: '1', roleId: 'new' }, { id: '2', roleId: 'new', deleted: true }, { id: '3', roleId: 'old' }]);
  assert.deepEqual(ids(liveRoles(c)), ['role_pm', 'new', 'role_electrician']);
  assert.equal(roleByName(c, ' охрана ').id, 'new', 'a living one before a deleted one, any case');
  assert.equal(roleByName(c, 'склад').deleted, true, 'a deleted name is known, so it can come back as itself');
  assert.equal(roleByName(c, 'Электрик', 'role_electrician'), null, 'a role does not clash with itself'); assert.equal(roleByName(c, 'Прораб'), null);
  assert.equal(roleUses(c, 'new'), 1);
});
