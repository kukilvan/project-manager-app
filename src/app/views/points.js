// Points screens: the point form, the batch generator, the length input, the point card with history, the «Что осталось» list, mass actions and the «Точки» tab.
// Reads state.ctx and project data from store.js and writes through repo.save; composition, statuses, labels and merge logic come from src/domain.
// Door configurations, cables, own works and point choice use the neighbouring pickers (doorcfgview.js, cablespick.js, ownworks.js, pointchooser.js); problems on points use problems.js, cable faults — faultlist.js.
//
// Contents:
// - compField(), compData() — the point's composition editor (devices, cables, works) and the part of it that is saved
// - scanField(), pickOrNewField() — form fields: text with a scanner, a choice among the project's values or a new one
// - pointForm() — add and edit one point
// - addPointsMenu() — the window «➕ Добавить точки»: a group, one point or from a drawing
// - generatorForm() — create points in a batch by a label pattern
// - meterForm() — enter lengths point after point
// - pointCard() — one point: details, problems, work history and actions (bindToPoint turns a plan mark into an existing point); an «осталось» row records its work over the card (recordLeft)
// - remainingModal() — «Что осталось»: works still waiting for points, the point search and several-value filters; pick points and record one or several works
// - renameForm(), bulkEditForm() — mass rename and mass change of the selected points
// - meterView() — the «Точки» tab: the list with the point search (searchfield.js), the filters behind the funnel (funnel.js; racks, types, door configurations, stages and problems shared with the plan, floors and «План» its own) and the selection with works and mass actions;
//   showProblemPoints() opens it filtered to points with open problems
import { h, formModal, openModal, closeAllModals, confirmDialog, toast, qtyList, attachShortcuts } from '../ui.js';
import { nav, state, getRepo, pointsSorted, infoOf, currentProject, subscribe } from '../store.js';
import { generateLabels, generatedTotal, MAX_GENERATED, parseSuffixes, comparePoints, renameLabel, renameIssue, sameLabelClash, labelKey, inheritedFromCables, usesConfig, leftTasks, remainingPreset, noRemainingFilters, resetRemaining, hasDeviceId, normalizeMac, findDuplicate , findSameGroups, cablesMismatch } from '../../domain/index.js';
import { scanDevice } from '../scan.js';
import { statusClass } from './project.js';
import { hint } from './guide.js';
import { doorCfgOf, doorCfgShort, isDoorCfg } from '../../domain/index.js';
import { dateText, cablesText, missingDetails, isComposedType, isSystemType, UNSORTED_TYPE, cableOverrideFor } from '../../domain/index.js';
import { addWorkForPoints, addWorksForPoints, todayBlocked } from './doh.js';
import { whoIs, editForm } from './journal.js';
import { unsortedModal, drawingsHub } from './tohnitview.js';
import { menuWindow } from './menuwindow.js';
import { cablesField, cablesPicker } from './cablespick.js';
import { doorField } from './doorcfgview.js';
import { doorChips, doorShortChip } from './doorchips.js';
import { ensureDoorCfg, pinsOf as doorPins, allDoorCfgs } from '../doorpool.js';
import { drawingFor, drawingsOf } from '../drawings.js';
import { typeOptions as typeFilterItems } from '../typegroups.js';
import { choiceList, openProblemsOf, problemCounts, markName, waitingWorks, listAnswer, workOf } from '../../domain/index.js';
import { problemsBlock, problemButtons } from './problems.js';
import { lang, tr } from '../../i18n/index.js';
import { cfgOptions, cfgSetMatch } from '../cfgfilter.js';
import { rackMatch, typeSetMatch, problemMatch, problemOptions, floorMatch, floorOptions, prune, normalize, rackOptions, worksMatch } from '../../domain/filters.js';
import { stageOptions, stageMatch } from '../../domain/planfilters.js';
import { sharedFilters, setShared, clearShared, onSharedChange } from '../sharedfilters.js';
import { multiFilter } from './multifilter.js';
import { funnel } from './funnel.js';
import { searchField, findPoints, listLine } from './searchfield.js';
import { planModal } from './planmodal.js';
import { faultListModal, faultRowsNow, faultRowEl } from './faultlist.js';
import { ownWorksField, ownWorksData, ownWorksText } from './ownworks.js';
import { choosePoint } from './pointchooser.js';
import { cableShortName } from '../../domain/rack.js';
import { printedPortsOf, panelText, panelOf, parsePanelPorts, panelOccupancy, rackPortsOf, fmtPanelPort, slotKey, subsOf, subNameOf, blockedOf } from '../../domain/rack.js';

const typeOptions = () => [...state.ctx.types.values()].filter((t) => !isSystemType(t)).map((t) => ({ value: t.id, label: t.id }));
const hasIdType = (id) => hasDeviceId(state.ctx.types.get(id));
const isDoorType = (id) => usesConfig(state.ctx.types.get(id));
// delay reasons a picker offers (a shared list); keep — the point's current reason, kept even if it was deleted from the list
const reasonOptions = (keep) => choiceList(state.ctx.delayReasons, [keep]).map((r) => ({ value: r.id, label: r.id }));

// ---- point composition (a type made of devices): device checkboxes with a count + the point's own cables ----
const typeOf = (id) => state.ctx.types.get(id);
const composedType = (id) => isComposedType(typeOf(id));
// a door has a configuration chosen (the new scheme): composition and cables come from it, the «Состав» and «Кабели» fields are not needed
const doorShort = (p) => { const c = doorCfgOf(p, state.ctx); return c ? doorCfgShort(state.ctx, c) : ''; };
const doorCfgSet = (v) => isDoorType(v.typeId) && !!v.configId && v.configId !== '__clear' && isDoorCfg(state.ctx.configs.get(v.configId) || allDoorCfgs().get(v.configId));
const sameList = (a, b, k) => JSON.stringify((a || []).map((x) => [x[k], Number(x.count), x.cables || null, x.workIds || null]))
  === JSON.stringify((b || []).map((x) => [x[k], Number(x.count), x.cables || null, x.workIds || null]));
function compField(point) {
  const ctx = state.ctx; const allDev = [...ctx.devices.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  let typeId = null; let rows = []; // [{ deviceId, count, on, cables?, workIds?, open? }] — cables/workIds: changed for this point
  const works = [...ctx.catalog.values()].filter((w) => ['Хивут', 'Установка', 'Проверка', 'Шилют', 'Доп. работа'].includes(w.workType) && w.active !== false)
    .sort((a, b) => a.workType.localeCompare(b.workType, 'ru') || a.name.localeCompare(b.name, 'ru'));
  const cableOpts = [...ctx.cables.values()].map((c) => ({ value: c.id, label: c.id }));
  // device editor for this point: cables and works (by default as in «Устройства»)
  const editor = (r) => {
    const dev = ctx.devices.get(r.deviceId) || {};
    const q = qtyList(cableOpts, { addLabel: '➕ Кабель', empty: 'Без кабеля', onChange: () => { r.cables = q.get().map((c) => ({ cable: c.value, count: c.count })); mark(); paintWorks(); } });
    q.set((Array.isArray(r.cables) ? r.cables : dev.cables || []).map((c) => ({ value: c.cable, count: c.count })));
    const cur = new Set(Array.isArray(r.workIds) ? r.workIds : dev.workIds || []);
    // the device's cable works are grey (already there) and are not saved here
    const wl = h('div', { class: 'picklist', style: { maxHeight: '180px' } });
    const paintWorks = () => {
      const inh = inheritedFromCables(ctx, Array.isArray(r.cables) ? r.cables : dev.cables || []);
      wl.replaceChildren(...[...works].sort((a, b) => (cur.has(b.id) || inh.has(b.id)) - (cur.has(a.id) || inh.has(a.id))).map((w) => {
        const lock = inh.has(w.id);
        const cb = h('input', { type: 'checkbox', checked: lock || cur.has(w.id), disabled: lock, onchange: () => { cb.checked ? cur.add(w.id) : cur.delete(w.id); r.workIds = works.filter((x) => cur.has(x.id) && !inh.has(x.id)).map((x) => x.id); mark(); } });
        return h('label', { class: 'pickrow' }, cb, h('span', {}, w.name, lock ? h('small', { class: 'mut' }, `  · уже есть: ${inh.get(w.id)}`) : null), h('small', {}, w.workType));
      }));
    };
    paintWorks();
    const mark = () => { title.textContent = `Устройство «${dev.name || r.deviceId}» на этой точке${Array.isArray(r.cables) || Array.isArray(r.workIds) ? ' — изменено' : ''}`; };
    const title = h('div', { class: 'mut', style: { fontWeight: 600 } }); mark();
    return h('div', { class: 'dev-edit' }, title,
      h('div', { class: 'mut', style: { marginTop: '6px' } }, 'Кабели'), q.el,
      h('div', { class: 'mut' }, 'Работы (кроме работ кабелей — они добавятся сами)'), wl,
      h('button', { type: 'button', class: 'sec', onclick: () => { delete r.cables; delete r.workIds; r.open = false; draw(); } }, '↩︎ Как в «Устройствах»'));
  };
  const devBox = h('div', { class: 'picklist', style: { maxHeight: 'none' } });
  const addSel = h('select', {}); const cableQ = qtyList([...ctx.cables.values()].map((c) => ({ value: c.id, label: c.id })), { addLabel: '➕ Кабель точки', empty: 'Кабелей точки нет' });
  const draw = () => {
    devBox.replaceChildren(...(rows.length ? rows.flatMap((r) => {
      const cb = h('input', { type: 'checkbox', checked: r.on, onchange: () => { r.on = cb.checked; } });
      const cnt = h('input', { type: 'text', inputMode: 'numeric', value: String(r.count), class: 'qty', style: { width: '52px', textAlign: 'center' }, oninput: (e) => { r.count = Number(e.target.value) || 0; } });
      const changed = Array.isArray(r.cables) || Array.isArray(r.workIds);
      const gear = h('button', { type: 'button', class: 'sec', style: { padding: '6px 10px', flex: 'none' }, onclick: () => { r.open = !r.open; draw(); } }, r.open ? '▲' : '⚙️');
      const row = h('div', { class: 'pickrow' }, cb, h('span', { onclick: () => { cb.checked = !cb.checked; r.on = cb.checked; } }, ctx.devices.get(r.deviceId)?.name || r.deviceId, changed ? h('small', { style: { color: 'var(--warn)' } }, ' · изменено') : null), h('small', {}, '×'), cnt, gear);
      return r.open ? [row, editor(r)] : [row];
    }) : [h('div', { class: 'empty' }, 'Устройств нет')]));
    addSel.replaceChildren(h('option', { value: '' }, '➕ Добавить устройство…'), ...allDev.filter((d) => !rows.some((r) => r.deviceId === d.id)).map((d) => h('option', { value: d.id }, d.name)));
  };
  addSel.onchange = () => { if (addSel.value) { rows.push({ deviceId: addSel.value, count: 1, on: true }); draw(); } };
  const load = (tid, own) => {
    typeId = tid; const t = typeOf(tid);
    const devs = own && Array.isArray(point?.devices) ? point.devices : (t?.devices || []);
    rows = devs.map((d) => ({ deviceId: d.deviceId, count: Number(d.count) || 1, on: true,
      ...(Array.isArray(d.cables) ? { cables: d.cables } : {}), ...(Array.isArray(d.workIds) ? { workIds: d.workIds } : {}) }));
    // type devices removed from this point are shown unchecked
    if (own && Array.isArray(point?.devices)) (t?.devices || []).forEach((d) => { if (!rows.some((r) => r.deviceId === d.deviceId)) rows.push({ deviceId: d.deviceId, count: Number(d.count) || 1, on: false }); });
    const cbl = own && Array.isArray(point?.cables) ? point.cables : (t?.cables || []);
    cableQ.set(cbl.map((c) => ({ value: c.cable, count: c.count })));
    draw();
  };
  return {
    key: 'comp', label: 'Состав точки', type: 'custom', visible: (v) => composedType(v.typeId) && !doorCfgSet(v),
    hint: 'Снимите галочку, если устройства на этой точке нет; количество можно поменять. Кабели — в поле «Кабели» ниже.',
    build: (api) => ({
      el: h('div', {}, devBox, addSel, h('div', { style: { display: 'none' } }, cableQ.el)),  // the point's cables are in the «Кабели» field below (all cables of the point at once)
      update: (v) => { if (v.typeId !== typeId) load(v.typeId, typeId === null && point && v.typeId === point.typeId); },
      get: () => ({ devices: rows.filter((r) => r.on && r.count > 0).map((r) => ({ deviceId: r.deviceId, count: r.count,
        ...(Array.isArray(r.cables) ? { cables: r.cables } : {}), ...(Array.isArray(r.workIds) ? { workIds: r.workIds } : {}) })),
        cables: cableQ.get().map((c) => ({ cable: c.value, count: c.count })) }),
    }),
  };
}
// What to write into the point: an own composition only if it differs from the type (otherwise the point follows the type)
function compData(typeId, comp) {
  const t = typeOf(typeId);
  if (!isComposedType(t) || !comp) return { devices: null, cables: null };
  return { devices: sameList(comp.devices, t.devices, 'deviceId') ? null : comp.devices, cables: sameList(comp.cables, t.cables, 'cable') ? null : comp.cables };
}
const compText = (p) => {
  const ctx = state.ctx; const t = typeOf(p.typeId); if (!isComposedType(t) || doorCfgOf(p, ctx)) return '';
  const devs = Array.isArray(p.devices) ? p.devices : (t.devices || []);
  return devs.map((d) => `${ctx.devices.get(d.deviceId)?.name || d.deviceId}${d.count > 1 ? ` ×${d.count}` : ''}${d.cables || d.workIds ? ' (изменено)' : ''}`).join(', ') + (Array.isArray(p.devices) || Array.isArray(p.cables) ? ' (свой состав)' : '');
};

// Field with a scanner: a text field + the «📷» button
function scanField(key, label, kind, value) {
  const input = h('input', { type: 'text', value: value ?? '', autocomplete: 'off', autocapitalize: 'characters', style: { flex: 1, minWidth: 0 } });
  if (kind === 'mac') input.addEventListener('blur', () => { const m = normalizeMac(input.value); if (m) input.value = m; }); // 12 characters → AA:BB:…
  const btn = h('button', { type: 'button', class: 'sec', onclick: () => scanDevice({ kind, onPick: (v) => { input.value = v; input.dispatchEvent(new Event('input', { bubbles: true })); } }) }, '📷');
  return { key, label, type: 'custom', build: () => ({ el: h('div', { style: { display: 'flex', gap: '8px' } }, input, btn), get: () => (input.value.trim() === '' ? undefined : input.value.trim()) }) };
}

// A choice among the values already in the project (racks, floors) or «✏️ Новый…» — an own value. empty — the label of the empty option
const sortRu = (a, b) => a.localeCompare(b, 'ru', { numeric: true });
const projectValues = (key) => [...new Set([...state.ctx.points.values()].map((p) => String(p[key] ?? '').trim()).filter(Boolean))].sort(sortRu);
function pickOrNewField(key, label, { empty = '—', hint = '' } = {}) {
  return { key, label, hint, type: 'custom', build: ({ value, changed }) => {
    const vals = projectValues(key); const cur = String(value ?? '').trim();
    if (cur && !vals.includes(cur)) vals.push(cur);
    const NEW = '__new';
    const sel = h('select', { style: { flex: 1, minWidth: 0 } }, h('option', { value: '' }, empty), ...vals.map((v) => h('option', { value: v }, v)), h('option', { value: NEW }, '✏️ Новый…'));
    const inp = h('input', { type: 'text', placeholder: `Новый: ${label.toLowerCase()}`, autocapitalize: 'characters', style: { flex: 1, minWidth: 0, display: 'none' }, oninput: () => changed() }); if (key === 'cabinet') attachShortcuts(inp);
    sel.value = cur; sel.onchange = () => { inp.style.display = sel.value === NEW ? '' : 'none'; if (sel.value === NEW) inp.focus(); changed(); };
    return { el: h('div', { style: { display: 'flex', gap: '8px' } }, sel, inp), get: () => { const v = sel.value === NEW ? inp.value.trim() : sel.value; return v === '' ? undefined : v; } };
  } };
}

// What is tied to the points: work records and unfinished pulls (for warnings on delete, type change and rack change)
async function usageOf(ids) {
  const set = new Set(ids);
  const rec = ids.reduce((n, id) => n + (state.ctx.journalByPoint.get(id) || []).length, 0);
  let pulls = [];
  try {
    const { allPulls } = await import('./pullview.js'); const { pullStatus, pullTitle } = await import('../../domain/pull.js');
    pulls = allPulls().filter((p) => (p.pointIds || []).some((id) => set.has(id)) && pullStatus(p, (id) => state.ctx.points.has(id)) !== 'Завершена').map((p) => pullTitle(p));
  } catch { /* no pulls */ }
  return { rec, pulls };
}
const pullsText = (u) => (u.pulls.length ? ` Точки лежат в незавершённых протяжках: ${u.pulls.slice(0, 3).join(', ')}${u.pulls.length > 3 ? '…' : ''}.` : '');

// The point as it will be after the form is saved (for the «Работы на точках» field)
const formPoint = (point, v) => ({ ...(point || { id: '__new' }), label: v.label, cabinet: v.cabinet, typeId: v.typeId, configId: isDoorType(v.typeId) ? v.configId : undefined,
  ...(doorCfgSet(v) ? { devices: null, cables: null, cableOverride: null } : { ...compData(v.typeId, v.comp), cableOverride: v.cableOverride ?? null }) });
export function pointForm(point, { onDone } = {}) {
  const repo = getRepo(); const pid = currentProject().id;
  const fields = [
    { key: 'label', label: 'Обозначение', required: true, latin: true, hint: 'Например: 1A-01-02' },
    { key: 'planName', label: 'Имя в плане заказчика (по тохниту)', latin: true },
    pickOrNewField('cabinet', 'Шкаф', { empty: point ? '— без шкафа —' : '— выберите шкаф —', hint: point ? '' : 'Новую точку нужно привязать к шкафу' }), pickOrNewField('floor', 'Этаж', { empty: '— без этажа —' }),
    { key: 'typeId', label: 'Тип', type: 'select', required: true, options: typeOptions(), emptyLabel: 'Выберите тип' },
    doorField('configId', 'Конфигурация двери', { visible: (v) => isDoorType(v.typeId), hint: 'Состав двери и её кабели. Закреплённые — в «Ещё → Конфигурации дверей».' }),
    compField(point),
    { ...cablesField(point), visible: (v) => !!v.typeId && !doorCfgSet(v) },
    { ...ownWorksField({ pointsOf: (v) => (v.typeId ? [formPoint(point, v)] : []), sig: (v) => [v.typeId, v.comp, v.cableOverride, v.configId] }), visible: (v) => composedType(v.typeId) },
    { key: 'length', label: 'Длина (м на 1 кабель)', type: 'number' },
    { key: 'port', label: 'Порт в свитче' },
    { key: 'panelText', label: 'Порт в панели', hint: 'U панели и порт 1–24, например U38-05. Точке с двумя кабелями cat7 — два порта через запятую: U38-05, U38-06. Если шкаф из нескольких секций — с названием секции: CCTV1-B U38-05' },
    { ...scanField('serial', 'Серийный номер', 'serial', point?.serial), visible: (v) => hasIdType(v.typeId) },
    { ...scanField('mac', 'MAC', 'mac', point?.mac), visible: (v) => hasIdType(v.typeId) },
    { key: 'delayReasonId', label: 'Причина задержки', type: 'select', options: reasonOptions(point?.delayReasonId) },
    { key: 'note', label: 'Примечание', type: 'textarea' },
  ];
  formModal({
    title: point ? point.label : 'Новая точка', fields, values: point ? { ...point, panelText: panelText(point, currentProject()) } : { typeId: typeOptions()[0]?.value, configId: doorPins()[0] },
    extra: point ? [{ label: 'Удалить', kind: 'danger', onClick: async () => {
      const u = await usageOf([point.id]);
      if (!(await confirmDialog(`Удалить точку «${point.label}»? Её можно будет вернуть из истории.${u.rec ? ` ⚠ У неё записей работ: ${u.rec} — из дохов, отчётов и таблиц она пропадёт.` : ''}${pullsText(u)}`, { yes: 'Удалить', danger: true }))) return false;
      repo.remove(pid, 'points', point.id); toast('Точка удалена'); onDone?.(); return true;
    } }] : [],
    onSubmit: async (v) => {
      const label = v.label;
      if (!point && !v.cabinet) { toast('Укажите шкаф — новая точка добавляется только с шкафом'); return false; }
      const dup = [...state.ctx.points.values()].find((p) => p.id !== point?.id && sameLabelClash(p, { label, cabinet: v.cabinet }));
      if (dup) { toast(v.cabinet ? 'Точка с таким обозначением уже есть в этом шкафу' : 'Точка с таким обозначением уже есть среди точек без шкафа'); return false; }
      const idOn = hasIdType(v.typeId);
      const mac = idOn && v.mac ? (normalizeMac(v.mac) || v.mac) : undefined; const serial = idOn ? v.serial : undefined;
      const pts = state.ctx.points.values();
      const dm = mac && findDuplicate(pts, point, 'mac', mac); const ds = serial && findDuplicate(state.ctx.points.values(), point, 'serial', serial);
      if (dm || ds) { toast(`${dm ? 'Такой MAC' : 'Такой серийный номер'} уже у точки ${(dm || ds).label}`); return false; }
      if (v.length !== undefined && !(v.length >= 0)) { toast('Длина должна быть числом'); return false; }
      const pp = parsePanelPorts(v.panelText);
      if (pp.errors.length) { toast(`Порт в панели: ${pp.errors[0]}`); return false; }
      const busy = panelOccupancy([...state.ctx.points.values()].filter((x) => x.id !== point?.id && (x.cabinet || '') === (v.cabinet || '')));
      const subs = subsOf(currentProject().racks?.[v.cabinet || ''], v.cabinet || '');
      const badSub = pp.list.find((x) => x.sub && !subs.some((q) => q.name.toLowerCase() === x.sub.toLowerCase()));
      if (badSub) { toast(`Порт в панели: у шкафа ${v.cabinet || '—'} нет секции «${badSub.sub}» (есть: ${subs.map((q) => q.name).join(', ')})`); return false; }
      const slots = pp.list.map(({ sub, ...x }) => { const sid = sub ? subs.find((q) => q.name.toLowerCase() === sub.toLowerCase()).id : ''; return sid ? { ...x, s: sid } : x; });
      const closed = blockedOf(currentProject().racks?.[v.cabinet || '']); const bx = slots.find((x) => closed.has(slotKey(x)));
      if (bx) { toast(`Порт ${fmtPanelPort(bx, subNameOf(currentProject(), v.cabinet || '', bx.s))} закрыт крестиком`); return false; }
      const taken = slots.map((x) => ({ x, by: busy.get(`${v.cabinet || ''}|${slotKey(x)}`)?.[0]?.point })).find((t) => t.by);
      if (taken) { toast(`Порт ${fmtPanelPort(taken.x, subNameOf(currentProject(), v.cabinet || '', taken.x.s))} в шкафу ${v.cabinet || '(без шкафа)'} уже занят точкой ${taken.by.label}`); return false; }
      if (point) {
        const typeCh = v.typeId !== point.typeId; const cabCh = (v.cabinet || '') !== (point.cabinet || '');
        if (typeCh || cabCh) {
          const u = await usageOf([point.id]);
          const warn = [typeCh && u.rec ? `У точки записей работ: ${u.rec}. У нового типа другие работы и кабели — сделанное может перестать засчитываться, а статус измениться.` : '', cabCh && u.pulls.length ? pullsText(u).trim() + ' Шкаф в протяжке станет смешанным.' : ''].filter(Boolean);
          if (warn.length && !(await confirmDialog(`⚠ ${warn.join(' ')} Сохранить изменения?`, { yes: 'Сохранить' }))) return false;
        }
      }
      let clearHave = false;
      if (point && label !== point.label && printedPortsOf(point, state.ctx).length) {
        if (!(await confirmDialog(`У «${point.label}» шилют уже напечатан или поклеен со старой подписью. После переименования его надо перепечатать. Снять отметку «есть шилют» и продолжить?`, { yes: 'Снять и сохранить' }))) return false;
        clearHave = true;
      }
      const oldPanel = panelOf(point);
      const panel = slots.map((x) => { const o = oldPanel.find((y) => slotKey(y) === slotKey(x)); return o?.label ? { ...x, label: o.label } : x; });
      repo.save(pid, [{ coll: 'points', id: point?.id, data: { panel, ...(clearHave ? { shHave: [] } : {}),
        label, planName: v.planName, cabinet: v.cabinet, floor: v.floor, typeId: v.typeId, length: v.length,
        configId: isDoorType(v.typeId) ? (ensureDoorCfg(v.configId) || null) : undefined, port: v.port, serial, mac, delayReasonId: v.delayReasonId, note: v.note,
        ...(doorCfgSet(v) ? { devices: null, cables: null, cableOverride: null } : { ...compData(v.typeId, v.comp), cableOverride: v.cableOverride ?? null }),
        ...(ownWorksData(formPoint(point, v), v.ownWorks) !== undefined ? { ownWorks: ownWorksData(formPoint(point, v), v.ownWorks) } : {}),
      } }]);
      const need = rackPortsOf({ ...(point || {}), typeId: v.typeId, cableOverride: v.cableOverride ?? null, ...compData(v.typeId, v.comp) }, state.ctx);
      toast(panel.length && panel.length !== need ? `Сохранено. Внимание: портов в панели ${panel.length}, а кабелей cat7 у точки ${need}` : point ? 'Сохранено' : 'Точка добавлена'); onDone?.();
    },
  });
}

function addPointsMenu() {
  menuWindow('➕ Добавить точки', [
    { text: 'Группа новых точек', note: 'Сразу много, например 1A-01 … 1A-24', run: () => generatorForm() },
    { text: 'Новая точка', note: 'Одна: обозначение, шкаф, тип, длина', run: () => pointForm(null) },
    { text: '📐 Из чертежа', note: 'Приложение само найдёт на чертеже подписи точек', run: () => drawingsHub() },
  ]);
}

export function generatorForm() {
  const repo = getRepo(); const pid = currentProject().id;
  const fields = [
    { key: 'prefix', label: 'Префикс', latin: true, hint: 'Например: 1A-' },
    { key: 'from', label: 'От', type: 'number', required: true }, { key: 'to', label: 'До', type: 'number', required: true },
    { key: 'step', label: 'Шаг', type: 'number' },
    { key: 'digits', label: 'Цифр в номере (ведущие нули, 0 = без)', type: 'number' },
    { key: 'suffixes', label: 'Суффиксы через запятую', hint: 'Например: A,B — на каждый номер будет по точке с каждым суффиксом' },
    { key: 'pair', label: 'Пара номеров (вид 01-02)', type: 'checkbox' },
    { key: 'typeId', label: 'Тип', type: 'select', required: true, options: typeOptions(), emptyLabel: 'Выберите тип' },
    doorField('configId', 'Конфигурация двери', { visible: (v) => isDoorType(v.typeId) }),
    compField(null),
    { ...cablesField(null), visible: (v) => !!v.typeId && !doorCfgSet(v) },
    pickOrNewField('cabinet', 'Шкаф', { empty: '— выберите шкаф —', hint: 'Точки добавляются только с шкафом' }), pickOrNewField('floor', 'Этаж', { empty: '— без этажа —' }),
  ];
  const labelsOf = (v) => generateLabels({ prefix: v.prefix ?? '', from: v.from, to: v.to, step: v.step ?? 1, digits: v.digits ?? 0, suffixes: parseSuffixes(v.suffixes), pair: !!v.pair });
  formModal({
    title: 'Группа новых точек', fields, values: { step: 1, digits: 0, typeId: typeOptions()[0]?.value, configId: doorPins()[0] }, submitLabel: 'Создать',
    preview: (v) => {
      const l = labelsOf(v); if (!l.length) return 'Укажите «от» и «до»';
      const total = generatedTotal({ from: v.from, to: v.to, step: v.step ?? 1, suffixes: parseSuffixes(v.suffixes), pair: !!v.pair });
      return `Пример: ${l.slice(0, 4).join(', ')}${l.length > 4 ? ' …' : ''}\nВсего: ${l.length}${v.pair && !(v.step >= 2) ? '\nДля пары шаг — 2 (01-02, 03-04…), чтобы номера не повторялись' : ''}${total > MAX_GENERATED ? `\n⚠ За один раз создаётся не больше ${MAX_GENERATED} — остальные (${total - MAX_GENERATED}) не создадутся` : ''}`;
    },
    onSubmit: async (v) => {
      const labels = labelsOf(v);
      if (!labels.length) { toast('Нечего создавать: проверьте «от», «до» и шаг'); return false; }
      if (!v.cabinet) { toast('Укажите шкаф — точки добавляются только с шкафом'); return false; }
      const have = new Set([...state.ctx.points.values()].filter((p) => (p.cabinet || '') === v.cabinet).map((p) => p.label));   // a duplicate counts only in the same rack
      const fresh = labels.filter((l) => !have.has(l));
      if (!fresh.length) { toast('Все такие точки уже есть в этом шкафу'); return false; }
      if (fresh.length > 100 && !(await confirmDialog(`Создать ${fresh.length} точек?`, { yes: 'Создать' }))) return false;
      repo.save(pid, fresh.map((label) => ({ coll: 'points', data: {
        label, cabinet: v.cabinet, floor: v.floor, typeId: v.typeId, configId: isDoorType(v.typeId) ? (ensureDoorCfg(v.configId) || undefined) : undefined,
        ...(doorCfgSet(v) ? {} : { ...compData(v.typeId, v.comp), ...(v.cableOverride ? { cableOverride: v.cableOverride } : {}) }),
      } })));
      toast(`Создано точек: ${fresh.length}${labels.length > fresh.length ? `, уже были: ${labels.length - fresh.length}` : ''}`);
    },
  });
}

// Length input: «Сохранить и дальше» opens the next point of the same rack and type
export function meterForm(startPoint) {
  const repo = getRepo(); const pid = currentProject().id;
  let point = startPoint;
  const nextOf = () => {
    const list = pointsSorted();
    const i = list.findIndex((p) => p.id === point.id);
    return list.slice(i + 1).find((p) => p.cabinet === point.cabinet && p.typeId === point.typeId);
  };
  // One dialog for the whole series of points: the input is not recreated, so the phone keyboard stays open
  const titleEl = h('b', {});
  const labelEl = h('span', {});
  const input = h('input', { type: 'text', inputMode: 'decimal', autocomplete: 'off', autocapitalize: 'off', enterKeyHint: 'next' });
  const errBox = h('div', { class: 'err' });
  const okBtn = h('button', { type: 'submit', class: 'grow' });
  // do not let the button take focus from the input (otherwise iOS hides the keyboard)
  okBtn.addEventListener('pointerdown', (e) => e.preventDefault());
  okBtn.addEventListener('mousedown', (e) => e.preventDefault());
  const more = h('button', { type: 'button', class: 'sec', onclick: () => { const pt = point; close(); setTimeout(() => pointForm(pt), 60); } }, 'Подробнее…');
  const show = (pt) => {
    point = pt;
    titleEl.textContent = pt.label;
    labelEl.textContent = `Длина, м на 1 кабель${pt.planName ? ` · ${pt.planName}` : ''}`;
    input.value = pt.length ?? '';
    errBox.textContent = '';
    okBtn.textContent = nextOf() ? 'Сохранить и дальше' : 'Сохранить';
    input.focus(); input.select();
  };
  const form = h('form', { onsubmit: (e) => {
    e.preventDefault();
    const t = input.value.trim().replace(',', '.');
    const length = t === '' ? undefined : Number(t);
    if (length !== undefined && !(length >= 0)) { errBox.textContent = 'Длина должна быть числом'; return; }
    repo.save(pid, [{ coll: 'points', id: point.id, data: { length } }]);
    const nxt = nextOf();
    if (nxt) { show(state.ctx.points.get(nxt.id) || nxt); return; }
    toast('Это была последняя точка'); close();
  } }, h('label', { class: 'field' }, labelEl, input), errBox, h('div', { class: 'row' }, okBtn, more));
  const close = openModal('Метраж', form);
  const head = form.closest('.sheet')?.querySelector('.sheet-head b');
  if (head) head.replaceWith(titleEl);
  show(point);
}

// A mark put on the plan (✋/👆) is in fact an existing point of the project: move its place on the drawing to that point and delete the mark
function bindToPoint(src, closeCard) {
  choosePoint({ title: `🔗 Чья это отметка «${src.label}»?`, typeId: src.typeId, exclude: src.id, onPick: async (p) => {
    const rows = state.data.journal.filter((r) => r.pointId === src.id && !r.deleted);
    const msg = `Место «${src.label}» на чертеже перейдёт точке «${p.label}», а «${src.label}» будет удалена${rows.length ? `; её записи работ (${rows.length}) перейдут к «${p.label}»` : ''}.${drawingFor(p) ? ` Сейчас «${p.label}» уже стоит на чертеже — её место заменится.` : ''}`;
    if (!(await confirmDialog(msg, { yes: 'Привязать' }))) return false;
    const repo = getRepo(); const pid = currentProject().id;
    repo.save(pid, [{ coll: 'points', id: p.id, data: { pos: { ...src.pos } } },
      ...rows.map((r) => ({ coll: 'journal', id: r.id, data: { pointId: p.id } }))]);
    repo.remove(pid, 'points', src.id);
    toast(`«${p.label}» — теперь на чертеже на месте «${src.label}»`); closeCard?.(); return true;
  } });
}

// An «осталось» row of the card (spec 11 § 6.2): the one-work form with this work (a pull — with this cable only); a stage of an old point,
// which is no one work, opens «Несколько работ». Both check for a day off themselves. The form opens over the card, which follows the data.
function recordLeft(pointId, key) {
  const pre = remainingPreset(new Set([key]), [pointId], state.ctx);
  if (pre.mode === 'one') addWorkForPoints([pointId], pre.one); else addWorksForPoints([pointId]);
}

// Point card: details, work history (what, when, who) and actions
export function pointCard(startPoint, { fromPlan = false } = {}) {
  const proj = currentProject();
  let close = () => {};
  const body = h('div', {});
  const render = () => {
    const ctx = state.ctx;
    const p = ctx.points.get(startPoint.id);
    if (!p) { close(); return; }
    const info = infoOf(p);
    const hasLen = p.length !== undefined && p.length !== null && p.length !== '';
    const facts = [
      ['Этаж', p.floor ? `Этаж ${p.floor}` : ''], ['Шкаф', p.cabinet ? `Шкаф ${p.cabinet}` : ''],
      ['Тип', p.typeId], ['Конфигурация', (doorCfgOf(p, ctx) && doorChips(doorCfgOf(p, ctx))) || ''], ['Имя на плане', p.planName], ['Кабели', `${info.cableList?.length ? cablesText(info.cableList) : info.cable || ''}${Array.isArray(p.cableOverride) ? ' (свои у точки)' : ''}`],
      ['Длина', hasLen ? `${p.length} м на 1 кабель${info.metrage ? ` (всего ${Math.round(info.metrage * 100) / 100} м)` : ''}` : ''],
      ['Свои работы', ownWorksText(p)],
      ['Порт в панели', panelText(p, proj)], ['Порт в свитче', p.port], ['Серийный номер', p.serial], ['MAC', p.mac], ['Причина задержки', p.delayReasonId], ['Примечание', p.note],
    ].filter(([, v]) => v);
    const left = leftTasksOf(p);
    const faults = faultRowsNow().filter((r) => r.point.id === p.id && (r.kind === 'fault' || r.kind === 'gone'));
    // a record of some of the point's cables names them: «Проверка кабеля Fluke · B19»
    const n7 = info.cables7.states.length;
    const cablesOf = (r) => (n7 > 1 && r.idx && r.idx.length < n7 ? r.idx.map((i) => cableShortName(p, i, n7)).join(', ') : '');
    // the name is translated on its own, otherwise the pattern «Протяжка {}» takes «Протяжка по точкам (6005)» and leaves «по точкам» Russian
    const rows = (ctx.journalByPoint.get(p.id) || []).map((r) => ({ ...r, work: `${tr(workOf(ctx, r.workId)?.name || r.action || '?')}${r.action === 'Протяжка' && r.cableId ? ` (${r.cableId})` : ''}` }))
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.order - a.order));
    // the empty blocks are left out: replaceChildren writes null as a word (coding standards 9)
    body.replaceChildren(...[
      h('div', { style: { margin: '2px 0 10px' } }, h('span', { class: statusClass(info.status) }, info.status)),
      h('div', { style: { display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px 12px', fontSize: '14px' } },
        facts.flatMap(([k, v]) => [h('span', { class: 'mut' }, k), h('span', { style: { fontWeight: 600 } }, v instanceof Node ? v : String(v))])),
      problemsBlock(p),
      faults.length ? h('div', {}, h('div', { class: 'group', style: { padding: '12px 0 2px' } }, 'Ошибки кабелей'), faults.map((r) => faultRowEl(r, { fromCard: true }))) : null,
      h('div', { class: 'btns' },
        h('button', { onclick: () => addWorksForPoints([p.id]) }, '➕ Добавить работу на эту точку')),
      h('div', { class: 'btns' },
        h('button', { class: 'sec', onclick: () => { close(); setTimeout(() => meterForm(p), 60); } }, '📏 Длина'),
        p.cabinet && rackPortsOf(p, ctx) ? h('button', { class: 'sec', // the rack is a screen, not a window: everything over it goes away (the card may stand on a fault window, a list, the plan)
          onclick: async () => { if (!(await closeAllModals())) return; const m = await import('./racks.js'); m.showCabinet(p.cabinet); nav.ui?.open('racks'); } }, '🗄 Шкаф') : null,
        h('button', { class: 'sec', onclick: () => { close(); setTimeout(() => pointForm(p), 60); } }, '✏️ Изменить'),
        !fromPlan && p.pos && drawingFor(p) ? h('button', { class: 'sec', onclick: () => { close(); setTimeout(() => planModal({ point: p }), 60); } }, '📍 На чертеже') : null,
        !fromPlan && !(p.pos && drawingFor(p)) && drawingsOf().length ? h('button', { class: 'sec', onclick: () => { close(); setTimeout(() => planModal({ placeFor: p }), 60); } }, '📍 Отметить на плане') : null,
        fromPlan && p.pos && String(p.note || '').includes('значок без номера') ? h('button', { class: 'sec', onclick: () => bindToPoint(p, close) }, '🔗 Привязать к точке') : null,
        // the type mark on the plan for a point added on site: show / remove
        fromPlan && p.pos && (p.pos.icon || String(p.note || '').includes('добавлено на плане')) ? h('button', { class: 'sec', onclick: () => {
          const ic = currentProject()?.typeIcons?.[p.typeId]; const on = !p.pos.icon;
          const pos = on ? { ...p.pos, icon: true, w: ic?.w || p.pos.w || 10, h: ic?.h || p.pos.h || 10 } : { ...p.pos, icon: false };
          getRepo().save(currentProject().id, [{ coll: 'points', id: p.id, data: { pos } }]);
          toast(on ? (ic ? 'Значок типа нарисован' : 'Значок у типа не задан — задайте в плане «📌 Значки типов»') : 'Значок убран'); close();
        } }, p.pos.icon ? '🖼 Убрать значок типа' : '🖼 Нарисовать значок типа') : null),
      // works of the point: on top what is not done yet (colored by stage), below what is done, in green (date, who, edit)
      h('div', { class: 'group', style: { padding: '12px 0 6px' } }, `Работы: осталось ${left.length} · сделано ${rows.length}`),
      left.length ? h('div', {}, left.map((t) => h('button', { type: 'button', class: `wk todo ${t.chip || ''}`, onclick: () => recordLeft(p.id, t.key) },
        h('b', {}, `${t.label}${t.qty > 1 ? ` ×${t.qty}` : ''}`), h('span', { class: 'wk-st' }, 'осталось ›')))) : h('div', { class: 'wk done' }, h('b', {}, '✅ Всё сделано')),
      ...rows.map((r) => {
        const who = whoIs(proj, r.by); const bad = r.result === 'Не работает';
        return h('div', { class: `wk ${bad ? 'bad' : 'done'}` }, h('b', {}, `${bad ? '✖' : '✔'} ${r.work}`, cablesOf(r) ? h('span', {}, ` · ${cablesOf(r)}`) : null),
          h('div', { class: 'wk-sub' }, [dateText(r.date), bad ? 'не работает' : '', r.fromEdit ? 'правка' : '', who].filter(Boolean).join(' · ')));
      })].filter(Boolean));
  };
  render();
  // the card follows the data (a problem marked or solved from the card shows at once)
  const unsub = subscribe(() => { if (body.isConnected) render(); });
  close = openModal(startPoint.label, body, { onClose: () => unsub() });
}

// the works still waiting on a point (src/domain/remaining.js), with the cached status
const leftTasksOf = (point) => leftTasks(point, state.ctx, infoOf(point));
// «Что осталось»: all works still waiting for the project's points (by each point's composition), with the point search, several-value filters — «Работы» on the screen,
// rack, type, door configuration and a pull drop-down behind the funnel. The list and the filter values follow the data while the window is open.
// Tick points → record: one ticked work opens the report entry form, several open «Несколько работ» with those points and works (spec 7 § 4.1).
export function remainingModal() {
  // own filter sets, empty when the window opens (spec 7 § 2.2); the pull choice stays a two-value drop-down
  let sel = noRemainingFilters(); const chosen = new Set();
  const body = h('div', {});
  let close = () => {};
  let all = []; let rowOf = new Map(); let counts = new Map(); let workOpts = []; let cabOpts = []; let typeOpts = []; let cfgOpts = [];
  const order = (k) => (k.startsWith('p:') || k === 's:Протяжка' || k === 's:Дотянуть' ? 0 : 1);
  function load() {
    all = pointsSorted().map((point) => ({ point, left: leftTasksOf(point), info: infoOf(point) })).filter((r) => r.left.length);
    rowOf = new Map(all.map((r) => [r.point.id, r]));
    // work options — with the number of points
    counts = new Map(); all.forEach((r) => r.left.forEach((t) => { const c = counts.get(t.key) || { ...t, n: 0 }; c.n++; counts.set(t.key, c); }));
    workOpts = [...counts.values()].sort((a, b) => order(a.key) - order(b.key) || a.label.localeCompare(b.label, 'ru'))
      .map((w) => ({ value: w.key, text: w.label, count: w.n }));
    const pts = all.map((r) => r.point);
    cabOpts = rackOptions(pts);
    const typeN = new Map(); pts.forEach((p) => typeN.set(p.typeId, (typeN.get(p.typeId) || 0) + 1));
    typeOpts = typeFilterItems([...typeN.keys()], (t) => typeN.get(t));
    cfgOpts = cfgOptions(pts);
    // values that vanished with the data are dropped, every rack or type ticked counts as off (spec 7 § 1.5, D1)
    sel.work = prune(sel.work, workOpts); sel.cfg = prune(sel.cfg, cfgOpts);
    sel.cab = normalize(prune(sel.cab, cabOpts), cabOpts, { covering: true });
    sel.type = normalize(prune(sel.type, typeOpts), typeOpts, { covering: true });
  }
  const passes = (r) => worksMatch(sel.work, r.left) && rackMatch(sel.cab, r.point) && typeSetMatch(sel.type, r.point) && cfgSetMatch(sel.cfg, r.point)
    && (!sel.pull || (sel.pull === 'yes' ? r.info.pulled : !r.info.pulled));
  load();
  let text = ''; const field = searchField({ pause: 0, onSearch: (t) => { text = t; fill(); } }); const foundBox = h('div', {});
  const mf = (title, allText, prefix, options, key, covering, lazy = true) => multiFilter({ title, allText, prefix, options, covering, lazy,
    get: () => sel[key], set: (s) => { sel[key] = s; }, onChange: () => fill() });
  const workF = mf('Работы', 'Все работы', 'Работы', () => workOpts, 'work', false, false);
  const pullSel = h('select', { onchange: (e) => { sel.pull = e.target.value; fill(); } },
    ...[['', 'Протяжка: все'], ['yes', 'Только протянутые'], ['no', 'Ещё не протянутые']].map(([v, t]) => h('option', { value: v }, t)));
  const fun = funnel({ onReset: () => { sel = resetRemaining(sel); fill(); }, filters: [
    mf('Шкафы', 'Все шкафы', 'Шкафы', () => (cabOpts.length > 1 ? cabOpts : []), 'cab', true),
    mf('Типы', 'Все типы', 'Типы', () => typeOpts, 'type', true),
    mf('Конфигурации дверей', 'Все конфигурации дверей', 'Двери', () => cfgOpts, 'cfg', false),
    { title: 'Протяжка', el: pullSel, refresh: () => { pullSel.value = sel.pull; }, on: () => !!sel.pull, any: () => true },
  ] });
  // «Сбросить фильтры» of the search line: everything that hides found points, the works too
  const dropFilters = () => { sel = resetRemaining(sel, { works: true }); fill(); };
  const bar = h('div', { class: 'btns', style: { marginTop: '6px' } });
  const listBox = h('div', {});
  function fill() {
    // the list is rebuilt on every tick — remember the scroll position so it does not jump to the top
    const oldList = listBox.querySelector('.rem-list'); const sb = body.closest('.sheet-body');
    const keep = { list: oldList ? oldList.scrollTop : 0, sheet: sb ? sb.scrollTop : 0 };
    workF.refresh(); fun.refresh();
    // a tick goes with its row when a filter hides it, but not when the search does: points are ticked one search after another
    const passed = all.filter(passes); const ids = new Set(passed.map((r) => r.point.id));
    [...chosen].forEach((id) => { if (!ids.has(id)) chosen.delete(id); });
    const found = findPoints(text); const hit = found && new Set(found.points.map((p) => p.id)); const rows = hit ? passed.filter((r) => hit.has(r.point.id)) : passed;
    listLine(foundBox, found, found && listAnswer(found.points, { inList: (p) => rowOf.has(p.id), pass: (p) => ids.has(p.id) }), dropFilters);
    const groups = new Map(); rows.forEach((r) => { const k = r.point.cabinet || ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
    // the record button follows the works filter (spec 7 § 4.1): one recordable key — the one-work form, two or more — «Несколько работ»;
    // `s:` keys of old points cannot be recorded from here (a toast names them when the form opens)
    const ids2 = passed.map((r) => r.point.id).filter((id) => chosen.has(id));   // the ticked points in list order
    const pre = remainingPreset(sel.work, ids2, state.ctx);
    const one = pre.mode === 'one' ? counts.get(pre.key) : null;
    bar.replaceChildren(h('b', { style: { alignSelf: 'center' } }, `Выбрано: ${chosen.size}`),
      h('button', { class: 'sec', onclick: () => { rows.forEach((r) => chosen.add(r.point.id)); fill(); } }, 'Все показанные'),
      h('button', { class: 'sec', onclick: () => { chosen.clear(); fill(); } }, 'Снять'),
      h('button', { disabled: !chosen.size || pre.mode === 'none', title: pre.mode === 'none' ? 'Сначала выберите работу в фильтре' : '', onclick: () => {
        if (todayBlocked()) return;
        if (pre.left.length) toast(`Не записываются отсюда (старые точки): ${pre.left.join(', ')} — запишите их в «Отчёты» → «Добавить работу»`);
        close();
        setTimeout(() => (pre.mode === 'one' ? addWorkForPoints(ids2, pre.one) : addWorksForPoints(ids2, { workIds: pre.workIds, pullCables: pre.pullCables })), 60);
      } }, pre.mode === 'one' ? `✅ Записать «${one?.label ?? pre.key.slice(2)}» (${chosen.size})` : pre.mode === 'many' ? `✅ Записать выбранные работы (${chosen.size})` : '✅ Записать работу'));
    listBox.replaceChildren(h('div', { class: 'rem-total' }, rows.length ? h('span', {}, 'Точек: ', h('b', {}, rows.length), sel.work.size ? ' — фильтр по работе' : '') : !all.length ? 'Всё сделано 🎉' : found ? '' : 'Ничего не найдено'),
      rows.length ? h('div', { class: 'rem-list' }, ...[...groups.entries()].flatMap(([cab, items]) => [
        h('div', { class: 'rem-group' }, h('span', {}, cab ? `Шкаф ${cab}` : 'Без шкафа'), h('span', { class: 'rem-count' }, items.length)),
        ...items.map(({ point, left }) => {
          const cb = h('input', { type: 'checkbox', checked: chosen.has(point.id), style: { width: '22px', height: '22px', flex: 'none' }, onclick: (e) => e.stopPropagation(), onchange: () => { cb.checked ? chosen.add(point.id) : chosen.delete(point.id); fill(); } });
          return h('div', { class: 'rem-row', onclick: () => { cb.checked = !cb.checked; cb.checked ? chosen.add(point.id) : chosen.delete(point.id); fill(); } }, cb,
            h('div', { class: 'rem-name' }, h('b', { onclick: (e) => { e.stopPropagation(); close(); setTimeout(() => pointCard(point), 60); }, style: { textDecoration: 'underline dotted' } }, point.label), h('span', {}, `${point.typeId}${point.planName ? ` · ${point.planName}` : ''}`)),
            h('div', { class: 'rem-chips' }, left.map((t) => h('span', { class: `chip ${t.chip}`, style: sel.work.has(t.key) ? { outline: '2px solid var(--txt)' } : {} }, `${t.label}${t.qty > 1 ? ` ×${t.qty}` : ''}`))));
        }),
      ])) : '');
    const nl = listBox.querySelector('.rem-list'); if (nl) nl.scrollTop = keep.list; if (sb) sb.scrollTop = keep.sheet;
  }
  // the faults are counted over the whole project, whatever the filters show, and follow the data while the window is open
  const faultsBtn = h('button', { type: 'button', class: 'sec fl-open', onclick: () => faultListModal() });
  const paintFaults = () => { const n = faultRowsNow().length; faultsBtn.style.display = n ? '' : 'none'; faultsBtn.textContent = `✖ Проверки с ошибками: ${n}`; };
  body.replaceChildren(h('div', { class: 'mut', style: { marginBottom: '6px' } }, 'Выберите работу под поиском, шкафы и типы — в «▽». Отметьте точки и запишите работу сразу на все. Нажатие на название — карточка точки.'),
    faultsBtn, h('div', { class: 'plan-row' }, field.el, fun.el), foundBox, h('div', { class: 'mf-bar' }, workF.el), bar, listBox);
  fill(); paintFaults();
  const unsub = subscribe(() => { if (!body.isConnected || !state.ctx) return; load(); fill(); paintFaults(); });
  close = openModal('Что осталось', body, { wide: true, onClose: () => unsub() });
}

// Mass actions: the selected points (lives while the app is open)
let selMode = false; const selected = new Set();

// Group rename: remove/replace a part of the name, shift the number, add at the start/end — with a preview and a check for repeats
export function renameForm(ids, done) {
  const pts = ids.map((id) => state.ctx.points.get(id)).filter(Boolean).sort(comparePoints);
  const others = [...state.ctx.points.values()].filter((p) => !ids.includes(p.id));
  // a start common to all selected points — a hint for «убрать»
  let common = pts[0]?.label || ''; for (const p of pts) { while (common && !p.label.startsWith(common)) common = common.slice(0, -1); }
  const find = h('input', { placeholder: common ? `Что убрать, например: ${common}` : 'Что убрать или заменить' });
  const where = h('select', {}, h('option', { value: 'start' }, 'в начале'), h('option', { value: 'any' }, 'везде'), h('option', { value: 'end' }, 'в конце'));
  const repl = attachShortcuts(h('input', { placeholder: 'На что заменить (пусто — убрать)' }));
  const shift = h('input', { type: 'number', placeholder: '0', style: { width: '90px' } });
  const prefix = attachShortcuts(h('input', { placeholder: 'Добавить в начало' })); const suffix = attachShortcuts(h('input', { placeholder: 'Добавить в конец' }));
  const keep = h('input', { type: 'checkbox', checked: true });
  const prev = h('div', { class: 'card', style: { padding: 0, maxHeight: '40vh', overflow: 'auto' } }); const info = h('div', { style: { margin: '6px 0', fontWeight: 600 } });
  const go = h('button', {});
  let plan = [];
  const calc = () => {
    const op = { find: find.value, replace: repl.value, where: where.value, shift: shift.value, prefix: prefix.value, suffix: suffix.value };
    plan = pts.map((p) => ({ p, to: renameLabel(p.label, op).trim(), issue: renameIssue(p.label, op) }));
    // a repeat counts only in the same rack (the same names are allowed in different racks and for points without a rack)
    const cnt = new Map(); plan.forEach((x) => { const k = labelKey(x.to, x.p.cabinet); cnt.set(k, (cnt.get(k) || 0) + 1); });
    plan.forEach((x) => { x.bad = !x.to ? 'пустое название' : x.issue === 'negative' ? 'номер стал бы отрицательным' : others.some((o) => sameLabelClash(o, { label: x.to, cabinet: x.p.cabinet })) ? (x.p.cabinet ? 'уже есть в этом шкафу' : 'уже есть среди точек без шкафа') : cnt.get(labelKey(x.to, x.p.cabinet)) > 1 ? 'повтор' : ''; });
    const changed = plan.filter((x) => x.to !== x.p.label); const bad = plan.filter((x) => x.bad && x.to !== x.p.label);
    prev.replaceChildren(...plan.map((x) => h('div', { class: 'item', style: { cursor: 'default' } },
      h('div', { class: 'name' }, x.p.label, h('span', { class: 'mut' }, '  →  '), h('b', { style: { color: x.bad && x.to !== x.p.label ? '#ff453a' : x.to !== x.p.label ? '#30a14e' : '' } }, x.to || '—'),
        x.bad && x.to !== x.p.label ? h('div', { class: 'sub', style: { color: '#ff453a' } }, x.bad) : null))));
    const zeros = changed.filter((x) => x.issue === 'zero' && !x.bad);
    info.textContent = `Изменится: ${changed.length} из ${plan.length}${zeros.length ? ` · ⚠ номер 0 у ${zeros.length}` : ''}${bad.length ? ` · ошибок: ${bad.length} — исправьте, иначе сохранить нельзя` : ''}`;
    go.disabled = !changed.length || !!bad.length; go.textContent = `🏷 Переименовать (${changed.length})`;
  };
  [find, where, repl, shift, prefix, suffix].forEach((el) => el.addEventListener('input', calc));
  go.onclick = async () => {
    const changed = plan.filter((x) => x.to !== x.p.label);
    const zeros = changed.filter((x) => x.issue === 'zero');
    if (!(await confirmDialog(`Переименовать точек: ${changed.length}? История работ у точек останется.${zeros.length ? `\n\n⚠ У ${zeros.length} точек номер станет 0 (${zeros.slice(0, 3).map((x) => x.to).join(', ')}${zeros.length > 3 ? '…' : ''}).` : ''}`, { yes: 'Переименовать' }))) return;
    const printed = changed.filter((x) => printedPortsOf(x.p, state.ctx).length);
    if (printed.length && !(await confirmDialog(`У ${printed.length} точек (${printed.slice(0, 4).map((x) => x.p.label).join(', ')}${printed.length > 4 ? '…' : ''}) шилют уже напечатан или поклеен со старой подписью — его надо перепечатать. Снять у них отметку «есть шилют» и переименовать?`, { yes: 'Снять и переименовать' }))) return;
    const printedIds = new Set(printed.map((x) => x.p.id));
    getRepo().save(currentProject().id, changed.map((x) => ({ coll: 'points', id: x.p.id, data: { label: x.to, ...(printedIds.has(x.p.id) ? { shHave: [] } : {}), ...(keep.checked && !x.p.planName && x.p.pos ? { planName: x.p.label } : {}) } })));
    toast(`Переименовано: ${changed.length}`); c(); done?.();
  };
  const row = (label, ...els) => h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', margin: '6px 0' } }, h('span', { style: { minWidth: '150px' } }, label), ...els);
  const c = openModal(`🏷 Переименовать точек: ${pts.length}`, h('div', {},
    h('div', { class: 'mut' }, 'Можно сразу несколько действий: сначала замена, потом сдвиг номера, потом добавление. Справа видно, что получится.'),
    row('Убрать / заменить', find, where), row('на', repl),
    row('Сдвинуть номер на', shift, h('small', { class: 'mut' }, 'например 2 или -1; пара «17-18» сдвигается целиком')),
    row('Добавить', prefix, suffix),
    h('label', { class: 'pickrow' }, keep, h('span', {}, 'У точек на чертеже запомнить старое название как «Имя в плане» (если оно ещё не задано)')),
    info, prev, h('div', { class: 'btns' }, go)), { sticky: true, wide: true });
  calc();
}

// The point as it will be after the group change of type and cables (for the «Работы на точках» field)
const bulkPoint = (v) => (pt) => {
  const x = { ...pt };
  if (v.typeId) Object.assign(x, { typeId: v.typeId, devices: null, cables: null, cableOverride: null });
  if (v.setCables) x.cableOverride = cableOverrideFor(v.cables, state.ctx, x.typeId, x.cabinet, currentProject().id);
  return x;
};
export function bulkEditForm(ids, done) {
  const repo = getRepo(); const pid = currentProject().id;
  formModal({
    title: `Изменить точек: ${ids.length}`, submitLabel: 'Применить',
    fields: [
      pickOrNewField('cabinet', 'Шкаф', { empty: 'Не менять' }), pickOrNewField('floor', 'Этаж', { empty: 'Не менять' }),
      { key: 'typeId', label: 'Тип', type: 'select', options: typeOptions(), emptyLabel: 'Не менять' },
      { key: 'setCables', label: 'Изменить кабели', type: 'checkbox', hint: 'Без галочки: при смене типа кабели станут как у нового типа, иначе не меняются.' },
      { key: 'cables', label: 'Кабели каждой точки', type: 'custom', visible: (v) => !!v.setCables, build: () => {
        const first = state.ctx.points.get(ids[0]); const p = cablesPicker({ typeId: first?.typeId || '', cabinet: first?.cabinet || '', compact: true });
        return { el: p.el, update: (v) => { if (v.typeId) p.setType(v.typeId); }, get: () => p.get() };
      } },
      ownWorksField({ pointsOf: (v) => ids.map((id) => state.ctx.points.get(id)).filter(Boolean).map(bulkPoint(v)), sig: (v) => [v.typeId, v.setCables, v.setCables ? v.cables : null] }),
      { key: 'length', label: 'Длина (м на 1 кабель)', type: 'number', hint: 'Пусто — не менять' },
      { key: 'clearLength', label: 'Стереть длину', type: 'checkbox', visible: (v) => v.length === undefined },
      { key: 'delayReasonId', label: 'Причина задержки', type: 'select', options: [{ value: '__clear', label: '✖ Убрать причину' }, ...reasonOptions()], emptyLabel: 'Не менять' },
      doorField('configId', 'Конфигурация двери', { bulk: true, hint: 'Меняется только у дверей среди выбранных', visible: (v) => ids.some((id) => isDoorType(v.typeId || state.ctx.points.get(id)?.typeId)) }),
      { key: 'portFrom', label: 'Порт в свитче по порядку: начиная с', type: 'number', hint: 'Пусто — не менять. Номера идут по возрастанию номера точки' },
      { key: 'portStep', label: 'Шаг порта в свитче', type: 'number', visible: (v) => v.portFrom !== undefined },
      { key: 'clearPort', label: 'Стереть порт в свитче', type: 'checkbox', visible: (v) => v.portFrom === undefined },
      { key: 'noteAdd', label: 'Добавить к примечанию', type: 'textarea', hint: 'Допишется к примечанию каждой точки (старое не стирается)' },
    ],
    onSubmit: async (v) => {
      if (!v.cabinet && !v.floor && !v.typeId && !v.setCables && v.length === undefined && !v.clearLength && !v.delayReasonId && !v.noteAdd && !v.configId && v.portFrom === undefined && !v.clearPort && !v.ownWorks?.size) { toast('Ничего не выбрано для изменения'); return false; }
      if (v.cabinet) {   // a rack must not end up with two points with the same label
        const sel = ids.map((id) => state.ctx.points.get(id)).filter(Boolean); const seenL = new Set();
        const bad = sel.find((pt) => { if (seenL.has(pt.label)) return true; seenL.add(pt.label); return [...state.ctx.points.values()].some((x) => !ids.includes(x.id) && sameLabelClash(x, { label: pt.label, cabinet: v.cabinet })); });
        if (bad) { toast(`«${bad.label}» уже есть в шкафу ${v.cabinet} — перенести нельзя`); return false; }
      }
      {
        const sel = ids.map((id) => state.ctx.points.get(id)).filter(Boolean);
        const typeIds = v.typeId ? sel.filter((pt) => pt.typeId !== v.typeId).map((pt) => pt.id) : [];
        const cabIds = v.cabinet ? sel.filter((pt) => (pt.cabinet || '') !== v.cabinet).map((pt) => pt.id) : [];
        const ut = typeIds.length ? await usageOf(typeIds) : { rec: 0, pulls: [] }; const uc = cabIds.length ? await usageOf(cabIds) : { rec: 0, pulls: [] };
        const warn = [ut.rec ? `У точек со сменой типа записей работ: ${ut.rec}. У нового типа другие работы и кабели — сделанное может перестать засчитываться.` : '', uc.pulls.length ? pullsText(uc).trim() + ' Шкаф в протяжке станет смешанным.' : ''].filter(Boolean);
        if (warn.length && !(await confirmDialog(`⚠ ${warn.join(' ')} Применить?`, { yes: 'Применить' }))) return false;
      }
      let clearPanel = new Set();
      if (v.cabinet) {   // panel ports move together with the point: warn if in the new rack they are taken or crossed out
        const sel = ids.map((id) => state.ctx.points.get(id)).filter((pt) => pt && panelOf(pt).length && (pt.cabinet || '') !== v.cabinet);
        if (sel.length) {
          const busy = panelOccupancy([...state.ctx.points.values()].filter((x) => !ids.includes(x.id) && (x.cabinet || '') === v.cabinet));
          const closed = blockedOf(currentProject().racks?.[v.cabinet]); const taken = new Set();
          const bad = sel.filter((pt) => {
            const hit = panelOf(pt).some((x) => busy.has(`${v.cabinet}|${slotKey(x)}`) || closed.has(slotKey(x)) || taken.has(slotKey(x)));
            panelOf(pt).forEach((x) => taken.add(slotKey(x))); return hit;
          });
          if (bad.length) {
            const ok = await confirmDialog(`В шкафу ${v.cabinet} порты панели уже заняты или закрыты у ${bad.length} точек (${bad.slice(0, 3).map((x) => x.label).join(', ')}${bad.length > 3 ? '…' : ''}). Перенести их без портов панели (порты придётся назначить заново)?`, { yes: 'Перенести без портов' });
            if (!ok) return false;
            clearPanel = new Set(bad.map((x) => x.id));
          }
        }
      }
      const portOf = new Map();
      if (v.portFrom !== undefined) {
        const step = v.portStep === undefined || !(v.portStep > 0) ? 1 : v.portStep;
        ids.map((id) => state.ctx.points.get(id)).filter(Boolean).sort((a, b) => a.label.localeCompare(b.label, 'ru', { numeric: true }))
          .forEach((pt, i) => portOf.set(pt.id, String(v.portFrom + i * step)));
      }
      if (v.length !== undefined && !(v.length >= 0)) { toast('Длина — число метров'); return false; }
      const ops = ids.map((id) => {
        const data = {};
        if (v.cabinet) data.cabinet = v.cabinet;
        if (clearPanel.has(id)) data.panel = [];
        if (v.floor) data.floor = v.floor;
        if (v.typeId) { data.typeId = v.typeId; data.devices = null; data.cables = null; data.cableOverride = null; if (!isDoorType(v.typeId)) data.configId = undefined; }
        const pt = state.ctx.points.get(id);
        if (v.length !== undefined) data.length = v.length; else if (v.clearLength) data.length = null;
        if (v.delayReasonId) data.delayReasonId = v.delayReasonId === '__clear' ? null : v.delayReasonId;
        if (portOf.has(id)) data.port = portOf.get(id); else if (v.clearPort) data.port = null;
        if (v.configId && isDoorType(data.typeId || pt?.typeId)) { data.configId = v.configId === '__clear' ? null : ensureDoorCfg(v.configId); if (isDoorCfg(state.ctx.configs.get(data.configId) || allDoorCfgs().get(data.configId))) { data.devices = null; data.cables = null; data.cableOverride = null; } }
        if (v.noteAdd) data.note = [String(pt?.note || '').trim(), v.noteAdd].filter(Boolean).join('\n');
        if (v.setCables) { const p = state.ctx.points.get(id); data.cableOverride = cableOverrideFor(v.cables, state.ctx, data.typeId || p?.typeId, data.cabinet || p?.cabinet, pid); }
        if (pt) { const ow = ownWorksData({ ...pt, ...data }, v.ownWorks); if (ow !== undefined) data.ownWorks = ow; }
        return { coll: 'points', id, data };
      });
      repo.save(pid, ops); toast(`Изменено точек: ${ids.length}`); done();
    },
  });
}

// «Точки» filters: the search text, «План: …» and the floors (of one project) are kept here while the app is open; racks, types, door configurations, stages and problems are the shared sets (sharedfilters.js)
let searchText = ''; let fPlan = ''; let floors = { pid: null, set: new Set() };
const fFloor = () => { const pid = currentProject()?.id ?? null; if (floors.pid !== pid) floors = { pid, set: new Set() }; return floors.set; };
const setFloor = (set) => { fFloor(); floors.set = set; };
const planOk = (p) => !fPlan || (fPlan === 'off' ? !drawingFor(p) : !!drawingFor(p));  // «Нет на плане» / «На плане»
// problems filter: empty — all, '__any' — points with an open problem, otherwise problem ids (any of them)
const probOk = (set, p) => !set.size || problemMatch(set, openProblemsOf(p, state.ctx).map((m) => m.problemId));
const passes = (p) => { const f = sharedFilters();
  return rackMatch(f.cab, p) && typeSetMatch(f.type, p) && cfgSetMatch(f.cfg, p) && floorMatch(fFloor(), p) && planOk(p) && probOk(f.prob, p) && stageMatch(f.stage, p, state.ctx, infoOf); };
// → { found: findPoints() or null, pts: the points of the list — those the filters let through and, with a text, only the found ones }
const listNow = () => { const found = findPoints(searchText); const hit = found && new Set(found.points.map((p) => p.id));
  return { found, pts: pointsSorted().filter((p) => (!hit || hit.has(p.id)) && passes(p)) }; };
// a shared set changed elsewhere (the plan): the rendered «Точки» tab refreshes its buttons and list in place
let ownChange = false; let liveMeter = null;
const ownSet = (key, set) => { ownChange = true; try { setShared(key, set); } finally { ownChange = false; } };
const ownClear = () => { ownChange = true; try { clearShared(); } finally { ownChange = false; } };
onSharedChange(() => { if (ownChange || !liveMeter) return; if (liveMeter.alive()) liveMeter.refresh(); else liveMeter = null; });
const countBy = (list, key) => { const n = new Map(); list.forEach((x) => { const k = key(x); n.set(k, (n.get(k) || 0) + 1); }); return n; };
// «Проект» → «⚠ Открытых проблем … — показать»: the «Точки» list with only the points that have an open problem
export function showProblemPoints(ui) {
  searchText = ''; fPlan = ''; setFloor(new Set()); ownClear(); ownSet('prob', new Set(['__any']));
  ui.go('meter');
}
export function meterView(ui) {
  const list = h('div', { class: 'card', style: { padding: 0 } });
  const total = pointsSorted();
  const bar = h('div', { class: 'card selbar', style: { position: 'sticky', top: '53px', zIndex: 6, margin: '8px 0 0' } });
  const shown = () => listNow().pts;
  function updateBar() {
    for (const id of [...selected]) if (!state.ctx.points.has(id)) selected.delete(id);
    bar.style.display = selMode ? '' : 'none';
    const ids = [...selected];
    bar.replaceChildren(
      h('div', { class: 'row' }, h('b', { class: 'grow' }, `Выбрано: ${ids.length}`),
        h('button', { class: 'sec', onclick: () => { shown().forEach((p) => selected.add(p.id)); fill(); } }, 'Все в списке'),
        h('button', { class: 'sec', onclick: () => { selected.clear(); fill(); } }, 'Снять'),
        h('button', { class: 'sec', onclick: () => { selMode = false; selected.clear(); ui.render(); } }, 'Готово')),
      h('div', { class: 'btns' },
        // the works leave the choice as it is: one set of points often gets one thing after another
        h('button', { disabled: !ids.length, onclick: () => addWorksForPoints(ids) }, `➕ Работа на выбранные (${ids.length})`),
        h('button', { disabled: !ids.length, onclick: () => editForm(ids) }, `✔ Работы: сделано / не сделано (${ids.length})`),
        h('button', { disabled: !ids.length, onclick: () => bulkEditForm(ids, () => { selected.clear(); selMode = false; ui.render(); }) }, '✏️ Изменить'),
        h('button', { disabled: !ids.length, onclick: () => renameForm(ids, () => { selected.clear(); selMode = false; ui.render(); }) }, '🏷 Переименовать'),
        ...problemButtons(ids, () => ui.render()),
        h('button', { class: 'danger', disabled: !ids.length, onclick: async () => {
          const u = await usageOf(ids);
          if (!(await confirmDialog(`Удалить точек: ${ids.length}? Их можно будет вернуть из истории.${u.rec ? ` ⚠ У них записей работ: ${u.rec} — из дохов, отчётов и таблиц они пропадут.` : ''}${pullsText(u)}`, { yes: 'Удалить', danger: true }))) return;
          const repo = getRepo(); const pid = currentProject().id;
          ids.forEach((id) => repo.remove(pid, 'points', id)); toast(`Удалено точек: ${ids.length}`); selected.clear(); selMode = false; ui.render();
        } }, '🗑 Удалить')));
  }
  function fill() {
    updateBar();
    const { found, pts } = listNow(); const here = new Set(pts.map((p) => p.id));
    listLine(foundBox, found, found && listAnswer(found.points, { pass: (p) => here.has(p.id) }), dropFilters);
    list.replaceChildren(); list.style.display = found && !pts.length ? 'none' : '';   // nothing to list: the line of the search says why
    if (!pts.length) { list.append(total.length ? h('div', { class: 'empty' }, 'Ничего не найдено') : hint(ui, 'Точек пока нет. Нажмите «➕ Добавить точки»: группой, по одной или из чертежа. Нажмите точку: откроется её карточка с историей работ, там же кнопка «📏 Длина».', 'meter', '📖 Как вносить метраж')); return; }
    let lastKey = null;
    pts.forEach((p) => {
      const key = `${p.cabinet || ''}\u0000${p.typeId}`;
      if (key !== lastKey) { list.append(h('div', { class: 'group', style: { padding: '10px 12px 6px' } }, `${p.cabinet ? `Шкаф ${p.cabinet}` : 'Без шкафа'} · ${p.typeId}`)); lastKey = key; }
      const info = infoOf(p); const probs = openProblemsOf(p, state.ctx);
      const cb = selMode ? h('input', { type: 'checkbox', checked: selected.has(p.id), style: { width: '22px', height: '22px', flex: 'none' } }) : null;
      list.append(h('div', { class: 'item', onclick: () => {
        if (!selMode) { pointCard(p); return; }
        if (selected.has(p.id)) selected.delete(p.id); else selected.add(p.id);
        cb.checked = selected.has(p.id); updateBar();
      } }, cb,
        h('div', { class: 'name' }, p.label, doorCfgOf(p, state.ctx) ? doorShortChip(doorCfgOf(p, state.ctx)) : null, p.planName ? h('div', { class: 'sub' }, p.planName) : null,
          probs.length ? h('div', { class: 'prob-line' }, `⚠ ${probs.map((m) => markName(m, state.ctx, lang() === 'he' ? 'he' : 'ru')).join(', ')}`) : null),
        h('div', { class: 'len' }, p.length !== undefined && p.length !== null && p.length !== '' ? `${p.length} м` : '—'),
        h('span', { class: statusClass(info.status) }, info.status)));
    });
  }
  const field = searchField({ pause: 0, value: searchText, onSearch: (text) => { searchText = text; fill(); } }); const foundBox = h('div', {});
  // options with point counts of the whole project; counted when they are asked for, so a funnel window left open over new data follows it
  const cabOpts = () => rackOptions(pointsSorted());
  const typeOpts = () => { const n = countBy(pointsSorted(), (p) => p.typeId); return typeFilterItems([...n.keys()], (t) => n.get(t)); };
  const cfgOpts = () => cfgOptions(pointsSorted());
  const stageOpts = () => stageOptions(waitingWorks(pointsSorted(), state.ctx, infoOf));
  const probOpts = () => problemOptions(problemCounts(pointsSorted(), state.ctx), (id) => markName({ problemId: id }, state.ctx, lang() === 'he' ? 'he' : 'ru'));
  const floorOpts = () => floorOptions(pointsSorted());
  // vanished values are dropped silently (spec 7 § 1.5); only «Точки» prunes the shared sets, against the whole project
  if (total.length) {
    const kept = (set, opts, covering) => { if (!set.size) return set; const o = opts(); return normalize(prune(set, o), o, { covering }); };
    [['cab', cabOpts, true], ['type', typeOpts, true], ['cfg', cfgOpts, false], ['stage', stageOpts, false], ['prob', probOpts, false]].forEach(([key, opts, covering]) => ownSet(key, kept(sharedFilters()[key], opts, covering)));
    setFloor(kept(fFloor(), floorOpts, true));
  }
  // the tab may have been drawn again while a filter window was open (new data): then draw the current one
  const refreshAll = () => { fun.refresh(); if (!list.isConnected) { ui.render(); return; } fill(); };
  const shared = (key, title, allText, prefix, options, covering) => multiFilter({ title, allText, prefix, options, covering, lazy: true,
    get: () => sharedFilters()[key], set: (s) => ownSet(key, s), onChange: refreshAll });
  const planSel = h('select', { onchange: (e) => { fPlan = e.target.value; refreshAll(); } },
    ...[['', 'План: все'], ['off', '📍 Нет на плане'], ['on', '🗺 На плане']].map(([v, t]) => h('option', { value: v, selected: v === fPlan }, t)));
  // «✖ Сбросить фильтры» of the funnel and of the search line: every filter goes, the text of the search stays (spec 11 § 5.4)
  const dropFilters = () => { fPlan = ''; setFloor(new Set()); ownClear(); refreshAll(); };
  const fun = funnel({ onReset: dropFilters, filters: [
    shared('cab', 'Шкафы', 'Все шкафы', 'Шкафы', cabOpts, true),
    shared('type', 'Типы', 'Все типы', 'Типы', typeOpts, true),
    shared('cfg', 'Конфигурации дверей', 'Все конфигурации дверей', 'Двери', cfgOpts, false),
    shared('stage', 'Этапы', 'Все этапы', 'Этапы', stageOpts, false),
    shared('prob', 'Проблемы', 'Проблемы: все', 'Проблемы', probOpts, false),
    multiFilter({ title: 'Этаж', allText: 'Все этажи', prefix: 'Этаж', options: floorOpts, covering: true, lazy: true, get: fFloor, set: setFloor, onChange: refreshAll }),
    { title: 'План', el: planSel, refresh: () => { planSel.value = fPlan; }, on: () => !!fPlan, any: () => true },
  ] });
  liveMeter = { alive: () => list.isConnected, refresh: refreshAll };
  fill();
  return h('div', {},
    h('div', { class: 'btns', style: { marginTop: 0 } },
      h('div', { class: 'btns', style: { flexBasis: '100%', marginTop: 0 } }, h('button', { class: 'sec', onclick: () => planModal() }, '🗺 План'),
        h('button', { class: 'sec', onclick: () => import('./pullview.js').then((m) => m.openPulls()) }, '🧵 Протяжки')),
      h('div', { class: 'btns', style: { flexBasis: '100%', marginTop: 0 } }, h('button', { class: 'sec', onclick: () => remainingModal() }, '🧾 Что осталось'),
        total.length ? h('button', { class: 'sec', onclick: () => import('./checkswindow.js').then((m) => m.checksWindow()) }, 'Проверки/Шилют') : null),
      (() => { const n = cablesMismatch([...state.ctx.points.values()], state.ctx).length; return n ? h('button', { class: 'wide', onclick: () => import('./pointmerge.js').then((m) => m.cablesFixModal()) }, `🔌 Кабели не по номеру точки: ${n} — исправить`) : null; })(),
      (() => { const n = findSameGroups([...state.ctx.points.values()]).length; return n ? h('button', { class: 'wide', onclick: () => import('./pointmerge.js').then((m) => m.mergeModal()) }, `🔀 Одинаковые точки в разном виде: ${n} — объединить`) : null; })(),
      total.some((p) => p.typeId === UNSORTED_TYPE) ? h('button', { class: 'wide', onclick: () => unsortedModal(ui) }, `❓ Точки без типа: ${total.filter((p) => p.typeId === UNSORTED_TYPE).length} — разобрать`) : null),
    h('div', { class: 'count-row' },
      h('span', { class: 'mut' }, `Точек: ${total.length}`),
      h('button', { onclick: () => addPointsMenu() }, '➕ Добавить точки'),
      selMode ? null : h('button', { class: 'sec', onclick: () => { selMode = true; ui.render(); } }, '☑ Выбрать')),
    h('div', { class: 'plan-row' }, field.el, fun.el), foundBox, bar, h('div', { style: { height: '10px' } }), list);
}
