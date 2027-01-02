// Checks the rest of the NAS copy's backend against a real PocketBase 0.42.3 (spec 4 § 3.5–3.7, § 10 cases 3, 18, 21, 26; ticket 4.7): two phones, each with the app's
// own repo, PocketBase backend, local copy (memory only), sender (real fetch) and reader (the real SDK over the small EventSource of tests/pb-helper.js).
// The invitation round trip with capital letters, a record of `cableFaults` (ADR 0025), the shared lists and their deletion rights, the administrator's inbox, the history with names and a rollback,
// and a member removed while their change waits: the change is refused with `forbidden` and the project leaves the phone.
// Needs `node tools/pb-dev.mjs fetch`; skipped with a message without the binary, fails then in CI (PB_TESTS_REQUIRED=1), as tests/pb-server.test.js.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { missingBinary, REQUIRED, startServer, TestEventSource, quietTimers } from './pb-helper.js';

const ls = new Map();
globalThis.window ??= { addEventListener() {} };
globalThis.localStorage ??= { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) };
globalThis.EventSource ??= TestEventSource;
const { default: PocketBase } = await import('pocketbase');
const { openLocalCopy } = await import('../src/app/pb/localcopy.js');
const { createReader } = await import('../src/app/pb/reader.js');
const { createSender } = await import('../src/app/pb/sender.js');
const { createPocketBaseBackend } = await import('../src/app/pb/backend.js');
const { createRepo, rejectedList, dropRejected } = await import('../src/app/repo.js');
const { setAdminEmail } = await import('../src/edition.js');
const { moveWork, newSection, sectionPatch, sectionOf, worksInOrder, REMOVED_SECTION } = await import('../src/domain/worklook.js');
const { poolEmptyOnServer, inboxCandidates, poolMaps } = await import('../src/domain/pool.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 10000) { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await sleep(25); } return false; }

const missing = missingBinary();
if (missing && REQUIRED) test('PocketBase binary is present (PB_TESTS_REQUIRED=1)', () => assert.fail(missing));
if (missing && !REQUIRED) console.log(`# ${missing}`);

describe('the rest of the backend against PocketBase', { skip: missing ? missing : false }, () => {
  let srv; let A; let B; let a; let b; let pid;
  const phones = [];

  // A phone as src/app/pbstart.js builds it, with listeners kept in `seen`
  async function phone(acc, { admin = false } = {}) {
    const pb = new PocketBase(srv.url);
    pb.autoCancellation(false);
    pb.authStore.save(acc.token, { id: acc.id, email: acc.email, collectionName: 'users' });
    const { copy } = await openLocalCopy({ uid: acc.id, idb: null, win: null, doc: null });
    const user = { uid: acc.id, email: acc.email, displayName: acc.name || acc.email };
    let sender = null; let backend = null;
    const reader = createReader({
      pb, copy, uid: () => acc.id, isAdmin: () => admin, sender: { wake: () => sender?.wake() },
      onRefused: (part, e) => { if (part === 'pool') backend?.poolRefused(e); }, win: null, doc: null,
    });
    backend = createPocketBaseBackend({ copy, user, onQueued: () => sender.kick(20), server: reader, isAdmin: () => admin });
    sender = createSender({
      copy, uid: () => acc.id, token: () => acc.token, fetchFn: (url, init) => fetch(srv.url + url, init), online: () => true, timers: quietTimers,
      onDone: backend.itemDone, onProgress: backend.itemProgress,
      onRejected: (seq, code, message) => { backend.itemRejected(seq, code, message); reader.readNow('full'); },   // as src/app/pbstart.js
    });
    const repo = createRepo(backend, user);
    const seen = { projects: [], invitations: [], inbox: [] };
    repo.listenProjects((l) => { seen.projects = l; });
    repo.listenInvitations((l) => { seen.invitations = l; });
    repo.listenInbox((l) => { seen.inbox = l; });
    const p = {
      copy, reader, backend, sender, repo, seen,
      sent: () => until(() => backend.queueCount() === 0 && copy.queueItems().every((it) => it.uid !== acc.id)),
      project: () => seen.projects.find((x) => x.id === pid),
      coll: (name) => new Promise((res) => { const off = repo.listenColl(pid, name, (l) => { res(l); setTimeout(() => off(), 0); }); }),
    };
    phones.push(p);
    await reader.start();
    assert.ok(await until(() => reader.readState().realtime === 'connected' && reader.readState().waiting === 0), JSON.stringify(reader.readState()));
    return p;
  }

  before(async () => {
    srv = await startServer();
    [A, B] = srv.users;
    assert.equal((await srv.call('/api/pm/admin', { method: 'POST', token: A.token })).status, 200);   // A is the database administrator
    setAdminEmail(A.email);
    for (const x of rejectedList()) dropRejected(x.id);
    a = await phone(A, { admin: true });
    b = await phone(B);
  });
  after(async () => {
    await Promise.all(phones.map((p) => p.reader.stop()));
    if (srv) await srv.stop();
  });

  test('A creates a project and invites B by an e-mail with capital letters; B sees the banner, accepts and gets the project with its points', async () => {
    pid = a.repo.createProject({ name: 'Школа', object: 'Корпус Б' });
    a.repo.save(pid, [{ coll: 'points', id: 'pt1', data: { label: 'C1' } }, { coll: 'points', id: 'pt2', data: { label: 'C2' } }]);
    assert.ok(await a.sent());
    a.repo.invite(a.project(), B.email.toUpperCase());
    assert.ok(await a.sent());
    assert.deepEqual((await srv.all('allowed')).map((r) => r.email), [B.email], 'the administrator\'s invitation allows B');
    assert.ok(await until(() => b.seen.invitations.length === 1), 'the banner shows on B\'s phone');
    const inv = b.seen.invitations[0];
    assert.deepEqual({ id: inv.id, name: inv.name, object: inv.object, from: inv.memberEmails[0] }, { id: pid, name: 'Школа', object: 'Корпус Б', from: A.email });
    b.repo.acceptInvite(inv);
    assert.equal(b.seen.invitations.length, 0, 'hidden at once');
    assert.deepEqual({ name: b.project()?.name, object: b.project()?.object }, { name: 'Школа', object: 'Корпус Б' }, 'named at once, before the server answers (review 4, F3)');
    assert.ok(await until(() => b.project()?.name === 'Школа'), 'the project with its name');
    assert.ok(await until(async () => (await b.coll('points')).length === 2), 'and its points');
    assert.ok(await b.sent());
    assert.equal((await srv.all('invites')).length, 0, 'the invitation is gone on the server');
    assert.ok(await until(() => (a.project()?.memberUids || []).includes(B.id)), 'A sees B among the members');
  });

  test('shared lists: an item B adds shows on A; only the administrator marks one deleted (edge case 26)', async () => {
    let onA = []; a.repo.listenPool('delayReasons', (l) => { onA = l; });
    b.repo.savePool([{ coll: 'delayReasons', id: 'r1', data: { name: 'Дождь', he: 'גשם' } }]);
    assert.ok(await b.sent());
    assert.ok(await until(() => onA.some((x) => x.id === 'r1' && x.name === 'Дождь')));
    b.repo.savePool([{ coll: 'delayReasons', id: 'r1', remove: true }]);
    assert.ok(await b.sent());
    const rej = rejectedList().find((x) => x.kind === 'pool');
    assert.equal(rej?.code, 'forbidden', '«⚠» on B');
    assert.equal((await srv.all('pool', 'kind = "delayReasons"'))[0].data.deleted, undefined, 'not deleted on the server');
    dropRejected(rej.id);
    a.repo.savePool([{ coll: 'delayReasons', id: 'r1', remove: true }]);
    assert.ok(await a.sent());
    let onB = []; b.repo.listenPool('delayReasons', (l) => { onB = l; }, { withDeleted: true });
    assert.ok(await until(() => onB.some((x) => x.id === 'r1' && x.deleted === true)), 'B sees the deletion');
    assert.deepEqual(await b.repo.readPool('delayReasons').then((l) => l.map((x) => [x.id, x.deleted])), [['r1', true]], 'readPool reads the server');
  });

  test('roles and contacts: B adds a role and a contact with it, A sees both; a member cannot delete a role, the administrator can (ticket 12.4)', async () => {
    const contact = { name: 'Моше', roleId: 'role_x', roleName: 'Охрана', roleHe: 'שומר', phone: '050-123-4567', note: '', order: 1 };
    b.repo.savePool([{ coll: 'roles', id: 'role_x', data: { name: 'Охрана', nameHe: 'שומר', deleted: false } }]);
    b.repo.save(pid, [{ coll: 'contacts', id: 'k1', data: contact }]);
    assert.ok(await b.sent());
    let onA = []; a.repo.listenPool('roles', (l) => { onA = l; }, { withDeleted: true });
    assert.ok(await until(() => onA.some((x) => x.id === 'role_x' && x.nameHe === 'שומר')));
    assert.ok(await until(async () => (await a.coll('contacts')).length === 1));
    const { name, roleName, phone } = (await a.coll('contacts'))[0]; assert.deepEqual({ name, roleName, phone }, { name: 'Моше', roleName: 'Охрана', phone: '050-123-4567' });
    b.repo.savePool([{ coll: 'roles', id: 'role_x', data: { deleted: true } }]);
    assert.ok(await b.sent());
    const rej = rejectedList().find((x) => x.kind === 'pool'); assert.equal(rej?.code, 'forbidden'); dropRejected(rej.id);
    a.repo.savePool([{ coll: 'roles', id: 'role_x', data: { deleted: true } }]);
    assert.ok(await a.sent());
    assert.deepEqual((await b.repo.readPool('roles')).map((x) => [x.id, x.name, x.deleted]), [['role_x', 'Охрана', true]]);
  });

  test('looks of works: two users change different works at once and both changes stay; any member takes a section away (ticket 13.18)', async () => {
    const looks = (repo) => { const box = { m: new Map() }; repo.listenPool('workLooks', (l) => { box.m = new Map(l.map((x) => [x.id, x])); }, { withDeleted: true }); return box; };
    const onA = looks(a.repo); const onB = looks(b.repo); const write = (who, ops) => who.repo.savePool(ops.map((o) => ({ coll: 'workLooks', ...o })));
    const works = ['w1', 'w2', 'w3', 'w4'].map((id) => ({ id, name: id, workType: 'Доп. работа' }));
    const row = (box) => worksInOrder(works, box.m, 'Доп. работа').map((w) => w.id).join(' ');
    write(a, works.map((w, i) => ({ id: w.id, data: { order: i + 1 } }))); write(a, [{ id: 'sec_1', data: newSection(onA.m, 'Доп. работа', 'Установки') }]);
    assert.ok(await a.sent()); assert.ok(await until(() => onB.m.size === 5));
    write(a, moveWork(works, onA.m, 'w2', -1)); write(b, moveWork(works, onB.m, 'w4', -1));
    assert.ok(await a.sent()); assert.ok(await b.sent());
    assert.ok(await until(() => row(onA) === 'w2 w1 w4 w3' && row(onB) === 'w2 w1 w4 w3'), `${row(onA)} / ${row(onB)}`);
    write(a, [{ id: 'w1', data: sectionPatch(works[0], onA.m, 'sec_1') }]); assert.ok(await a.sent()); assert.ok(await until(() => sectionOf(works[0], onB.m)?.name === 'Установки'));
    const refusedBefore = rejectedList().length;
    write(b, [{ id: 'sec_1', data: REMOVED_SECTION }]); assert.ok(await b.sent());
    assert.equal(rejectedList().length, refusedBefore, 'no «⚠» on B, who is not the administrator');
    assert.ok(await until(() => sectionOf(works[0], onA.m) === null)); assert.equal(row(onA), 'w2 w4 w3 w1');
  });

  test('a new device: the pool listener is empty before the first read, but the server says the pool is not empty, so no starter set (ticket 4.14)', async () => {
    a.repo.savePool([{ coll: 'types', id: 'own', data: { name: 'Своё' } }]);
    assert.ok(await a.sent());
    const pb = new PocketBase(srv.url);
    pb.authStore.save(A.token, { id: A.id, email: A.email, collectionName: 'users' });
    const { copy } = await openLocalCopy({ uid: A.id, idb: null, win: null, doc: null });
    const user = { uid: A.id, email: A.email, displayName: A.name };
    const reader = createReader({ pb, copy, uid: () => A.id, isAdmin: () => true, win: null, doc: null });   // not started: nothing read yet
    const repo = createRepo(createPocketBaseBackend({ copy, user, server: reader, isAdmin: () => true }), user);
    let shown = null; repo.listenPool('types', (l) => { shown = l; });
    assert.deepEqual(shown, [], 'the listener answers at once, from the empty copy');
    assert.equal(await poolEmptyOnServer((k) => repo.readPool(k)), false);
  });

  test('the inbox: what B\'s project brings reaches the administrator; B gets no inbox events', async () => {
    const key = `${B.id}_${pid}_types_x`;
    b.repo.setInbox([{ key, data: { kind: 'types', status: 'new', from: B.email } }]);
    assert.ok(await b.sent());
    assert.ok(await until(() => a.seen.inbox.some((x) => x.key === key && x.status === 'new')), 'A\'s inbox');
    assert.deepEqual(b.seen.inbox, []);
    assert.equal(b.copy.entries('inbox||').filter(([, d]) => d._pb).length, 0, 'nothing of the inbox came from the server to B');
  });

  test('what the listeners show carries no server version `_pb`: a project work equal to the pool\'s is no inbox candidate (ticket 4.14)', async () => {
    const work = { name: 'Проверка', unit: 'шт' };
    a.repo.save(pid, [{ coll: 'catalog', id: 'w1', data: work }]);
    a.repo.savePool([{ coll: 'catalog', id: 'w1', data: work }]);
    assert.ok(await a.sent());
    assert.ok(await until(() => a.copy.get(`r|${pid}|catalog|w1`)?._pb && a.copy.get('pool||catalog|w1')?._pb), 'both are back from the server');
    let pooled = []; a.repo.listenPool('catalog', (l) => { pooled = l; });
    const own = await a.coll('catalog');
    const all = [...a.seen.projects, ...a.seen.inbox, ...pooled, ...own, ...(await a.coll('points'))];
    assert.ok(a.seen.projects.length && a.seen.inbox.length && pooled.length && own.length);
    assert.deepEqual(all.filter((d) => '_pb' in d), []);
    const byId = (l) => new Map(l.map((x) => [x.id, x]));
    const ctx = { types: new Map(), devices: new Map(), cables: new Map(), catalog: byId(own.filter((x) => x.id === 'w1')) };
    assert.deepEqual(inboxCandidates(ctx, poolMaps({ catalog: pooled })), []);
  });

  test('history: entries with author names; a rollback restores the record and is itself in the history', async () => {
    b.repo.save(pid, [{ coll: 'points', id: 'pt1', data: { label: 'C1-new' } }]);
    assert.ok(await b.sent());
    assert.ok(await until(async () => (await a.coll('points')).find((x) => x.id === 'pt1')?.label === 'C1-new'));
    const h = await a.repo.loadHistory(pid, 0);
    const edit = h.find((e) => e.docId === 'pt1' && e.action === 'update');
    assert.equal(edit.byName, B.name || B.email, 'B\'s name on A\'s phone');
    a.repo.revertTo(pid, 'points', 'pt1', edit.before);
    assert.ok(await a.sent());
    assert.ok(await until(async () => (await b.coll('points')).find((x) => x.id === 'pt1')?.label === 'C1'), 'B sees the rollback');
    const h2 = await b.repo.loadHistory(pid, 0);
    assert.equal(h2[0].action, 'rollback');
    assert.equal(h2[0].byName, A.name || A.email);
    assert.equal(h2.length, h.length + 1);
  });

  test('cable faults: a record of the new subcollection goes through the write route, a second member sees it, a reloaded phone reads it back (ticket 10.1)', async () => {
    const data = { pointId: 'pt1', i: 1, name: 'C1.2', side: 'field', std: 'B', cut: [3, 9], pin: [2, 1, 3, 4, 5, 6, 7, 8], shorts: [{ w: [1, 6] }], note: 'обрыв на 27 м',
      markedAt: 1000, markedBy: A.id, markedByName: 'A', checkEntry: 'd2026-12-22_CHK_pt1_1', coversEntry: null, solvedAt: null, solvedBy: null, solvedByName: null, solvedEntry: null, deleted: false };
    const got = (doc) => Object.fromEntries(Object.keys(data).map((k) => [k, doc?.[k]]));
    a.repo.save(pid, [{ coll: 'cableFaults', id: 'cf1', data }]);
    assert.ok(await a.sent()); assert.equal(rejectedList().length, 0, 'the server took it');
    const onB = async () => (await b.coll('cableFaults')).find((x) => x.id === 'cf1');
    assert.ok(await until(async () => !!(await onB())), 'B sees the fault');
    assert.deepEqual(got(await onB()), data);
    b.repo.save(pid, [{ coll: 'cableFaults', id: 'cf1', data: { solvedAt: 2000, solvedBy: B.id } }]);
    assert.ok(await b.sent());
    const again = await phone(A);   // an empty local copy: everything comes from the server
    assert.deepEqual(got((await again.coll('cableFaults')).find((x) => x.id === 'cf1')), { ...data, solvedAt: 2000, solvedBy: B.id });
  });

  test('A removes B; a change B made meanwhile is refused with `forbidden` and the project leaves B\'s phone (edge case 3)', async () => {
    a.repo.removeMember(a.project(), B.email);
    assert.ok(await a.sent());
    b.repo.save(pid, [{ coll: 'points', id: 'pt2', data: { label: 'C2-late' } }]);
    assert.ok(await until(() => rejectedList().some((x) => x.kind === 'project' && x.code === 'forbidden')), '«⚠ forbidden» on B');
    assert.ok(await until(() => !b.project()), 'the project left B\'s list');
    assert.ok(await until(() => b.copy.entries(`r|${pid}|`).length === 0), 'and its records left B\'s copy');
    assert.equal((await srv.all('records', 'key = "pt2"'))[0].data.label, 'C2', 'the late change is not on the server');
  });
});
