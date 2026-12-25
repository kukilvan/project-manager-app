// «Месяц» screen: workdays of one month across all projects (date and place as in the daily report), with copy and send.
// Reads days and projects from store.js; texts come from src/domain (workdaysReport, downtimeByCulprit); copying and the share window come from src/app/share.js.
import { h, toast } from '../ui.js';
import { allDays, liveProjects, state, currentProject } from '../store.js';
import { workdaysReport, monthTitle, downtimeByCulprit, hm, dateText } from '../../domain/index.js';
import { todayIso } from './doh.js';
import { copyText, shareText } from '../share.js';

let ym = null;
const shift = (v, d) => { const [y, m] = v.split('-').map(Number); const t = new Date(y, m - 1 + d, 1); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`; };

// Downtime by culprit (current project): tapping a row expands its records
function downtimeCard() {
  const p = currentProject(); if (!p || !state.ctx) return null;
  const { list, totalMinutes } = downtimeByCulprit(state.ctx, ym);
  if (!list.length) return h('div', { class: 'card' }, h('b', {}, '⏱ Простои по виновникам'), h('div', { class: 'mut', style: { marginTop: '6px' } }, `В проекте «${p.name}» за этот месяц записей с виновником нет.`));
  const text = [`Простои – ${monthTitle(ym)}`, ...list.map((g) => `${g.culprit}: ${hm(g.minutes)}${g.count > 1 ? ` (${g.count})` : ''}`), `Всего: ${hm(totalMinutes)}`].join('\n');
  return h('div', { class: 'card' }, h('b', {}, '⏱ Простои по виновникам'), h('div', { class: 'mut' }, `Проект «${p.name}». Всего: ${hm(totalMinutes)}`),
    h('div', { style: { marginTop: '8px' } }, list.map((g) => {
      const det = h('div', { class: 'mut', style: { display: 'none', padding: '4px 0 8px 12px' } }, g.items.map((i) => h('div', {}, `${dateText(i.date)} · ${i.work}${i.minutes ? ` · ${hm(i.minutes)}` : ''}${i.note ? ` · ${i.note}` : ''}`)));
      return h('div', {}, h('button', { class: 'sec dt-row', onclick: () => { det.style.display = det.style.display === 'none' ? '' : 'none'; } },
        h('span', {}, g.culprit), h('b', { class: 'dt-num' }, `${hm(g.minutes)}${g.count > 1 ? ` · ${g.count}` : ''}`)), det);
    })),
    h('div', { class: 'btns' }, h('button', { onclick: async () => toast((await copyText(text)) ? 'Скопировано' : 'Не удалось скопировать') }, '📋 Копировать')));
}

export function monthView(ui) {
  if (!ym) ym = todayIso().slice(0, 7);
  const rep = workdaysReport(allDays(), liveProjects(), ym);
  return h('div', {},
    h('div', { class: 'monthnav' },
      h('button', { class: 'sec', onclick: () => { ym = shift(ym, -1); ui.render(); } }, '‹'),
      h('div', { class: 'monthnav-title' }, monthTitle(ym)),
      h('button', { class: 'sec', onclick: () => { ym = shift(ym, 1); ui.render(); } }, '›')),
    h('div', { class: 'card' }, rep.offCount ? `Дней: ${rep.count} · выходных: ${rep.offCount}` : `Дней: ${rep.count}`,
      rep.extra ? [' · ', `доп. часы: +${rep.extra}`] : null),
    downtimeCard(),
    rep.count || rep.offCount ? h('div', { class: 'card' }, h('b', {}, 'Рабочие дни:'),
      h('pre', { class: 'dohtext' }, rep.text),
      h('div', { class: 'btns' },
        h('button', { onclick: async () => toast((await copyText(rep.text)) ? 'Скопировано' : 'Не удалось скопировать') }, '📋 Копировать'),
        h('button', { class: 'sec', onclick: () => shareText(workdaysReport(allDays(), liveProjects(), ym).text) }, '➡️ Отправить')))
      : h('div', { class: 'empty' }, 'В этом месяце дней с отчётами нет.'));
}
