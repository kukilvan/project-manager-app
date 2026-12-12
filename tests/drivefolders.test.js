// Checks the Drive folders of a project (src/app/drivefolders.js): the folder tree and parallel requests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { projectFolder, moveInto } from '../src/app/drivefolders.js';

// small in-memory «Drive»: folders with appProperties, files with parents
function fakeDrive() {
  const files = new Map(); let n = 0; const log = [];
  const req = async (method, url, body) => {
    const u = new URL(url); log.push([method, u.pathname.split('/').pop()]);
    if (method === 'POST') { const id = `F${++n}`; files.set(id, { id, parents: [], appProperties: {}, ...body }); return { id }; }
    const id = u.pathname.split('/files/')[1];
    if (method === 'GET' && !id) {
      const q = u.searchParams.get('q'); const props = [...q.matchAll(/key='(\w+)' and value='([^']*)'/g)].map((m) => [m[1], m[2]]);
      return { files: [...files.values()].filter((f) => f.mimeType === 'application/vnd.google-apps.folder' && props.every(([k, v]) => f.appProperties?.[k] === v)).map((f) => ({ id: f.id, name: f.name })) };
    }
    if (method === 'GET') return { parents: files.get(id).parents };
    if (method === 'PATCH') { const f = files.get(id); if (body?.name) f.name = body.name; const add = u.searchParams.get('addParents'); if (add) f.parents = [add]; return { id }; }
    throw new Error(method);
  };
  return { req, files, log };
}

test('папки Диска: Менеджер проектов / проект / Чертежи; переименование проекта не плодит папки', async () => {
  const { req, files } = fakeDrive();
  const p = { id: 'P1', name: 'Mega Or' };
  const dr = await projectFolder(req, p, 'drawings'); const bk = await projectFolder(req, p, 'backups'); const pf = await projectFolder(req, p);
  const byName = (nm) => [...files.values()].filter((f) => f.name === nm);
  assert.equal(byName('Менеджер проектов').length, 1); assert.equal(byName('Mega Or').length, 1);
  assert.equal(files.get(dr).name, 'Чертежи'); assert.deepEqual(files.get(dr).parents, [pf]); assert.deepEqual(files.get(bk).parents, [pf]);
  const pf2 = await projectFolder(req, { id: 'P1', name: 'Mega Or Modiin' });
  assert.equal(pf2, pf); assert.equal(files.get(pf).name, 'Mega Or Modiin');
  files.set('X', { id: 'X', parents: ['OLD'] });
  assert.equal(await moveInto(req, 'X', dr), true); assert.deepEqual(files.get('X').parents, [dr]);
  assert.equal(await moveInto(req, 'X', dr), false);
  assert.equal(await moveInto(async () => { throw new Error('403'); }, 'X', dr), null); // refused or no network: not the same as «already there»
});

test('таблица: место в папке руководства записывается, только если Диск переложил файл', async () => {
  const { syncTable } = await import('../src/app/managers.js'); const { buildContext, defaultTables } = await import('../src/domain/index.js');
  const project = { id: 'P', name: 'P' }; const ctx = buildContext({ projects: [project] }); const table = { ...defaultTables()[0], inFolder: true };
  let moved = null; const kinds = [];
  const api = { fileInfo: async (id) => ({ id, name: 'x' }), create: async (name) => ({ id: 'F', name }), rename: async () => {}, sheetsOf: async () => [], batch: async () => {}, write: async () => {}, placeIn: async (id, p, kind) => { kinds.push(kind); return moved; } };
  const r1 = await syncTable(api, project, ctx, table, { uid: 'u' }); assert.equal(r1.patch.fileId, 'F'); assert.ok(!('placedKind' in r1.patch) && !('placed' in r1.patch));
  for (moved of [true, false]) { const r = await syncTable(api, project, ctx, { ...table, ...r1.patch }, { uid: 'u' }); assert.equal(r.patch.placedKind, 'managers'); assert.equal(r.patch.placed, true); } // tried again
  assert.deepEqual(kinds, ['managers', 'managers', 'managers']);
});

test('параллельные запросы папок проектов не плодят второй корень «Менеджер проектов»', async () => {
  const { req, files } = fakeDrive();
  await Promise.all([projectFolder(req, { id: 'A', name: 'A' }, 'backups'), projectFolder(req, { id: 'B', name: 'B' }, 'managers'), projectFolder(req, { id: 'C', name: 'C' })]);
  assert.equal([...files.values()].filter((f) => f.name === 'Менеджер проектов').length, 1);
});
