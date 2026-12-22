// Composition of points from devices (the composite model): tasks, stages and statuses of a point computed from cables, devices and its type.
// Cable (cables) — the cable kind and the works every cable requires (cat7: keystone termination, termination in the rack, checking, port labels).
// Device (devices) — cables (0..n kinds with counts) + its own works (installing a door accessory etc.).
// Point type (types) — the default composition: devices: [{ deviceId, count }] + works for the whole point (workIds, e.g. checking a door).
// A point may have its own composition (point.devices). A type without the devices field works the old way (status.js).
// A work in a report is marked on a point; entry.deviceIds (if present) — only for those devices, entry.cableId — only that cable kind.
// Built on doorcfg.js, points.js and cablefaults.js (the state of every cat7 cable, ADR 0025); used by status.js, doh.js, merge.js and ownworks.js.

import { doorCfgOf } from './doorcfg.js';
import { cablesCountOf } from './points.js';
import { BAD_RESULT, cableStates, decidingRows, badWorksOf, checkResultOf, cableWorksOf } from './cablefaults.js';

const blank = (v) => v === undefined || v === null || v === '';
const maxDate = (rows) => rows.reduce((m, r) => (r.date && (!m || r.date > m) ? r.date : m), '');
export const STAGES = ['Протяжка', 'Хивут', 'Установка', 'Проверка', 'Шилют'];

export const isComposedType = (type) => Array.isArray(type?.devices) || (Array.isArray(type?.cables) && type.cables.length > 0);
// The point's composition: its own or from the type; null — the old scheme
export function compositionOf(point, ctx) {
  const type = ctx.types.get(point.typeId);
  if (Array.isArray(point.devices)) return point.devices;
  const cfg = doorCfgOf(point, ctx); if (cfg) return cfg.devices;   // a door with a configuration: the composition comes from it
  return isComposedType(type) ? (type.devices || []) : null;
}
const cleanList = (list) => (Array.isArray(list) ? list : [])
  .filter((c) => c && !blank(c.cable) && Number(c.count) > 0).map((c) => ({ cable: String(c.cable), count: Number(c.count) }));
// Cables of the point itself (not of its devices): for example a door where 4 door accessories sit on one cable. The point's own or from the type.
export const POINT_CABLES = '#';
export function pointCablesOf(point, ctx) {
  const type = ctx.types.get(point.typeId);
  return cleanList(Array.isArray(point.cables) ? point.cables : type?.cables);
}
// The point's devices as a list [{ deviceId, count, dev }] + the «point's cables» as the device '#'
// point.cableOverride: [{ cable, count }] — the point's own cables as a whole (instead of the devices' and the type's cables), e.g. «RJ45 X2» = 2 cables
const hasOverride = (point) => Array.isArray(point?.cableOverride);
function partsOf(point, ctx, comp) {
  // for a door with a configuration the cables come from the configuration (for the whole door), not from the devices
  const cfgCables = !hasOverride(point) && !Array.isArray(point.devices) ? doorCfgOf(point, ctx)?.cables : null;
  // a point's device may be changed: its own cables (cables) and/or works (workIds) instead of those set in «Устройства»
  const parts = (comp || []).map((e) => {
    const base = ctx.devices?.get(e.deviceId);
    const dev = base && { ...base, cables: Array.isArray(e.cables) ? e.cables : base.cables, workIds: Array.isArray(e.workIds) ? e.workIds : base.workIds };
    return { deviceId: e.deviceId, count: Number(e.count) || 0, dev: dev && (hasOverride(point) || cfgCables) ? { ...dev, cables: [] } : dev };
  }).filter((x) => x.dev && x.count > 0);
  const pc = hasOverride(point) ? cleanList(point.cableOverride) : cfgCables ? cleanList(cfgCables) : pointCablesOf(point, ctx);
  if (pc.length) parts.push({ deviceId: POINT_CABLES, count: 1, dev: { name: 'Кабели точки', cables: pc, workIds: [] } });
  return parts;
}
export const partName = (ctx, deviceId) => (deviceId === POINT_CABLES ? 'Кабели точки' : ctx.devices?.get(deviceId)?.name || deviceId);

// The point's tasks: [{ key, stage, deviceId, cable?, workId?, qty }]
export function tasksOf(point, ctx, comp = compositionOf(point, ctx)) {
  const type = ctx.types.get(point.typeId);
  const tasks = [];
  partsOf(point, ctx, comp).forEach(({ deviceId, count: n, dev }) => {
    const workQty = new Map(); // workId → quantity (cable works — per cable)
    const addWork = (w, q) => workQty.set(w, (workQty.get(w) || 0) + q);
    cleanList(dev.cables).forEach((c) => {
      tasks.push({ key: `${deviceId}|pull|${c.cable}`, stage: 'Протяжка', deviceId, cable: c.cable, qty: n * c.count });
      (ctx.cables.get(c.cable)?.workIds || []).forEach((w) => addWork(w, n * c.count));
    });
    // a device work that already comes from its cable is not counted a second time (the lower level wins)
    (dev.workIds || []).forEach((w) => { if (!workQty.has(w)) addWork(w, n); });
    workQty.forEach((qty, workId) => {
      const work = ctx.catalog.get(workId); if (!work) return;
      tasks.push({ key: `${deviceId}|${workId}`, stage: work.workType, deviceId, workId, qty });
    });
  });
  const fromParts = new Set(tasks.map((t) => t.workId).filter(Boolean));
  (type?.workIds || []).forEach((workId) => {
    const work = ctx.catalog.get(workId); if (!work || fromParts.has(workId)) return;  // the point's device/cable already has it
    tasks.push({ key: `*|${workId}`, stage: work.workType, deviceId: null, workId, qty: 1 });
  });
  return applyOwnWorks(tasks, point, ctx, cablesTotalOf(point, ctx, comp));
}

// ---------- the point's own set of works ----------
// point.ownWorks: [{ workId, qty, per? }] — on top of what comes from the type, devices and cables:
// a work is added if it is missing; the quantity replaces the one computed from the composition; qty 0 — the work is removed from the point;
// per: 'cable' — qty per cable of the point (a double controller has 2 cables → 2 pieces, a single one — 1).
export const OWN_STAGES = ['Хивут', 'Установка', 'Проверка', 'Шилют'];
export const ownWorksOf = (point) => (Array.isArray(point?.ownWorks) ? point.ownWorks : [])
  .filter((x) => x && !blank(x.workId) && Number(x.qty) >= 0);
export const cablesTotalOf = (point, ctx, comp = compositionOf(point, ctx)) => composedCables(point, ctx, comp || []).reduce((n, c) => n + c.count, 0);
export const ownQty = (own, cablesTotal) => (own.per === 'cable' ? Number(own.qty) * cablesTotal : Number(own.qty));
function applyOwnWorks(tasks, point, ctx, cablesTotal) {
  const own = ownWorksOf(point); if (!own.length) return tasks;
  let out = tasks;
  own.forEach((o) => {
    const work = ctx.catalog.get(o.workId); if (!work || !OWN_STAGES.includes(work.workType)) return;
    const cur = out.filter((t) => t.workId === o.workId);
    out = out.filter((t) => t.workId !== o.workId);
    const qty = ownQty(o, cablesTotal); if (!(qty > 0)) return;
    // a work of a single device stays with it (the devices' ticks in the report), otherwise it is for the whole point
    const one = cur.length === 1 ? cur[0] : null;
    out.push({ key: one ? one.key : `+|${o.workId}`, stage: work.workType, deviceId: one ? one.deviceId : null, workId: o.workId, qty, own: true });
  });
  return out;
}

// The point's cables by kind: [{ cable, count }]
export function composedCables(point, ctx, comp = compositionOf(point, ctx)) {
  const out = [];
  partsOf(point, ctx, comp).forEach(({ count, dev }) => {
    cleanList(dev.cables).forEach((c) => {
      const q = count * c.count; if (q <= 0) return;
      const x = out.find((o) => o.cable === c.cable);
      if (x) x.count += q; else out.push({ cable: c.cable, count: q });
    });
  });
  return out;
}

const forDevice = (row, deviceId) => !row.deviceIds?.length || deviceId === null || row.deviceIds.includes(deviceId);
// Journal rows that close a task
export function rowsForTask(task, rows, kinds) {
  if (task.stage === 'Протяжка' && task.cable) {
    return rows.filter((r) => r.action === 'Протяжка' && forDevice(r, task.deviceId)
      && (!r.cableId || r.cableId === task.cable || !kinds.includes(r.cableId)));
  }
  return rows.filter((r) => r.workId === task.workId && forDevice(r, task.deviceId));
}

// Port labels by ports: rows with a number of ports (the «Поклеил» button on some of the ports) close the task only when the number of cat7 ports is reached
export const isPortCable = (id) => /cat\s*-?\s*7/i.test(String(id || ''));
export function doneByPorts(task, hit, cableList) {
  if (task.stage !== 'Шилют') return true;
  const part = hit.filter((r) => r.ports != null);
  if (!part.length || hit.some((r) => r.ports == null)) return true;
  const total = portCablesIn(cableList);
  // rows that name their ports count each port once (after a point merge two rows may name the same one)
  const named = new Set(part.flatMap((r) => r.idx || []));
  return !total || named.size + part.filter((r) => !r.idx).reduce((n, r) => n + Number(r.ports || 0), 0) >= total;
}
// How many cat7 cables a list of cables [{ cable, count }] has
export const portCablesIn = (cableList) => (cableList || []).filter((c) => isPortCable(c.cable)).reduce((n, c) => n + c.count, 0);
// Which device each cat7 cable of a composite point belongs to: [deviceId by cable index]
function cableOwners(point, ctx, comp, cableList) {
  const parts = partsOf(point, ctx, comp);
  return cableList.filter((c) => isPortCable(c.cable)).flatMap(({ cable }) => parts.flatMap(({ deviceId, count, dev }) => {
    const n = count * cleanList(dev.cables).filter((c) => c.cable === cable).reduce((s, c) => s + c.count, 0);
    return Array.from({ length: n }, () => deviceId);
  }));
}
// A row of the cable check whose entry names devices reaches only their cables (`reach`). A failed one that names no device with cables stays for the whole point.
function withReach(row, owners) {
  if (row.idx || !row.deviceIds?.length) return row;
  const reach = owners.map((d, i) => (row.deviceIds.includes(d) ? i : -1)).filter((i) => i >= 0);
  return reach.length || row.result !== BAD_RESULT ? { ...row, reach } : row;
}
// The cat7 cables a check entry reaches when it names devices (as `withReach` does for a journal row); null — every cable
export function reachedCables(point, ctx, entry) {
  const comp = compositionOf(point, ctx);
  if (!comp || !entry.deviceIds?.length || tasksOf(point, ctx, comp).some((t) => t.workId === entry.workId && t.deviceId === null)) return null;
  const reach = cableOwners(point, ctx, comp, composedCables(point, ctx, comp)).map((d, i) => (entry.deviceIds.includes(d) ? i : -1)).filter((i) => i >= 0);
  return reach.length ? reach : null;
}
// Summary of a composite point in the same form as pointInfo of the old scheme (+ tasks, stages)
export function composedInfo(point, ctx, comp) {
  const rows = ctx.journalByPoint.get(point.id) || [];
  const cableList = composedCables(point, ctx, comp);
  const kinds = cableList.map((c) => c.cable);
  const plain = tasksOf(point, ctx, comp);
  // the cat7 cables: their check and label works and the state of each one
  const faults = ctx.faultsByPoint?.get(point.id) || [];
  const works = cableWorksOf(kinds.filter(isPortCable), plain, ctx);
  const owners = cableOwners(point, ctx, comp, cableList);
  const wholePoint = plain.some((t) => t.workId === works.workId && t.deviceId === null);   // the check is one task for all the devices
  const cableRows = works.workId ? rows.filter((r) => r.workId === works.workId).map((r) => (wholePoint ? r : withReach(r, owners))) : [];
  const states = cableStates(cableRows, faults, owners.length);
  const tasks = plain.map((t) => {
    const hit = rowsForTask(t, rows, kinds);
    const mine = t.workId === works.workId ? states.filter((_, i) => t.deviceId === null || owners[i] === t.deviceId) : [];
    // the cable check is done when each cable of the task has a state; a device without cat7 cables — as any other work
    const done = mine.length ? mine.every(Boolean) : hit.length > 0 && doneByPorts(t, hit, cableList);
    return { ...t, done, date: maxDate(hit) };
  });
  const stage = (s) => {
    const list = tasks.filter((t) => t.stage === s);
    const done = list.filter((t) => t.done).length;
    return { total: list.length, done, date: list.length && done === list.length ? list.reduce((m, t) => (t.date > m ? t.date : m), '') : '' };
  };
  const st = Object.fromEntries(STAGES.map((s) => [s, stage(s)]));
  const stages = STAGES.filter((s) => st[s].total > 0);

  // faulty: any check work whose latest row is «Не работает» (the cable check — any of its cables)
  const checks = rows.filter((r) => r.action === 'Проверка');
  const badWorks = badWorksOf(checks, works.workId, states);
  const checkResult = checkResultOf(checks, badWorks, faults);

  const pulled = st['Протяжка'].date; const hived = st['Хивут'].date; const checked = st['Проверка'].date; const shilut = st['Шилют'].date;
  const ins = st['Установка'];
  const install = !ins.total || !ins.done ? '' : ins.done >= ins.total ? 'Установлено' : `Установлено ${ins.done}/${ins.total}`;
  const pullDone = st['Протяжка'].done; const pullTotal = st['Протяжка'].total;

  let status;
  if (checkResult === 'Не работает') status = 'Неисправна';
  else if (checked) status = 'Проверена';
  else if (install === 'Установлено') status = 'Установлена';
  else if (install) status = install;
  else if (hived) status = 'Захивучена';
  else if (pulled) status = 'Протянута';
  else if (pullDone) status = `Протянуто ${pullDone}/${pullTotal}`;
  else if (!blank(point.length)) status = 'Посчитана';
  else status = 'Новая';
  const statusHe = checkResult === 'Не работает' ? 'תקלה' : checked ? 'נבדק' : install === 'Установлено' ? 'הותקן'
    : hived ? 'חווט' : pulled ? 'נמשך' : pullDone ? `נמשך חלקית ${pullDone}/${pullTotal}` : 'טרם נמשך';
  const installHe = install === 'Установлено' ? 'הותקן' : install ? `הותקן חלקית ${ins.done}/${ins.total}` : '';
  const cables = cableList.reduce((n, c) => n + c.count, 0);
  const round2 = (x) => Math.round((Number(x) + Number.EPSILON) * 100) / 100;
  return {
    composed: true, tasks, stages, stageStats: st,
    pulled, pullDone, pullTotal, pulledKinds: kinds.filter((k) => tasks.filter((t) => t.cable === k).every((t) => t.done)), cableList,
    hived, checked, shilut, checkResult, badWorks, cables7: { ...works, states, last: decidingRows(cableRows, faults, owners.length) },
    installedIds: [...new Set(tasks.filter((t) => t.stage === 'Установка' && t.done).map((t) => t.workId))],
    install, installHe, installDone: ins.done, installTotal: ins.total, status, statusHe,
    cable: cableList[0]?.cable, cables, metrage: round2((Number(point.length) || 0) * cables),
  };
}

// How many units of work an entry gives on a point (for the report): by the point's tasks; null — the point is of the old scheme or there is no task
export function taskQty(point, ctx, entry) {
  const comp = compositionOf(point, ctx); if (!comp) return null;
  const tasks = tasksOf(point, ctx, comp);
  const fit = (t) => !entry.deviceIds?.length || t.deviceId === null || entry.deviceIds.includes(t.deviceId);
  if (entry.workType === 'Протяжка') {
    return tasks.filter((t) => t.stage === 'Протяжка' && fit(t) && (blank(entry.cableId) || t.cable === entry.cableId)).reduce((n, t) => n + t.qty, 0);
  }
  const list = tasks.filter((t) => t.workId === entry.workId && fit(t));
  return list.length ? list.reduce((n, t) => n + t.qty, 0) : null;
}

// The point's devices the work applies to (for the ticks in the report): [{ deviceId, name }]
export function devicesForWork(points, ctx, workId, workType, { onlyOpen = false } = {}) {
  const pick = (open) => {
    const seen = new Map();
    points.forEach((p) => {
      const comp = compositionOf(p, ctx); if (!comp) return;
      (open ? composedInfo(p, ctx, comp).tasks : tasksOf(p, ctx, comp)).forEach((t) => {
        if (!t.deviceId || (open && t.done)) return;
        const ok = workType === 'Протяжка' ? t.stage === 'Протяжка' : t.workId === workId;
        if (ok && !seen.has(t.deviceId)) seen.set(t.deviceId, partName(ctx, t.deviceId));
      });
    });
    return [...seen.entries()].map(([deviceId, name]) => ({ deviceId, name }));
  };
  // onlyOpen: only the devices on which the work is not done yet (if there are none — all of them, e.g. for a repeated check)
  const list = onlyOpen ? pick(true) : [];
  return list.length ? list : pick(false);
}

// What a composite point lacks: [{ stage, items: [device or work name] }]
export function missingDetails(info, ctx) {
  const by = new Map();
  info.tasks.filter((t) => !t.done).forEach((t) => {
    const dev = t.deviceId ? partName(ctx, t.deviceId) : '';
    const work = t.workId ? ctx.catalog.get(t.workId)?.name || t.workId : '';
    const label = t.stage === 'Протяжка' ? `${dev} (${t.cable})` : t.stage === 'Установка' ? dev || work : [work, dev].filter(Boolean).join(' — ');
    if (!by.has(t.stage)) by.set(t.stage, []);
    by.get(t.stage).push(label);
  });
  const ord = (x) => { const i = STAGES.indexOf(x); return i < 0 ? 99 : i; };
  return [...by.entries()].sort((a, b) => ord(a[0]) - ord(b[0])).map(([stage, items]) => ({ stage, items }));
}

// ---------- working with the report ----------
const PULL_LIKE = ['Протяжка', 'Перетяжка', 'Перенос'];
const ALL_STD = ['Камера', 'Дверь', 'Галай', 'Вайфай', 'Бакар', 'Точка', 'TV', 'Оптика', 'Другое'];
// Whether a work fits the point: the old scheme — by «Для каких типов точек»; from devices — if the work is among its tasks
export function workFits(point, ctx, work) {
  if (!work) return false;
  const comp = compositionOf(point, ctx);
  if (!comp) return (work.forTypes || []).includes(point.typeId);
  // a pull — any point made of devices; re-pull/move — if this type is ticked or the work is ticked for all standard types
  if (work.workType === 'Протяжка') return (work.forTypes || []).length > 0;
  if (PULL_LIKE.includes(work.workType)) return (work.forTypes || []).includes(point.typeId) || ALL_STD.every((t) => (work.forTypes || []).includes(t));
  if (ownWorksOf(point).some((o) => o.workId === work.id && !(Number(o.qty) > 0))) return false;   // removed from the point
  return (work.forTypes || []).includes(point.typeId) || tasksOf(point, ctx, comp).some((t) => t.workId === work.id);
}
// The work is chosen by points (not by quantity)
export function workUsesPoints(work, ctx) {
  if (!work) return false;
  if ((work.forTypes || []).length) return true;
  return [...ctx.points.values()].some((p) => compositionOf(p, ctx) && workFits(p, ctx, work));
}
// The point's open tasks for a work (taking the devices' ticks into account); null — the point is of the old scheme
export function openTasksFor(point, ctx, work, deviceIds) {
  const comp = compositionOf(point, ctx); if (!comp) return null;
  return composedInfo(point, ctx, comp).tasks.filter((t) => !t.done
    && (work.workType === 'Протяжка' ? t.stage === 'Протяжка' : t.workId === work.id)
    && (!deviceIds?.length || t.deviceId === null || deviceIds.includes(t.deviceId)));
}
// Pull by points: one entry per cable kind, only what is not pulled yet.
// mainCable(point) — the cable of an old-scheme point. onlyCables — keep only the groups of these cables (spec 7 D3: a pull from «Что осталось»
// records only the ticked cables); a point left in no group is listed in `done`. → { groups: [[cableId, pointIds]], done: [labels of those already pulled] }
export function pullGroups(points, ctx, deviceIds, mainCable, onlyCables = null) {
  const m = new Map(); const done = [];
  const add = (cable, id) => { const k = cable || ''; if (!m.has(k)) m.set(k, []); if (!m.get(k).includes(id)) m.get(k).push(id); };
  points.forEach((p) => {
    const open = openTasksFor(p, ctx, { workType: 'Протяжка' }, deviceIds);
    if (open === null) { add(mainCable(p), p.id); return; }
    if (!open.length) { done.push(p.label); return; }
    open.forEach((t) => add(t.cable, p.id));
  });
  let groups = [...m.entries()].map(([c, ids]) => [c || undefined, ids]);
  if (onlyCables) {
    const keep = new Set(onlyCables); groups = groups.filter(([c]) => keep.has(c));
    const inGroups = new Set(groups.flatMap(([, ids]) => ids));
    points.forEach((p) => { if (!inGroups.has(p.id) && !done.includes(p.label)) done.push(p.label); });
  }
  return { groups, done };
}

// ---------- check of the reference lists for contradictions ----------
// → [{ level: 'error' | 'warn' | 'info', text }]
export function auditRefs(ctx) {
  const out = []; const W = (id) => ctx.catalog.get(id)?.name || id;
  const err = (text) => out.push({ level: 'error', text }); const warn = (text) => out.push({ level: 'warn', text }); const info = (text) => out.push({ level: 'info', text });
  ctx.cables.forEach((c) => (c.workIds || []).forEach((w) => { if (!ctx.catalog.has(w)) err(`Кабель ${c.id}: работы «${w}» нет в каталоге`); }));
  ctx.devices.forEach((d) => {
    (d.workIds || []).forEach((w) => { if (!ctx.catalog.has(w)) err(`Устройство «${d.name}»: работы «${w}» нет в каталоге`); });
    (d.cables || []).forEach((c) => { if (!ctx.cables.has(c.cable)) err(`Устройство «${d.name}»: кабеля «${c.cable}» нет в «Кабелях»`); });
  });
  const usedDev = new Set(); const usedWork = new Set();
  ctx.cables.forEach((c) => (c.workIds || []).forEach((w) => usedWork.add(w)));
  ctx.devices.forEach((d) => (d.workIds || []).forEach((w) => usedWork.add(w)));
  ctx.types.forEach((t) => {
    if (!isComposedType(t)) { warn(`Тип «${t.id}» — без устройств и кабелей`); return; }
    (t.devices || []).forEach((x) => { usedDev.add(x.deviceId); if (!ctx.devices.has(x.deviceId)) err(`Тип «${t.id}»: устройства «${x.deviceId}» нет`); });
    (t.cables || []).forEach((c) => { if (!ctx.cables.has(c.cable)) err(`Тип «${t.id}»: кабеля «${c.cable}» нет`); });
    (t.workIds || []).forEach((w) => { usedWork.add(w); if (!ctx.catalog.has(w)) err(`Тип «${t.id}»: работы «${w}» нет в каталоге`); });
    if (!(t.devices || []).length && !(t.cables || []).length) warn(`Тип «${t.id}»: состав пуст`);
  });
  ctx.points.forEach((p) => (Array.isArray(p.devices) ? p.devices : []).forEach((x) => {
    usedDev.add(x.deviceId);
    if (!ctx.devices.has(x.deviceId)) err(`Точка ${p.label}: устройства «${x.deviceId}» нет`);
    (x.workIds || []).forEach((w) => { usedWork.add(w); if (!ctx.catalog.has(w)) err(`Точка ${p.label}: работы «${w}» нет в каталоге`); });
  }));
  ctx.points.forEach((p) => { if (!ctx.types.has(p.typeId)) err(`Точка ${p.label}: типа «${p.typeId}» нет`); });
  ctx.devices.forEach((d) => { if (!usedDev.has(d.id)) info(`Устройство «${d.name}» не входит ни в один тип и ни в одну точку`); });
  ctx.catalog.forEach((w) => {
    if (['Хивут', 'Установка', 'Проверка', 'Шилют'].includes(w.workType) && w.active !== false && !usedWork.has(w.id)) info(`Работа «${W(w.id)}» (${w.workType}) не требуется ни одним кабелем, устройством или типом`);
  });
  return out;
}

// Works that already come from the lower level (for the grey ticks and for removing duplicates): Map workId → where from
export function inheritedFromCables(ctx, cables = []) {
  const out = new Map();
  (cables || []).forEach((c) => (ctx.cables.get(c.cable)?.workIds || []).forEach((w) => { if (!out.has(w)) out.set(w, `кабель «${c.cable}»`); }));
  return out;
}
export function inheritedOfType(ctx, devices = [], cables = []) {
  const out = new Map();
  (devices || []).forEach((d) => {
    const dev = ctx.devices.get(d.deviceId); if (!dev) return;
    (dev.workIds || []).forEach((w) => { if (!out.has(w)) out.set(w, `устройство «${dev.name}»`); });
    inheritedFromCables(ctx, dev.cables).forEach((v, w) => { if (!out.has(w)) out.set(w, `${v} устройства «${dev.name}»`); });
  });
  inheritedFromCables(ctx, cables).forEach((v, w) => { if (!out.has(w)) out.set(w, `${v} точки`); });
  return out;
}

/** Whether the point has a cable (so it has something to pull and measure). The cable may have been removed from the type, the devices or the point itself. */
export function hasCablesOf(point, ctx) {
  const comp = compositionOf(point, ctx);
  if (comp === null && !hasOverride(point)) return cablesCountOf(point, ctx) > 0;   // old scheme
  return composedCables(point, ctx, comp || []).length > 0;
}
