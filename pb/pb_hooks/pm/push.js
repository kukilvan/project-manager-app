// The phones of the reminders on the NAS copy: keeps their subscriptions and the server's key pair, sends the test message and, once a day per phone, the reminder.
// Loaded by pb/pb_hooks/pm.pb.js with require() inside a handler (the routes /api/pm/push… and the cron `pm_remind`); spec 12 § 3.3, ADR 0028. Hand-written CommonJS.
// What is due and what the message says come from pm/urgent.js (generated from src/domain/urgent.js), the signature and the encryption from pm/webpush.js.
// The log gets the push service's host, the status and its reason, never a text or an address. Checked by tests/pb-push.test.js against a real PocketBase.
//
// Contents:
// - publicKey(app) — the server's public key; the first call makes the pair
// - savePhone(app, user, body, now), dropPhone(app, user, endpoint) — a phone subscribes, signs out
// - testPhone(app, user, endpoint, now) — «Проверить уведомление»
// - remind(app, now) — the work of the cron
// The data of a `push` record: { p256dh, auth, lang, at — when the phone wrote last, sent — the day of the last reminder, passed — when the hour last went by without one, tries — failed sends of the day, bad — refusals in a row }

const PHONES_MAX = 10;
const TRIES_MAX = 5;
const BAD_MAX = 5;
const REMIND_TTL = 12 * 3600; // seconds the push service keeps a message for a phone that is off
const TEST_TTL = 600;
const SEND_TIMEOUT = 15; // seconds
// Only the push services of the browsers, so a made-up subscription cannot make the NAS call an address inside the home
const HOSTS = /^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\/\S+$/;

function urgent() { return require(`${__hooks}/pm/urgent.js`); }
function webpush() { return require(`${__hooks}/pm/webpush.js`); }

function maybe(fn) {
  try { return fn() || null; } catch (e) { return null; }
}
function dataOf(rec) {
  const v = maybe(function () { return JSON.parse(rec.getString('data')); });
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}
function saveData(app, rec, patch) { rec.set('data', Object.assign(dataOf(rec), patch)); app.save(rec); }

function random(n) { return webpush().fromHex($security.randomStringWithAlphabet(2 * n, '0123456789abcdef')); }

// PM_PUSH_TEST (tests and the self-check only, never on the NAS): the origin of a fake push service on this computer
function mayCall(endpoint) {
  const fake = $os.getenv('PM_PUSH_TEST');
  return HOSTS.test(endpoint) || (!!fake && endpoint.indexOf(fake + '/') === 0);
}

function keysOf(app) {
  let keys = null;
  app.runInTransaction(function (tx) {
    let rec = maybe(function () { return tx.findFirstRecordByData('push_keys', 'slot', 'main'); });
    if (!rec) {
      rec = new Record(tx.findCollectionByNameOrId('push_keys'));
      rec.set('slot', 'main');
      rec.set('data', webpush().makeKeys(random));
      tx.save(rec);
    }
    keys = dataOf(rec);
  });
  return keys;
}
function publicKey(app) { return keysOf(app).pub; }

function phoneOf(app, endpoint) { return maybe(function () { return app.findFirstRecordByData('push', 'endpoint', endpoint); }); }
function phonesOf(app, user) { return app.findRecordsByFilter('push', 'user = {:u}', '', 0, 0, { u: user }); }
function prefsOf(app, user) {
  const rec = maybe(function () { return app.findFirstRecordByData('prefs', 'user', user); });
  return rec ? dataOf(rec) : {};
}

// null when the subscription is good, else the code of the refusal
function problemOf(body) {
  if (!body || typeof body.endpoint !== 'string' || body.endpoint.length > 1000) return 'invalid';
  if (!mayCall(body.endpoint)) return 'host';
  const W = webpush();
  const good = maybe(function () { W.readPoint(W.unb64(body.p256dh)); return W.unb64(body.auth).length === 16; });
  return good ? null : 'invalid';
}

// body = { endpoint, p256dh, auth, lang, was — the phone's address before this one }. Returns null, or the code of the refusal.
// The address belongs to whoever sent it last. Today's hour that has passed is over for a new phone: else it would get a reminder at once.
// A changed address keeps the marks of the former one, so one day never brings two.
function savePhone(app, user, body, now) {
  const problem = problemOf(body);
  if (problem) return problem;
  const U = urgent();
  app.runInTransaction(function (tx) {
    const mine = function (r) { return !!r && r.getString('user') === user; };
    const former = typeof body.was === 'string' && body.was !== body.endpoint ? phoneOf(tx, body.was) : null;
    let rec = phoneOf(tx, body.endpoint);
    const marks = mine(rec) ? dataOf(rec) : mine(former) ? dataOf(former) : null;
    if (mine(former)) tx.delete(former);
    if (!rec) { rec = new Record(tx.findCollectionByNameOrId('push')); rec.set('endpoint', body.endpoint); }
    const hourPassed = U.remindMoment('', prefsOf(tx, user).remindAt, now) !== 'wait';
    const passed = marks ? marks.passed || 0 : hourPassed ? now : 0;
    rec.set('user', user);
    rec.set('data', { p256dh: body.p256dh, auth: body.auth, lang: ['ru', 'en', 'he'].indexOf(body.lang) >= 0 ? body.lang : 'ru', at: now, sent: (marks && marks.sent) || '', passed: passed, tries: 0, bad: 0 });
    tx.save(rec);
    const others = phonesOf(tx, user).filter(function (r) { return r.id !== rec.id; });
    others.sort(function (a, b) { return (dataOf(b).at || 0) - (dataOf(a).at || 0); });
    others.slice(PHONES_MAX - 1).forEach(function (r) { tx.delete(r); });
  });
  return null;
}
function dropPhone(app, user, endpoint) {
  const rec = phoneOf(app, String(endpoint));
  if (rec && rec.getString('user') === user) app.delete(rec);
}

function siteUrl(app) { return String(app.settings().meta.appURL || '').replace(/\/+$/, ''); }
function linkOf(app) { return siteUrl(app) + '/?open=urgent'; }

// → the status of the push service, 0 — no answer
function send(app, phone, message, opts) {
  const what = webpush().pushRequest(phone, keysOf(app), message, { subject: siteUrl(app), now: opts.now, ttl: opts.ttl, topic: opts.topic }, random);
  what.timeout = SEND_TIMEOUT;
  let status = 0; let reason = '';
  try {
    const res = $http.send(what);
    status = res.statusCode;
    if (status >= 300) reason = String((res.json && (res.json.reason || res.json.error)) || '').slice(0, 60);
  } catch (e) { reason = 'no answer'; } // the error's own text holds the address
  const host = phone.endpoint.split('/')[2];
  if (status >= 200 && status < 300) app.logger().info('pm push: sent', 'kind', opts.kind, 'host', host, 'status', status);
  else app.logger().warn('pm push: not sent', 'kind', opts.kind, 'host', host, 'status', status, 'reason', reason);
  return status;
}
function subOf(rec) { const d = dataOf(rec); return { endpoint: rec.getString('endpoint'), p256dh: d.p256dh, auth: d.auth }; }
const gone = function (status) { return status === 404 || status === 410; };

// → { status } of the push service; null when this person has no such phone
function testPhone(app, user, endpoint, now) {
  const rec = phoneOf(app, String(endpoint));
  if (!rec || rec.getString('user') !== user) return null;
  const message = urgent().testMessage({ lang: dataOf(rec).lang, link: linkOf(app), remindAt: prefsOf(app, user).remindAt });
  const status = send(app, subOf(rec), message, { now: now, ttl: TEST_TTL, kind: 'test' });
  if (gone(status)) dropPhone(app, user, endpoint);
  return { status: status };
}

// Open to-dos with a deadline in the living projects of this person
function todosOf(app, user) {
  const out = [];
  app.findRecordsByFilter('projects', 'members.id ?= {:u}', '', 0, 0, { u: user }).forEach(function (p) {
    const project = dataOf(p);
    if (project.deleted || project.archived) return;
    app.findRecordsByFilter('records', 'project = {:p} && coll = "todos" && data.due > "" && data.done != true && data.deleted != true', '', 0, 0, { p: p.id })
      .forEach(function (r) { out.push(dataOf(r)); });
  });
  return out;
}

// One transaction: is it this phone's turn, and what to send. The day is marked here, before the sending (D4): a crash in between loses a reminder, never doubles it.
// With nothing to send only the hour is over: a later one set the same day still brings a reminder, as the form promises
function takeTurn(app, id, now) {
  const U = urgent(); let job = null;
  app.runInTransaction(function (tx) {
    const rec = maybe(function () { return tx.findRecordById('push', id); });
    if (!rec) return;
    const data = dataOf(rec); const user = rec.getString('user'); const prefs = prefsOf(tx, user);
    const moment = U.remindMoment(data.sent, prefs.remindAt, now, data.passed);
    if (moment === 'sent' || moment === 'wait') return;
    const dayEnd = U.clockTime(prefs.dayEnd, U.DEFAULT_DAY_END);
    const todos = moment === 'now' ? todosOf(tx, user) : [];
    const list = U.remindTodos(todos, user, now, dayEnd);
    saveData(tx, rec, list.length ? { sent: U.israelNow(now).day } : { passed: now, tries: 0 });
    if (list.length) job = { phone: subOf(rec), message: U.reminderMessage(list, { now: now, dayEnd: dayEnd, lang: data.lang, link: linkOf(tx), badge: U.dueCount(todos, now) }) };
  });
  return job;
}
// What the answer means for the phone's record
function settle(app, id, status) {
  app.runInTransaction(function (tx) {
    const rec = maybe(function () { return tx.findRecordById('push', id); });
    if (!rec) return;
    const data = dataOf(rec);
    if (status >= 200 && status < 300) { saveData(tx, rec, { tries: 0, bad: 0 }); return; }
    if (gone(status)) { tx.delete(rec); return; }
    if (status === 0 || status === 429 || status >= 500) {
      // the mark is taken back, and the next minute tries again; after the fifth time the day stays marked
      const tries = (data.tries || 0) + 1;
      saveData(tx, rec, tries < TRIES_MAX ? { sent: '', tries: tries } : { tries: 0 });
      return;
    }
    const bad = (data.bad || 0) + 1;
    if (bad >= BAD_MAX) tx.delete(rec); else saveData(tx, rec, { bad: bad, tries: 0 });
  });
}

// Every phone whose turn has come gets its reminder; one phone's trouble does not stop the others
function remind(app, now) {
  app.findAllRecords('push').map(function (r) { return r.id; }).forEach(function (id) {
    try {
      const job = takeTurn(app, id, now);
      if (job) settle(app, id, send(app, job.phone, job.message, { now: now, ttl: REMIND_TTL, topic: 'urgent', kind: 'reminder' }));
    } catch (e) { app.logger().error('pm push: a reminder failed', 'error', String(e)); }
  });
}

module.exports = { publicKey: publicKey, savePhone: savePhone, dropPhone: dropPhone, testPhone: testPhone, remind: remind };
