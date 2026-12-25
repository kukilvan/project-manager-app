// Checks the backup file (src/app/backup.js): what a copy holds and the counts; cable faults and urgent to-dos go through a copy and its import (src/app/views/import.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBackup, backupCount } from '../src/app/backup.js';

// import.js and its imports touch window and localStorage when loaded
globalThis.window ??= { addEventListener() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };

test('копия содержит протяжки, справочники и настройки проекта', () => {
  const project = { id: 'P', name: 'X', racks: { A: { n: 1 } }, shilut: { colors: ['red'] }, doorPins: ['d1'], drawings: [{ id: 'dr' }] };
  const data = { points: [{ id: 'p1' }, { id: 'p2', deleted: true }], pulls: [{ id: 'pl1' }], cables: [{ id: 'c1' }] };
  const b = buildBackup(project, data);
  assert.equal(b.pulls.length, 1); assert.equal(b.points.length, 1);
  assert.deepEqual(b.projectData.racks, { A: { n: 1 } }); assert.deepEqual(b.projectData.doorPins, ['d1']);
  assert.equal(b.reference.cables.length, 1);
  assert.equal(backupCount(data), 2);
});

test('the wiring standard of the project goes through a copy and its import', async () => {
  const { runImport } = await import('../src/app/views/import.js');
  const back = (project) => { let patch; runImport({ by: {}, save() {}, savePool() {}, saveProject: (pid, p) => { patch = p; } }, 'Q', JSON.parse(JSON.stringify(buildBackup(project, {}))), { replace: false }, { data: {}, shared: {} }); return patch.wiringStd; };
  assert.equal(back({ id: 'P', name: 'X', wiringStd: 'A' }), 'A'); assert.equal(back({ id: 'P', name: 'X' }), undefined, 'not chosen: B');
});

test('the address of the site and its remembered place go through a copy and its import', async () => {
  const { runImport } = await import('../src/app/views/import.js');
  const project = { id: 'P', name: 'X', address: 'רחוב הדוגמה 12', place: { lat: 32.0853, lng: 34.7818, acc: 12, at: 5 }, mapLink: 'https://maps.app.goo.gl/abc123' };
  let patch;
  runImport({ by: {}, save() {}, savePool() {}, saveProject: (pid, p) => { patch = p; } }, 'Q', JSON.parse(JSON.stringify(buildBackup(project, {}))), { replace: false }, { data: {}, shared: {} });
  assert.equal(patch.address, project.address); assert.deepEqual(patch.place, project.place); assert.equal(patch.mapLink, project.mapLink);
});

test('cable faults: a copy holds the live ones and the import brings them back; a copy from before them imports as before', async () => {
  const { parseImport, runImport } = await import('../src/app/views/import.js');
  const fault = { id: 'f1', pointId: 'p1', i: 1, name: 'FC/B06', side: 'rack', std: 'B', cut: [3], pin: null, shorts: [{ w: [1, 6] }], note: '27 м', markedAt: 5, solvedAt: null };
  const data = { points: [{ id: 'p1', label: 'FC/B05-06', typeId: 'T' }], cableFaults: [fault, { id: 'f2', pointId: 'p1', i: 0, deleted: true }] };
  const b = buildBackup({ id: 'P', name: 'X' }, data);
  assert.deepEqual(b.cableFaults, [fault]); assert.equal(backupCount(data), 2);
  const saved = []; const repo = { by: { uid: 'u', name: 'U' }, save: (pid, ops) => saved.push(...ops), savePool: () => {}, saveProject: () => {} };
  const file = parseImport(JSON.stringify(b));
  runImport(repo, 'Q', file, { replace: true }, { data: { cableFaults: [{ id: 'old', pointId: 'x', i: 0 }] }, shared: {} });
  assert.deepEqual(saved.find((o) => o.id === 'f1'), { coll: 'cableFaults', id: 'f1', action: 'import', data: { ...fault, deleted: false } });
  assert.equal(saved.find((o) => o.id === 'old').action, 'delete', 'replacing removes the faults the file does not have');
  // a mark of an earlier merge is not about this deletion
  saved.length = 0; runImport(repo, 'Q', file, { replace: true }, { data: { days: [{ id: 'd', mergedInto: ['e'] }, { id: 'e' }] }, shared: {} });
  assert.deepEqual(['d', 'e'].map((id) => saved.find((o) => o.id === id).data.mergedInto), [null, undefined]);
  // a file made before the stage has no such list
  delete b.cableFaults; saved.length = 0;
  const r = runImport(repo, 'Q', parseImport(JSON.stringify(b)), { replace: true }, { data: {}, shared: {} });
  assert.deepEqual(r, { removed: 0, added: 1 }); assert.deepEqual(saved.map((o) => o.coll), ['points']);
});

test('contacts: a copy holds the live ones with their place and the names of the role, the import brings them back', async () => {
  const { parseImport, runImport } = await import('../src/app/views/import.js');
  const contact = { id: 'k1', name: 'Моше', roleId: 'role_x', roleName: 'Охрана', roleHe: 'שומר', phone: '050-123-4567', note: 'ворота', order: 2 };
  const data = { points: [], contacts: [contact, { id: 'k2', name: 'x', deleted: true }] };
  const b = buildBackup({ id: 'P', name: 'X' }, data);
  assert.deepEqual(b.contacts, [contact]); assert.equal(backupCount(data), 1);
  const saved = []; const repo = { by: { uid: 'u', name: 'U' }, save: (pid, ops) => saved.push(...ops), savePool: () => {}, saveProject: () => {} };
  runImport(repo, 'Q', parseImport(JSON.stringify(b)), { replace: true }, { data: { contacts: [{ id: 'old', name: 'y' }] }, shared: {} });
  assert.deepEqual(saved.find((o) => o.id === 'k1'), { coll: 'contacts', id: 'k1', action: 'import', data: { ...contact, deleted: false } });
  assert.equal(saved.find((o) => o.id === 'old').action, 'delete');
});

test('an urgent to-do keeps its deadline through a copy and its import; an ordinary one stays ordinary', async () => {
  const { parseImport, runImport } = await import('../src/app/views/import.js');
  const todos = [{ id: 't1', text: 'a', done: false, addedAt: 1, due: '2026-12-27', dueTime: '12:00' }, { id: 't2', text: 'b', done: false, addedAt: 2, due: '2026-12-28', dueTime: null }, { id: 't3', text: 'c', done: false, addedAt: 3 }];
  const saved = []; const repo = { by: { uid: 'u', name: 'U' }, save: (pid, ops) => saved.push(...ops), savePool: () => {}, saveProject: () => {} };
  runImport(repo, 'Q', parseImport(JSON.stringify(buildBackup({ id: 'P', name: 'X' }, { points: [], todos }))), { replace: true }, { data: {}, shared: {} });
  assert.deepEqual(saved.map((o) => o.data), todos.map((t) => ({ ...t, deleted: false })));
});
