// Checks the reminders of the NAS copy against a real PocketBase and a fake push service (spec 12 § 3.3, § 11; ADR 0028): a phone subscribes, is taken over by another
// person, signs out; ten phones a person; foreign addresses refused; both collections closed to users and absent from the export; the test message; the work of the cron
// at a given time — sent once, not again after a restart, how late it may be, every answer of the push service. The cron itself is switched off here by the extra hook,
// which gives the tests its function. Needs `node tools/pb-dev.mjs fetch`; skipped without the binary, and fails then in CI (PB_TESTS_REQUIRED=1).
import { describe, test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { israelTime } from '../src/domain/urgent.js';
import { createPocketBaseSource } from '../scripts/pb-source.mjs';
import { missingBinary, REQUIRED, startServer } from './pb-helper.js';
import { stopPocketBase } from '../tools/pb-dev.mjs';
import { fakePushService, pushPhone, readPush } from './push-helper.js';

const EXTRA = `
cronRemove('pm_remind');
routerAdd('POST', '/test/remind', (e) => { require(\`\${__hooks}/pm/push.js\`).remind($app, e.requestInfo().body.now); return e.json(200, {}); });
`;
const missing = missingBinary();
if (missing && REQUIRED) test('PocketBase binary is present (PB_TESTS_REQUIRED=1)', () => assert.fail(missing));

describe('reminders on a real PocketBase', { skip: missing || false }, () => {
  const DUE = '2027-03-10';   // a Wednesday: the reminder comes on Tuesday the 9th and on the day itself
  const at = (time, day = DUE) => israelTime(day, time);
  let push; let srv; let A; let B; let C; let dataDir; let n = 0;
  const start = async () => {
    srv = await startServer({ dataDir, extraHook: EXTRA, env: { PM_PUSH_TEST: push.origin } });
    [A, B, C] = srv.users;
  };
  const newPhone = () => pushPhone(`${push.origin}/p${++n}`);
  const post = (user, route, body) => srv.call(`/api/pm/push${route}`, { method: 'POST', token: user.token, body });
  const subscribe = async (user, phone, more = {}) => { const r = await post(user, '', { ...phone.sub, lang: 'ru', ...more }); assert.equal(r.status, 200, r.text); };
  const rowOf = async (phone) => (await srv.all('push')).find((r) => r.endpoint === phone.sub.endpoint) || null;
  const setRow = async (phone, data) => { const r = await rowOf(phone); await srv.su(`/api/collections/push/records/${r.id}`, { method: 'PATCH', body: { data: { ...r.data, sent: '', passed: 0, ...data } } }); };
  const remind = async (now) => { const r = await srv.call('/test/remind', { method: 'POST', body: { now } }); assert.equal(r.status, 200, r.text); };
  const gotBy = (phone) => push.got.filter((x) => push.origin + x.path === phone.sub.endpoint);
  const read = (phone, i = 0) => { const x = gotBy(phone)[i]; return readPush(phone, x.headers, x.body); };
  const save = async (user, ops) => { const r = await srv.save(user.token, ops); assert.equal(r.status, 200, r.text); };
  const todo = (user, key, data, pid = 'site') => save(user, [{ t: 'rec', pid, coll: 'todos', key, data, mode: 'deep' }]);
  const clear = async () => {
    push.got.length = 0; push.answers.clear();
    for (const r of await srv.all('push')) await srv.su(`/api/collections/push/records/${r.id}`, { method: 'DELETE' });
    for (const r of await srv.all('records')) await srv.su(`/api/collections/records/records/${r.id}`, { method: 'DELETE' });
  };

  before(async () => {
    dataDir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pm-push-')), 'data');
    push = await fakePushService(); await start();
    await srv.su('/api/pm/save', { method: 'POST', body: { schema: 1, ops: ['a', 'b', 'c'].map((x) => ({ t: 'allowed', email: `${x}@pm.test` })) } });
    const project = (id, members) => save(members[0], [{ t: 'project', key: id, data: { id, name: id, memberUids: members.map((m) => m.id), memberEmails: members.map((m) => m.email), createdBy: members[0].id }, mode: 'deep' }]);
    await project('site', [A, B]); await project('old', [A]); await project('foreign', [C]);
    await save(A, [{ t: 'project', key: 'old', data: { archived: true }, mode: 'deep' }]);
  });
  beforeEach(clear);
  after(async () => {
    await srv?.stop(); await push?.stop();
    if (dataDir) fs.rmSync(path.dirname(dataDir), { recursive: true, force: true });
  });

  test('the key: made once, the same for everybody; nobody reads the two collections, not even their own row', async () => {
    const keys = await Promise.all([A, B, C].map((u) => srv.call('/api/pm/push', { token: u.token })));
    assert.equal(new Set(keys.map((r) => r.json.key)).size, 1); assert.equal(Buffer.from(keys[0].json.key, 'base64url').length, 65);
    assert.deepEqual(Object.keys(keys[0].json), ['key'], 'the private part stays on the server');
    assert.equal((await srv.all('push_keys')).length, 1);
    assert.equal((await srv.call('/api/pm/push')).status, 401);
    await subscribe(A, newPhone());
    for (const c of ['push', 'push_keys']) for (const token of [A.token, undefined]) {
      const [row] = await srv.all(c);
      assert.equal((await srv.call(`/api/collections/${c}/records`, { token })).status, 403);
      for (const method of ['GET', 'PATCH', 'DELETE']) assert.equal((await srv.call(`/api/collections/${c}/records/${row.id}`, { method, token, ...(method === 'PATCH' ? { body: {} } : {}) })).status, 403, `${method} ${c}`);
      assert.equal((await srv.call(`/api/collections/${c}/records`, { method: 'POST', token, body: { slot: 'x' } })).status, 403);
    }
  });

  test('the export to GitHub and Drive carries neither the phones nor the keys', async () => {
    const phone = newPhone(); await subscribe(A, phone);
    const source = createPocketBaseSource({ url: srv.url, token: srv.superToken });
    const text = JSON.stringify([await source.readCommon(), ...await Promise.all((await source.projectIds()).map((id) => source.readProject(id)))]);
    const [keys] = await srv.all('push_keys');
    for (const secret of [phone.sub.endpoint, phone.sub.auth, keys.data.pub, keys.data.priv]) assert.ok(!text.includes(secret));
  });

  test('a phone belongs to whoever sent it last; only its owner switches it off; a changed address replaces the old one', async () => {
    const phone = newPhone(); await subscribe(A, phone); await subscribe(A, phone, { lang: 'he' });
    assert.equal((await srv.all('push')).length, 1); assert.equal((await rowOf(phone)).data.lang, 'he');
    await subscribe(B, phone);
    assert.equal((await srv.all('push')).length, 1); assert.equal((await rowOf(phone)).user, B.id);
    await post(A, '/off', { endpoint: phone.sub.endpoint }); assert.ok(await rowOf(phone), 'not A’s any more');
    const next = newPhone(); await subscribe(A, next, { was: phone.sub.endpoint }); assert.ok(await rowOf(phone), 'nor can A replace it');
    await subscribe(B, newPhone(), { was: phone.sub.endpoint }); assert.equal(await rowOf(phone), null);
    assert.equal((await post(A, '/off', { endpoint: next.sub.endpoint })).status, 200); assert.equal(await rowOf(next), null);
    assert.equal((await post(A, '/off', {})).status, 200, 'an unknown phone is nothing to remove');
  });

  test('ten phones a person: the one not heard from for the longest goes', async () => {
    const phones = []; for (let i = 0; i < 10; i++) { phones.push(newPhone()); await subscribe(A, phones[i]); }
    const other = newPhone(); await subscribe(B, other);
    await setRow(phones[4], { at: 1 });
    const last = newPhone(); await subscribe(A, last);
    assert.equal((await srv.all('push', `user = "${A.id}"`)).length, 10);
    assert.equal(await rowOf(phones[4]), null); assert.ok(await rowOf(last)); assert.ok(await rowOf(other));
  });

  test('only push services are called: other addresses and broken keys are refused', async () => {
    const good = newPhone().sub;
    const hosts = ['https://web.push.apple.com/a', 'https://fcm.googleapis.com/fcm/send/a', 'https://updates.push.services.mozilla.com/wpush/v2/a', 'https://db5p.notify.windows.com/w/?token=a'];
    for (const endpoint of hosts) { assert.equal((await post(A, '', { ...good, endpoint })).status, 200, endpoint); }
    const bad = ['http://web.push.apple.com/a', 'https://192.168.1.1/a', 'https://localhost/a', 'https://push.apple.com.evil.test/a', 'https://evilpush.apple.com/a', 'https://evil.test/push.apple.com/', 'https://a@web.push.apple.com/',
      'https://web.push.apple.com:8443/a', 'https://web.push.apple.com@evil.test/a', 'https://evil.test#.push.apple.com/a', 'http://127.0.0.1:1/a', `${push.origin}0/a`];
    for (const endpoint of bad) { const r = await post(A, '', { ...good, endpoint }); assert.deepEqual([r.status, r.json.code], [422, 'host'], endpoint); }
    for (const body of [{}, { ...good, p256dh: 'AAAA' }, { ...good, auth: 'AAAA' }, { ...good, p256dh: undefined }, { ...good, endpoint: `${push.origin}/${'x'.repeat(1000)}` }]) assert.equal((await post(A, '', body)).json.code, 'invalid');
  });

  test('«Проверить уведомление»: the message in the phone’s language with the person’s hour; the answer of the service; a phone that is gone is removed', async () => {
    const phone = newPhone(); await subscribe(A, phone, { lang: 'en' });
    await save(A, [{ t: 'prefs', data: { remindAt: '06:45' }, mode: 'deep' }]);
    assert.deepEqual((await post(A, '/test', { endpoint: phone.sub.endpoint })).json, { status: 201 });
    const { message, claims, key } = read(phone);
    assert.equal(message.web_push, 8030);
    assert.deepEqual([message.notification.title, message.notification.body, message.notification.lang, message.notification.tag], ['Notifications work', 'Reminders of urgent tasks come at 06:45', 'en', 'test']);
    assert.match(message.notification.navigate, /^https?:\/\/[^/]+\/\?open=urgent$/); assert.equal(message.notification.app_badge, undefined);
    assert.equal(claims.aud, push.origin); assert.equal(claims.sub, message.notification.navigate.replace('/?open=urgent', '')); assert.ok(claims.exp * 1000 > Date.now() && claims.exp * 1000 < Date.now() + 86400000);
    assert.equal(key, (await srv.call('/api/pm/push', { token: A.token })).json.key);
    const at0 = new URL(phone.sub.endpoint).pathname;
    push.answers.set(at0, 403); assert.deepEqual((await post(A, '/test', { endpoint: phone.sub.endpoint })).json, { status: 403 }); assert.ok(await rowOf(phone));
    push.answers.set(at0, 0); assert.deepEqual((await post(A, '/test', { endpoint: phone.sub.endpoint })).json, { status: 0 });
    assert.equal((await post(B, '/test', { endpoint: phone.sub.endpoint })).status, 404, 'somebody else’s phone');
    push.answers.set(at0, 410); assert.deepEqual((await post(A, '/test', { endpoint: phone.sub.endpoint })).json, { status: 410 }); assert.equal(await rowOf(phone), null);
    assert.equal((await post(A, '/test', { endpoint: phone.sub.endpoint })).json.code, 'no_phone');
    await save(A, [{ t: 'prefs', data: { remindAt: null }, mode: 'deep' }]);
  });

  test('a reminder: once at the hour, to every phone of the person, with the nearest deadline and the number; not again after a restart, again the next day', async () => {
    const one = newPhone(); const two = newPhone(); const other = newPhone();
    await subscribe(A, one); await subscribe(A, two, { lang: 'he' }); await subscribe(B, other);
    for (const p of [one, two, other]) await setRow(p, {});
    const mine = { [A.id]: true };
    await todo(A, 't1', { text: 'Спросить про двери', due: DUE, dueTime: '12:00', remind: mine });
    await todo(A, 't2', { text: 'Кабель', due: DUE, dueTime: null, remind: mine });
    await todo(A, 't3', { text: 'Без напоминания', due: '2027-03-09' });
    await todo(A, 't4', { text: 'Сделано', due: DUE, remind: mine, done: true });
    await todo(A, 't5', { text: 'Чужое напоминание', due: DUE, remind: { [B.id]: false } });
    await todo(A, 't6', { text: 'В архиве', due: DUE, remind: mine }, 'old');
    await todo(C, 't7', { text: 'Не участник', due: DUE, remind: mine }, 'foreign');
    await todo(A, 't8', { text: 'Далеко', due: '2027-03-20', remind: mine });
    await remind(at('07:29', '2027-03-09')); assert.equal(push.got.length, 0, 'before the hour');
    await remind(at('07:30', '2027-03-09'));
    assert.deepEqual([gotBy(one).length, gotBy(two).length, gotBy(other).length], [1, 1, 0]);
    const m = read(one).message.notification;
    assert.deepEqual([m.title, m.body, m.tag, m.lang, m.dir, m.app_badge], ['Срочных дел: 2', 'Спросить про двери — завтра до 12:00', 'urgent', 'ru', 'ltr', '1']);
    assert.equal(gotBy(one)[0].headers.topic, 'urgent'); assert.equal(gotBy(one)[0].headers.ttl, '43200');
    const he = read(two).message.notification; assert.deepEqual([he.title, he.body, he.dir], ['משימות דחופות: 2', 'Спросить про двери — מחר עד 12:00', 'rtl']);
    await remind(at('07:31', '2027-03-09')); await remind(at('12:00', '2027-03-09')); assert.equal(push.got.length, 2, 'once a day');
    await stopPocketBase(srv); await start();
    await remind(at('07:32', '2027-03-09')); assert.equal(push.got.length, 2, 'the mark survives a restart');
    await todo(A, 't2', { done: true });
    await remind(at('07:30')); assert.equal(gotBy(one).length, 2);
    const next = read(one, 1).message.notification;
    assert.deepEqual([next.title, next.body, next.app_badge], ['Срочное дело', 'Спросить про двери — сегодня до 12:00', '3'], 'the number counts the ones without 🔔 too: t1, t3, t5');
  });

  test('each person at their own hour; an hour moved back comes within a minute, moved forward sends nothing more', async () => {
    const a = newPhone(); const b = newPhone(); await subscribe(A, a); await subscribe(B, b); await setRow(a, {}); await setRow(b, {});
    await todo(A, 't', { text: 'x', due: DUE, remind: { [A.id]: true, [B.id]: true } });
    await save(B, [{ t: 'prefs', data: { remindAt: '09:00' }, mode: 'deep' }]);
    await remind(at('08:00')); assert.deepEqual([gotBy(a).length, gotBy(b).length], [1, 0]);
    await save(B, [{ t: 'prefs', data: { remindAt: '06:00' }, mode: 'deep' }]); await save(A, [{ t: 'prefs', data: { remindAt: '10:00' }, mode: 'deep' }]);
    await remind(at('08:01')); await remind(at('10:00')); assert.deepEqual([gotBy(a).length, gotBy(b).length], [1, 1]);
    for (const u of [A, B]) await save(u, [{ t: 'prefs', data: { remindAt: null }, mode: 'deep' }]);
  });

  test('an hour that passed without a message does not use up the day: a later hour of the same day still brings the reminder', async () => {
    const phone = newPhone(); await subscribe(A, phone); await setRow(phone, {});
    const hour = (remindAt) => save(A, [{ t: 'prefs', data: { remindAt }, mode: 'deep' }]);
    await remind(at('07:30')); assert.equal(push.got.length, 0, 'nothing to remind of');
    await todo(A, 't', { text: 'x', due: DUE, dueTime: '23:00', remind: { [A.id]: true } });
    await remind(at('07:31')); assert.equal(push.got.length, 0, 'the hour of today has passed');
    await hour('06:00'); await remind(at('08:00')); assert.equal(push.got.length, 0, 'an earlier hour has passed too');
    await hour('16:00'); await remind(at('15:59')); assert.equal(push.got.length, 0);
    await remind(at('16:00')); assert.equal(push.got.length, 1, 'what the form promised');
    await hour('18:00'); await remind(at('18:00')); assert.equal(push.got.length, 1, 'one reminder a day');
    await hour(null);
  });

  test('a server that was off: 5 h 59 min late it sends, 6 h 1 min late it does not; a passed deadline is not reminded of', async () => {
    const phone = newPhone(); await subscribe(A, phone);
    await todo(A, 't', { text: 'x', due: DUE, dueTime: '23:00', remind: { [A.id]: true } });
    await setRow(phone, {}); await remind(at('13:31')); assert.equal(push.got.length, 0); assert.equal((await rowOf(phone)).data.passed, at('13:31'), 'the hour is over');
    await setRow(phone, {}); await remind(at('13:29')); assert.equal(push.got.length, 1);
    await todo(A, 't', { dueTime: '08:00' });
    await setRow(phone, {}); await remind(at('08:00')); assert.equal(push.got.length, 1); assert.equal((await rowOf(phone)).data.passed, at('08:00'));
  });

  test('a phone subscribed after today’s hour starts tomorrow; one sent again keeps its mark', async () => {
    const phone = newPhone(); const started = Date.now();
    await save(A, [{ t: 'prefs', data: { remindAt: '00:00' }, mode: 'deep' }]);
    await subscribe(A, phone); assert.ok((await rowOf(phone)).data.passed >= started);
    await setRow(phone, { sent: '2027-01-01', bad: 3 }); await subscribe(A, phone);
    const { data } = await rowOf(phone); assert.deepEqual([data.sent, data.bad], ['2027-01-01', 0]);
    const moved = newPhone(); await subscribe(A, moved, { was: phone.sub.endpoint });
    assert.equal(await rowOf(phone), null); assert.equal((await rowOf(moved)).data.sent, '2027-01-01', 'a changed address keeps the mark');
    await save(A, [{ t: 'prefs', data: { remindAt: null }, mode: 'deep' }]);
  });

  test('the answers of the push service: 500 and silence — five tries a day; 410 — the phone is removed; 403 — not again today, removed the fifth day', async () => {
    const [busy, silent, dead, refused, fine] = Array.from({ length: 5 }, newPhone);
    const answer = (p, s) => push.answers.set(new URL(p.sub.endpoint).pathname, s);
    for (const p of [busy, silent, dead, refused, fine]) { await subscribe(A, p); await setRow(p, {}); }
    answer(busy, 500); answer(silent, 0); answer(dead, 410); answer(refused, 403);
    await todo(A, 't', { text: 'x', due: DUE, remind: { [A.id]: true } });
    for (let i = 0; i < 8; i++) await remind(at(`07:3${i}`));
    assert.deepEqual([busy, dead, refused, fine].map((p) => gotBy(p).length), [5, 1, 1, 1]);
    assert.equal(gotBy(silent).length, 5);
    assert.equal(await rowOf(dead), null); assert.equal((await rowOf(refused)).data.bad, 1);
    assert.deepEqual([(await rowOf(busy)).data.sent, (await rowOf(busy)).data.tries], [DUE, 0]);
    await setRow(refused, { bad: 4 }); await remind(at('08:00')); assert.equal(await rowOf(refused), null);
    answer(busy, 429); await setRow(busy, {}); await remind(at('08:01')); assert.deepEqual([(await rowOf(busy)).data.sent, (await rowOf(busy)).data.tries], ['', 1]);
    answer(busy, 201); await remind(at('08:02')); assert.deepEqual([(await rowOf(busy)).data.sent, (await rowOf(busy)).data.tries], [DUE, 0]);
  });

  test('a user who is deleted takes their phones along', async () => {
    const d = await srv.user('d@pm.test', 'D'); const phone = newPhone(); await subscribe(d, phone);
    await srv.su(`/api/collections/users/records/${d.id}`, { method: 'DELETE' }); assert.equal(await rowOf(phone), null);
  });
});
