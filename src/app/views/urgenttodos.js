// Urgent to-dos on the screen: the block on top of «Дела и заметки», the form with the deadline, the window «Срочные дела» of all projects and «Конец рабочего дня» (spec 12 § 2.3–2.5, § 3.5).
// The list over the projects and the end of the working day come from src/app/urgent.js, the rules and the words from src/domain/urgent.js; writes go through repo.save into the to-do's own project.
import { h, formModal, openModal, confirmDialog } from '../ui.js';
import { getRepo, currentProject, subscribe } from '../store.js';
import { urgentTodos, dayEnd, onTick } from '../urgent.js';
import { lang } from '../../i18n/index.js';
import { addDays, dueColor, dueProblem, dueText, israelNow, isLate, isUrgent } from '../../domain/index.js';

const write = (todo, data) => getRepo().save(todo.projectId, [{ coll: 'todos', id: todo.id, data }]);
const DONE = () => ({ done: true, doneAt: Date.now() });

// tick — with the box at the end; project — with the name of the project
function row(t, { tick = false, project = false } = {}) {
  const now = Date.now(); const end = dayEnd();
  return h('div', { class: 'todo-row' },
    h('span', { class: 'due-dot', style: { background: dueColor(t, now, end) } }),
    h('div', { class: 'todo-text', onclick: () => urgentForm(t) }, h('bdi', { 'data-notr': '' }, t.text),
      h('div', { class: isLate(t, now, end) ? 'due late' : 'due', 'data-notr': '' }, dueText(t, now, end, lang()), project ? [' · ', h('bdi', {}, t.projectName)] : null)),
    tick ? h('input', { type: 'checkbox', class: 'todo-cb', onchange: () => write(t, DONE()), 'aria-label': 'Выполнено' }) : null);
}
const card = (rows) => h('div', { class: 'card', style: { padding: 0 } }, rows);

/** The block of the tab: the open project's urgent to-dos, how many the other projects have, the end of the working day */
export function urgentBlock() {
  const pid = currentProject().id;
  const all = urgentTodos(); const mine = all.filter((t) => t.projectId === pid); const others = all.length - mine.length;
  return h('div', { class: 'urgent' },
    h('div', { class: 'urgent-head' }, h('b', { class: 'grow' }, '⏰ Срочные дела'), h('button', { type: 'button', onclick: () => urgentForm(null) }, '➕ Добавить')),
    mine.length ? card(mine.map((t) => row(t, { tick: true }))) : h('div', { class: 'mut', style: { margin: '0 2px 10px' } }, 'Срочных дел нет.'),
    h('div', { class: 'urgent-more' },
      others ? h('button', { type: 'button', class: 'sec', onclick: () => urgentWindow() }, `В других проектах: ${others} — показать`) : null,
      h('button', { type: 'button', class: 'sec', onclick: dayEndForm }, `Конец рабочего дня: ${dayEnd()}`)));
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
    ],
    values: { text: todo?.text, due: was?.due || tomorrow, dueTime: was?.dueTime },
    extra,
    onSubmit: (v, { fail }) => {
      if (!v.text) return fail('Напишите, что сделать');
      if (!v.due) return fail('Выберите день');
      const dueTime = v.dueTime || null;
      const moved = v.due !== was?.due || dueTime !== (was?.dueTime || null);
      const problem = moved ? dueProblem(v.due, dueTime, Date.now(), dayEnd()) : null;
      if (problem) return fail(problem === 'dayEnd' ? `Рабочий день сегодня уже закончился (${dayEnd()}). Укажите час или другой день` : 'Этот срок уже прошёл. Выберите другой день или час');
      // only what was changed here: another phone may have moved the deadline while the form was open
      const data = { ...(v.text !== todo?.text ? { text: v.text } : {}), ...(moved ? { due: v.due, dueTime } : {}) };
      if (!todo) getRepo().save(pid, [{ coll: 'todos', data: { ...data, done: false, addedAt: Date.now() } }]);
      else if (Object.keys(data).length) write(todo, data);
      return true;
    },
  });
}

function dayEndForm() {
  formModal({
    title: 'Конец рабочего дня',
    fields: [{ key: 'dayEnd', label: 'До этого часа нужно сделать срочное дело, у которого указан только день', type: 'time' }],
    values: { dayEnd: dayEnd() },
    onSubmit: (v) => { if (v.dayEnd && v.dayEnd !== dayEnd()) getRepo().saveUserPrefs({ dayEnd: v.dayEnd }); },
  });
}
