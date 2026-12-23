// Cables of a point as separate things: the state of every cat7 cable (checked, faulty, unknown), its faults, and which works check and label it (ADR 0025).
// A cable is named by its index in the point, from 0 (CONTEXT.md, «Cable index»). Faults live in the project subcollection `cableFaults`
// (`ctx.faultsByPoint`, built by context.js); what is wrong with the cable is marked on its RJ45 connector: the wires and their colours, cut, swapped and shorted wires, the marks in words and the lines of the management sheet (report.js).
// Pure and without imports: compose.js, status.js, context.js and merge.js build on it; the marks are drawn by src/app/views/faultwindow.js.

export const BAD_RESULT = 'Не работает';

// An open fault: not solved and not deleted
export const isOpenFault = (f) => !!f && !f.deleted && !f.solvedAt;

// The order of a point's faults: open first by marking time, newest first; then closed by closing time, newest first
export function sortFaults(faults) {
  return [...faults].sort((a, b) => {
    const oa = isOpenFault(a); const ob = isOpenFault(b);
    if (oa !== ob) return oa ? -1 : 1;
    return oa ? (b.markedAt || 0) - (a.markedAt || 0) : (b.solvedAt || 0) - (a.solvedAt || 0);
  });
}

// Journal rows, the latest first: by date, then by the time of the record, then by the order in the journal
export function latestFirst(a, b) {
  const da = a.date || ''; const db = b.date || '';
  if (da !== db) return da < db ? 1 : -1;
  return (b.at || 0) - (a.at || 0) || (b.order || 0) - (a.order || 0);
}

/**
 * The latest journal row that covers each cable i < n, or null: the record that decides its state. rows — the journal rows of the cable check work, faults — the point's faults.
 * A row covers: the cables of `idx`; without it, a failed row that has details (faults with `coversEntry` = its entry) — the cables of those faults;
 * otherwise the cables of `reach` (compose.js: the entry names some of the devices), and without it every cable.
 */
export function decidingRows(rows, faults, n) {
  const list = (faults || []).filter((f) => f && !f.deleted);
  const cover = [...(rows || [])].sort(latestFirst).map((r) => {
    if (r.idx) return { r, on: new Set(r.idx) };
    const details = r.result === BAD_RESULT && r.entryId ? list.filter((f) => f.coversEntry === r.entryId) : [];
    if (details.length) return { r, on: new Set(details.map((f) => f.i)) };
    return { r, on: r.reach ? new Set(r.reach) : null };
  });
  return Array.from({ length: Math.max(0, n || 0) }, (_, i) => cover.find(({ on }) => !on || on.has(i))?.r ?? null);
}

/**
 * The state of each cable i < n: 'ok' | 'bad' | null. An open fault makes its cable bad whatever is recorded later;
 * otherwise the latest row that covers the cable decides («Не работает» — bad, anything else — ok).
 */
export function cableStates(rows, faults, n) {
  const open = new Set((faults || []).filter(isOpenFault).map((f) => f.i));
  return decidingRows(rows, faults, n).map((r, i) => (open.has(i) || r?.result === BAD_RESULT ? 'bad' : r ? 'ok' : null));
}

/**
 * The check works whose latest row is «Не работает» → Set of work ids. rows — the point's rows of the type «Проверка».
 * The cable check work is judged by its cables: any bad cable, not by its latest row.
 */
export function badWorksOf(rows, cableWorkId, states) {
  const out = new Set(); const seen = new Set();
  [...rows].sort(latestFirst).forEach((r) => {
    if (r.workId === cableWorkId || seen.has(r.workId)) return;
    seen.add(r.workId);
    if (r.result === BAD_RESULT) out.add(r.workId);
  });
  if (cableWorkId && states.includes('bad')) out.add(cableWorkId);
  return out;
}

/**
 * The point's check result: «Не работает» while a check work is failed or a fault is open (also a fault of a cable the point no longer has);
 * otherwise the result of the latest check row. A failed row that no longer covers any cable does not count.
 */
export function checkResultOf(rows, badWorks, faults) {
  if (badWorks.size || (faults || []).some(isOpenFault)) return BAD_RESULT;
  const last = [...rows].sort(latestFirst)[0]?.result;
  return last === BAD_RESULT ? undefined : last;
}

/**
 * Which work checks the cables of a composite point and which one labels them → { workId, labelWorkId } (null when there is none).
 * kinds — the ids of the point's cat7 cable kinds, tasks — the point's tasks (own works applied). The first active work of the type among the works
 * of the cable kind that the point has as a task; for labels, when the cable has none, the first active «Шилют» task of the point.
 */
export function cableWorksOf(kinds, tasks, ctx) {
  const mine = new Set(tasks.map((t) => t.workId).filter(Boolean));
  const fits = (id, type) => { const w = ctx.catalog.get(id); return !!w && w.active !== false && w.workType === type && mine.has(id); };
  const ofCable = kinds.flatMap((k) => ctx.cables.get(k)?.workIds || []);
  const first = (type) => ofCable.find((id) => fits(id, type)) ?? null;
  return {
    workId: first('Проверка'),
    labelWorkId: kinds.length ? first('Шилют') ?? tasks.find((t) => t.workId && fits(t.workId, 'Шилют'))?.workId ?? null : null,
  };
}
/** The same for a legacy point with cat7 cables: the first active work of the type whose `forTypes` has the point's type */
export function legacyCableWorks(typeId, ctx) {
  const first = (type) => [...ctx.catalog.values()].find((w) => w.active !== false && w.workType === type && (w.forTypes || []).includes(typeId))?.id ?? null;
  return { workId: first('Проверка'), labelWorkId: first('Шилют') };
}

/** The test mark of the panel port of cable i: the state of its own cable; a point whose cables have no check work keeps the mark of the whole point → 'ok' | 'bad' | null */
export function portCheck(info, i) {
  const { workId, states = [] } = info.cables7 || {};
  if (workId || states.includes('bad')) return states[i] ?? null;
  return info.checkResult === BAD_RESULT ? 'bad' : info.checked ? 'ok' : null;
}

// ---------- the marks of a fault ----------
// Wires are numbered 1–8 as in the connector, the shield is 9 and shown as «S». Marks are { cut: [wires], pin: [the wire at contact 1, 2 … 8] or null when nothing is swapped, shorts: [{ w: [wires] }] }.
// Every operation returns new marks and leaves the given ones as they were.
export const SHIELD = 9;
export const WIRES = [1, 2, 3, 4, 5, 6, 7, 8, SHIELD];
export const wireName = (w) => (w === SHIELD ? 'S' : String(w));

const COMMON = { 4: 'blue', 5: 'white-blue', 7: 'white-brown', 8: 'brown', [SHIELD]: 'gray' };
/** The colour of every wire by the wiring standard: T568A and T568B differ only in the green and orange pairs */
export const WIRE_COLOURS = {
  A: { ...COMMON, 1: 'white-green', 2: 'green', 3: 'white-orange', 6: 'orange' },
  B: { ...COMMON, 1: 'white-orange', 2: 'orange', 3: 'white-green', 6: 'green' },
};
/** The wiring standard of a project: B unless it says A */
export const wiringStdOf = (project) => (project?.wiringStd === 'A' ? 'A' : 'B');

const STRAIGHT = [1, 2, 3, 4, 5, 6, 7, 8];
const ascending = (list) => [...list].sort((a, b) => a - b);
/** The contact where a wire sits; the shield is never swapped */
export const contactOf = (pin, wire) => (pin && wire !== SHIELD ? pin.indexOf(wire) + 1 : wire);

/** Cuts the wire, or makes a cut one whole again */
export function toggleCut(marks, wire) {
  return { ...marks, cut: marks.cut.includes(wire) ? marks.cut.filter((w) => w !== wire) : ascending([...marks.cut, wire]) };
}
/** Two wires change places in the connector; the same pair again puts them back. The shield does not take part */
export function swapWires(marks, a, b) {
  if (a === b || a === SHIELD || b === SHIELD) return marks;
  const pin = (marks.pin || STRAIGHT).map((w) => (w === a ? b : w === b ? a : w));
  return { ...marks, pin: pin.every((w, k) => w === k + 1) ? null : pin };
}
/** Shorts two wires: their groups become one. Two wires of one group: b leaves it, and a group of one wire is gone */
export function toggleShort(marks, a, b) {
  if (a === b) return marks;
  const groupOf = (w) => marks.shorts.find((s) => s.w.includes(w));
  const ga = groupOf(a); const gb = groupOf(b);
  if (ga && ga === gb) return { ...marks, shorts: marks.shorts.map((s) => (s === ga ? { w: s.w.filter((w) => w !== b) } : s)).filter((s) => s.w.length > 1) };
  const joined = ascending(new Set([a, b, ...(ga?.w || []), ...(gb?.w || [])]));
  return { ...marks, shorts: [...marks.shorts.filter((s) => s !== ga && s !== gb), { w: joined }] };
}

/** The swapped wires as groups: two that changed places — [1, 2], a longer cycle — [1, 3, 5] */
export function swapGroups(pin) {
  const seen = new Set(); const groups = [];
  (pin || []).forEach((_, k) => {
    const group = [];
    for (let w = k + 1; !seen.has(w); w = pin[w - 1]) { seen.add(w); group.push(w); }
    if (group.length > 1) groups.push(ascending(group));
  });
  return groups;
}

const WORDS = {
  ru: { cut: 'порезан', swap: 'перепутан', short: 'кецер' },
  en: { cut: 'cut', swap: 'swapped', short: 'shorted' },
  he: { cut: 'חתוך', swap: 'מוצלב', short: 'קצר' },
};
/** Which kinds of marks a fault has, in words: «порезан, перепутан, кецер»; no marks — '' */
export function faultKinds({ cut = [], pin = null, shorts = [] }, lang = 'ru') {
  const words = WORDS[lang] || WORDS.ru;
  return [cut.length && words.cut, pin && words.swap, shorts.length && words.short].filter(Boolean).join(', ');
}
/**
 * The marks in words: «порезан: 3 · перепутан: 1→2, 2→1 · кецер: 1–6» (1→2: wire 1 sits at contact 2); no marks — ''.
 * In Hebrew the numbers are joined by a plain hyphen and swapped wires are given as groups («1-2»): a dash or an arrow turns the numbers round in a right-to-left line (coding standard 16).
 */
export function marksLine({ cut = [], pin = null, shorts = [] }, lang = 'ru') {
  const words = WORDS[lang] || WORDS.ru; const he = lang === 'he';
  const joined = (group) => group.map(wireName).join(he ? '-' : '–');
  const swapped = he ? swapGroups(pin).map(joined) : pin ? STRAIGHT.filter((w) => contactOf(pin, w) !== w).map((w) => `${w}→${contactOf(pin, w)}`) : [];
  return [[words.cut, cut.map(wireName)], [words.swap, swapped], [words.short, shorts.map((s) => joined(s.w))]]
    .filter(([, list]) => list.length).map(([word, list]) => `${word}: ${list.join(', ')}`).join(' · ');
}

// ---------- the management sheet ----------
const SHEET_WORDS = {
  ru: { cable: 'Кабель', rack: 'ошибка в шкафу', field: 'ошибка на шетахе', dash: '—', bad: 'не работает', shield: 'экран',
    cut: (w) => `порезан ${w}`, cutMany: (w) => `порезаны ${w}`, cutShield: 'порезан экран', swap: 'перепутаны', short: 'кецер' },
  he: { cable: 'כבל', rack: 'תקלה בארון', field: 'תקלה בשטח', dash: '–', bad: 'לא תקין', shield: 'סיכוך',
    cut: (w) => `גיד ${w} חתוך`, cutMany: (w) => `גידים ${w} חתוכים`, cutShield: 'סיכוך חתוך', swap: 'גידים מוצלבים', short: 'קצר' },
};
/**
 * A line of the «Проблема» column of the management sheet (spec 10 § 8), lang 'ru' | 'he'. fault — an open fault { name, side, cut, pin, shorts }, or a failed check
 * without details: { name } for the cable check, { work } (the work's name) for another check. name — the full name of the cable; the owner's note is not sent.
 * Wire numbers are joined by a plain hyphen in both languages and swapped wires are given as groups (coding standard 16).
 */
export function faultLine(fault, lang = 'ru') {
  const t = SHEET_WORDS[lang] || SHEET_WORDS.ru;
  if (fault.work) return `${fault.work}: ${t.bad}`;
  const head = `${t.cable} ${fault.name}`;
  if (!fault.side) return `${head}: ${t.bad}`;
  const { cut = [], pin = null, shorts = [] } = fault;
  const wires = cut.filter((w) => w !== SHIELD);
  const wire = (w) => (w === SHIELD ? t.shield : String(w));
  const kinds = [
    wires.length && (wires.length > 1 ? t.cutMany : t.cut)(wires.join(', ')),
    cut.includes(SHIELD) && t.cutShield,
    pin && `${t.swap} ${swapGroups(pin).map((g) => g.join('-')).join(', ')}`,
    shorts.length && `${t.short} ${shorts.map((s) => s.w.map(wire).join('-')).join(', ')}`,
  ].filter(Boolean).join(', ');
  return `${head}: ${fault.side === 'field' ? t.field : t.rack}${kinds ? ` ${t.dash} ${kinds}` : ''}`;
}
