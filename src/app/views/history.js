// Change history screen «Откат записей»: who changed what and when, with undo of one record and undo of all a member's edits in a period, and the search by point or word.
// The switch «Изменения» / «Удалённое»: the second view is src/app/views/deletedview.js, the text of the field stays when the view is switched.
// Without a search it reads a period through repo.loadHistory; with one it shows the whole time through src/app/historyfind.js (spec 11 § 7). Every row of an update says what changed (changedFields).
// Writes undo through repo.revertTo; re-syncs journal rows after an entry is undone (syncJournal in doh.js)
// and, when the undo removes an entry or returns a check to «Не работает», releases its ports and reopens the cable faults it had closed (releaseChecks).
// The undo of a deletion goes through the return of «Удалённое» (returnRecord), with the same questions.
import { lang as uiLang, tr } from '../../i18n/index.js';
import { h, confirmDialog, toast } from '../ui.js';
import { state, getRepo, currentProject } from '../store.js';
import { dateText, entryLine, problemLabel, workOf, isPlacePhoto, placeTitle } from '../../domain/index.js';
import { changedFields, HISTORY_MAX, MAX_POINTS } from '../../domain/historysearch.js';
import { entriesUndone } from '../../domain/checkrecord.js';
import { findInHistory, newKept, dropKept } from '../historyfind.js';
import { searchField, missedLine } from './searchfield.js';
import { deletedPane, returnRecord, returnToast } from './deletedview.js';
import { todayIso, syncJournal, releaseChecks } from './doh.js';

const COLL_NAMES = {
  points: 'Точка', days: 'День', entries: 'Запись дня', journal: 'Журнал', catalog: 'Каталог', types: 'Тип точек', cables: 'Кабель',
  configs: 'Конфигурация', units: 'Единица', culprits: 'Виновник', delayReasons: 'Причина задержки', cabinetSettings: 'Настройка шкафа',
  todos: 'Дело', notes: 'Заметка', contacts: 'Контакт', devices: 'Устройство', pulls: 'Протяжка', problemMarks: 'Проблема на точке', cableFaults: 'Ошибка кабеля', photos: 'Фото',
};
const ACTIONS = { create: 'создал', update: 'изменил', delete: 'удалил', restore: 'вернул', rollback: 'откатил', import: 'импортировал' };

let filter = { uid: '', from: null, to: null };
const PAGE = 300;      // rows on the screen, and how many «Показать ещё 300» adds
let screen = null;     // the open screen { pid, root, refresh }: a data change draws the app again, the typed text, its answer and the rows opened stay

// a deleted point keeps its name in the texts of its records
const pointName = (id) => state.ctx.points.get(id)?.label ?? state.data.points.find((p) => p.id === id)?.label ?? id ?? '';
export function describe(coll, data) {
  if (!data) return '—';
  const ctx = state.ctx;
  try {
    switch (coll) {
      case 'points': return data.label;
      case 'days': return dateText(data.date);
      case 'entries': return entryLine(data, ctx, uiLang()) || data.workType;
      case 'journal': return `${pointName(data.pointId)} · ${workOf(ctx, data.editWorkId)?.name ?? (data.entryId ? 'отметка из дня' : '')}`;
      case 'todos': return data.text;
      case 'notes': return data.title;
      case 'contacts': return data.name;
      case 'cabinetSettings': return `шкаф ${data.cabinet} · ${data.typeId}`;
      case 'problemMarks': return `${pointName(data.pointId)} · ${problemLabel(data, ctx, uiLang() === 'he' ? 'he' : 'ru')}`;
      case 'photos': { if (isPlacePhoto(data)) return `${tr('Место на плане')} · ${placeTitle(data, currentProject()?.drawings)}`;
        const m = data.markId && state.data.problemMarks.find((x) => x.id === data.markId); return `${pointName(data.pointId)} · ${m ? problemLabel(m, ctx, uiLang() === 'he' ? 'he' : 'ru') : tr('Фото точки')}`; }
      case 'cableFaults': return [data.name || pointName(data.pointId), data.note].filter(Boolean).join(' · ');
      default: return data.name || data.id;
    }
  } catch { return data.id || ''; }
}

const startOfDay = (iso) => new Date(`${iso}T00:00:00`).getTime();
const endOfDay = (iso) => new Date(`${iso}T23:59:59.999`).getTime();

// → { rows, truncated } of the period; truncated — it is longer than what was loaded
async function load() {
  const raw = await getRepo().loadHistory(currentProject().id, startOfDay(filter.from), HISTORY_MAX);
  return { rows: raw.filter((r) => r.at <= endOfDay(filter.to) && r.coll !== 'history'), truncated: raw.length >= HISTORY_MAX };
}

// The name of a value kept as an id; null — a deleted or unknown one, then the row names only the field. A type's and a cable's id is its name
const nameOf = (list, id) => (list === 'types' || list === 'cables' ? String(id) : state.ctx[list]?.get(id)?.name ?? null);
// What an update changed: [{ name, from, to }] in the interface language, and «и ещё N» as a number
function changesOf(r) {
  if (r.action !== 'update' && r.action !== 'rollback') return { fields: [], more: 0 };
  const { fields, more } = changedFields(r.coll, r.before, r.after, nameOf);
  return { fields: fields.map((f) => ({ ...f, name: tr(f.name), ...(f.from === null ? {} : { from: tr(f.from) || '—', to: tr(f.to) || '—' }) })), more };
}
const headOf = (r) => `${tr(ACTIONS[r.action] || r.action)}: ${tr(COLL_NAMES[r.coll] || r.coll)} — ${describe(r.coll, r.after || r.before)}`;
// «от → до» reads left to right in Hebrew too: there the arrow would point from the new value to the old one
const changesEl = ({ fields, more }) => fields.flatMap((f) => [` · ${f.name}`, ...(f.from === null ? [] : [': ', h('bdi', { dir: 'ltr', 'data-notr': '' }, `${f.from} → ${f.to}`)])]).concat(more ? ` · ${tr(`и ещё ${more}`)}` : []);

// For undoing a member's edits in a period: for each record, take its state before the member's FIRST change in the period.
function planUserRollback(rows, uid) {
  const mine = rows.filter((r) => r.by === uid).sort((a, b) => a.at - b.at);
  const plan = new Map();
  mine.forEach((r) => { const k = `${r.coll}/${r.docId}`; if (!plan.has(k)) plan.set(k, { coll: r.coll, docId: r.docId, before: r.before, at: r.at }); });
  // records that someone else changed afterwards are marked as a «конфликт»
  plan.forEach((v, k) => { v.conflict = rows.some((r) => `${r.coll}/${r.docId}` === k && r.by !== uid && r.at > v.at); });
  return [...plan.values()];
}

// after a daily report entry is undone, bring its journal rows (per point) in line with the restored list of points
function fixJournal(coll, docId, before) {
  if (coll === 'entries' && before && !before.deleted && Array.isArray(before.pointIds)) syncJournal(docId, before.pointIds);
}

// entries that the undo of these records removes, and checks that no longer say «Работает» after it
const entriesGone = (list) => entriesUndone(list, state.data.entries);

// The record a deletion is undone to, for returnPlan(): as it was before the event, with the marks of the deletion that stands now; a field that came later is emptied, as in repo.revertTo
function undoneDeletion(r, now) {
  const marks = now || r.after || {}; const own = ['id', 'projectId', 'updatedAt', 'updatedBy', 'updatedByName', 'gone'];
  return { ...Object.fromEntries(Object.keys(now || {}).filter((k) => !own.includes(k) && k !== '_pending').map((k) => [k, null])), ...r.before, ...(now?.gone ? { gone: true } : {}), id: now?.id ?? r.before.id ?? r.docId,
    deleted: true, deletedAt: marks.deletedAt ?? r.at, ...(marks.mergedInto ? { mergedInto: marks.mergedInto } : {}) };
}

// The undo of one event. The whole record goes back, so later changes of it are lost too (D11): the question says so
async function undoOne(pid, r, done) {
  const repo = getRepo(); const what = tr(COLL_NAMES[r.coll] || r.coll);
  const cur = () => repo.cacheGet(pid, r.coll, r.docId);
  const later = (Number(cur()?.updatedAt) || 0) > r.at + 1000;
  const question = later ? `Отменить это изменение (${what})? Запись вернётся к состоянию до него. Позже эту запись меняли ещё — эти изменения тоже пропадут.`
    : `Отменить это изменение (${what})? Запись вернётся к состоянию до него.`;
  const deleted = () => { const now = cur(); return r.action === 'delete' && r.before && !r.before.deleted && (!now || now.deleted) ? undoneDeletion(r, now) : null; };
  if (deleted()) {
    const plan = await returnRecord(r.coll, deleted, { intro: [question], yes: 'Откатить' }); if (!plan) return;
    returnToast(tr('Откат выполнен'), plan); setTimeout(done, 400); return;
  }
  if (!(await confirmDialog(question, { yes: 'Откатить' }))) return;
  const gone = entriesGone([r]);
  repo.revertTo(pid, r.coll, r.docId, r.before); fixJournal(r.coll, r.docId, r.before); releaseChecks(gone); toast('Откат выполнен'); setTimeout(done, 400);
}

export function historyView() {
  const p = currentProject(); const pid = p.id;
  if (!filter.from) { const d = new Date(); d.setDate(d.getDate() - 7); filter.from = d.toLocaleDateString('sv'); filter.to = todayIso(); }
  if (state.historyPreselect) { // coming from «Участники → убрать»: preselect the member and show the last month
    filter.uid = state.historyPreselect; state.historyPreselect = null; screen = null;
    const d = new Date(); d.setDate(d.getDate() - 30); filter.from = d.toLocaleDateString('sv'); filter.to = todayIso();
  }
  // drawn again while it is open (a change of the data): the same screen goes on; opened anew, it starts without a text
  if (screen?.pid === pid && screen.root.isConnected) { screen.refresh(); return screen.root; }

  const names = new Map((p.memberUids || []).map((u, i) => [u, p.memberEmails?.[i] || u]));
  Object.entries(p.removedMembers || {}).forEach(([u, e]) => { if (!names.has(u)) names.set(u, `${e} (убран)`); });
  const who = (r) => r.byName || names.get(r.by) || r.by;
  // Firestore counts every event read: there the search waits for Enter (coding standards, rule 6)
  const onEnterOnly = getRepo().backend.kind === 'firestore';
  const kept = newKept(); let turn = 0; let busy = false;   // turn — the number of the last question: the answer of an older one is dropped; busy — it has no answer yet
  let tab = 'changes'; let stale = false;   // stale — the data has changed while «Удалённое» was on the screen: «Изменения» are asked for again
  let text = ''; let limit = PAGE; let period = { rows: [], truncated: false }; let answer = null;

  const box = h('div', {}); const periodBox = h('div', {});
  const message = (t) => box.replaceChildren(h('div', { class: 'empty' }, t));
  const users = h('select', { onchange: (e) => { filter.uid = e.target.value; limit = PAGE; fill(); } },
    h('option', { value: '' }, 'Все участники'),
    [...names.entries()].map(([u, e]) => h('option', { value: u, selected: filter.uid === u }, e)));
  const from = h('input', { type: 'date', value: filter.from, onchange: (e) => { filter.from = e.target.value; limit = PAGE; reload(); } });
  const to = h('input', { type: 'date', value: filter.to, onchange: (e) => { filter.to = e.target.value; limit = PAGE; reload(); } });

  const row = (r) => {
    const d = new Date(r.at);
    const when = `${d.toLocaleDateString('ru-RU')} ${d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
    return h('div', { class: 'item' },
      h('div', { class: 'name' }, h('span', {}, headOf(r)), h('span', { class: 'hist-what' }, changesEl(changesOf(r))),
        h('div', { class: 'sub' }, `${when} · ${who(r)}`)),
      h('button', { class: 'sec', style: { flex: 'none' }, 'aria-label': 'Откатить', onclick: () => undoOne(pid, r, () => { dropKept(kept); reload(true); }) }, '↩'));
  };
  // the row as text, for the words of a search: in Russian and in the interface language
  const textOf = (r) => { const c = changesOf(r); return [ACTIONS[r.action], COLL_NAMES[r.coll], headOf(r), ...c.fields.flatMap((f) => [f.name, f.from, f.to]), who(r)].filter(Boolean).join(' '); };

  // the first `limit` rows; the button adds the next ones under them, so the page does not move
  function list(rows, rowOf, empty) {
    if (!rows.length) return [h('div', { class: 'empty' }, empty)];
    const card = h('div', { class: 'card', style: { padding: 0 } }, rows.slice(0, limit).map(rowOf));
    const more = h('button', { class: 'sec', onclick: () => { card.append(...rows.slice(limit, limit + PAGE).map(rowOf)); limit += PAGE; if (rows.length <= limit) more.parentNode.remove(); } }, `Показать ещё ${PAGE}`);
    return rows.length > limit ? [card, h('div', { class: 'btns' }, more)] : [card];
  }
  const count = (n) => h('div', { class: 'mut', style: { margin: '8px 2px' } }, `Событий: ${n}`);
  const note = (t) => h('div', { class: 'card l-warn' }, t);

  function fill() { if (text) fillFound(); else fillPeriod(); }
  function fillFound() {
    if (!answer) return;
    if (answer.empty) { message('Ничего не нашлось'); return; }
    if (answer.many) { message(`Найдено точек: ${answer.many}. Уточните поиск — история показывается, когда точек не больше ${MAX_POINTS}`); return; }
    const source = answer.from === 'phone' ? 'Нет связи с сервером: показано то, что есть на телефоне, — последние 60 дней'
      : !answer.cut ? null : answer.from === 'recent' ? `Поиск — среди последних ${HISTORY_MAX} событий` : `Показаны последние ${HISTORY_MAX} событий`;
    box.replaceChildren(...[source ? note(source) : null, ...(answer.rows.length ? [count(answer.rows.length), missedLine(answer)] : []), ...list(answer.rows, row, 'Ничего не нашлось')].filter(Boolean));
  }
  function fillPeriod() {
    const { rows, truncated } = period;
    const shown = rows.filter((r) => !filter.uid || r.by === filter.uid);
    const repo = getRepo();
    const bulk = filter.uid && truncated ? note(`Показаны не все события: загружены последние ${HISTORY_MAX}. Массовый откат отключён — выберите период покороче (до того, как событий станет ${HISTORY_MAX}).`)
      : truncated ? note(`Показаны последние ${HISTORY_MAX} событий`) : filter.uid ? h('div', { class: 'btns' }, h('button', { class: 'danger', onclick: async () => {
      const plan = planUserRollback(rows, filter.uid);
      if (!plan.length) { toast('У этого участника нет изменений за период'); return; }
      const conflicts = plan.filter((x) => x.conflict).length;
      const withConf = conflicts ? await confirmDialog(`Записей к откату: ${plan.length}. Из них ${conflicts} позже менял кто-то другой. Откатить и их тоже? («Нет» — только остальные ${plan.length - conflicts})`, { yes: 'Да, и их', no: 'Только остальные' }) : true;
      const todo = plan.filter((x) => withConf || !x.conflict);
      if (!(await confirmDialog(`Откатить ${todo.length} записей участника ${names.get(filter.uid) || ''} за период ${dateText(filter.from)} – ${dateText(filter.to)}?`, { yes: 'Откатить', danger: true }))) return;
      const gone = entriesGone(todo);
      todo.forEach((x) => { repo.revertTo(pid, x.coll, x.docId, x.before); fixJournal(x.coll, x.docId, x.before); });
      releaseChecks(gone);   // once for all of them: each save reads the ports as they were before it
      toast(`Откачено записей: ${todo.length}`); setTimeout(() => { dropKept(kept); reload(true); }, 600);
    } }, '↩ Откатить все правки участника за период')) : null;
    box.replaceChildren(...[bulk, count(shown.length), ...list(shown, row, 'За этот период изменений нет.')].filter(Boolean));
  }

  // quiet — what is on the screen stays until the answer comes
  async function reload(quiet = false) {
    const mine = ++turn; busy = true; const asked = text; const alive = () => mine === turn;
    if (!quiet) message('Загрузка…');
    try {
      if (asked) {
        const found = await findInHistory({ repo: getRepo(), pid, text: asked, points: state.data.points, textOf, kept, alive });
        if (!alive() || !found) return;
        answer = found;
      } else { const got = await load(); if (!alive()) return; period = got; }
    } catch (e) { if (alive()) { busy = false; message(`Не удалось загрузить историю: ${e.message}`); } return; }
    busy = false; fill();
  }

  const pane = deletedPane({ describe, collName: (c) => tr(COLL_NAMES[c] || c), who: (r) => who(r) || '—', paged: (rows, rowOf, empty) => list(rows, rowOf, empty) });
  pane.reset = () => { limit = PAGE; };
  function search(t) {
    if (tab === 'deleted') { if (t !== text) { text = t; limit = PAGE; answer = null; stale = true; pane.fill(text); } return; }
    if (t === text && (answer || !t)) return;
    text = t; limit = PAGE; answer = null; showPeriod(); reload();
  }
  const waits = onEnterOnly ? h('div', { class: 'mut', style: { margin: '6px 2px' } }, 'Поиск начнётся, когда вы нажмёте Enter (на телефоне — кнопку поиска на клавиатуре)') : null;
  const field = searchField({ placeholder: 'Точка или слово из записи', onSearch: (t) => { if (!t || !onEnterOnly || tab === 'deleted') search(t); }, onEnter: (t) => search(t) });
  const input = field.el.querySelector('input');
  function showPeriod() {
    periodBox.replaceChildren(...(text ? [h('div', { class: 'mut', style: { margin: '8px 2px' } }, 'С поиском показано всё время, а не выбранный период')] : [
      h('label', { class: 'field' }, h('span', {}, 'Участник'), users),
      h('div', { class: 'row' }, h('label', { class: 'field grow' }, h('span', {}, 'С'), from), h('label', { class: 'field grow' }, h('span', {}, 'По'), to))]));
  }

  const changes = h('div', {}, waits,
    h('div', { class: 'mut', style: { margin: '8px 2px' } }, 'Любое изменение можно отменить кнопкой ↩. Сам откат тоже записывается в историю.'), periodBox, box);
  const tabs = [['changes', 'Изменения'], ['deleted', 'Удалённое']].map(([id, name]) => h('button', { type: 'button', class: 'grow', onclick: () => { if (tab !== id) show(id); } }, name));
  function show(id) {
    tab = id; limit = PAGE;
    tabs.forEach((b, i) => { const on = (i === 1) === (id === 'deleted'); b.classList.toggle('sec', !on); b.setAttribute('aria-pressed', String(on)); });
    changes.hidden = id !== 'changes'; pane.el.hidden = id !== 'deleted';
    if (id === 'deleted') { pane.fill(text); return; }
    showPeriod(); if (stale) { stale = false; reload(); } else if (!busy) fill();
  }

  reload(); show('changes');
  const root = h('div', {}, field.el, h('div', { class: 'row', style: { margin: '8px 0' } }, tabs), changes, pane.el);
  screen = { pid, root, refresh() {
    // the app puts the same elements in again: the caret goes back to where it was
    if (document.activeElement === input) { const at = [input.selectionStart, input.selectionEnd]; queueMicrotask(() => { if (root.isConnected) { input.focus({ preventScroll: true }); input.setSelectionRange(...at); } }); }
    dropKept(kept);   // the next search sees what has changed
    if (tab === 'deleted') { stale = true; pane.fill(text); return; }
    if (text) fill(); else reload(true);
  } };
  return root;
}
