// The list behind a row of the checks window in the day: its records by rack, each with ✕, and the time of the day for «Шилют» (spec 10 § 6.4).
// Rows and records come from src/domain/checkday.js, what is written from checkrecord.js; opened by the day screen of doh.js instead of the entry form.
import { h, openModal, confirmDialog, toast } from '../ui.js';
import { state, currentProject, getRepo, subscribe } from '../store.js';
import { dayEntries, dayRows, windowRow, windowRecords, dateText, isOpenFault, workOf } from '../../domain/index.js';
import { removeEntryOps, dayTimeOps, dayTimeId } from '../../domain/checkrecord.js';
import { timeField } from './timepad.js';
import { tapEnv } from './doh.js';

/** dayId, key — the day and the key of its row (dayRows). The list follows the data; it closes when nothing is left of the row */
export function checkDayList(dayId, key) {
  const pid = currentProject().id;
  const rowNow = () => { const day = state.ctx?.days.get(dayId); return day ? dayRows(dayEntries(day, state.ctx)).find((r) => r.key === key) : null; };
  const start = rowNow(); if (!start) return;
  const { workId } = start.entries[0]; const save = (ops) => { if (ops.length) getRepo().save(pid, ops); };
  const list = h('div', {});
  const remove = async ({ entry, pointId, name, bad }) => {
    const fault = bad && (state.ctx.faultsByPoint.get(pointId) || []).some((f) => isOpenFault(f) && entry.portIdx?.find((q) => q.id === pointId)?.i.includes(f.i));
    const text = !bad ? `Снять запись «${name}»?` : fault ? `Снять запись «${name} — не работает»? Ошибка останется в списке «Проверки с ошибками».` : `Снять запись «${name} — не работает»?`;
    if (!(await confirmDialog(text, { yes: 'Снять запись' }))) return;
    const now = state.ctx?.entries.get(entry.id); if (now) save(removeEntryOps(tapEnv(), now, pointId).ops);
  };
  const paint = () => {
    const row = rowNow(); if (!row) { close(); return; }
    const deleted = (id) => state.data.points.find((p) => p.id === id);
    list.replaceChildren(...windowRecords(row, state.ctx, deleted).flatMap(({ cabinet, items }) => [
      h('div', { class: 'group' }, cabinet ? `Шкаф ${cabinet}` : 'Без шкафа'),
      ...items.map((x) => h('div', { class: 'item', style: { cursor: 'default' } },
        h('div', { class: 'name' }, x.name, x.gone ? h('div', { class: 'sub' }, 'точка удалена') : null),
        h('button', { type: 'button', class: 'sec', 'aria-label': 'Снять запись', onclick: () => remove(x) }, '✕')))]));
  };
  // the time of the whole day: an entry of its own, so it is not lost when a label is taken back
  const timed = windowRow(start, state.ctx).timed;
  const time = timed ? timeField(state.ctx.entries.get(dayTimeId(dayId, workId))?.minutes, 'Время за день') : null;
  const work = workOf(state.ctx, workId)?.name || start.entries[0].workType;
  const unsub = subscribe(paint);
  const close = openModal(`${work} · ${dateText(state.ctx.days.get(dayId).date)}`, h('div', {},
    time ? h('div', { class: 'field' }, h('span', {}, 'Время за день'), time.el,
      h('button', { type: 'button', style: { width: '100%', marginTop: '8px' }, onclick: () => { save(dayTimeOps(tapEnv(), dayId, workId, time.get())); close(); toast('Сохранено'); } }, 'Сохранить')) : null,
    list), { onClose: () => unsub() });
  paint();
}
