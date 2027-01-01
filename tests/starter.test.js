// Checks the question asked before the starter set is written into the shared pool (poolEmptyOnServer, src/domain/pool.js; ticket 4.14):
// only a server pool with no document at all counts as empty, deleted documents count, and a failed read is not an empty pool.
// Also that the owner's roles and the looks of works never get into the starter set (spec 12 § 4.1, ADR 0033).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { poolEmptyOnServer, POOL_KINDS } from '../src/domain/pool.js';

const server = (pool) => async (kind) => pool[kind] || [];

test('a server pool with no document is empty: every kind is asked', async () => {
  const asked = [];
  assert.equal(await poolEmptyOnServer(async (k) => { asked.push(k); return []; }), true);
  assert.deepEqual(asked, POOL_KINDS);
});

test('one document of any kind, a deleted one too, means the pool is not empty', async () => {
  for (const k of POOL_KINDS) {
    assert.equal(await poolEmptyOnServer(server({ [k]: [{ id: 'x' }] })), false, k);
    assert.equal(await poolEmptyOnServer(server({ [k]: [{ id: 'x', deleted: true }] })), false, `${k}, deleted`);
  }
});

test('a failed read throws: nothing is decided without the server', async () => {
  await assert.rejects(poolEmptyOnServer(async () => { throw Object.assign(new Error('offline'), { code: 'unavailable' }); }), /offline/);
});

test('roles and looks of works are not in the starter set: neither in the file nor in the two scripts that build it', () => {
  const file = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const pool = JSON.parse(file('src/data/starter-pool.json')).pool;
  assert.ok(pool.problems, 'the file holds the lists by kind');
  assert.equal('roles' in pool, false); assert.equal('workLooks' in pool, false);
  for (const p of ['scripts/export-pool.mjs', 'scripts/starter-from-backup.mjs']) {
    assert.match(file(p), /'culprits', 'problems'\]/, `${p}: the list of kinds is where the test looks`);
    assert.doesNotMatch(file(p), /roles|workLooks/, p);
  }
});
