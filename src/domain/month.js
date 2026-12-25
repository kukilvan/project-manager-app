// Month report: the sum of all daily reports of a month (RU) and «דוח חודשי» in Hebrew (section 5.2 of the technical specification).
// Built from the daily-report parts of doh.js and the extra hours of extrahours.js; the employer bills by it. A day off (dayoff.js) is a line in the texts and is not counted as a working day. Pure.
import { round2 } from './points.js';
import { isDayOff } from './dayoff.js';
import { extraHoursOf, overtimeText } from './extrahours.js';
import { doh, dohTop, dohHeader, dayEntries, itogShtuk, pullFigures, isCheckEntry, checkCount, workName } from './doh.js';
import { workOf } from './context.js';

export const MONTHS_RU = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
export const MONTHS_HE = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const blank = (v) => v === undefined || v === null || v === '';

// ym = 'YYYY-MM'; days off are included (the texts show them), the sums skip them (workingDays)
export function monthDays(ctx, ym) {
  return [...ctx.days.values()].filter((d) => String(d.date).startsWith(ym))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt ?? 0) - (b.createdAt ?? 0)));
}
const workingDays = (ctx, ym) => monthDays(ctx, ym).filter((d) => !isDayOff(d));
export const monthTitle = (ym, lang = 'ru') => {
  const [y, m] = ym.split('-').map(Number);
  return `${(lang === 'he' ? MONTHS_HE : MONTHS_RU)[m - 1]} ${y}`;
};

// «Отчёты» + all reports of the month in a row (like the «Отчёты.txt» file for the boss)
export function monthReportRu(ctx, ym) {
  const days = monthDays(ctx, ym);
  return ['Дохот', ...days.map((d) => doh(d, ctx, 'ru'))].join('\n\n\n');
}
export const monthHeaders = (ctx, ym, lang = 'ru') => monthDays(ctx, ym).map((d) => dohHeader(d, ctx, lang)).join('\n');

export function monthSummary(ctx, ym) {
  const days = workingDays(ctx, ym);
  let minutes = 0;
  const works = new Map(); const pulls = new Map();
  days.forEach((d) => {
    const checks = new Map(); // work id → the day's entries of a check work: a cable checked twice on one day counts once
    dayEntries(d, ctx).forEach((e) => {
      if (!blank(e.minutes)) minutes += Number(e.minutes);
      if (e.workType === 'Текст') return;
      const w = workOf(ctx, e.workId);
      if (e.workType === 'Протяжка') {
        const f = pullFigures(e, ctx); const key = e.cableId || '—';
        const r = pulls.get(key) || { cableId: key, nameHe: ctx.cables.get(key)?.nameHe ?? key, accounting: ctx.cables.get(key)?.accounting, count: 0, meters: 0 };
        r.count = round2(r.count + f.count); r.meters = round2(r.meters + f.meters); pulls.set(key, r);
        return;
      }
      if (e.workType === 'Время' || w?.unit === 'мин') return;
      const r = works.get(e.workId) || { id: e.workId, name: workName(w, e.workType), nameHe: workName(w, e.workType, 'he') ?? e.workId, unit: w?.unit, unitHe: ctx.units.get(w?.unit)?.he ?? w?.unit, qty: 0 };
      works.set(e.workId, r);
      if (!isCheckEntry(e, ctx)) r.qty = round2(r.qty + itogShtuk(e, ctx));
      else if (checks.has(e.workId)) checks.get(e.workId).push(e);
      else checks.set(e.workId, [e]);
    });
    checks.forEach((list, id) => { const r = works.get(id); r.qty = round2(r.qty + checkCount(list, ctx)); });
  });
  return { days: days.length, minutes, hours: round2(minutes / 60), works: [...works.values()], pulls: [...pulls.values()] };
}

// Month report in Hebrew: hours, list of days (HE report), quantities, pulls by cable
export function monthReportHe(ctx, ym) {
  const s = monthSummary(ctx, ym); const days = monthDays(ctx, ym);   // days off give their line through doh()
  const lines = [`דוח חודשי – ${monthTitle(ym, 'he')}`, `סה"כ שעות: ${s.hours}`, '', ...days.flatMap((d) => [doh(d, ctx, 'he'), ''])];
  if (s.works.length) lines.push('כמויות:', ...s.works.map((w) => `${w.nameHe}: ${w.qty} ${w.unitHe ?? ''}`.trim()), '');
  if (s.pulls.length) lines.push('השחלות:', ...s.pulls.map((p) => (p.accounting === 'Метры' ? `${p.nameHe}: ${p.count} כבלים, ${p.meters} מטר` : `${p.nameHe}: ${p.count} נקודות`)));
  return lines.join('\n').trim();
}

// List of the month's working days over ALL projects: «Рабочие дни за <month>» + the header of each report (date and place)
// A day off is one block «DD.MM.YYYY — выходной — <reason>» in date order; days off of several projects on one date show once (the earliest created)
function workdaysParts(days, projects, ym) {
  const ctx = { projects: new Map(projects.map((p) => [p.id, p])) };
  const sorted = days.filter((d) => !d.deleted && String(d.date).startsWith(ym) && ctx.projects.has(d.projectId))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt ?? 0) - (b.createdAt ?? 0)));
  const offSeen = new Set(); const blocks = []; let count = 0; let offCount = 0; let extra = 0;
  sorted.forEach((d) => {
    if (isDayOff(d)) { if (offSeen.has(d.date)) return; offSeen.add(d.date); offCount += 1; } else count += 1;
    blocks.push(dohTop(d, ctx, 'ru'));
    extra += extraHoursOf(d);
  });
  return { blocks, count, offCount, extra: round2(extra) };
}
export const workdaysList = (days, projects, ym) => workdaysParts(days, projects, ym).blocks;
export function workdaysReport(days, projects, ym) {
  const { blocks, count, offCount, extra } = workdaysParts(days, projects, ym);
  const [y, m] = ym.split('-').map(Number);
  const total = extra ? [`Всего: ${overtimeText(extra)}`] : [];   // extra hours of the days in the text (idea 012)
  return { count, offCount, extra, text: [`Рабочие дни за ${MONTHS_RU[m - 1].toLowerCase()} ${y}`, ...blocks, ...total].join('\n\n') };
}

// Downtime of the month by culprit: entries that name a culprit (with minutes or without). Longest first.
export function downtimeByCulprit(ctx, ym) {
  const groups = new Map();
  workingDays(ctx, ym).forEach((d) => dayEntries(d, ctx).forEach((e) => {
    if (e.workType === 'Текст') return;
    const add = (culprit, mins, note) => {
      const g = groups.get(culprit) || { culprit, he: ctx.culprits.get(culprit)?.he ?? '', minutes: 0, count: 0, items: [] };
      g.minutes += mins; g.count += 1;
      g.items.push({ date: d.date, work: workName(workOf(ctx, e.workId), e.workType), minutes: mins, note });
      groups.set(culprit, g);
    };
    // older entries: culprit and time on the work itself
    if (!blank(e.culprit)) add(e.culprit, blank(e.minutes) ? 0 : Number(e.minutes), e.note ?? '');
    // delay on the work: its own culprit, reason, comment and time
    const dm = blank(e.delayMinutes) ? 0 : Number(e.delayMinutes);
    if (!blank(e.delayCulprit) || dm) add(blank(e.delayCulprit) ? 'Без виновника' : e.delayCulprit, dm, [e.delayReason, e.delayNote].filter((x) => !blank(x)).join(', '));
  }));
  const list = [...groups.values()].map((g) => ({ ...g, hours: round2(g.minutes / 60) })).sort((a, b) => b.minutes - a.minutes || b.count - a.count);
  return { list, totalMinutes: list.reduce((n, g) => n + g.minutes, 0) };
}
export const hm = (min) => { const h = Math.floor(min / 60); const m = min % 60; return h ? `${h} ч ${m ? `${m} мин` : ''}`.trim() : `${m} мин`; };
