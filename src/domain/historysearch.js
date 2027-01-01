// The search in the change history: which events belong to a point, the old names of points, the words of an event, and what a change changed (spec 11 § 7.2, § 7.3).
// Pure. The names are read by src/domain/pointsearch.js; src/app/historyfind.js asks the storage for the events, src/app/views/history.js shows them.
// An event: { id, coll, docId, action, at, by, byName, before, after } — `before` and `after` are the whole record.
//
// Contents:
// - HISTORY_MAX, MAX_POINTS — the limits of a search
// - changedFields() — up to three changed fields of an update, by their names
// - isNameChange(), inPoints(), fitsQuery() — which events a question to the storage means
// - historyIndex(), readHistoryText() — the text of the field → points and words
// - searchEvents() — the events of a text, newest first
import { buildPointIndex, readNames } from './pointsearch.js';
import { fmtPanelPort } from './rack.js';

export const HISTORY_MAX = 2000;   // events one search or one period shows at most
export const MAX_POINTS = 40;      // with more points found the search asks to narrow the text (D9)
const SHOWN_FIELDS = 3;
const LONG = 40;                   // a longer value is not shown, only the name of its field

// ---------- what changed ----------
// field: [name] — only the name; [name, how] — with the values: 'text', 'count' (a list), 'panel', 'date', 'time' (minutes), or 'ref:<list>' (an id → nameOf);
// [name, 'flag', on, off] — the words of a yes/no field instead of its name; [name, 'setting'] — a box where «no» is not the same as never set
const POINTS_COUNT = ['точки', 'count'];
const OWN_NAMES = { name: ['название', 'text'], nameHe: ['название на иврите', 'text'], nameEn: ['название на английском', 'text'] };
const PARTS = { workIds: ['список работ'], devices: ['список устройств'], cables: ['список кабелей'] };
const SOLVED = { solvedAt: ['', 'flag', 'решена', 'снова открыта'] };
const FIELDS = {
  points: {
    label: ['название', 'text'], cabinet: ['шкаф', 'text'], typeId: ['тип', 'ref:types'], length: ['длина', 'text'], planName: ['имя в плане заказчика', 'text'], floor: ['этаж', 'text'],
    configId: ['конфигурация двери', 'ref:configs'], panel: ['порт в панели', 'panel'], port: ['порт в свитче', 'text'], delayReasonId: ['причина задержки', 'ref:delayReasons'],
    cableOverride: ['список кабелей'], cables: ['список кабелей'], devices: ['список устройств'], ownWorks: ['свои работы'], pos: ['место на чертеже'], piece: ['место на картинке'], note: ['примечание'],
    serial: ['серийный номер', 'text'], mac: ['MAC', 'text'], shHave: ['напечатанный шилют'], shStuck: ['поклеенный шилют'],
  },
  days: {
    date: ['дата', 'date'], off: ['', 'flag', 'выходной', 'рабочий день'], offReason: ['причина выходного'], offText: ['причина выходного'], helper: ['помощник', 'text'],
    helperHe: ['помощник на иврите', 'text'], object: ['объект', 'text'], extraHours: ['дополнительные часы', 'text'], comment: ['комментарий'],
  },
  entries: {
    pointIds: POINTS_COUNT, workId: ['вид работы', 'ref:catalog'], workType: ['тип работы', 'text'], cableId: ['кабель', 'ref:cables'], result: ['результат', 'text'], quantity: ['количество', 'text'],
    pullCount: ['сколько кабелей', 'text'], meters: ['метры', 'text'], minutes: ['время', 'time'], delayReason: ['причина задержки', 'ref:delayReasons'], delayCulprit: ['виновник задержки', 'ref:culprits'],
    delayMinutes: ['время задержки', 'time'], delayNote: ['комментарий к задержке'], culprit: ['виновник', 'ref:culprits'], deviceIds: ['список устройств'], note: ['приписка'], dayId: ['день записи'],
  },
  journal: { editDate: ['дата', 'date'], editWorkId: ['вид работы', 'ref:catalog'] },
  todos: { done: ['', 'flag', 'сделано', 'снова не сделано'], text: ['текст'], due: ['срок', 'date'], dueTime: ['срок', 'text'] },
  notes: { title: ['заголовок', 'text'], text: ['текст'] },
  contacts: { name: ['имя', 'text'], nameHe: ['имя на иврите', 'text'], roleName: ['роль', 'text'], phone: ['телефон', 'text'], note: ['заметка'], fav: ['', 'flag', 'в избранном', 'не в избранном'] },
  pulls: {
    pointIds: POINTS_COUNT, finished: ['протянуто точек', 'count'], finishedAt: ['', 'flag', 'завершена', 'снова не завершена'], name: ['название', 'text'], base: ['метры до шкафа', 'text'],
    meters: ['метраж'], kept: ['метраж'], drawingId: ['чертёж'], checked: ['отмечено точек', 'count'],
  },
  problemMarks: { ...SOLVED, problemId: ['вид проблемы'], descId: ['описание'], text: ['описание'], solverId: ['кому решать'], solverRoleId: ['кому решать'], solverRole: ['кому решать'] },
  photos: { arrows: ['стрелки'], place: ['место на чертеже'], pointId: ['точка'], markId: ['проблема'], gone: ['', 'flag', 'файл стёрт', 'файл есть'] },
  cableFaults: { ...SOLVED, side: ['сторона'], cut: ['жилы'], pin: ['жилы'], shorts: ['жилы'], std: ['текен', 'text'], note: ['примечание'] },
  catalog: { ...OWN_NAMES, workType: ['тип работы', 'text'], unit: ['единица измерения', 'text'], forTypes: ['типы точек'], planColour: ['учёт в готовности точки', 'setting'], multiplier: ['множитель', 'text'] },
  types: { ...OWN_NAMES, ...PARTS, group: ['группа', 'text'], color: ['цвет'], stages: ['этапы'], installMode: ['работы установки'], installWorkIds: ['работы установки'] },
  devices: { ...OWN_NAMES, ...PARTS, doorPart: ['часть двери'], short: ['короткое имя', 'text'], color: ['цвет'] },
  cables: { ...OWN_NAMES, workIds: PARTS.workIds, accounting: ['учёт', 'text'], color: ['цвет'] },
  configs: { ...OWN_NAMES, components: ['список устройств'] },
};
const ANY = { ...OWN_NAMES, deleted: ['', 'flag', 'удаление', 'возвращение'] };

const isObj = (v) => v !== null && typeof v === 'object';
const blank = (v) => v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && !v.length);
// the same value whatever the order of the keys inside: a record read back from the server may hold them in another order
const stable = (v) => JSON.stringify(v, (_, x) => (isObj(x) && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));
const same = (a, b) => (blank(a) && blank(b)) || stable(a) === stable(b);

const two = (n) => String(n).padStart(2, '0');
const VALUES = {
  text: (v) => (isObj(v) ? null : String(v)),
  count: (v) => (Array.isArray(v) ? String(v.length) : null),
  panel: (v) => (Array.isArray(v) ? v.map((x) => fmtPanelPort(x)).filter(Boolean).join(', ') : null),
  date: (v) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(v)); return m ? `${m[3]}.${m[2]}.${m[1]}` : null; },
  time: (v) => (Number.isFinite(Number(v)) ? `${Math.floor(v / 60)}:${two(Math.round(v % 60))}` : null),
};
/**
 * What an update changed → { fields: [{ name, from, to }], more }: at most three fields in the order of the table above, more — how many others.
 * from and to are texts, «» — the field was empty; both null — only the name is shown (a long text, a list, a place). A flag is { name } alone, in its own words.
 * Fields without a name here are left out. nameOf(list, id) → the name of a work, a door configuration…; null when it is not known.
 */
export function changedFields(coll, before, after, nameOf = () => null) {
  if (!before || !after) return { fields: [], more: 0 };
  const out = []; const seen = new Set();
  Object.entries({ ...FIELDS[coll], ...ANY, ...FIELDS[coll] }).forEach(([key, [name, how, on, off]]) => {
    const a = before[key]; const b = after[key]; if (how === 'setting' ? (a ?? true) === (b ?? true) : same(a, b)) return;
    if (how === 'flag') { if (blank(a) !== blank(b)) out.push({ name: blank(b) ? off : on, from: null, to: null }); return; }
    if (seen.has(name)) return; seen.add(name);
    const show = !how || how === 'setting' ? () => null : how.startsWith('ref:') ? (v) => nameOf(how.slice(4), v) : VALUES[how];
    const text = (v) => (how === 'count' ? show(v || []) : blank(v) ? '' : show(v));
    const from = text(a); const to = text(b);
    // two different values that read the same («3» and 3, a port of another section) say nothing as values
    const values = from !== null && to !== null && from !== undefined && to !== undefined && from.length <= LONG && to.length <= LONG && (from !== to || how === 'count');
    out.push(values ? { name, from, to } : { name, from: null, to: null });
  });
  return { fields: out.slice(0, SHOWN_FIELDS), more: Math.max(0, out.length - SHOWN_FIELDS) };
}

// ---------- which events ----------
/** An event that gave a point another name */
export const isNameChange = (e) => e.coll === 'points' && e.action === 'update' && !!e.before?.label && !!e.after?.label && e.before.label !== e.after.label;

// The points of a pull that an event put in, took out or finished (D10): a pull is saved at every step, and the other saves do not concern its points
function pullTouches(e, ids) {
  const has = (d, key, id) => !!d && !d.deleted && (d[key] || []).includes(id);
  return [...ids].some((id) => has(e.before, 'pointIds', id) !== has(e.after, 'pointIds', id) || has(e.before, 'finished', id) !== has(e.after, 'finished', id));
}
/** Whether an event belongs to one of the points (ids — a Set), § 7.3 rule 2. A journal row made by an entry does not: the entry stands for it */
export function inPoints(e, ids) {
  const either = (test) => [e.before, e.after].some((d) => !!d && test(d));
  switch (e.coll) {
    case 'points': return ids.has(e.docId);
    case 'entries': return either((d) => (d.pointIds || []).some((id) => ids.has(id)));
    case 'journal': return either((d) => ids.has(d.pointId)) && !either((d) => d.entryId);
    case 'pulls': return pullTouches(e, ids);
    default: return either((d) => ids.has(d.pointId));
  }
}
// Everything a search by words alone looks at (rule 4)
const inWords = (e) => !['points', 'journal', 'pulls', 'history'].includes(e.coll);
/** Whether an event answers a question to the storage: { names: true } — changed names, { words: true } — all that words look at, { points: [ids] } */
export function fitsQuery(e, query) {
  if (query.names) return isNameChange(e);
  if (query.words) return inWords(e);
  return inPoints(e, new Set(query.points));
}

// ---------- the text of the field ----------
/**
 * The names a history search knows: of the living points, the deleted ones and the old names from `changes` (events of isNameChange).
 * points — every point record, deleted ones too. An item of the index has the id of its point; a point the phone no longer has is known by its changes only.
 */
export function historyIndex(points, changes) {
  const byId = new Map(points.map((p) => [p.id, p])); const items = [];
  points.forEach((p) => items.push(p.deleted ? { id: p.id, label: p.label, cabinet: p.cabinet, planName: p.planName, past: true } : p));
  const seen = new Set(points.map((p) => `${p.id}|${p.label}`));
  changes.forEach((e) => [e.before.label, e.after.label].forEach((label) => {
    const key = `${e.docId}|${label}`; if (seen.has(key)) return; seen.add(key);
    items.push({ id: e.docId, label, cabinet: byId.get(e.docId)?.cabinet, past: true });
  }));
  return buildPointIndex(items, { isPast: (p) => !!p.past });
}
/** The text of the field → { parts: [{ ids, words, missed }], ids } — ids: a Set of points, null in a part without a name; or null when there is nothing to look for */
export function readHistoryText(index, text) {
  const parts = readNames(index, text).map((r) => ({ ids: r.points && new Set(r.points.map((p) => p.id)), words: r.words, missed: r.missed }))
    .filter((r) => r.ids || r.words.length);
  return parts.length ? { parts, ids: new Set(parts.flatMap((r) => [...(r.ids || [])])) } : null;
}

const plain = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е');
const newestFirst = (a, b) => (Number(b.at) || 0) - (Number(a.at) || 0) || (String(a.id) < String(b.id) ? 1 : -1);
/**
 * The events of a text → { rows, missed }: the parts add up, newest first. textOf(event) — the text of its row and its author.
 * Beside a name the words narrow its events; a word that is in none of them is talk around the name and goes to `missed`, as in the search of points.
 * rules — which events belong to points and which ones words alone look at; the deleted list (deletedlist.js) has its own.
 */
export function searchEvents(events, parts, textOf, rules = { belongs: inPoints, inWords }) {
  const found = new Set(); const missed = []; const texts = new Map();
  const has = (e, word) => { if (!texts.has(e)) texts.set(e, plain(textOf(e))); return texts.get(e).includes(plain(word)); };
  parts.forEach((part) => {
    missed.push(...part.missed);
    let list;
    if (part.ids) {
      list = part.ids.size ? events.filter((e) => rules.belongs(e, part.ids)) : [];
      part.words.forEach((w) => { const s = list.filter((e) => has(e, w)); if (s.length) list = s; else missed.push(w); });
    } else {
      list = events.filter((e) => rules.inWords(e) && part.words.every((w) => has(e, w)));
      if (!list.length) missed.push(part.words.join(' '));
    }
    list.forEach((e) => found.add(e));
  });
  return { rows: [...found].sort(newestFirst), missed: [...new Set(missed)] };
}
