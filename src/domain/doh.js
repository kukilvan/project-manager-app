// Text of the daily report («дох») in Russian, Hebrew and English (section 3.5, Appendix A).
// English names of works, cables, units etc. come from the interface dictionary (setNameTranslator).
// The text in the app (`entryLine`) shows the check result, the report sent to the employer (`reportLine`, `doh`) does not; checks are counted by cable (ADR 0025).
// A work deleted from the list keeps its name in every line (context.js `workOf`); `changedSince` says whether a saved entry still reads as it did (spec 12 § 1.5).
// Built on context.js, points.js, compose.js, status.js, dayoff.js and extrahours.js; month.js, merge.js, export.js, reportcheck.js and the report views reuse its figures.
import { round2, cableCountFor } from './points.js';
import { workOf, ctxWith } from './context.js';
import { taskQty, tasksOf, compositionOf, reachedCables } from './compose.js';
import { pointInfo } from './status.js';
import { isDayOff, dayOffLine } from './dayoff.js';
import { extraHoursOf, overtimeText } from './extrahours.js';

// Report format as in Ivan's real daily reports (WhatsApp): the date, on the next line the project and the helper,
// then each work as a separate paragraph. The one-line header (date project helper) is for the month list.
export const DOH_FORMAT = { headerSep: '\n', blockSep: '\n\n', oneLineSep: ' ' };

let trName = (s) => s;
/** Translation of names for the English report (Russian is what the data stores) */
export const setNameTranslator = (fn) => { trName = fn || ((s) => s); };
const en = (s) => (blank(s) ? s : trName(String(s)));

const blank = (v) => v === undefined || v === null || v === '';
const num = (v) => (blank(v) ? 0 : Number(v));

export function dateText(iso) { // 'YYYY-MM-DD' → 'DD.MM.YYYY'
  const [y, m, d] = String(iso).split('-');
  return `${d}.${m}.${y}`;
}

export const isTime = (entry, work) => entry.workType === 'Время' || work?.unit === 'мин';
const entryPoints = (entry, ctx) => (entry.pointIds || []).map((id) => ctx.points.get(id)).filter(Boolean);
const timesOf = (work) => (blank(work?.multiplier) ? 1 : Number(work.multiplier));
// how many of the point's cables (or ports) the entry has, when it says so (`portQty`)
const portsOf = (entry, pointId) => (Array.isArray(entry.portQty) ? entry.portQty.find((q) => q && q.id === pointId)?.v : undefined);

// the name of a work type in the Hebrew report: it stands for a work erased for good
const TYPE_HE = { 'Протяжка': 'השחלה', 'Хивут': 'חיווט', 'Установка': 'התקנה', 'Проверка': 'בדיקה', 'Шилют': 'שילוט', 'Перетяжка': 'השחלה חוזרת', 'Перенос': 'העתקה', 'Доп. работа': 'עבודה נוספת', 'Время': 'זמן' };
/** The name of the work of a record in a language; a work erased for good — its type of work (`work` — workOf(ctx, id)) */
export function workName(work, type, lang = 'ru') {
  if (lang === 'he') return work ? work.nameHe : (TYPE_HE[type] ?? type);
  const name = work ? work.name : type;
  return lang === 'en' ? en(name) : name;
}

// «Итог шт» (total pieces): how many units of work (0 for time)
export function itogShtuk(entry, ctxNow) {
  const work = workOf(ctxNow, entry.workId);
  if (isTime(entry, work)) return 0;
  const ctx = ctxWith(ctxNow, entry.workId);
  const pts = entryPoints(entry, ctx);
  // a point made of devices: as many units as this work has tasks (two doors with two readers — 4); otherwise 1 per point
  // portsOf: port labels on some of the point's ports
  const base = pts.length ? pts.reduce((n, p) => n + (portsOf(entry, p.id) ?? taskQty(p, ctx, entry) ?? 1), 0) : num(entry.quantity);
  return round2(base * timesOf(work));
}

// ---------- counting checks (spec 10 § 6.2) ----------
export const isCheckEntry = (e, ctx) => e.workType === 'Проверка' && !!e.workId && !isTime(e, workOf(ctx, e.workId));

/**
 * The units a check entry counts on its points → Map key → weight. For the check of the cables a unit is a point and a cable
 * (`portIdx`, else the first `portQty` cables, else all of them or those of the named devices); for another check — a point, a task and a number.
 */
export function checkUnits(entry, ctxNow) {
  const ctx = ctxWith(ctxNow, entry.workId);
  const units = new Map();
  const count = (key, n) => { for (let k = 0; k < n; k++) units.set(`${key}#${k}`, Math.min(1, n - k)); };
  entryPoints(entry, ctx).forEach((p) => {
    const { workId, states } = pointInfo(p, ctx).cables7;
    const given = portsOf(entry, p.id);
    if (workId && workId === entry.workId) {
      const named = Array.isArray(entry.portIdx) ? entry.portIdx.find((x) => x && x.id === p.id)?.i : null;
      const first = (n) => Array.from({ length: n }, (_, i) => i);
      (named || (given != null ? first(given) : reachedCables(p, ctx, entry) || first(states.length))).forEach((i) => units.set(`${p.id}/${i}`, 1));
      return;
    }
    const tasks = given == null && compositionOf(p, ctx)
      ? tasksOf(p, ctx).filter((t) => t.workId === entry.workId && (!entry.deviceIds?.length || t.deviceId === null || entry.deviceIds.includes(t.deviceId))) : [];
    if (tasks.length) tasks.forEach((t) => count(`${p.id}|${t.key}`, t.qty));
    else count(`${p.id}|`, given ?? taskQty(p, ctx, entry) ?? 1);
  });
  return units;
}
const unitsOfAll = (entries, ctx) => {
  const all = new Map();
  entries.forEach((e) => checkUnits(e, ctx).forEach((w, k) => all.set(k, Math.max(w, all.get(k) || 0))));
  return all;
};
/**
 * The number on a line of one check work of a day: the different units of `entries` without those of `without`, times the work's multiplier.
 * Entries without points add their quantity. null — `without` took every unit, there is no line to print.
 */
export function checkCount(entries, ctx, without = []) {
  const all = unitsOfAll(entries, ctx); const taken = unitsOfAll(without, ctx);
  let n = 0; let left = 0;
  all.forEach((w, k) => { if (!taken.has(k)) { n += w; left += 1; } });
  const loose = entries.filter((e) => !entryPoints(e, ctx).length).reduce((s, e) => s + num(e.quantity), 0);
  if (all.size && !left && !loose) return null;
  return round2((n + loose) * timesOf(workOf(ctx, entries[0]?.workId)));
}

// How many cables of a point a pull entry has. `portQty` says so when it is not all of them (for example after merging singles into a double)
export const cablesInEntry = (entry, ctx, p) => portsOf(entry, p.id) ?? taskQty(p, ctx, entry) ?? cableCountFor(p, ctx, entry.cableId);

export function pullFigures(entry, ctx) {
  const pts = entryPoints(entry, ctx);
  const cablesIn = (p) => cablesInEntry(entry, ctx, p);
  if (pts.length) {
    return {
      // only cables of this entry's kind (a point may have several kinds)
      count: round2(pts.reduce((s, p) => s + cablesIn(p), 0)),
      meters: round2(pts.reduce((s, p) => s + (Number(p.length) || 0) * cablesIn(p), 0)),
    };
  }
  return { count: num(entry.quantity), meters: num(entry.meters) };
}

/** Time in the report: minutes are folded into hours and a remainder — 95 → «1 ч 35 мин» (Hebrew: «שעה ו-35 דקות», English: «1 h 35 min»).
 * The app stores minutes; they are typed in hours and minutes (timepad.js). */
export function dur(min, lang = 'ru') {
  const n = Number(min); if (blank(min) || !Number.isFinite(n)) return String(min ?? '');
  const h = Math.floor(n / 60); const m = round2(n - h * 60);
  if (lang === 'he') {
    if (!h) return `${m} דקות`;
    const hs = h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : `${h} שעות`;
    return m ? `${hs} ו-${m} דקות` : hs;
  }
  if (lang === 'en') return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
  return h ? `${h} ч${m ? ` ${m} мин` : ''}` : `${m} мин`;
}
const langOf = (he, eng) => (he ? 'he' : eng ? 'en' : 'ru');

const tail = (entry, ctx, he, eng = false) => ({
  minutes: !blank(entry.minutes) ? `, ${dur(entry.minutes, langOf(he, eng))}` : '',
  note: !blank(entry.note) ? `. ${entry.note}` : '',
  culprit: !blank(entry.culprit)
    ? ` (${he ? (ctx.culprits.get(entry.culprit)?.he ?? entry.culprit) : eng ? en(entry.culprit) : entry.culprit})` : '',
});

// Delay on a work: «Задержка: нет доступа, Электрики, ждали ключ — 40 мин» (Hebrew: «עיכוב: …»). Empty if nothing is given.
export function delayLine(entry, ctx, lang = 'ru') {
  if (!entry || entry.workType === 'Текст') return '';
  const he = lang === 'he'; const eng = lang === 'en';
  const loc = (v, list) => (he ? (list.get(v)?.he || v) : eng ? en(v) : v);
  const reason = blank(entry.delayReason) ? '' : loc(entry.delayReason, ctx.delayReasons);
  const culprit = blank(entry.delayCulprit) ? '' : loc(entry.delayCulprit, ctx.culprits);
  const note = blank(entry.delayNote) ? '' : String(entry.delayNote);
  const mins = blank(entry.delayMinutes) ? '' : dur(entry.delayMinutes, lang);
  const parts = [reason, culprit, note].filter(Boolean);
  if (!parts.length && !mins) return '';
  const head = he ? 'עיכוב' : eng ? 'Delay' : 'Задержка';
  return `${head}: ${parts.join(', ')}${parts.length && mins ? ' — ' : ''}${mins}`;
}

const withDelay = (entry, ctx, lang, opts) => {
  const main = workLine(entry, ctx, lang, opts); const d = delayLine(entry, ctx, lang);
  return d ? `${main}${main ? '\n' : ''}${d}` : main;
};
/** The work line and right under it the delay (if any), as the app shows it and `snap` stores it */
export const entryLine = (entry, ctx, lang = 'ru') => withDelay(entry, ctx, lang);
/** The same for the report sent to the employer: no check result (spec 10 § 6.1) */
export const reportLine = (entry, ctx, lang = 'ru') => withDelay(entry, ctx, lang, { result: false });

/** How a saved entry differs from what it said when saved: '' — not at all, 'gone' — its work was deleted from the list and nobody has accepted that, 'data' — other figures now */
export function changedSince(entry, ctx) {
  if (entry.workId && !ctx.catalog.has(entry.workId) && entry.goneSeen !== entry.workId) return 'gone';
  return entry.snap && entry.snap !== entryLine(entry, ctx, 'ru') ? 'data' : '';
}

function workLine(entry, ctx, lang = 'ru', { sum = null, result = true } = {}) {
  const he = lang === 'he'; const eng = lang === 'en';
  const work = workOf(ctx, entry.workId);
  const name = workName(work, entry.workType, lang);
  const t = tail(sum?.minutes !== undefined ? { ...entry, minutes: sum.minutes } : entry, ctx, he, eng);
  const unit = ctx.units.get(work?.unit);

  if (entry.workType === 'Текст') return String(entry.note ?? ''); // a free line without figures

  if (isTime(entry, work)) { // «Время» and any works measured in minutes
    // an entry of the checks window always shows its time, zero too: «Шилют 0 мин» until the time of the day is written (spec 10 § 6.3)
    const mins = sum?.minutes ?? entry.minutes ?? (entry.src === 'checks' ? 0 : '');
    return `${[name, dur(mins, langOf(he, eng))].filter(Boolean).join(' ')}${t.culprit}${t.note}`;
  }
  if (entry.workType === 'Протяжка') {
    const cable = ctx.cables.get(entry.cableId);
    const { count, meters } = sum?.pull || pullFigures(entry, ctx);
    const meterMode = cable?.accounting === 'Метры';
    if (he) {
      return `השחלת ${cable?.nameHe ?? entry.cableId ?? ''}: ${count}${meterMode ? ` כבלים, ${meters} מטר` : ' נקודות'}${t.minutes}${t.culprit}${t.note}`;
    }
    if (eng) return `Cable pull ${en(entry.cableId ?? '')}: ${count}${meterMode ? ` cables, ${meters} m` : ' points'}${t.minutes}${t.culprit}${t.note}`;
    return `Протяжка ${entry.cableId ?? ''}: ${count}${meterMode ? ` каб., ${meters} м` : ' точек'}${t.minutes}${t.culprit}${t.note}`;
  }
  const bad = result && entry.result === 'Не работает' ? (he ? ' (לא תקין)' : eng ? ' (not working)' : ' (не работает)') : '';
  // a work erased for good has no unit: «Установка 2»
  const unitText = !work ? '' : ` ${he ? (unit?.he ?? work.unit) : eng ? en(work.unit) : work.unit}`;
  return `${name} ${sum?.shtuk ?? itogShtuk(entry, ctx)}${unitText}${bad}${t.minutes}${t.culprit}${t.note}`;
}

/** Nobody helped: an empty field or the word «сам», whatever letter the keyboard began it with */
export const helperIsSelf = (h) => blank(h) || String(h).trim().toLowerCase() === 'сам';

function headerParts(day, ctx, lang) {
  const he = lang === 'he';
  const p = ctx.projects.get(day.projectId) || {};
  const own = p.oneOff ? day.object
    : he ? `${p.nameHe || p.name} ${p.objectHe ?? ''}` : `${p.contractor ?? ''} ${p.object ?? ''}`;
  const where = String(own ?? '').trim() || ((he && p.nameHe) || p.name || '');   // no contractor and object: the project's name
  const helper = he ? (day.helperHe ?? p.helperHe) : (day.helper ?? p.helper);
  const who = helperIsSelf(helper) ? (he ? ' לבד' : lang === 'en' ? ' alone' : ' сам') : (he ? ` עם ${helper}` : lang === 'en' ? ` with ${helper}` : ` с ${helper}`);
  const hours = extraHoursOf(day);   // idea 012: at the end of the line with the place, in every report text
  const extra = hours ? ` — ${overtimeText(hours, lang)}` : '';
  return { date: dateText(day.date), place: `${where}${who}${extra}`.trim() };
}

// The line of a day off: «DD.MM.YYYY — выходной — Праздник»
const offLine = (day, lang) => dayOffLine(day, lang, dateText(day.date), en);

// One-line header «DD.MM.YYYY Contractor Project alone/with Helper» (month list); a day off is its own line
export function dohHeader(day, ctx, lang = 'ru') {
  if (isDayOff(day)) return offLine(day, lang);
  const { date, place } = headerParts(day, ctx, lang);
  return `${date}${DOH_FORMAT.oneLineSep}${place}`;
}

export function dayEntries(day, ctx) {
  return [...ctx.entries.values()].filter((e) => e.dayId === day.id)
    .sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
}

// Identical works of a day are written as one line with the sum (a cat7 pull in different places: 4 and 8 → 12).
// «Identical» — the same work, cable, note, culprit, minutes (the check result is not in the report); an entry with a delay, with free text
// or without a work stays a separate line. For works measured in time (min) the minutes are added up.
// Checks of one work share a line counted by units; with a note, minutes, a culprit or a delay an entry keeps a line of its own.
const delayed = (e) => [e.delayReason, e.delayCulprit, e.delayNote, e.delayMinutes].some((v) => !blank(v));
const ownCheckLine = (e) => delayed(e) || [e.note, e.minutes, e.culprit].some((v) => !blank(v));
const mergeKey = (e, ctx) => {
  if (e.workType === 'Текст' || !e.workId && e.workType !== 'Протяжка' || delayed(e)) return null;
  if (isCheckEntry(e, ctx)) return ownCheckLine(e) ? null : JSON.stringify([e.workType, e.workId]);
  const work = workOf(ctx, e.workId); const time = isTime(e, work);
  return JSON.stringify([e.workType, e.workId, e.cableId ?? '', e.culprit ?? '', e.note ?? '', time ? '' : (e.minutes ?? '')]);
};
// The figures of one line made of several entries of the same work (checks are counted by units, see checkCount)
function sumOf(list, ctx) {
  const e = list[0];
  if (isTime(e, workOf(ctx, e.workId))) return { minutes: round2(list.reduce((n, x) => n + num(x.minutes), 0)) };
  if (e.workType === 'Протяжка') { const f = list.map((x) => pullFigures(x, ctx)); return { pull: { count: round2(f.reduce((n, x) => n + x.count, 0)), meters: round2(f.reduce((n, x) => n + x.meters, 0)) } }; }
  return { shtuk: round2(list.reduce((n, x) => n + itogShtuk(x, ctx), 0)) };
}
/** One line for several entries of one work and result, as the app shows it (with the result): a row of the checks window in the day (checkday.js) */
export const groupLine = (list, ctx, lang = 'ru') => workLine(list[0], ctx, lang, { sum: isCheckEntry(list[0], ctx) ? { shtuk: checkCount(list, ctx) } : sumOf(list, ctx) });

export function dohLines(entries, ctx, lang = 'ru') {
  const groups = []; const byKey = new Map();
  for (const e of entries) {
    const k = mergeKey(e, ctx);
    if (k !== null && byKey.has(k)) byKey.get(k).list.push(e);
    else { const g = { list: [e] }; groups.push(g); if (k !== null) byKey.set(k, g); }
  }
  return groups.map(({ list }) => {
    const e = list[0];
    if (isCheckEntry(e, ctx) && !ownCheckLine(e)) {
      const shtuk = checkCount(list, ctx, entries.filter((x) => x.workId === e.workId && isCheckEntry(x, ctx) && ownCheckLine(x)));
      return shtuk === null ? '' : workLine(e, ctx, lang, { sum: { shtuk }, result: false });
    }
    if (list.length === 1) return reportLine(e, ctx, lang);
    return workLine(e, ctx, lang, { sum: sumOf(list, ctx), result: false });
  });
}

export function doh(day, ctx, lang = 'ru') {
  // a day off has no report: its line and the comment (so no caller prints an empty report)
  if (isDayOff(day)) return [offLine(day, lang), blank(day.comment) ? '' : String(day.comment)].filter(Boolean).join('\n');
  const { date, place } = headerParts(day, ctx, lang);
  const lines = dohLines(dayEntries(day, ctx), ctx, lang).filter((l) => l !== '');
  const blocks = [`${date}${DOH_FORMAT.headerSep}${place}`, ...lines];
  if (!blank(day.comment)) blocks.push(String(day.comment));
  return blocks.join(DOH_FORMAT.blockSep);
}

// The first two lines of the report: the date and the place of work (for the month's list of working days)
export function dohTop(day, ctx, lang = 'ru') {
  if (isDayOff(day)) return offLine(day, lang);
  const { date, place } = headerParts(day, ctx, lang);
  return `${date}${DOH_FORMAT.headerSep}${place}`;
}
