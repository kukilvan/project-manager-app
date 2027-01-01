// Checks contacts and roles (src/domain/contacts.js, spec 12 § 4, § 5): the numbers for «📞» and «💬», the order of the people with favourites, moves and the star, a role's name on a contact, the road to the site and copying people from another project.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildContext, contactList, contactsToCopy, coordsIn, copySources, EXAMPLE_ROLES, isHere, isRough, liveRoles, moveContact, nextOrder, phoneOf, placeOf, pointOf, roleByName, roleCopy, roleOf, roleText, roleUses, siteRoad, starPatch } from '../src/domain/index.js';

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

const applied = (people, ops) => { const m = new Map(ops.map((o) => [o.id, o.order])); return people.map((p) => (m.has(p.id) ? { ...p, order: m.get(p.id) } : p)); };

test('the favourites stand first, each part by its own order', () => {
  const people = [{ id: 'a', order: 1 }, { id: 'b', order: 2, fav: true }, { id: 'c', order: 3, fav: false }, { id: 'd', order: 4, fav: true }];
  assert.deepEqual(ids(contactList(people)), ['b', 'd', 'a', 'c']);
  assert.equal(nextOrder(people), 5);
});

test('moveContact: changes places with a neighbor of its own part; the edges and an unknown one stay', () => {
  const people = [{ id: 'a', order: 1, fav: true }, { id: 'b', order: 3 }, { id: 'c', order: 5, fav: true }, { id: 'd', order: 7 }];
  assert.deepEqual(moveContact(people, 'd', -1), [{ id: 'd', order: 3 }, { id: 'b', order: 7 }], 'only two are written');
  assert.deepEqual(moveContact(people, 'a', 1), [{ id: 'a', order: 5 }, { id: 'c', order: 1 }]);
  for (const [id, step] of [['a', -1], ['c', 1], ['b', -1], ['d', 1], ['x', 1]]) assert.deepEqual(moveContact(people, id, step), [], `${id} ${step}`);
});

test('moveContact: equal numbers left by two phones, every place moves exactly one', () => {
  const cases = [
    [{ id: 'a', order: 1, createdAt: 1 }, { id: 'b', order: 1, createdAt: 2 }, { id: 'c', order: 1, createdAt: 3 }],
    [{ id: 'a', order: 1, createdAt: 5 }, { id: 'b', order: 1, createdAt: 6 }, { id: 'c', order: 2, createdAt: 1 }],
    [{ id: 'a', createdAt: 1 }, { id: 'b', createdAt: 2 }, { id: 'c', order: 0, createdAt: 3 }],
    [{ id: 'a', order: 2, createdAt: 1, fav: true }, { id: 'b', order: 2, createdAt: 2, fav: true }, { id: 'c', order: 2, createdAt: 3 }],
  ];
  for (const people of cases) for (const step of [-1, 1]) for (let i = 0; i < 3; i++) {
    const list = contactList(people); const j = i + step;
    const was = ids(list); const inPart = !!list[j] && !!list[j].fav === !!list[i].fav;
    const want = [...was]; if (inPart) [want[i], want[j]] = [want[j], want[i]];
    assert.deepEqual(ids(contactList(applied(people, moveContact(people, was[i], step)))), want, JSON.stringify([people, i, step]));
  }
});

test('starPatch: a new favourite goes to the end of the favourites, a star taken off to the end of the others', () => {
  const people = [{ id: 'a', order: 1, fav: true }, { id: 'b', order: 2 }, { id: 'c', order: 3 }];
  const put = (list, id, on) => { const patch = starPatch(list, on); return list.map((p) => (p.id === id ? { ...p, ...patch } : p)); };
  const starred = put(people, 'b', true);
  assert.deepEqual(ids(contactList(starred)), ['a', 'b', 'c']);
  assert.deepEqual(ids(contactList(put(starred, 'c', true))), ['a', 'b', 'c']);
  assert.deepEqual(ids(contactList(put(starred, 'a', false))), ['b', 'c', 'a']);
});

test('contactsToCopy: the star stays in the other project', () => {
  const [copy] = contactsToCopy([{ id: 'k', name: 'Моше', fav: true, order: 1 }], [{ id: 'm', name: 'Дани', order: 4 }], buildContext({ points: [], contacts: [], shared: { roles: [] } }));
  assert.equal('fav' in copy, false); assert.equal(copy.order, 5);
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

test('the road to the site: to the point, else to the address, both encoded; none without either', () => {
  const address = 'אזור תעשייה, רחוב הדוגמה 12';
  const href = (p) => siteRoad(p)?.href;
  assert.deepEqual(siteRoad({ address }), { href: `https://waze.com/ul?q=${encodeURIComponent(address)}&navigate=yes`, waze: true });
  assert.equal(new URL(href({ address: ' פארק & שער #3 ' })).searchParams.get('q'), 'פארק & שער #3', 'signs of an address do not break the link');
  assert.equal(href({ address, place: { lat: 32.0853, lng: 34.7818 } }), 'https://waze.com/ul?ll=32.0853%2C34.7818&navigate=yes', 'the place wins');
  assert.equal(href({ address, place: null, mapLink: '' }), href({ address }), 'a forgotten point');
  assert.equal(href({ address, mapLink: 'https://maps.google.com/?q=32.5,34.9' }), 'https://waze.com/ul?ll=32.5%2C34.9&navigate=yes', 'a link with coordinates goes to Waze');
  assert.equal(href({ mapLink: '32.5, 34.9' }), 'https://waze.com/ul?ll=32.5%2C34.9&navigate=yes', 'bare coordinates');
  assert.deepEqual(siteRoad({ address, mapLink: 'https://maps.app.goo.gl/AbC123' }), { href: 'https://maps.app.goo.gl/AbC123', waze: false }, 'a short link is opened as it is');
  assert.deepEqual(siteRoad({ mapLink: 'https://waze.com/ul/hsv8y1abc' }), { href: 'https://waze.com/ul/hsv8y1abc', waze: true });
  assert.equal(siteRoad({ mapLink: 'https://notwaze.com/ul' }).waze, false);
  for (const p of [{}, { address: '   ' }, { place: {} }, { mapLink: 'javascript:alert(1)' }, null]) assert.equal(siteRoad(p), null, JSON.stringify(p));
});

test('a pasted point: the link among words, or coordinates; where a map link keeps them', () => {
  assert.equal(pointOf('Поезжайте с Waze: https://waze.com/ul/hsv8y1abc.'), 'https://waze.com/ul/hsv8y1abc');
  assert.equal(pointOf(' 32.0853,34.7818 '), '32.0853,34.7818');
  for (const t of ['', null, 'у ворот', 'ул. Примерная 12', '12, 14', '95.5, 34.1']) assert.equal(pointOf(t), '', String(t));
  const at = { lat: 32.0853, lng: 34.7818 };
  for (const t of [
    'https://waze.com/ul?ll=32.0853%2C34.7818&navigate=yes',
    'https://www.waze.com/live-map/directions?to=ll.32.0853%2C34.7818',
    'https://maps.google.com/?q=32.0853,34.7818',
    'https://maps.apple.com/?ll=32.0853,34.7818&q=Pin',
    'https://www.google.com/maps/search/32.0853,+34.7818',
    'https://www.google.com/maps/@32.0853,34.7818,17z',
    'https://www.google.com/maps/place/X/@31.0,35.0,17z/data=!3d32.0853!4d34.7818',
  ]) assert.deepEqual(coordsIn(t), at, t);
  assert.equal(coordsIn('https://maps.app.goo.gl/AbC123'), null);
});

test('the place of a site: what is kept of a position, and when the person is asked', () => {
  const at = (accuracy) => placeOf({ coords: { latitude: 32.085299912345, longitude: 34.7818, accuracy } }, 5);
  assert.deepEqual(at(12.4), { lat: 32.0853, lng: 34.7818, acc: 12, at: 5 });
  assert.equal(isRough(at(100)), false); assert.equal(isRough(at(101)), true); assert.equal(isRough(at(NaN)), true, 'unknown accuracy');
});

test('the projects to take people from: the others, archived ones last, deleted ones never', () => {
  const projects = [{ id: 'open', createdAt: 9 }, { id: 'old', createdAt: 1 }, { id: 'arch', archived: true, createdAt: 8 }, { id: 'worked', createdAt: 2, lastWorkDate: 7 }, { id: 'del', deleted: true }];
  assert.deepEqual(ids(copySources(projects, 'open')), ['worked', 'old', 'arch']);
  assert.deepEqual(copySources([{ id: 'open' }], 'open'), []);
});

test('«уже есть»: the same number to call, or without a number the same name', () => {
  const here = [{ id: '1', name: 'Моше', phone: '050-123-4567' }, { id: '2', name: 'Склад', phone: '' }, { id: '3', name: 'Дани', phone: '054-000-0000', deleted: true }];
  assert.equal(isHere({ name: 'Моти', phone: '+972 50 123 4567' }, here), true, 'the same number typed another way');
  assert.equal(isHere({ name: 'Моше', phone: '052-999-9999' }, here), false, 'the same name, another number');
  assert.equal(isHere({ name: ' склад ' }, here), true);
  assert.equal(isHere({ name: 'Моше', phone: 'спросить' }, here), true, 'a number that cannot be called: by the name');
  assert.equal(isHere({ name: 'Охрана' }, here), false);
  assert.equal(isHere({ name: 'Дани', phone: '054-000-0000' }, here), false, 'a deleted contact is not here');
});

test('copying: name, role, phone and note to the end of the list, those already here left out', () => {
  const ctx = ctxOf([{ id: 'r', name: 'Электрик', nameHe: 'חשמלאי' }]);
  const here = [{ id: '1', name: 'Моше', phone: '050-123-4567', order: 4 }];
  const picked = [
    { id: 'a', name: 'Авнер', roleId: 'r', roleName: 'старое имя', phone: '052-111-1111', note: 'щитовая', order: 1, createdAt: 3, projectId: 'other' },
    { id: 'b', name: 'Другой Моше', phone: '0501234567' },
    { id: 'c', name: 'Пост охраны', roleId: 'gone', roleName: 'Охрана', roleHe: 'שומר' },
  ];
  assert.deepEqual(contactsToCopy(picked, here, ctx), [
    { name: 'Авнер', phone: '052-111-1111', note: 'щитовая', roleId: 'r', roleName: 'Электрик', roleHe: 'חשמלאי', order: 5 },
    { name: 'Пост охраны', phone: '', note: '', roleId: 'gone', roleName: 'Охрана', roleHe: 'שומר', order: 6 },
  ]);
});

test('copying a person keeps the Hebrew name', () => {
  const [copy] = contactsToCopy([{ name: 'Моше', nameHe: 'משה', phone: '050-000-0002' }], new Map(), { roles: new Map() });
  assert.equal(copy.nameHe, 'משה');
});
