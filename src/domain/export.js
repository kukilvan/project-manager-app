// Export of a whole project to Excel: sheets with values only (no formulas). A pure function; the app builds the file.
// Built on the management-sheet columns of report.js, the pull figures of doh.js, the cable names of rack.js, dayoff.js (a day off is one row) and the extra hours of extrahours.js.
// The entries of the checks window (`src: 'checks'`) take one row per work and result of a day (spec 10 § 6.5).
import { COLUMNS, buildReport } from './report.js';
import { pullFigures, itogShtuk } from './doh.js';
import { pointInfo } from './status.js';
import { cableShortName } from './rack.js';
import { round2 } from './points.js';
import { isDayOff, dayOffText } from './dayoff.js';
import { extraHoursOf } from './extrahours.js';
import { choiceList } from './shared.js';

const blank = (v) => v === undefined || v === null || v === '';
const s = (v) => (blank(v) ? '' : v);
const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

// Returns [{ name, rows: [[…]], widths: [number of characters…] }]; the first row of each sheet is the headers
export function exportSheets(project, ctx, { nameOf = (u) => s(u) } = {}) {
  const sheets = [];

  // 1. Points: all columns
  const table = { id: 'x', name: 'x', main: false, lang: 'ru', cabinets: [], types: [], statuses: [], layout: 'one', summary: false, sections: false, rackSheet: false, columns: COLUMNS.map((c) => c.id) };
  const rep = buildReport(project, ctx, table, { nameOf });
  const sh = rep.sheets[0];
  sheets.push({ name: 'Точки', rows: sh.rows.slice(sh.headerRow), widths: sh.cols.map((c) => Math.round(c.width / 7)) });

  // 2. Journal by points: what was done on each point and when
  const jr = [];
  ctx.journalByPoint.forEach((rows, pid) => {
    const p = ctx.points.get(pid); if (!p) return;
    rows.forEach((r) => jr.push({ date: r.date || '', p, r }));
  });
  jr.sort((a, b) => byDate(a, b) || a.r.order - b.r.order);
  // a record of some cables of a point with several cables names them: «Проверка кабеля Fluke · B19»
  const workText = (p, r) => {
    const name = s(ctx.catalog.get(r.workId)?.name || r.workId);
    const n = r.idx?.length ? pointInfo(p, ctx).cables7.states.length : 0;
    return n > 1 ? `${name} · ${r.idx.map((i) => cableShortName(p, i, n)).join(', ')}` : name;
  };
  sheets.push({
    name: 'История по точкам',
    rows: [['Дата', 'Точка', 'Шкаф', 'Тип', 'Этап', 'Работа', 'Результат', 'Кто внёс', 'Правка без записи'],
      ...jr.map(({ date, p, r }) => [date, p.label, s(p.cabinet), s(p.typeId), s(r.action), workText(p, r), s(r.result), nameOf(r.by), r.fromEdit ? 'да' : ''])],
    widths: [12, 16, 10, 14, 12, 28, 14, 18, 10],
  });

  // 3. Days and works (what the daily reports are built from)
  const days = [...ctx.days.values()].sort(byDate);
  const er = [];
  days.forEach((d) => {
    const first = er.length;
    const ents = [...ctx.entries.values()].filter((e) => e.dayId === d.id).sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
    // a day off: one row — «Выходной» as the type, the reason in the work column
    if (isDayOff(d)) er.push([d.date, s(d.object), s(d.helper), 'Выходной', dayOffText(d, 'ru'), '', '', '', '', '', '', '', '', s(d.comment), '', '', '', '']);
    const windowRows = new Map(); // work and result → { at: the row's place, list: the entries of the checks window }
    ents.forEach((e) => {
      if (e.src === 'checks') {
        const key = JSON.stringify([e.workId, e.result ?? '']);
        if (!windowRows.has(key)) { windowRows.set(key, { at: er.length, list: [] }); er.push(null); }
        windowRows.get(key).list.push(e);
        return;
      }
      const w = ctx.catalog.get(e.workId);
      const pts = (e.pointIds || []).map((id) => ctx.points.get(id)?.label).filter(Boolean);
      const f = e.workType === 'Протяжка' ? pullFigures(e, ctx) : null;
      er.push([d.date, s(d.object), s(d.helper), s(e.workType), s(w?.name), pts.join(', '), pts.length || (blank(e.quantity) ? '' : Number(e.quantity)),
        f ? f.meters : s(e.meters), blank(e.minutes) ? '' : Number(e.minutes), e.workType === 'Текст' ? '' : itogShtuk(e, ctx), s(e.culprit), s(e.result), s(e.note), s(d.comment),
        s(e.delayReason), s(e.delayCulprit), s(e.delayNote), blank(e.delayMinutes) ? '' : Number(e.delayMinutes)]);
    });
    windowRows.forEach(({ at, list }) => {
      const [e] = list;
      const pts = [...new Set(list.flatMap((x) => x.pointIds || []))].map((id) => ctx.points.get(id)?.label).filter(Boolean);
      const timed = list.filter((x) => !blank(x.minutes));
      er[at] = [d.date, s(d.object), s(d.helper), s(e.workType), s(ctx.catalog.get(e.workId)?.name), pts.join(', '), pts.length || '', '',
        timed.length ? round2(timed.reduce((n, x) => n + Number(x.minutes), 0)) : '', round2(list.reduce((n, x) => n + itogShtuk(x, ctx), 0)),
        '', s(e.result), '', s(d.comment), '', '', '', ''];
    });
    if (!ents.length && !isDayOff(d)) er.push([d.date, s(d.object), s(d.helper), '', '', '', '', '', '', '', '', '', '', s(d.comment), '', '', '', '']);
    // extra hours on the first row of the day only, so the column can be summed
    const hours = extraHoursOf(d);
    for (let i = first; i < er.length; i++) er[i].push(i === first && hours ? hours : '');
  });
  sheets.push({
    name: 'Дни и работы',
    rows: [['Дата', 'Объект', 'Помощник', 'Тип работы', 'Работа', 'Точки', 'Количество', 'Метры', 'Минуты', 'Итог, шт', 'Виновник', 'Результат', 'Приписка', 'Комментарий дня', 'Задержка: причина', 'Задержка: виновник', 'Задержка: комментарий', 'Задержка, мин', 'Доп. часы'], ...er],
    widths: [12, 18, 12, 12, 26, 30, 11, 9, 9, 9, 16, 12, 30, 24, 18, 16, 24, 10, 10],
  });

  // 4. Reference lists
  const ref = [['Справочник', 'Название', 'Иврит', 'Прочее']];
  ctx.types.forEach((t) => ref.push(['Тип точек', t.id, s(t.nameHe), (t.stages || []).join(' → ')]));
  ctx.cables.forEach((c) => ref.push(['Кабель', c.id, s(c.nameHe), s(c.accounting)]));
  ctx.catalog.forEach((w) => ref.push(['Работа', w.name, s(w.nameHe), [s(w.workType), s(w.unit)].filter(Boolean).join(', ')]));
  // shared lists: what can be chosen now (deleted pool items are only kept for lookups)
  choiceList(ctx.culprits).forEach((c) => ref.push(['Виновник', c.id, s(c.he), '']));
  choiceList(ctx.delayReasons).forEach((r) => ref.push(['Причина задержки', r.id, s(r.he), '']));
  ctx.configs.forEach((c) => ref.push(['Конфигурация двери', s(c.name), '', '']));
  sheets.push({ name: 'Справочники', rows: ref, widths: [20, 30, 30, 40] });
  return sheets;
}

export const exportFileName = (project, date = new Date()) => {
  const d = date.toISOString().slice(0, 10);
  return `${String(project?.name || 'Проект').replace(/[\\/:*?"<>|]/g, '_')} — выгрузка ${d}.xlsx`;
};
