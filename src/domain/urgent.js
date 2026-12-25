// Urgent to-dos: Israel's clock, the deadline of a to-do, its color, order and words, the days of a reminder and the day of the morning window (spec 12 § 2.2).
// Pure. The screens read it through src/app/urgent.js and src/app/views/urgenttodos.js; ticket 12.3 builds a second copy for PocketBase's hooks, whose engine has no
// time zones, so the summer time is a rule here (D3). Syntax of coding-standards rule 15: ES2019, no optional chaining, no `??`, no object spread, no imports;
// `export` only on top-level functions and constants.
//
// Contents:
// - DEFAULT_DAY_END, clockTime() — the end of the working day, and a time of a setting made safe
// - israelOffset(), israelNow(), israelTime(), addDays(), daysBetween(), weekdayOf() — the clock
// - isUrgent(), openUrgent(), dueAt(), isLate(), dueProblem() — the deadline
// - dueColor(), byDeadline(), dueText() — what the screen shows
// - remindDays(), dueCount(), morningDay() — the reminder, the number on the icon, the morning window

export const DEFAULT_DAY_END = '14:00';

const HOUR = 3600000;
const DAY = 24 * HOUR;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY_RE = /^\d{4}-\d\d-\d\d$/;
const two = function (n) { return (n < 10 ? '0' : '') + n; };

/** A «HH:MM» of the settings; anything else gives the fallback */
export function clockTime(value, fallback) { return TIME_RE.test(String(value)) ? String(value) : fallback; }

// ---------- Israel's clock ----------

// The day of the month of the last Sunday of a month (0 — January)
function lastSunday(year, month) {
  const last = new Date(Date.UTC(year, month + 1, 0));
  return last.getUTCDate() - last.getUTCDay();
}
/** How far Israel's wall clock is ahead of UTC at a moment, in ms: 3 hours in summer, from the Friday before the last Sunday of March to the last Sunday of October, else 2 */
export function israelOffset(at) {
  const year = new Date(at).getUTCFullYear();
  const from = Date.UTC(year, 2, lastSunday(year, 2) - 2, 0);
  const to = Date.UTC(year, 9, lastSunday(year, 9) - 1, 23);
  return at >= from && at < to ? 3 * HOUR : 2 * HOUR;
}
/** A moment → { day: '2026-12-27', time: '12:00' } on Israel's wall clock */
export function israelNow(at) {
  const iso = new Date(at + israelOffset(at)).toISOString();
  return { day: iso.slice(0, 10), time: iso.slice(11, 16) };
}
/** A day and a time of Israel's wall clock → the moment. The hour that is skipped in the spring night is taken an hour later; of the doubled autumn hour — the first one */
export function israelTime(day, time) {
  const wall = Date.parse(day + 'T' + time + ':00Z');
  const summer = wall - 3 * HOUR;
  return israelOffset(summer) === 3 * HOUR ? summer : wall - 2 * HOUR;
}
export function addDays(day, n) { return new Date(Date.parse(day + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10); }
/** Whole days from one day to another; negative when the second one is earlier */
export function daysBetween(from, to) { return Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / DAY); }
/** 0 — Sunday */
export function weekdayOf(day) { return new Date(day + 'T00:00:00Z').getUTCDay(); }

// ---------- the deadline ----------

/** A to-do with a day is urgent; `dueTime` is empty when it lasts till the end of the working day */
export function isUrgent(todo) { return DAY_RE.test(String(todo.due)); }
export function openUrgent(todos) { return todos.filter(function (t) { return isUrgent(t) && !t.done && !t.deleted; }); }
/** The moment of the deadline; without an hour it is the end of the working day of whoever looks */
export function dueAt(todo, dayEnd) { return israelTime(todo.due, clockTime(todo.dueTime, clockTime(dayEnd, DEFAULT_DAY_END))); }
export function isLate(todo, now, dayEnd) { return dueAt(todo, dayEnd) <= now; }
/** Why a new deadline is refused: 'past' — it has passed, 'dayEnd' — today without an hour, and the working day is over; null — it is good */
export function dueProblem(due, dueTime, now, dayEnd) {
  if (!isLate({ due: due, dueTime: dueTime }, now, dayEnd)) return null;
  return !dueTime && due === israelNow(now).day ? 'dayEnd' : 'past';
}

// ---------- what the screen shows ----------

const GREEN = 125;       // the hue with much time left
const GREEN_FROM = 96;   // hours left
const RED_FROM = 12;
/** The color of the circle: green from 96 hours left, red from 12 hours and later, straight between them */
export function dueColor(todo, now, dayEnd) {
  const left = (dueAt(todo, dayEnd) - now) / HOUR;
  const share = Math.max(0, Math.min(1, (left - RED_FROM) / (GREEN_FROM - RED_FROM)));
  return 'hsl(' + Math.round(share * GREEN) + ' 78% 46%)';
}

/** A sorted copy: by the deadline, then by the time the to-do was added */
export function byDeadline(todos, dayEnd) {
  const added = function (t) { return t.addedAt || t.createdAt || 0; };
  return todos.slice().sort(function (a, b) { return dueAt(a, dayEnd) - dueAt(b, dayEnd) || added(a) - added(b); });
}

const WORDS = {
  ru: {
    near: ['сегодня', 'завтра', 'послезавтра'], by: ' до ', today: 'просрочено сегодня',
    late: function (n) {
      const last = n % 10; const tens = n % 100;
      const word = last === 1 && tens !== 11 ? 'день' : last >= 2 && last <= 4 && (tens < 12 || tens > 14) ? 'дня' : 'дней';
      return 'просрочено на ' + n + ' ' + word;
    },
    week: ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'],
    months: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
    date: function (week, day, month) { return week + ', ' + day + ' ' + month; },
  },
  en: {
    near: ['today', 'tomorrow', 'the day after tomorrow'], by: ' by ', today: 'overdue today',
    late: function (n) { return 'overdue by ' + n + (n === 1 ? ' day' : ' days'); },
    week: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    date: function (week, day, month) { return week + ', ' + month + ' ' + day; },
  },
  he: {
    near: ['היום', 'מחר', 'מחרתיים'], by: ' עד ', today: 'עבר המועד היום',
    late: function (n) { return 'באיחור של ' + (n === 1 ? 'יום' : n === 2 ? 'יומיים' : n + ' ימים'); },
    week: ['יום א׳', 'יום ב׳', 'יום ג׳', 'יום ד׳', 'יום ה׳', 'יום ו׳', 'שבת'],
    months: ['בינואר', 'בפברואר', 'במרץ', 'באפריל', 'במאי', 'ביוני', 'ביולי', 'באוגוסט', 'בספטמבר', 'באוקטובר', 'בנובמבר', 'בדצמבר'],
    date: function (week, day, month) { return week + ', ' + day + ' ' + month; },
  },
};
/** The deadline in words, ready in the language: «завтра до 12:00», «вс, 3 января, до 12:00», «просрочено на 2 дня» */
export function dueText(todo, now, dayEnd, lang) {
  const w = WORDS[lang] || WORDS.ru;
  const days = daysBetween(israelNow(now).day, todo.due);
  if (isLate(todo, now, dayEnd)) return days < 0 ? w.late(-days) : w.today;
  const by = TIME_RE.test(String(todo.dueTime)) ? w.by + todo.dueTime : '';
  if (days < w.near.length) return w.near[days] + by;
  const date = w.date(w.week[weekdayOf(todo.due)], Number(todo.due.slice(8)), w.months[Number(todo.due.slice(5, 7)) - 1]);
  return date + (by ? ',' + by : '');
}

// ---------- the reminder, the icon, the morning ----------

/** The days on which a reminder comes: the last working day (Sunday to Thursday) before the deadline, and its own day */
export function remindDays(due) {
  const week = weekdayOf(due);
  return [addDays(due, week === 0 ? -3 : week === 6 ? -2 : -1), due];
}
/** The number on the app's icon: open urgent to-dos of today and earlier days */
export function dueCount(todos, now) {
  const today = israelNow(now).day;
  return openUrgent(todos).filter(function (t) { return t.due <= today; }).length;
}
const MORNING = '04:00';
/** The day the morning window counts by: it begins at 4:00, so an opening at night belongs to the day before */
export function morningDay(now) {
  const n = israelNow(now);
  return n.time < MORNING ? addDays(n.day, -1) : n.day;
}
