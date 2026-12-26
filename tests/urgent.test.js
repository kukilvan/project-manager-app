// Checks the rules of urgent to-dos (src/domain/urgent.js, spec 12 § 2.2): Israel's clock against Node's time zone data, the color, the words in three languages,
// the order, refused deadlines, the days of a reminder, the number for the icon, the day of the morning window; what a reminder holds and says;
// the syntax PocketBase's engine runs and the hooks' copy (rule 15).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
import {
  israelOffset, israelNow, israelTime, addDays, daysBetween, openUrgent, isUrgent, dueAt, dueProblem, dueColor, byDeadline, dueText, remindDays, dueCount, morningDay, clockTime,
} from '../src/domain/urgent.js';
import * as U from '../src/domain/urgent.js';
import { isFresh, MODULES } from '../scripts/pb-hooks-build.mjs';
import { hookModule } from './push-helper.js';

const HOUR = 3600000;
const END = '14:00';
const at = (day, time) => israelTime(day, time);

test('the clock equals Node’s time zone data at every hour of 2026–2040', () => {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jerusalem', hour: '2-digit', hourCycle: 'h23' });
  const bad = [];
  for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2041, 0, 1); t += HOUR) {
    const ahead = (Number(f.format(t)) - new Date(t).getUTCHours() + 24) % 24;
    if (ahead * HOUR !== israelOffset(t)) bad.push(new Date(t).toISOString());
  }
  assert.deepEqual(bad.slice(0, 5), []);
});

test('a wall time and back; the skipped hour of spring is taken an hour later, the doubled hour of autumn is the first one', () => {
  for (const [day, time] of [['2026-12-27', '12:00'], ['2026-07-01', '00:30'], ['2026-03-27', '01:59'], ['2026-03-27', '03:00'], ['2026-10-25', '02:00'], ['2026-01-01', '00:00']]) {
    assert.deepEqual(israelNow(israelTime(day, time)), { day, time });
  }
  assert.equal(israelTime('2026-12-27', '12:00'), Date.UTC(2026, 11, 27, 10));
  assert.equal(israelTime('2026-07-01', '12:00'), Date.UTC(2026, 6, 1, 9));
  assert.deepEqual(israelNow(israelTime('2026-03-27', '02:30')), { day: '2026-03-27', time: '03:30' });
  assert.equal(israelTime('2026-10-25', '01:30'), Date.UTC(2026, 9, 24, 22, 30));
  assert.equal(addDays('2026-12-31', 1), '2027-01-01'); assert.equal(addDays('2028-03-01', -1), '2028-02-29');
  assert.equal(daysBetween('2026-12-30', '2027-01-02'), 3); assert.equal(daysBetween('2026-12-30', '2026-12-28'), -2);
});

test('the deadline: at its hour, or at the end of the working day of whoever looks; a broken time counts as none', () => {
  assert.equal(dueAt({ due: '2026-12-27', dueTime: '09:15' }, END), at('2026-12-27', '09:15'));
  assert.equal(dueAt({ due: '2026-12-27', dueTime: null }, '16:30'), at('2026-12-27', '16:30'));
  assert.equal(dueAt({ due: '2026-12-27' }, undefined), at('2026-12-27', '14:00'));
  assert.equal(clockTime('25:00', END), END); assert.equal(clockTime('07:05', END), '07:05'); assert.equal(clockTime(undefined, END), END);
  assert.equal(isUrgent({ text: 'x' }), false); assert.equal(isUrgent({ due: null }), false); assert.equal(isUrgent({ due: '2026-12-27' }), true);
  assert.deepEqual(openUrgent([{ id: 1, due: '2026-12-27' }, { id: 2, due: '2026-12-27', done: true }, { id: 3, due: '2026-12-27', deleted: true }, { id: 4 }]).map((t) => t.id), [1]);
});

test('a new deadline: a passed one is refused, today without an hour after the end of the day has its own answer', () => {
  const now = at('2026-12-27', '14:30');
  assert.equal(dueProblem('2026-12-27', null, now, END), 'dayEnd');
  assert.equal(dueProblem('2026-12-27', null, now, '16:00'), null);
  assert.equal(dueProblem('2026-12-27', '14:29', now, END), 'past');
  assert.equal(dueProblem('2026-12-27', '14:30', now, END), 'past');
  assert.equal(dueProblem('2026-12-27', '14:31', now, END), null);
  assert.equal(dueProblem('2026-12-26', null, now, END), 'past');
  assert.equal(dueProblem('2026-12-28', null, now, END), null);
});

test('the color: green from 96 hours, yellow at about 52, red from 12 hours and later', () => {
  const todo = { due: '2026-12-27', dueTime: '12:00' }; const due = dueAt(todo, END);
  const hue = (left) => Number(/^hsl\((\d+) 78% 46%\)$/.exec(dueColor(todo, due - left * HOUR, END))[1]);
  assert.equal(hue(200), 125); assert.equal(hue(96), 125); assert.equal(hue(52), 60); assert.equal(hue(12), 0); assert.equal(hue(0), 0); assert.equal(hue(-50), 0);
  assert.ok(hue(80) < 125 && hue(80) > hue(60));
});

test('the words, every row in three languages', () => {
  const now = at('2026-12-30', '09:00');   // a Wednesday
  const say = (due, dueTime) => ['ru', 'en', 'he'].map((l) => dueText({ due, dueTime }, now, END, l));
  assert.deepEqual(say('2026-12-30', '12:00'), ['сегодня до 12:00', 'today by 12:00', 'היום עד 12:00']);
  assert.deepEqual(say('2026-12-30', null), ['сегодня', 'today', 'היום']);
  assert.deepEqual(say('2026-12-31', '12:00'), ['завтра до 12:00', 'tomorrow by 12:00', 'מחר עד 12:00']);
  assert.deepEqual(say('2026-12-31'), ['завтра', 'tomorrow', 'מחר']);
  assert.deepEqual(say('2027-01-01', '12:00'), ['послезавтра до 12:00', 'the day after tomorrow by 12:00', 'מחרתיים עד 12:00']);
  assert.deepEqual(say('2027-01-03', '12:00'), ['вс, 3 января, до 12:00', 'Sun, January 3, by 12:00', 'יום א׳, 3 בינואר, עד 12:00']);
  assert.deepEqual(say('2027-01-02'), ['сб, 2 января', 'Sat, January 2', 'שבת, 2 בינואר']);
  assert.deepEqual(say('2026-12-30', '08:00'), ['просрочено сегодня', 'overdue today', 'עבר המועד היום']);
  const late = (n) => say(addDays('2026-12-30', -n), '12:00');
  assert.deepEqual(late(1), ['просрочено на 1 день', 'overdue by 1 day', 'באיחור של יום']);
  assert.deepEqual(late(2), ['просрочено на 2 дня', 'overdue by 2 days', 'באיחור של יומיים']);
  assert.deepEqual(late(5), ['просрочено на 5 дней', 'overdue by 5 days', 'באיחור של 5 ימים']);
  assert.equal(late(11)[0], 'просрочено на 11 дней'); assert.equal(late(21)[0], 'просрочено на 21 день'); assert.equal(late(112)[0], 'просрочено на 112 дней');
  // the same moment is another day in Israel than in UTC
  assert.equal(dueText({ due: '2026-12-31' }, Date.UTC(2026, 11, 30, 22, 30), END, 'ru'), 'сегодня');
});

test('the order: by the deadline, then by the time it was added; the end of the day moves the ones without an hour', () => {
  const list = [{ id: 'noon', due: '2026-12-27', dueTime: '12:00', addedAt: 5 }, { id: 'day', due: '2026-12-27', addedAt: 1 }, { id: 'three', due: '2026-12-27', dueTime: '15:00', addedAt: 1 },
    { id: 'late', due: '2026-12-20', addedAt: 9 }, { id: 'first', due: '2026-12-27', dueTime: '12:00', createdAt: 2 }];
  assert.deepEqual(byDeadline(list, END).map((t) => t.id), ['late', 'first', 'noon', 'day', 'three']);
  assert.deepEqual(byDeadline(list, '16:00').map((t) => t.id), ['late', 'first', 'noon', 'three', 'day']);
  assert.equal(list[0].id, 'noon', 'the list itself is not changed');
});

test('the days of a reminder: the last working day before, and the day itself', () => {
  assert.deepEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'].map(remindDays), [
    ['2026-12-24', '2026-12-27'], ['2026-12-27', '2026-12-28'], ['2026-12-28', '2026-12-29'], ['2026-12-29', '2026-12-30'], ['2026-12-30', '2026-12-31'],
    ['2026-12-31', '2027-01-01'], ['2026-12-31', '2027-01-02']]);
});

test('the number for the icon and the day of the morning window', () => {
  const todos = [{ due: '2026-12-20' }, { due: '2026-12-27' }, { due: '2026-12-28' }, { due: '2026-12-27', done: true }, { text: 'x' }];
  assert.equal(dueCount(todos, at('2026-12-27', '09:00')), 2); assert.equal(dueCount([], at('2026-12-27', '09:00')), 0);
  assert.equal(morningDay(at('2026-12-27', '03:59')), '2026-12-26');
  assert.equal(morningDay(at('2026-12-27', '04:00')), '2026-12-27');
  assert.equal(morningDay(at('2027-01-01', '00:10')), '2026-12-31');
});

test('rule 15: the module keeps to the syntax of PocketBase’s engine', () => {
  const ast = acorn.parse(fs.readFileSync(new URL('../src/domain/urgent.js', import.meta.url), 'utf8'), { ecmaVersion: 2019, sourceType: 'module' });
  const bad = [];
  walk.full(ast, (n) => { if (['ImportDeclaration', 'ImportExpression', 'ExportAllDeclaration', 'ExportDefaultDeclaration'].includes(n.type) || (n.type === 'SpreadElement')) bad.push(n.type); });
  assert.deepEqual(bad, []);
});

// ---------- the reminders (ticket 12.3) ----------

const ME = 'u1';
const LINK = 'https://pm.test/?open=urgent';

test('the generated hook module is fresh (rule 15) and works as the source', () => {
  assert.ok(isFresh(MODULES[1]), `${MODULES[1].out} is stale: run npm run pb:hooks`);
  const hook = hookModule('urgent.js');
  assert.deepEqual(Object.keys(hook).sort(), Object.keys(U).sort());
  assert.equal(hook.dueText({ due: '2027-01-03' }, at('2026-12-30', '09:00'), END, 'he'), dueText({ due: '2027-01-03' }, at('2026-12-30', '09:00'), END, 'he'));
});

test('«🔔 Напомнить» names the days that are still to come', () => {
  const ahead = (due, dueTime, now, hour = '07:30') => U.remindersAhead(due, dueTime, hour, END, now);
  assert.deepEqual(ahead('2027-01-03', null, at('2026-12-30', '09:00')), ['2026-12-31', '2027-01-03']);
  assert.deepEqual(ahead('2027-01-03', null, at('2026-12-31', '07:30')), ['2027-01-03'], 'the hour of the first day has come');
  assert.deepEqual(ahead('2027-01-03', '07:00', at('2026-12-30', '09:00')), ['2026-12-31'], 'the deadline is before the hour');
  assert.deepEqual(ahead('2027-01-03', '07:30', at('2026-12-31', '09:00')), []);
  assert.deepEqual(ahead('2026-12-30', null, at('2026-12-30', '09:00')), []);
  assert.deepEqual(ahead('2026-12-30', null, at('2026-12-30', '09:00'), '10:00'), ['2026-12-30']);
  assert.deepEqual(['ru', 'en', 'he'].map((l) => U.remindDaysText(['2026-12-31', '2027-01-03'], l)), ['чт 31 декабря и вс 3 января', 'Thu December 31 and Sun January 3', 'יום ה׳ 31 בדצמבר ויום א׳ 3 בינואר']);
  assert.equal(U.remindDaysText(['2027-01-03'], 'ru'), 'вс 3 января');
});

test('the turn of a phone: before the hour, at it, six hours later, already done; the hour is the wall clock in summer too', () => {
  const m = (sent, hour, now) => U.remindMoment(sent, hour, now);
  assert.equal(m('', '07:30', at('2026-12-27', '07:29')), 'wait'); assert.equal(m('', '07:30', at('2026-12-27', '07:30')), 'now');
  assert.equal(m('2026-12-26', undefined, at('2026-12-27', '13:30')), 'now'); assert.equal(m('2026-12-26', undefined, at('2026-12-27', '13:31')), 'late');
  assert.equal(m('2026-12-27', '07:30', at('2026-12-27', '07:30')), 'sent'); assert.equal(m('', '20:00', at('2026-12-28', '00:30')), 'wait');
  const p = (hour, now) => U.remindMoment('', hour, at('2026-12-27', now), at('2026-12-27', '07:30'));   // 07:30 went by without a message
  assert.deepEqual([p('07:30', '07:31'), p('06:00', '08:00'), p('16:00', '15:59'), p('16:00', '16:00')], ['sent', 'sent', 'wait', 'now']);
  assert.equal(U.remindMoment('', '07:30', at('2026-12-28', '07:30'), at('2026-12-27', '07:30')), 'now', 'the next day');
  assert.equal(m('', '07:30', Date.UTC(2026, 6, 1, 4, 30)), 'now'); assert.equal(m('', '07:30', Date.UTC(2026, 6, 1, 4, 29)), 'wait');
});

test('what a reminder holds: asked for by this person, open, today is one of its days, the deadline ahead', () => {
  const remind = { [ME]: true }; const now = at('2026-12-31', '07:30');   // a Thursday
  const todos = [{ id: 'sunday', due: '2027-01-03', remind }, { id: 'today', due: '2026-12-31', dueTime: '12:00', remind }, { id: 'other', due: '2026-12-31', remind: { u2: true } }, { id: 'off', due: '2026-12-31', remind: { [ME]: false } },
    { id: 'plain', due: '2026-12-31' }, { id: 'done', due: '2026-12-31', remind, done: true }, { id: 'gone', due: '2026-12-31', remind, deleted: true }, { id: 'passed', due: '2026-12-31', dueTime: '07:00', remind },
    { id: 'overdue', due: '2026-12-30', remind }, { id: 'monday', due: '2027-01-04', remind }, { id: 'nodate', remind }];
  assert.deepEqual(U.remindTodos(todos, ME, now, END).map((t) => t.id), ['today', 'sunday']);
  assert.deepEqual(U.remindTodos(todos, 'u3', now, END), []);
});

test('the message: one to-do, several, a long text, the languages; the test message', () => {
  const now = at('2026-12-31', '07:30'); const one = { text: 'Спросить про\nдвери', due: '2026-12-31', dueTime: '12:00' };
  const say = (list, lang) => U.reminderMessage(list, { now, dayEnd: END, lang, link: LINK, badge: 2 });
  assert.deepEqual(say([one], 'ru'), { web_push: 8030, notification: { title: 'Срочное дело', body: 'Спросить про двери — сегодня до 12:00', lang: 'ru', dir: 'ltr', tag: 'urgent', navigate: LINK, app_badge: '2' } });
  assert.equal(say([one, one, one], 'ru').notification.title, 'Срочных дел: 3'); assert.equal(say([one, one], 'en').notification.title, 'Urgent tasks: 2');
  const he = say([one], 'he').notification; assert.deepEqual([he.title, he.lang, he.dir], ['משימה דחופה', 'he', 'rtl']);
  assert.equal(say([one], 'uz').notification.lang, 'ru');
  const long = say([{ ...one, text: '😀'.repeat(200) }], 'ru').notification.body.split(' — ')[0];
  assert.equal([...long].length, 120); assert.equal(long, `${'😀'.repeat(119)}…`);
  assert.deepEqual(U.testMessage({ lang: 'he', link: LINK }).notification.body, 'תזכורות על משימות דחופות מגיעות בשעה 07:30');
});
