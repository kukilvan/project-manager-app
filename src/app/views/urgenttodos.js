// Urgent to-dos on the screen: the block of «Дела и заметки», the form with the deadline, «🔔 Напомнить», the window «Срочные дела» of all projects and «Время напоминаний» (spec 12 § 2.3–2.5, § 3).
// The list over the projects, the two hours and this phone's reminders come from src/app/urgent.js, the rules and the words from src/domain/urgent.js; writes go through repo.save into the to-do's own project.
import { h, formModal, openModal, confirmDialog, messageDialog } from '../ui.js';
import { getRepo, currentProject, subscribe } from '../store.js';
import { urgentTodos, dayEnd, remindAt, reminders, onTick } from '../urgent.js';
import { lang, tr } from '../../i18n/index.js';
import { addDays, asksReminder, remindDaysText, remindersAhead, dueColor, dueProblem, dueText, israelNow, isLate, isUrgent } from '../../domain/index.js';

const write = (todo, data) => getRepo().save(todo.projectId, [{ coll: 'todos', id: todo.id, data }]);
const me = () => getRepo().user.uid;
const DONE = () => ({ done: true, doneAt: Date.now() });

// tick — with the box at the end; project — with the name of the project
function row(t, { tick = false, project = false } = {}) {
  const now = Date.now(); const end = dayEnd();
  return h('div', { class: 'todo-row' },
    h('span', { class: 'due-dot', style: { background: dueColor(t, now, end) } }),
    h('div', { class: 'todo-text', onclick: () => urgentForm(t) }, h('bdi', { 'data-notr': '' }, t.text),
      h('div', { class: isLate(t, now, end) ? 'due late' : 'due', 'data-notr': '' }, dueText(t, now, end, lang()), asksReminder(t, me()) ? ' · 🔔' : null, project ? [' · ', h('bdi', {}, t.projectName)] : null)),
    tick ? h('input', { type: 'checkbox', class: 'todo-cb', onchange: () => write(t, DONE()), 'aria-label': 'Выполнено' }) : null);
}
const card = (rows) => h('div', { class: 'card', style: { padding: 0 } }, rows);

/** The block of the tab: the open project's urgent to-dos, how many the other projects have, the hours */
export function urgentBlock() {
  const pid = currentProject().id;
  const all = urgentTodos(); const mine = all.filter((t) => t.projectId === pid); const others = all.length - mine.length;
  return h('div', { class: 'urgent' },
    h('div', { class: 'urgent-head' }, h('b', { class: 'grow' }, '⏰ Срочные дела'), h('button', { type: 'button', onclick: () => urgentForm(null) }, '➕ Добавить')),
    mine.length ? card(mine.map((t) => row(t, { tick: true }))) : h('div', { class: 'mut', style: { margin: '0 2px 10px' } }, 'Срочных дел нет.'),
    h('div', { class: 'urgent-more' },
      others ? h('button', { type: 'button', class: 'sec', onclick: () => urgentWindow() }, `В других проектах: ${others} — показать`) : null,
      h('button', { type: 'button', class: 'sec', onclick: hoursForm }, reminders() ? `🔔 Время напоминаний: ${remindAt()}` : `Конец рабочего дня: ${dayEnd()}`)));
}

/** «Срочные дела» of every project: the morning window and «В других проектах: N — показать»; live while open */
export function urgentWindow() {
  const body = h('div', {});
  let close = () => {};
  const paint = () => {
    const all = urgentTodos();
    body.replaceChildren(
      all.length ? card(all.map((t) => row(t, { project: true }))) : h('div', { class: 'mut' }, 'Срочных дел нет.'),
      h('div', { class: 'btns' }, h('button', { type: 'button', onclick: () => close() }, 'Понятно')));
  };
  const offs = [subscribe(paint), onTick(paint)];
  close = openModal('Срочные дела', body, { onClose: () => offs.forEach((off) => off()) });
  paint();
}

// «До какого дня»: three buttons and the date
function dayField({ value, changed }) {
  const today = israelNow(Date.now()).day;
  const input = h('input', { type: 'date', value, max: '2099-12-31', 'aria-label': 'До какого дня' });
  const near = ['Сегодня', 'Завтра', 'Послезавтра'].map((name, i) => {
    const day = addDays(today, i);
    return [day, h('button', { type: 'button', class: 'sec', onclick: () => { input.value = day; changed(); } }, name)];
  });
  return {
    el: h('div', {}, h('div', { class: 'daychips' }, near.map(([, b]) => b)), input),
    get: () => input.value || undefined,
    update: () => near.forEach(([day, b]) => { b.classList.toggle('on', day === input.value); b.setAttribute('aria-pressed', String(day === input.value)); }),
  };
}

// Asks the phone to show notifications, inside the tap. True — it does or will as soon as the server is reached; false — it does not, and a window has said why
async function allowNotifications() {
  const state = await reminders().enable();
  if (state === 'denied') messageDialog('Уведомления выключены', 'Откройте настройки телефона → «Уведомления» → значок этого приложения → включите «Допуск уведомлений». Без уведомлений о срочных делах напомнит утреннее окно.');
  else if (state === 'none') messageDialog('Уведомления выключены', 'Уведомления работают в приложении со значка на экране «Домой».');
  return state === 'on' || state === 'waiting';
}
const WAITING = 'Уведомления на этом телефоне включатся, когда появится связь с сервером';

// «🔔 Напомнить»: the switch names the days on which the reminder will come (D8); under it — when this phone itself shows no notifications
function remindField({ value, changed, values }) {
  let on = !!value; let shown = '';
  const button = h('button', { type: 'button', class: 'sec remind', onclick: async () => {
    if (on || reminders().state() === 'on') { on = !on; changed(); return; }
    button.disabled = true;
    try { on = await allowNotifications(); } finally { button.disabled = false; shown = ''; changed(); }
  } });
  const phone = h('div', { class: 'remind-phone' });
  const words = ({ due, dueTime }) => {
    if (!on) return tr('🔕 Не напоминать');
    if (!due) return tr('🔔 Напомнить');
    const days = remindersAhead(due, dueTime, remindAt(), dayEnd(), Date.now());
    // the days come ready in the language, so only the sentence around them is translated
    return days.length ? tr('🔔 Напомнить: {} в {}').replace('{}', remindDaysText(days, lang())).replace('{}', remindAt()) : tr(`🔔 Напоминание уже не успеет прийти: оно приходит в ${remindAt()}`);
  };
  return {
    el: h('div', {}, button, phone),
    get: () => on,
    update: (v = values()) => {
      const state = reminders().state(); const text = words(v); const now = `${on}|${state}|${text}`;
      if (now === shown) return;
      shown = now;
      button.replaceChildren(h('span', { 'data-notr': '' }, text));
      button.classList.toggle('on', on); button.setAttribute('aria-pressed', String(on));
      phone.replaceChildren(...(!on || state === 'on' ? [] : state === 'waiting' ? [WAITING] : [h('span', {}, 'На этом телефоне уведомления не включены'),
        h('button', { type: 'button', class: 'sec', onclick: async () => { await allowNotifications(); changed(); } }, 'Включить')]));
    },
  };
}

/** The form of an urgent to-do: null — a new one of the open project; an ordinary to-do { id, projectId, text } becomes urgent and stays the same record */
export function urgentForm(todo) {
  const was = todo && isUrgent(todo) ? todo : null;
  const tomorrow = addDays(israelNow(Date.now()).day, 1);
  const pid = todo ? todo.projectId : currentProject().id;
  const extra = [];
  if (was && !was.done) extra.push({ label: '✔ Выполнено', onClick: (v) => { write(was, { ...(v.text && v.text !== was.text ? { text: v.text } : {}), ...DONE() }); } });
  if (was) extra.push({ label: 'Удалить', kind: 'danger', onClick: async () => {
    if (!(await confirmDialog('Удалить дело?', { yes: 'Удалить', danger: true }))) return false;
    getRepo().remove(pid, 'todos', was.id); return true;
  } });
  formModal({
    title: todo ? 'Срочное дело' : 'Новое срочное дело',
    fields: [
      { key: 'text', label: 'Что сделать', type: 'textarea' },
      { key: 'due', label: 'До какого дня', type: 'custom', build: dayField },
      { key: 'dueTime', label: `До какого часа (пусто — до конца рабочего дня, ${dayEnd()})`, type: 'time' },
      ...(reminders() ? [{ key: 'remind', type: 'custom', build: remindField }] : []),
    ],
    values: { text: todo?.text, due: was?.due || tomorrow, dueTime: was?.dueTime, remind: !!was && asksReminder(was, me()) },
    extra,
    onSubmit: (v, { fail }) => {
      if (!v.text) return fail('Напишите, что сделать');
      if (!v.due) return fail('Выберите день');
      const dueTime = v.dueTime || null;
      const moved = v.due !== was?.due || dueTime !== (was?.dueTime || null);
      const problem = moved ? dueProblem(v.due, dueTime, Date.now(), dayEnd()) : null;
      if (problem) return fail(problem === 'dayEnd' ? `Рабочий день сегодня уже закончился (${dayEnd()}). Укажите час или другой день` : 'Этот срок уже прошёл. Выберите другой день или час');
      // only what was changed here: another phone may have moved the deadline while the form was open
      const data = { ...(v.text !== todo?.text ? { text: v.text } : {}), ...(moved ? { due: v.due, dueTime } : {}), ...(reminders() && v.remind !== (!!was && asksReminder(was, me())) ? { remind: { [me()]: v.remind } } : {}) };
      if (!todo) getRepo().save(pid, [{ coll: 'todos', data: { ...data, done: false, addedAt: Date.now() } }]);
      else if (Object.keys(data).length) write(todo, data);
      return true;
    },
  });
}

// «Уведомления на этом телефоне»: on — with the test, off — with «Включить»
function phoneField() {
  const el = h('div', { class: 'phone-push' }); let shown = ''; let busy = false; let result = '';
  const act = (fn) => async () => { busy = true; result = ''; paint(); try { await fn(); } finally { busy = false; paint(); } };
  const test = act(async () => {
    const r = await reminders().test();
    result = !r ? 'Не отправлено: нет связи с сервером' : r.status >= 200 && r.status < 300 ? 'Отправлено — уведомление придёт через несколько секунд'
      : r.status ? `Не отправлено: сервер уведомлений ответил ${r.status}` : 'Не отправлено: сервер уведомлений не отвечает';
  });
  function paint() {
    const state = reminders().state(); const now = `${state}|${busy}|${result}`;
    if (now === shown) return;
    shown = now;
    el.replaceChildren(...[
      h('div', {}, state === 'on' ? 'Уведомления на этом телефоне: включены' : state === 'waiting' ? WAITING : 'Уведомления на этом телефоне: не включены'),
      state === 'on' ? h('button', { type: 'button', class: 'sec', disabled: busy, onclick: test }, 'Проверить уведомление')
        : h('button', { type: 'button', class: 'sec', disabled: busy, onclick: act(allowNotifications) }, 'Включить'),
      result ? h('div', { class: 'mut', role: 'status' }, result) : null].filter(Boolean));
  }
  return { el, get: () => undefined, update: paint };
}

// «Время напоминаний»; without reminders (the Firebase and on-device copies) only the end of the working day
function hoursForm() {
  const end = { key: 'dayEnd', label: 'До этого часа нужно сделать срочное дело, у которого указан только день', type: 'time' };
  const was = { dayEnd: dayEnd(), remindAt: remindAt() };
  formModal({
    title: reminders() ? 'Время напоминаний' : 'Конец рабочего дня',
    fields: reminders() ? [
      { key: 'remindAt', label: 'Присылать в', type: 'time', hint: 'Одно на все срочные дела с 🔔. Уведомление приходит, даже если приложение закрыто.' },
      { key: 'phone', type: 'custom', build: phoneField },
      { ...end, label: 'Конец рабочего дня', hint: end.label }] : [end],
    values: was,
    onSubmit: (v) => {
      const patch = Object.fromEntries(['remindAt', 'dayEnd'].filter((k) => v[k] && v[k] !== was[k]).map((k) => [k, v[k]]));
      if (Object.keys(patch).length) getRepo().saveUserPrefs(patch);
    },
  });
}
