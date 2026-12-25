// The check of a day before its report is sent: the lengths, meters and times that are missing, and a day without entries (spec 12 § 1.2).
// Pure. Built on doh.js, checkday.js and points.js; the window «Проверьте отчёт» (src/app/views/reportcheck.js) shows the findings and fills the gaps.
import { dayEntries, pullFigures, cablesInEntry, isTime, delayLine } from './doh.js';
import { dayRows, windowRow } from './checkday.js';
import { isDayOff } from './dayoff.js';
import { workOf } from './context.js';
import { compareLabels, round2 } from './points.js';

export const NAMES_SHOWN = 10;
const blank = (v) => v === undefined || v === null || v === '';
const none = (v) => blank(v) || !(Number(v) > 0);   // empty and zero are both a gap (D11)
const meterCable = (ctx, id) => ctx.cables.get(id)?.accounting === 'Метры';
const nameOf = (e, ctx) => workOf(ctx, e.workId)?.name ?? e.workType;
// a part of the line under a finding; data — typed by a person, shown as it is
const part = (text, data = false) => ({ text: String(text), data });

// The pull entries of one cable: the points they have of it, those without a length, and the meters the report says now
function lengthFinding(cableId, list, ctx) {
  const points = new Map();
  list.forEach((e) => (e.pointIds || []).forEach((id) => {
    const p = ctx.points.get(id);   // a deleted point is not in the context
    if (p && cablesInEntry(e, ctx, p) > 0) points.set(id, p);
  }));
  const missing = [...points.values()].filter((p) => none(p.length)).sort((a, b) => compareLabels(a.label, b.label));
  if (!missing.length) return null;
  const meters = round2(list.reduce((n, e) => n + pullFigures(e, ctx).meters, 0));
  return {
    kind: 'length', key: `length:${cableId}`, cableId, entryIds: list.map((e) => e.id), pointIds: missing.map((p) => p.id),
    line: `Протяжка ${cableId}: без длины точек — ${missing.length} из ${points.size}`,
    done: `Протяжка ${cableId}: длина есть у всех точек`,
    names: missing.slice(0, NAMES_SHOWN).map((p) => p.label), more: Math.max(0, missing.length - NAMES_SHOWN), meters,
    sub: [part(`в отчёте сейчас ${meters} м`)],
  };
}

/**
 * The gaps of a day → findings in the order of the day's entries: [{ kind, key, line, done, sub, … }].
 * kind: 'empty' | 'length' | 'meters' | 'time' | 'delay'; line — the Russian text, done — the text once the gap is gone,
 * sub — the parts of the line under it. An empty list: the report can be sent. A day off is not checked.
 */
export function reportGaps(day, ctx) {
  if (!day || isDayOff(day)) return [];
  const entries = dayEntries(day, ctx);
  if (!entries.length) return [{ kind: 'empty', key: 'empty', line: 'В этом дне нет записей', done: 'В дне появились записи', sub: [] }];
  const out = []; const cables = new Set();
  dayRows(entries).forEach((row) => {
    const [first] = row.entries;
    if (row.window) {
      const { timed, minutes } = windowRow(row, ctx);
      if (timed && !minutes) {
        out.push({ kind: 'time', key: `time:${row.key}`, workId: first.workId, window: true, entryIds: row.entries.map((e) => e.id),
          title: nameOf(first, ctx), line: `${nameOf(first, ctx)}: не указано время`, done: `${nameOf(first, ctx)}: время указано`, sub: [] });
      }
      return;
    }
    const e = first;
    if (e.workType === 'Текст') return;
    if (e.workType === 'Протяжка') {
      if (meterCable(ctx, e.cableId) && !cables.has(e.cableId)) {
        cables.add(e.cableId);
        const found = lengthFinding(e.cableId, entries.filter((x) => x.workType === 'Протяжка' && x.cableId === e.cableId && x.src !== 'checks'), ctx);
        if (found) out.push(found);
      }
      if (meterCable(ctx, e.cableId) && !(e.pointIds || []).length && !none(e.quantity) && none(e.meters)) {
        out.push({ kind: 'meters', key: `meters:${e.id}`, entryId: e.id, line: `Протяжка ${e.cableId}: метры не указаны`, done: `Протяжка ${e.cableId}: метры указаны`, sub: [] });
      }
    }
    const work = workOf(ctx, e.workId); const name = nameOf(e, ctx);
    if (isTime(e, work) && none(e.minutes)) {
      out.push({ kind: 'time', key: `time:${e.id}`, entryId: e.id, workId: e.workId, window: false, title: name,
        line: `${name}: не указано время`, done: `${name}: время указано`,
        sub: [blank(e.culprit) ? null : part(`Виновник: ${e.culprit}`), blank(e.note) ? null : part(e.note, true)].filter(Boolean) });
    }
    if (delayLine(e, ctx) && none(e.delayMinutes)) {
      out.push({ kind: 'delay', key: `delay:${e.id}`, entryId: e.id, title: name, line: 'Задержка: не указано время', done: 'Задержка: время указано',
        sub: [blank(e.delayReason) ? null : part(e.delayReason), blank(e.delayCulprit) ? null : part(e.delayCulprit), part(name)].filter(Boolean) });
    }
  });
  return out;
}
