// «Проверки с ошибками»: the list of cable faults and failed checks of the whole project, live while open, and the rows of one point's faults for its card (spec 10 § 5).
// The rows are src/domain/checkround.js (faultRows); a tap opens the fault window (faultwindow.js) or, for another failed check, the point card. «Что осталось» and the point card (points.js) show it.
import { lang as uiLang } from '../../i18n/index.js';
import { h, openModal } from '../ui.js';
import { state, currentProject, infoOf, subscribe } from '../store.js';
import { faultRows, faultKinds, dateText } from '../../domain/index.js';
import { faultWindow } from './faultwindow.js';

export const faultRowsNow = () => (state.ctx ? faultRows(state.ctx, infoOf) : []);

const recorded = (date) => (date ? `записано в отчёте ${dateText(date).slice(0, 5)}` : '');
// the lines of a row: what stands beside the name, in red and in grey under it
function textsOf(row) {
  if (row.kind === 'fault') return { side: row.fault.side === 'rack' ? 'в шкафу' : row.fault.side === 'field' ? 'на шетахе' : '', red: faultKinds(row.fault, uiLang()) || 'без подробностей', note: row.fault.note };
  if (row.kind === 'gone') return { side: '', red: `у точки ${row.of} больше нет этого кабеля`, note: row.fault.note };
  if (row.kind === 'nodetail') return { side: recorded(row.date), red: row.pick ? 'без подробностей — выберите кабель' : 'без подробностей' };
  return { side: recorded(row.date), red: state.ctx?.catalog.get(row.workId)?.name || '?' };
}

/** One row: a tap opens the fault window, another failed check — the point card. fromCard: the row stands in that card already */
export function faultRowEl(row, { fromCard = false } = {}) {
  const t = textsOf(row);
  const open = () => {
    if (row.kind === 'work') import('./points.js').then((m) => m.pointCard(row.point));
    else faultWindow({ point: row.point, i: row.i, fromCard });
  };
  return h('div', { class: 'fl-row', onclick: open },
    h('div', { class: 'fl-top' }, h('b', {}, row.name), h('span', { class: 'fl-side' }, t.side)),
    h('div', { class: 'fl-red' }, t.red),
    t.note ? h('div', { class: 'fl-note', 'data-notr': '' }, t.note) : null);
}

export function faultListModal() {
  const pid = currentProject()?.id; if (!pid || !state.ctx) return;
  const body = h('div', {});
  let title = null; let close = () => {};
  const render = () => {
    if (currentProject()?.id !== pid) { close(); return; }
    if (!state.ctx) return;
    const rows = faultRowsNow();
    if (title) title.textContent = `Проверки с ошибками: ${rows.length}`;
    const racks = new Map(); rows.forEach((r) => { if (!racks.has(r.cabinet)) racks.set(r.cabinet, []); racks.get(r.cabinet).push(r); });
    body.replaceChildren(...(rows.length ? [
      h('div', { class: 'mut', style: { marginBottom: '6px' } }, 'Нажмите на строку — откроется разъём с отметками.'),
      ...[...racks].flatMap(([cab, list]) => [
        h('div', { class: 'rem-group' }, h('span', {}, cab ? `Шкаф ${cab}` : 'Без шкафа'), h('span', { class: 'rem-count' }, list.length)),
        ...list.map((r) => faultRowEl(r)),
      ]),
    ] : [h('div', { class: 'empty' }, 'Ошибок нет')]));
  };
  const unsub = subscribe(() => { if (body.isConnected) render(); });
  close = openModal('Проверки с ошибками', body, { onClose: () => unsub() });
  title = body.closest('.sheet').querySelector('.sheet-head b');
  render();
}
