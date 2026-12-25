// «Дела» tab: the urgent to-dos, the project's to-do checklist and reference notes with a full-screen note editor.
// Reads todos and notes from store.js and writes through repo.save; the urgent block and its form are views/urgenttodos.js; keeps the collapsed-notes state in the `pm.notesCollapsed` and `pm.todosDoneOpen` localStorage keys.
import { h, formModal, confirmDialog, toast } from '../ui.js';
import { state, getRepo, currentProject, ready } from '../store.js';
import { newId } from '../repo.js';
import { isUrgent } from '../../domain/index.js';
import { urgentBlock, urgentForm } from './urgenttodos.js';

const todoOrder = (t) => (t.done ? 1 : 0) * 1e15 + (t.done ? (t.doneAt || 0) : (t.addedAt || t.createdAt || 0));

function todoForm(todo) {
  const repo = getRepo(); const pid = currentProject().id;
  if (todo && isUrgent(todo)) { urgentForm({ ...todo, projectId: pid }); return; }
  formModal({
    title: todo ? 'Дело' : 'Новое дело', fields: [{ key: 'text', label: 'Задача', type: 'textarea', required: true }],
    values: { text: todo?.text },
    extra: todo ? [...(todo.done ? [] : [{ label: '⏰ Сделать срочным', onClick: (v) => { urgentForm({ id: todo.id, projectId: pid, text: v.text || todo.text }); } }]), { label: 'Удалить', kind: 'danger', onClick: async () => {
      if (!(await confirmDialog('Удалить дело?', { yes: 'Удалить', danger: true }))) return false;
      repo.remove(pid, 'todos', todo.id); return true;
    } }] : [],
    onSubmit: (v) => { repo.save(pid, [{ coll: 'todos', id: todo?.id, data: todo ? { text: v.text } : { text: v.text, done: false, addedAt: Date.now() } }]); },
  });
}

// ---------- notes ----------
// the collapsed state of notes is remembered on this device
const COLL_KEY = 'pm.notesCollapsed';
const loadCollapsed = () => { try { return new Set(JSON.parse(localStorage.getItem(COLL_KEY) || '[]')); } catch { return new Set(); } };
const saveCollapsed = (set) => { try { localStorage.setItem(COLL_KEY, JSON.stringify([...set])); } catch { /* no access */ } };
const DONE_KEY = 'pm.todosDoneOpen';
let quickDraft = '';
let doneOpen = false; try { doneOpen = localStorage.getItem(DONE_KEY) === '1'; } catch { /* ok */ }

// A note on the full screen. The header row (back, title, delete) stays visible while you type; while the title or the text has the focus, «✓» stands
// in place of «🗑» and closes the keyboard.
// It saves itself (a couple of seconds after typing and on exit); there is no «Сохранить» button.
function noteEditor(note) {
  const repo = getRepo(); const pid = currentProject().id;
  const id = note?.id || newId();
  let saved = { title: note?.title || '', text: note?.text || '' };
  let removed = false; let timer = null;
  const title = h('input', { type: 'text', value: saved.title, placeholder: 'Заголовок', style: { flex: 1, minWidth: 0, fontWeight: 700 }, enterkeyhint: 'next' });
  const text = h('textarea', { placeholder: 'Текст заметки', style: { flex: 1, minHeight: 0, width: '100%', resize: 'none', boxSizing: 'border-box', fontSize: '16px', lineHeight: 1.45 } });
  text.value = saved.text;
  const firstLine = (t) => String(t || '').split('\n').map((x) => x.trim()).find(Boolean)?.slice(0, 40) || '';
  function save() {
    clearTimeout(timer); if (removed) return;
    const t = text.value; const ttl = title.value.trim() || saved.title || firstLine(t);
    if (!ttl && !t.trim()) return;
    if (ttl === saved.title && t === saved.text) return;
    repo.save(pid, [{ coll: 'notes', id, data: { title: ttl, text: t } }]);
    saved = { title: ttl, text: t };
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(save, 2000); };
  title.addEventListener('input', later); text.addEventListener('input', later);
  title.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); text.focus(); } });
  const root = document.getElementById('modal-root') || document.body;
  const ed = h('div', { class: 'noteed' });
  const close = () => { save(); ed.remove(); if (!root.children.length) document.body.classList.remove('noscroll'); };
  const head = h('div', { class: 'noteed-head' },
    h('button', { class: 'sec', type: 'button', onclick: close, 'aria-label': 'Назад' }, '←'), title,
    note ? h('button', { class: 'sec noteed-del', type: 'button', 'aria-label': 'Удалить', onclick: async () => {
      if (!(await confirmDialog('Удалить заметку?', { yes: 'Удалить', danger: true }))) return;
      removed = true; clearTimeout(timer); repo.remove(pid, 'notes', note.id); ed.remove(); if (!root.children.length) document.body.classList.remove('noscroll');
    } }, '🗑') : null);
  // mousedown is cancelled so the field keeps the focus until the click: else «🗑» would come back under the same tap
  head.appendChild(h('button', { class: 'noteed-ok', type: 'button', 'aria-label': 'Готово', onmousedown: (e) => e.preventDefault(), onclick: () => { title.blur(); text.blur(); save(); } }, '✓'));
  [title, text].forEach((field) => {
    field.addEventListener('focus', () => ed.classList.add('editing'));
    field.addEventListener('blur', () => { ed.classList.remove('editing'); save(); });
  });
  ed.append(head, text);
  root.appendChild(ed); document.body.classList.add('noscroll');
  if (!note) title.focus();
}

// The tab on the screen: { el, pid, quick, paint }
let mounted = null;
/** Repaints the lists around the field «Новое дело…» while it has the focus, so the focus and the keyboard stay; false — nothing is typed there, the whole screen can be drawn anew */
export function repaintTodos() {
  if (!mounted?.el.isConnected || document.activeElement !== mounted.quick || mounted.pid !== currentProject()?.id || !ready()) return false;
  mounted.paint(); return true;
}

export function todosView() {
  const repo = getRepo(); const pid = currentProject().id;
  // quick add of a to-do: type and press Enter or «＋»; the unfinished text is kept when the tab is left
  const quick = h('input', { type: 'text', placeholder: 'Новое дело…', enterkeyhint: 'done', value: quickDraft, style: { flex: 1, minWidth: 0 } });
  quick.addEventListener('input', () => { quickDraft = quick.value; });
  const addQuick = () => {
    const v = quick.value.trim(); if (!v) return;
    quickDraft = ''; quick.value = '';
    quick.focus();   // inside the tap, so the keyboard stays for the next one
    repo.save(pid, [{ coll: 'todos', data: { text: v, done: false, addedAt: Date.now() } }]);
  };
  quick.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addQuick(); } });
  const top = h('div', {}); const lists = h('div', {});
  const paint = () => { top.replaceChildren(urgentBlock()); lists.replaceChildren(...listsOf(repo, pid)); };
  paint();
  const el = h('div', {}, top,
    h('div', { class: 'quick-add' }, quick, h('button', { type: 'button', onclick: addQuick, 'aria-label': 'Добавить дело' }, '＋'), h('button', { class: 'sec', type: 'button', onclick: () => noteEditor(null) }, '📌 Заметка')),
    lists);
  mounted = { el, pid, quick, paint };
  return el;
}

// Under the quick field: the ordinary to-dos, «Выполнено» (the urgent ones too) and the notes
function listsOf(repo, pid) {
  const todos = [...state.ctx.todos.values()].sort((a, b) => todoOrder(a) - todoOrder(b));
  const notes = [...state.ctx.notes.values()].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const toggle = (t) => repo.save(pid, [{ coll: 'todos', id: t.id, data: { done: !t.done, doneAt: t.done ? null : Date.now() } }]);
  const ordinary = todos.filter((t) => !isUrgent(t));
  const active = ordinary.filter((t) => !t.done); const done = todos.filter((t) => t.done);
  const row = (t) => h('div', { class: 'todo-row' },
    h('input', { type: 'checkbox', class: 'todo-cb', checked: !!t.done, onchange: () => toggle(t), 'aria-label': 'Выполнено' }),
    h('div', { class: 'todo-text', style: { opacity: t.done ? 0.55 : 1, textDecoration: t.done ? 'line-through' : 'none' }, onclick: () => todoForm(t) }, t.text));
  const doneBox = h('div', {});
  const fillDone = () => {
    doneBox.replaceChildren(h('div', { class: 'group', style: { padding: '14px 4px 6px', cursor: 'pointer', userSelect: 'none' }, onclick: () => { doneOpen = !doneOpen; try { localStorage.setItem(DONE_KEY, doneOpen ? '1' : '0'); } catch { /* ok */ } fillDone(); } }, `${doneOpen ? '▾' : '▸'} Выполнено (${done.length})`),
      doneOpen ? h('div', { class: 'card', style: { padding: 0 } }, done.map(row)) : '');
  };
  if (done.length) fillDone();
  // notes: collapse (only the title is visible) or expand; tapping the title or text opens the note full screen
  const collapsed = loadCollapsed();
  const notesBox = h('div', {});
  const fillNotes = () => {
    if (!notes.length) { notesBox.replaceChildren(); return; }
    const allCol = notes.every((n) => collapsed.has(n.id));
    notesBox.replaceChildren(
      h('div', { class: 'group', style: { padding: '14px 4px 6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, h('span', {}, `Заметки (${notes.length})`),
        h('button', { class: 'sec', style: { padding: '2px 10px', fontSize: '13px' }, onclick: () => { if (allCol) collapsed.clear(); else notes.forEach((n) => collapsed.add(n.id)); saveCollapsed(collapsed); fillNotes(); } }, allCol ? 'Развернуть все' : 'Свернуть все')),
      h('div', { class: 'card', style: { padding: 0 } }, notes.map((n) => {
        const col = collapsed.has(n.id) || !n.text;
        return h('div', { class: 'note-row' },
          h('button', { class: 'note-chev', type: 'button', disabled: !n.text, 'aria-label': col ? 'Развернуть' : 'Свернуть', onclick: () => { collapsed.has(n.id) ? collapsed.delete(n.id) : collapsed.add(n.id); saveCollapsed(collapsed); fillNotes(); } }, n.text ? (col ? '▸' : '▾') : '·'),
          h('div', { class: 'name', onclick: () => noteEditor(n) }, n.title, !col && n.text ? h('div', { class: 'sub', style: { whiteSpace: 'pre-wrap' } }, n.text) : null));
      })));
  };
  fillNotes();
  return [
    h('div', { class: 'mut', style: { margin: '10px 2px' } }, ordinary.length ? `Не выполнено: ${active.length} из ${ordinary.length}` : 'Дел пока нет. Напишите дело выше и нажмите Enter.'),
    active.length ? h('div', { class: 'card', style: { padding: 0 } }, active.map(row)) : null,
    done.length ? doneBox : null,
    notesBox].filter(Boolean);
}
