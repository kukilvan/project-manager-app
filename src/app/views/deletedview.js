// «Удалённое» of «Откат записей»: the deleted records of the project with the filters «Что» and «Кто удалил», the search and «↩ Вернуть» (spec 11 § 7.5, § 7.6).
// What is listed and what a return writes is src/domain/deletedlist.js; history.js draws the field above and uses returnRecord() for the undo of a deletion too. Built from state.data, so it works offline.
import { tr } from '../../i18n/index.js';
import { h, confirmDialog, messageDialog, toast } from '../ui.js';
import { state, getRepo, currentProject, allDays, liveProjects } from '../store.js';
import { dateText } from '../../domain/index.js';
import { DELETED_COLLS, deletedList, searchDeleted, returnPlan } from '../../domain/deletedlist.js';
import { missedLine } from './searchfield.js';
import { showConflict, syncJournal } from './doh.js';

/**
 * Returns one deleted record, asking when something is in the way → { label, faults } or null: refused, declined or no longer deleted.
 * recordOf() — the record to return, read again after the question; null — it is not deleted any more. intro — texts before the questions (the undo's own), yes — the button.
 */
export async function returnRecord(coll, recordOf, { intro = [], yes = 'Вернуть' } = {}) {
  const pid = currentProject().id; let agreed = null;
  for (;;) {
    const record = recordOf(); if (!record || currentProject()?.id !== pid) return null;
    const plan = returnPlan({ coll, record }, state.data, { ctx: state.ctx, days: allDays(), projects: liveProjects(), projectId: pid });
    if (plan.refuse) { await (plan.refuse.conflict ? showConflict(plan.refuse.conflict, plan.refuse.date) : messageDialog('Вернуть нельзя', plan.refuse.text)); return null; }
    const lines = [...intro, ...plan.questions]; const asked = JSON.stringify(lines);
    // the data may have changed while the window was open: another question is asked anew
    if (lines.length && asked !== agreed) {
      if (!(await confirmDialog(lines.map((t) => h('span', { style: { display: 'block', marginBottom: '8px' } }, t)), { yes }))) return null;
      agreed = asked; continue;
    }
    getRepo().save(pid, plan.ops); plan.sync.forEach((e) => syncJournal(e.id, e.pointIds));
    return plan;
  }
}
/** «У кабеля B19 есть открытая ошибка» after a return, '' — there is none */
export const faultNote = ({ faults }) => (!faults.length ? '' : faults.length === 1 ? tr(`У кабеля ${faults[0]} есть открытая ошибка`) : tr(`Открытые ошибки есть у кабелей: ${faults.join(', ')}`));
/** A message that stays longer when it carries the note about faults */
export const returnToast = (text, plan) => { const note = faultNote(plan); toast(note ? `${text}. ${note}` : text, note ? 6000 : undefined); };

const stamp = (ms) => { const d = new Date(ms); return `${d.toLocaleDateString('ru-RU')} ${d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`; };

/**
 * The view → { el, fill(text), reset() }. fill — draws the list for the text of the field; reset — back to the first page.
 * From history.js: describe(coll, record) — the text of a record, collName(coll), who(row) — the name of a member, paged(rows, row, empty) — a list with «Показать ещё 300».
 */
export function deletedPane({ describe, collName, who, paged }) {
  let kind = ''; let uid = ''; let text = '';
  const box = h('div', {});
  const pick = (label, set) => { const el = h('select', { onchange: (e) => { set(e.target.value); pane.reset(); fill(text); } }); return { el, field: h('label', { class: 'field grow' }, h('span', {}, label), el) }; };
  const what = pick('Что', (v) => { kind = v; }); const by = pick('Кто удалил', (v) => { uid = v; });
  // the choices are drawn again only when they change: a list open on the phone would close
  const options = (el, list, value) => { const sig = JSON.stringify(list); if (el.dataset.sig !== sig) { el.dataset.sig = sig; el.replaceChildren(...list.map(([v, t]) => h('option', { value: v }, t))); } el.value = value; };

  const textOf = (r) => {
    const line = `${collName(r.coll)} — ${describe(r.coll, r.record)}`;
    const day = r.coll === 'entries' && state.data.days.find((d) => d.id === r.record.dayId);
    const points = r.coll === 'entries' ? (r.record.pointIds || []).map((id) => state.data.points.find((p) => p.id === id)?.label).filter(Boolean) : [];
    return line + (points.length > 3 ? ` · ${tr(`точек: ${points.length}`)}` : points.length ? ` · ${points.join(', ')}` : '') + (day ? ` · ${tr(`день ${dateText(day.date)}`)}` : '') + (r.entries ? ` · ${tr(`записей: ${r.entries}`)}` : '');
  };
  const give = async (r) => {
    const { id: pid } = currentProject(); const now = () => getRepo().cacheGet(pid, r.coll, r.docId);
    const plan = await returnRecord(r.coll, () => { const rec = now() || r.record; return rec.deleted ? rec : null; });
    if (plan) returnToast(tr(`Возвращено: ${plan.label || describe(r.coll, r.record)}`), plan);
  };
  const row = (r) => h('div', { class: 'item' },
    h('div', { class: 'name' }, h('span', { class: 'hist-what' }, textOf(r)),
      h('div', { class: 'sub' }, h('span', {}, `удалено ${stamp(r.at)}`), ` · ${who(r)}`, r.wipeAt ? [' · ', h('span', {}, `сотрётся ${new Date(r.wipeAt).toLocaleDateString('ru-RU')}`)] : null)),
    h('button', { class: 'sec', style: { flex: 'none' }, onclick: () => give(r) }, '↩ Вернуть'));

  function fill(t) {
    text = t; const all = deletedList(state.data);
    const kinds = new Set(all.map((r) => r.coll)); const people = new Map(all.map((r) => [r.by, who(r)]));
    if (!kinds.has(kind)) kind = ''; if (!people.has(uid)) uid = '';
    options(what.el, [['', tr('Всё')], ...DELETED_COLLS.filter((c) => kinds.has(c)).map((c) => [c, collName(c)])], kind);
    options(by.el, [['', tr('Все участники')], ...[...people].filter(([u]) => u)], uid);
    const own = all.filter((r) => (!kind || r.coll === kind) && (!uid || r.by === uid));
    const { rows, missed } = text ? searchDeleted(own, text, state.data.points, (r) => `${textOf(r)} ${who(r)}`) : { rows: own, missed: [] };
    box.replaceChildren(...[rows.length ? h('div', { class: 'mut', style: { margin: '8px 2px' } }, `Удалено записей: ${rows.length}`) : null, rows.length ? missedLine({ missed }) : null,
      ...paged(rows, row, all.length ? 'Ничего не нашлось' : 'Удалённого нет')].filter(Boolean));
  }
  const pane = { fill, reset: () => {}, el: h('div', {},
    h('div', { class: 'mut', style: { margin: '8px 2px' } }, 'Удалённое хранится год, потом стирается совсем'),
    h('div', { class: 'row' }, what.field, by.field), box) };
  return pane;
}
