// Pulls «🧵 Протяжки»: pick points on the plan → «До шкафа» → meters per point (own numeric keypad) → checklist → «Завершить» (the report form).
// Every action is saved at once on the phone (localStorage, key pz.pull.<pid>.<id>) and on the server (the pulls collection), so reopening continues from the same place.
// Steps 1 and 3 have the search field with the funnel «▽» (funnel.js) beside it, its filters are several-value buttons (multifilter.js, rules in src/domain/filters.js); points are found by searchfield.js. Pull logic comes from src/domain/pull.js; the plan is shown with planview.js and plandraw.js helpers, the work is recorded through doh.js.
//
// Contents:
// - localAll(), allPulls(), savePull() — storage: phone + server, the fresher copy wins
// - openPulls() — the «Протяжки» list, with a search for the pulls a point was in
// - newPull(), renameForm() — create a pull on a drawing and rename it
// - openPull() — working with one pull: step 1 choose points, step 2 «Выбрано N» + «До шкафа», step 3 meters per point, step 4 the «Протяжка» checklist
import { h, openModal, toast, confirmDialog, formModal } from '../ui.js';
import { state, getRepo, currentProject, infoOf, subscribe } from '../store.js';
import { newId } from '../repo.js';
import { drawingsOf, drawingTitle, drawingFor, loadDrawing, posKey } from '../drawings.js';
import { comparePoints, statusColor, workFits, hasCablesOf } from '../../domain/index.js';
import { pullStatus, pullColor, pullTotal, reconcilePull, isMeasured, nearestPoint, pullTitle, canDeletePull, mergeRemote, pairsToMap, mapToPairs, takenElsewhere } from '../../domain/pull.js';
import { createViewer } from './planview.js';
import { makeWorker } from './tohnitview.js';
import { outline, placeTags, tagOf, shOf, isText, nearestMark } from './plandraw.js';
import { addWorkForPoints } from './doh.js';
import { listAnswer } from '../../domain/index.js';
import { typeOptions as typeFilterItems } from '../typegroups.js';
import { cfgSetMatch, cfgOptions } from '../cfgfilter.js';
import { rackMatch, typeSetMatch, rackOptions, prune, normalize } from '../../domain/filters.js';
import { multiFilter } from './multifilter.js';
import { funnel } from './funnel.js';
import { searchField, findPoints, listLine, stepLine, notrList, missedLine } from './searchfield.js';

// ---------- storage: phone + server ----------
const lsKey = (pid, id) => `pz.pull.${pid}.${id}`;
const readLocal = (pid, id) => { try { return JSON.parse(localStorage.getItem(lsKey(pid, id)) || 'null'); } catch { return null; } };
const writeLocal = (pid, p) => { try { localStorage.setItem(lsKey(pid, p.id), JSON.stringify(p)); } catch { /* the phone storage is unavailable */ } };
const dropLocal = (pid, id) => { try { localStorage.removeItem(lsKey(pid, id)); } catch { /* ok */ } };
function localAll(pid) {
  const out = [];
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(`pz.pull.${pid}.`)) { const v = JSON.parse(localStorage.getItem(k) || 'null'); if (v?.id) out.push(v); } } } catch { /* ok */ }
  return out;
}
const FIELDS = ['name', 'createdAt', 'drawingId', 'screen', 'curId', 'pad', 'pointIds', 'base', 'meters', 'kept', 'checked', 'finished', 'fixed', 'finishedAt', 'savedAt'];
const pick = (p) => Object.fromEntries(FIELDS.map((k) => [k, p[k] === undefined ? null : p[k]]));
/** All pulls of the project: server + phone (the fresher copy is taken) */
export function allPulls() {
  const pid = currentProject()?.id; if (!pid) return [];
  const m = new Map(); const gone = new Set((state.data.pulls || []).filter((x) => x.deleted).map((x) => x.id));
  (state.data.pulls || []).filter((x) => !x.deleted).forEach((x) => m.set(x.id, x));
  localAll(pid).forEach((x) => { if (gone.has(x.id)) { dropLocal(pid, x.id); return; } const s = m.get(x.id); if (!s || (x.savedAt || 0) > (s.savedAt || 0)) m.set(x.id, x); });
  return [...m.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}
const getPull = (id) => allPulls().find((x) => x.id === id) || null;
function savePull(p) {
  const pid = currentProject().id; const next = { ...p, savedAt: Date.now() };
  writeLocal(pid, next);
  getRepo().save(pid, [{ coll: 'pulls', id: p.id, data: { ...pick(next), deleted: false } }]);
  return next;
}

// ---------- the «Протяжки» list ----------
export function openPulls() {
  const body = h('div', {}); let text = '';
  const field = searchField({ pause: 0, placeholder: 'Найти точку: в каких протяжках была', onSearch: (t) => { text = t; paint(); } }); const foundBox = h('div', {});
  const list = h('div', {});
  function paint() {
    const ctx = state.ctx; if (!ctx) return;
    const found = findPoints(text); const hit = new Set(found?.points.map((x) => x.id)); const inPulls = new Set();
    const rows = allPulls().map((p0) => {
      const p = reconcilePull(p0, (id) => state.ctx.points.get(id));
      const hits = (p.pointIds || []).filter((id) => hit.has(id)).map((id) => ctx.points.get(id)); hits.forEach((x) => inPulls.add(x.id));
      return { p, hits };
    }).filter((r) => !found || r.hits.length);
    listLine(foundBox, found, found && listAnswer(found.points, { inList: (x) => inPulls.has(x.id) }));
    list.replaceChildren(...(rows.length ? rows.map(({ p, hits }) => {
      const needs = (id) => { const pt = state.ctx.points.get(id); return !pt || hasCablesOf(pt, state.ctx); };
      const st = pullStatus(p, (id) => state.ctx.points.has(id), needs); const n = (p.pointIds || []).filter(needs).length; const m = (p.pointIds || []).filter((id) => needs(id) && isMeasured(p, id)).length; const f = (p.finished || []).length;
      const fin = new Set(p.finished || []);
      return h('div', { class: 'card', style: { margin: '6px 0', padding: '10px', cursor: 'pointer', borderInlineStart: `6px solid ${pullColor(st)}` }, onclick: () => openPull(p.id) },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'flex-start' } },
          h('div', { style: { minWidth: 0 } }, h('b', {}, pullTitle(p)),
            h('div', { class: 'mut', style: { fontSize: '13px' } }, `${drawingTitle(drawingsOf().find((d) => d.id === p.drawingId)) || 'чертёж?'} · точек ${n} · метраж ${m}/${n}${f ? ` · протянуто ${f}` : ''}`)),
          h('span', { style: { background: pullColor(st), color: '#fff', borderRadius: '10px', padding: '2px 8px', fontSize: '12px', whiteSpace: 'nowrap' } }, st)),
        hits.length ? h('div', { style: { fontSize: '13px', marginTop: '4px' } }, ...hits.map((x) => h('div', {}, `${fin.has(x.id) ? '✅' : '•'} ${x.label}${pullTotal(p, x.id) != null ? ` — ${pullTotal(p, x.id)} м` : ''}${fin.has(x.id) && p.finishedAt ? ` · протянута ${new Date(p.finishedAt).toLocaleDateString('ru-RU')}` : ''}`))) : null,
        h('div', { class: 'btns', style: { marginTop: '6px' }, onclick: (e) => e.stopPropagation() },
          h('button', { class: 'sec', style: { padding: '4px 10px' }, onclick: () => renameForm(p) }, '✏️ Название'),
          canDeletePull(p) ? h('button', { class: 'sec', style: { padding: '4px 10px' }, onclick: async () => {
            if (!(await confirmDialog(`Удалить протяжку «${pullTitle(p)}»? Метражи в карточках точек останутся.`, { yes: 'Удалить', danger: true }))) return;
            const pid = currentProject().id; dropLocal(pid, p.id); getRepo().remove(pid, 'pulls', p.id); toast('Удалена'); setTimeout(paint, 200);
          } }, '🗑') : null));
    }) : [h('div', { class: 'empty' }, found ? 'Нет протяжек с такой точкой' : 'Протяжек пока нет')]));
  }
  body.append(h('div', { class: 'btns', style: { marginTop: 0 } }, h('button', { class: 'wide', onclick: () => newPull() }, '➕ Новая протяжка')), h('div', { style: { marginTop: '8px' } }, field.el), foundBox, list);
  paint();
  const off = subscribe(() => { if (!body.isConnected) { off?.(); return; } paint(); });
  openModal('🧵 Протяжки', body, {});
}
function renameForm(p) {
  formModal({ title: 'Название протяжки', fields: [{ key: 'name', label: 'Название', required: true }], values: { name: p.name },
    onSubmit: (v) => { savePull({ ...getPull(p.id), name: String(v.name).trim() }); toast('Сохранено'); } });
}
function newPull() {
  const list = drawingsOf();
  if (!list.length) { toast('В проекте нет чертежей — добавьте их в «🗺 План»'); return; }
  const last = allPulls()[0];
  formModal({
    title: '🧵 Новая протяжка', submitLabel: 'Дальше →',
    fields: [
      { key: 'name', label: 'Название', required: true, hint: 'Можно повторять — протяжки различаются датой и временем, они добавятся сами.' },
      { key: 'drawingId', label: 'Этаж (чертёж)', type: 'select', required: true, options: list.map((d) => ({ value: d.id, label: `${drawingTitle(d)}${d.floor ? ` (этаж ${d.floor})` : ''}` })) },
    ],
    values: { drawingId: last?.drawingId && list.some((d) => d.id === last.drawingId) ? last.drawingId : list[0].id },
    onSubmit: (v) => {
      const p = savePull({ id: newId(), name: String(v.name).trim(), createdAt: Date.now(), drawingId: v.drawingId, screen: 'select', pointIds: [], base: null, meters: [], kept: [], checked: [], finished: [] });
      setTimeout(() => openPull(p.id), 50);
    },
  });
}

// ---------- working with a pull ----------
export async function openPull(id) {
  let P = getPull(id); if (!P) { toast('Протяжка не найдена'); return; }
  { const fixed = reconcilePull(P, (x) => state.ctx.points.get(x)); if (fixed !== P) P = savePull(fixed); }   // the length was changed/erased in the point card — the pull picks it up
  const d = drawingsOf().find((x) => x.id === P.drawingId);
  const body = h('div', {}, h('div', { class: 'mut' }, 'Открываю чертёж…'));
  let wk = null; let padClose = null;
  const close = openModal(`🧵 ${pullTitle(P)}`, body, { sticky: true, wide: true, onClose: () => { padClose?.(); wk?.stop(); } });
  if (!d) { body.replaceChildren(h('div', { class: 'empty' }, 'Чертёж этой протяжки убран из проекта.')); return; }
  const set = (patch) => {
    const remote = getPull(P.id); let base = P;
    if (remote && (remote.savedAt || 0) > (P.savedAt || 0)) base = mergeRemote(P, remote); // another phone managed to save earlier
    P = savePull({ ...base, ...patch });
  };
  const ctx = () => state.ctx;
  const sheetPts = () => [...ctx().points.values()].filter((p) => p.pos && drawingFor(p)?.id === d.id);
  const chosen = () => (P.pointIds || []).map((x) => ctx().points.get(x)).filter(Boolean);
  const needsLen = (p) => hasCablesOf(p, ctx());   // a point without a cable needs no meters and has nothing to pull
  // type filter on the meters step: meters are entered for the ticked types, the nearest point is chosen among them (empty — all)
  let mTypes = new Set();
  // the path through the points in the meters dialog: «Предыдущая» goes back (and further back); after editing an old point we return to where we left
  const hist = []; let origin = null;
  const mchosen = () => chosen().filter((p) => needsLen(p) && typeSetMatch(mTypes, p));
  const meas = (id) => isMeasured(P, id) || finSet().has(id);
  const meters = () => pairsToMap(P.meters); const kept = () => pairsToMap(P.kept);
  // «pulled» in the pull, but the report no longer has the pull record (it was deleted) — the point is not pulled again
  const finSet = () => new Set((P.finished || []).filter((id) => {
    const pt = ctx().points.get(id); return !(pt && !infoOf(pt).pulled && Date.now() - (P.finishedAt || 0) > 60000);
  }));
  const lostFin = (id) => (P.finished || []).includes(id) && !finSet().has(id);
  const pulledBefore = (p) => { const i = infoOf(p); return !!(i.pulled) && !finSet().has(p.id); };

  let buf; let o;
  try { buf = await loadDrawing(d); wk = makeWorker(); o = await wk.call('openDoc', { data: buf.slice(0) }); }
  catch (e) { body.replaceChildren(h('div', { class: 'empty' }, `Чертёж не открылся: ${e.message}`)); return; }

  // selection filters
  let fType = new Set(); let fCab = new Set(); let fCfg = new Set(); let onlyOpen = true; let rectSel = false; let focusId = P.curId || null;   // «Только не протянутые» is on by default
  let hideTaken = true;   // «Скрыть точки из других протяжек», on by default: a point chosen there and not pulled yet is not on the plan (a point of this pull always is)
  let taken = new Map();   // point id → the other pull that holds it; read again when step 1 is painted or the data changes, not on every redraw
  const readTaken = () => { taken = takenElsewhere(allPulls(), P.id, (x) => ctx().points.has(x), (x) => { const pt = ctx().points.get(x); return !pt || needsLen(pt); }); };
  const selSet = () => new Set(P.pointIds || []);
  const passes = (p) => typeSetMatch(fType, p) && cfgSetMatch(fCfg, p) && rackMatch(fCab, p) && (!onlyOpen || !infoOf(p).pulled);
  const visible = () => { const s = selSet(); return sheetPts().filter((p) => passes(p) && (!hideTaken || !taken.has(p.id) || s.has(p.id))); };
  // chosen points whose card already has a length get it as «kept from the card» (reconcilePull)
  const toggle = (list, on) => {
    const s = selSet(); list.forEach((p) => (on ? s.add(p.id) : s.delete(p.id)));
    const r = reconcilePull({ ...P, pointIds: [...s] }, (x) => ctx().points.get(x));
    set({ pointIds: r.pointIds, meters: r.meters, kept: r.kept });
  };

  const viewer = createViewer({ wk, pages: o.pages, height: '60vh', dim: () => (P.screen === 'measure' ? 0.35 : 1), rectMode: () => P.screen === 'select' && rectSel,
    onRect: (b, page) => { toggle(visible().filter((p) => (p.pos.page || 0) === page && p.pos.x >= b[0] && p.pos.x <= b[2] && p.pos.y >= b[1] && p.pos.y <= b[3]), true); screen(); },
    onTap: (x, y, page) => {
      const pool = P.screen === 'measure' ? mchosen() : visible();
      const best = nearestMark(viewer.view.s, pool, (p) => p.pos, x, y, page); if (!best) return;
      const group = pool.filter((p) => posKey(p.pos) === posKey(best.pos));
      if (P.screen === 'select') { const on = !selSet().has(best.id); toggle(group, on); if (on && group.some(pulledBefore)) toast(`${best.label}: уже протянута`); screen(); return; }
      if (P.screen === 'measure') { hist.length = 0; origin = null; numpad(best.id); }
    },
    overlay: (g, api) => {
      const s = selSet(); const big = api.view.s > 0.6; const tags = []; const circles = []; const frames = []; const byKey = new Map();
      const list = P.screen === 'measure' ? mchosen() : visible();
      for (const p of list) {
        if ((p.pos.page || 0) !== api.page) continue;
        let col; let width = big ? 1.5 : 2;
        if (P.screen === 'measure') { col = meas(p.id) ? '#34c759' : '#ff9500'; width = 3; }
        else col = infoOf(p).pulled ? '#b0b0b0' : statusColor(infoOf(p).status);
        outline(g, api, p.pos, col, { width });
        if (P.screen === 'select' && s.has(p.id)) outline(g, api, p.pos, '#00b7ff', { width: 3, pad: 1.5 + 3 / api.view.s });
        const k = posKey(p.pos); const same = byKey.get(k);
        const lab = P.screen === 'measure' && pullTotal(P, p.id) != null ? `${p.label} · ${pullTotal(P, p.id)} м` : tagOf(p);
        if (same) { same.labels.push(lab); same.need = true; continue; }
        const [x, y] = api.toScr(p.pos.x, p.pos.y);
        if (isText(p.pos)) { const hw = (p.pos.w / 2 + 2) * api.view.s; const hh = (p.pos.h / 2 + 2) * api.view.s; frames.push([x - hw, y - hh, x + hw, y + hh]);
          const t = { p, col, x, y, r: Math.max(hw, hh), labels: [lab], sh: shOf(p), textPos: true, need: P.screen === 'measure' || !!(p.pos.text && p.pos.text !== p.label) }; byKey.set(k, t); if (big || P.screen === 'measure') tags.push(t); }
        else { const r = Math.max(5, (Math.max(p.pos.w || 8, p.pos.h || 8) / 2 + 1.5) * api.view.s); circles.push([x, y, r]);
          const t = { p, col, x, y, r, labels: [lab], sh: shOf(p) }; byKey.set(k, t); if (big || P.screen === 'measure') tags.push(t); }
      }
      placeTags(g, api, tags.filter((t) => !t.textPos || t.need), circles, frames);
      const f = focusId && ctx().points.get(focusId);
      if (f?.pos && (f.pos.page || 0) === api.page && drawingFor(f)?.id === d.id) outline(g, api, f.pos, '#e0007a', { width: 3, pad: 1.5 + 4 / api.view.s });
    } });

  const unsub = subscribe(() => {
    if (!body.isConnected) { unsub?.(); return; }
    // on steps 1 and 3 only the counters and the search line are repainted, the screen stays
    const step1 = body.firstChild === selectNodes[0] && !!state.ctx; const step3 = body.firstChild === measureNodes[0] && !!state.ctx;
    if (step1) { pruneFilters(); readTaken(); }
    if (step3) paintMeasure();
    viewer.draw();
    if (step1) paintSelect();
  });

  // «Найти точку и добавить»: one point found by its name is added and shown; several, or only similar names, are asked about first (spec 11 § 3.5)
  async function addFound(text) {
    const found = findPoints(text); if (!found) return;
    const onSheet = new Set(sheetPts().map((p) => p.id)); const here = found.points.filter((p) => onSheet.has(p.id)); const n = here.length;
    if (!n) { toast('Такой точки на этом чертеже нет'); return; }
    readTaken(); const mine = selSet(); const others = here.filter((p) => taken.has(p.id) && !mine.has(p.id));   // chosen in another pull: asked about
    if (n > 1 || found.similar) {
      const again = here.filter(pulledBefore).length;
      const ok = await confirmDialog([
        found.similar ? h('span', {}, 'Точного названия нет.') : null, h('b', { style: { display: 'block' } }, `Добавить точек: ${n}?`),
        h('span', {}, ...notrList(here.slice(0, 40).map((p) => p.label)), n > 40 ? h('span', {}, ` и ещё ${n - 40}`) : null),
        again ? h('span', { class: 'sf-small', style: { display: 'block' } }, `Из них уже протянуты: ${again}`) : null,
        others.length ? h('span', { class: 'sf-small', style: { display: 'block' } }, `Из них уже в других протяжках: ${others.length}`) : null, missedLine(found)], { yes: 'Добавить' });
      if (!ok || !body.isConnected) return;
    } else if (others.length) {
      const ok = await confirmDialog(`${others[0].label} уже в протяжке «${taken.get(others[0].id).name || 'Протяжка'}». Добавить и сюда?`, { yes: 'Добавить' });
      if (!ok || !body.isConnected) return;
    }
    const p = here[0]; toggle(here, true);
    if (n > 1) { toast(`Добавлено точек: ${n}`); screen(); return; }
    const added = `${p.label} добавлена${pulledBefore(p) ? ' (уже протянута)' : ''}`;
    focusId = p.id; toast(found.missed.length ? [h('div', {}, added), missedLine(found)] : added); screen(); viewer.focus(p.pos.x, p.pos.y, p.pos.page || 0);
  }

  // ---- step 1: choose points ----
  // the search field, the filters, the funnel and the screen itself are made once per open pull: the screen is not rebuilt on step 1, only the drawing
  // and the counters, so the typed text, the cursor and the open window «Фильтры» stay (spec 12 § 7)
  const cabOptions = () => { const o = rackOptions(sheetPts()); return o.some((x) => x.value !== '__none') ? o : []; };
  const sheetTypeOptions = () => { const n = new Map(); sheetPts().forEach((p) => n.set(p.typeId, (n.get(p.typeId) || 0) + 1)); return typeFilterItems([...n.keys()], (t) => n.get(t)); };
  const sheetCfgOptions = () => cfgOptions(sheetPts());
  // values that vanished are dropped, a full covering set of racks or types counts as off (spec 7 § 1.5, D1)
  const pruneFilters = () => {
    const cab = cabOptions(); const type = sheetTypeOptions();
    fCab = normalize(prune(fCab, cab), cab, { covering: true }); fType = normalize(prune(fType, type), type, { covering: true }); fCfg = prune(fCfg, sheetCfgOptions());
  };
  const filtersChanged = () => { viewer.draw(); paintSelect(); };
  const mf = (title, allText, prefix, options, get, set, covering) => multiFilter({ title, allText, prefix, options, covering, get, set, lazy: true, onChange: filtersChanged });
  const fun = funnel({ onReset: () => { fType = new Set(); fCfg = new Set(); fCab = new Set(); filtersChanged(); },
    boxes: [{ text: 'Только не протянутые', start: true, on: () => onlyOpen, set: (v) => { onlyOpen = v; filtersChanged(); } },
      { text: 'Скрыть точки из других протяжек', start: true, on: () => hideTaken, set: (v) => { hideTaken = v; filtersChanged(); } }],
    filters: [
      mf('Типы', 'Все типы', 'Типы', sheetTypeOptions, () => fType, (s) => { fType = s; }, true),
      mf('Конфигурации дверей', 'Все конфигурации дверей', 'Двери', sheetCfgOptions, () => fCfg, (s) => { fCfg = s; }, false),
      mf('Шкафы', 'Все шкафы', 'Шкафы', cabOptions, () => fCab, (s) => { fCab = s; }, true),
    ] });
  const field = searchField({ placeholder: 'Найти точку и добавить', onEnter: addFound });
  const rectBtn = h('button', { onclick: () => { rectSel = !rectSel; paintSelect(); } });
  const allBtn = h('button', { class: 'sec', onclick: () => { toggle(visible(), true); screen(); } });
  const chosenText = h('b', {});
  const clearBtn = h('button', { class: 'sec', onclick: async () => { if (await confirmDialog('Снять все выбранные точки?', { yes: 'Снять' })) { set({ pointIds: [] }); screen(); } } }, 'Снять все');
  const nextBtn = h('button', { style: { marginInlineStart: 'auto' }, onclick: () => { set({ screen: 'base' }); screen(); } }, 'Далее →');
  const viewerSlot = h('div', {});
  const takenLine = h('div', { class: 'mut' });
  const selectNodes = [
    h('div', { class: 'mut', style: { fontSize: '13px' } }, h('b', {}, 'Шаг 1. Выберите точки'), ' — нажатием, рамкой, поиском или «Все видимые» после фильтров. Серые — уже протянуты.'),
    h('div', { class: 'plan-row', style: { margin: '6px 0' } }, field.el, fun.el),
    takenLine,
    h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', margin: '4px 0' } }, rectBtn, allBtn),
    viewerSlot,
    h('div', { class: 'card', style: { position: 'sticky', bottom: 0, display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', margin: '6px 0', padding: '8px' } }, chosenText, clearBtn, nextBtn),
  ];
  function paintSelect() {
    rectBtn.className = rectSel ? '' : 'sec'; rectBtn.textContent = rectSel ? '▭ Рамкой (вкл.)' : '▭ Рамкой';
    allBtn.textContent = `☑ Все видимые (${visible().length})`;
    const n = (P.pointIds || []).length;
    chosenText.textContent = `Выбрано: ${n}`; clearBtn.style.display = n ? '' : 'none'; nextBtn.disabled = !n;
    const s = selSet(); const hidden = hideTaken ? sheetPts().filter((p) => passes(p) && taken.has(p.id) && !s.has(p.id)).length : 0;
    takenLine.style.display = hidden ? '' : 'none'; takenLine.textContent = `Скрыто, уже в других протяжках: ${hidden}`;
    fun.refresh();
  }
  function selectScreen() {
    pruneFilters(); readTaken(); paintSelect();
    if (viewer.el.parentNode !== viewerSlot) viewerSlot.append(viewer.el);   // step 3 shows the same drawing and takes it over
    return selectNodes;
  }

  // ---- step 2: «Выбрано N» + «До шкафа» ----
  let showList = false;
  function baseScreen() {
    const pts = chosen().sort(comparePoints); const cabs = [...new Set(pts.map((p) => p.cabinet || '').filter(Boolean))];
    const inp = h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', value: P.base ?? '', placeholder: '0', style: { fontSize: '22px', width: '120px', textAlign: 'center' } });
    const go = () => {
      const v = inp.value.trim() === '' ? 0 : Math.round(Number(inp.value.replace(',', '.')));
      if (!Number.isFinite(v) || v < 0) { toast('Введите целое число метров'); return; }
      const changed = v !== (P.base ?? null);
      set({ base: v, screen: 'measure' });
      if (changed) rewriteLengths();
      screen();
      const next = nearestPoint(null, mchosen().filter((p) => !meas(p.id)));
      if (next) setTimeout(() => viewer.focus(next.pos.x, next.pos.y, next.pos.page || 0, Math.max(viewer.view.s, 1)), 50);
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    return [
      h('div', { class: 'mut', style: { fontSize: '13px' } }, h('b', {}, 'Шаг 2. До шкафа')),
      h('button', { class: 'sec wide', style: { margin: '6px 0' }, onclick: () => { showList = !showList; screen(); } }, `Выбрано: ${pts.length} ${showList ? '▴' : '▾'}`),
      showList ? h('div', { class: 'card', style: { padding: 0 } }, ...pts.map((p) => h('div', { class: 'item' }, h('div', { class: 'name' }, p.label, pulledBefore(p) ? h('div', { class: 'sub' }, 'уже протянута') : null),
        h('button', { class: 'sec', style: { padding: '4px 10px' }, onclick: () => { toggle([p], false); screen(); } }, '✕')))) : null,
      cabs.length > 1 ? h('div', { class: 'card', style: { background: '#fff4e0', margin: '6px 0' } }, `⚠ Выбраны точки из разных шкафов (${cabs.join(', ')}). «До шкафа» одно на всю протяжку — у части точек длина выйдет неверной. Лучше делать отдельные протяжки по шкафам.`) : null,
      h('div', { class: 'btns' }, h('button', { class: 'sec', onclick: () => { set({ screen: 'select' }); screen(); } }, '➕ Добавить точки')),
      h('div', { class: 'card', style: { marginTop: '10px' } },
        h('div', {}, h('b', {}, 'До шкафа, м')),
        h('div', { class: 'mut', style: { fontSize: '13px', margin: '4px 0 8px' } }, 'Сколько метров кабеля от шкафа до места, где трасса расходится к точкам (общий для всех участок). Эти метры прибавляются к метражу каждой точки.'),
        inp),
      h('div', { class: 'btns' }, h('button', { class: 'wide', onclick: go }, 'Далее →')),
    ];
  }
  // «До шкафа» was changed — recalculate the meters in the cards
  function rewriteLengths() {
    const ops = chosen().filter((p) => meters()[p.id] != null && !finSet().has(p.id)).map((p) => ({ coll: 'points', id: p.id, data: { length: pullTotal(P, p.id) } }));
    if (ops.length) { getRepo().save(currentProject().id, ops); toast(`Метраж пересчитан у точек: ${ops.length}`); }
  }

  // ---- step 3: meters per point ----
  // the search, the funnel and the screen are made once per open pull, as on step 1; a found point is framed only while typing, never because data changed (D18)
  const meterTypeOptions = () => {
    const n = new Map(); chosen().forEach((p) => n.set(p.typeId, (n.get(p.typeId) || 0) + 1));
    const o = typeFilterItems([...n.keys()], (t) => n.get(t));
    return o.filter((x) => x.kind !== 'group').length > 1 ? o : [];
  };
  const metersChanged = () => { viewer.draw(); paintMeasure(); };
  const mTypeF = multiFilter({ title: 'Типы', allText: 'Все типы', prefix: 'Типы', options: meterTypeOptions, covering: true, lazy: true, get: () => mTypes, set: (s) => { mTypes = s; }, onChange: metersChanged });
  const mFun = funnel({ filters: [mTypeF], onReset: () => { mTypes = new Set(); metersChanged(); } });
  let mSought = ''; let mStep = null; let mFound = null;
  const mField = searchField({ onSearch: (text) => seekMeters(text) });
  const mFoundBox = h('div', {});
  const meterAnswer = () => {
    if (!mFound) return mFound;
    const inMeters = new Set(chosen().filter(needsLen).map((p) => p.id));
    return listAnswer(mFound.points, { inList: (p) => inMeters.has(p.id), pass: (p) => typeSetMatch(mTypes, p) });
  };
  // the drawing goes to the point and frames it; its keypad opens by a tap, so it does not cover the field while typing
  async function frameMeter(id) {
    const p = ctx().points.get(id); if (!p?.pos || drawingFor(p)?.id !== d.id) return;
    focusId = p.id; viewer.draw(); await started;
    viewer.focus(p.pos.x, p.pos.y, p.pos.page || 0, Math.max(viewer.view.s, 1.5));
  }
  function seekMeters(text) {
    if (text === mSought) return;
    mSought = text; mStep = null; mFound = findPoints(text); frameOne();
  }
  function frameOne() { paintMeasure(); const a = meterAnswer(); if (a?.shown.length === 1) frameMeter(a.shown[0].id); }
  const nextPointBtn = h('button', { class: 'sec', onclick: () => { const cur = ctx().points.get(P.curId); const p = nearestPoint(cur, mchosen().filter((x) => !meas(x.id))); if (p) { hist.length = 0; origin = null; numpad(p.id); } } }, '▶ Следующая');
  const countText = h('b', {});
  const baseBtn = h('button', { class: 'sec', onclick: () => { set({ screen: 'base' }); screen(); } });
  const measureSlot = h('div', {});
  const measureNodes = [
    h('div', { class: 'mut', style: { fontSize: '13px' } }, h('b', {}, 'Шаг 3. Метраж'), ' — нажмите выделенную точку. Зелёные — с метражом, оранжевые — без.'),
    h('div', { class: 'plan-row', style: { margin: '6px 0' } }, mField.el, mFun.el),
    mFoundBox,
    h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', margin: '6px 0' } }, countText, baseBtn),
    h('div', { class: 'mut', style: { fontSize: '12px', margin: '-2px 0 6px' } }, '«До шкафа» — сколько метров кабеля от шкафа до места, где трасса расходится к точкам (общий для всех участок). Эти метры прибавляются к метражу каждой точки.'),
    h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', margin: '4px 0' } }, nextPointBtn,
      h('button', { onclick: () => { set({ screen: 'check' }); screen(); } }, '📋 Чеклист →')),
    measureSlot,
  ];
  function paintMeasure() {
    // a ticked type that left the selection is dropped, every type ticked counts as off (D1)
    const types = meterTypeOptions(); mTypes = normalize(prune(mTypes, types), types, { covering: true });
    const all = mchosen(); const done = all.filter((p) => meas(p.id)).length;
    countText.textContent = `Метраж: ${done} из ${all.length}`;
    baseBtn.textContent = `До шкафа: ${P.base ?? 0} м ✎`;
    nextPointBtn.style.display = done < all.length ? '' : 'none';
    mFun.refresh();
    mFound = findPoints(mSought);   // the data may have changed
    stepLine(mFoundBox, mFound, meterAnswer(), { step: mStep, onStep: (next) => { mStep = next; paintMeasure(); frameMeter(next.id); }, onReset: () => { mTypes = new Set(); viewer.draw(); frameOne(); } });
  }
  function measureScreen() {
    paintMeasure();
    if (viewer.el.parentNode !== measureSlot) measureSlot.append(viewer.el);   // step 1 shows the same drawing and takes it over
    return measureNodes;
  }

  // meters input dialog: the name, a piece of the drawing around the point, an own numeric keypad (the system keyboard does not pop up)
  function numpad(pointId, skip = new Set()) {
    padClose?.(); const p = ctx().points.get(pointId); if (!p) return;
    document.activeElement?.blur?.();   // the keyboard of the search goes away: the keypad is our own
    if (finSet().has(p.id)) { toast(`${p.label}: уже протянута, метраж не меняется`); return; }
    focusId = p.id; set({ curId: p.id, pad: true }); viewer.draw();
    const own = meters()[p.id]; const kv = kept()[p.id];
    let val = own != null ? String(own) : '';
    const card = p.length !== undefined && p.length !== null && p.length !== '' ? Number(p.length) : null;
    const disp = h('div', { style: { fontSize: '30px', fontWeight: 700, textAlign: 'center', padding: '4px', border: '2px solid #00b7ff', borderRadius: '10px', minHeight: '44px' } });
    const sumL = h('div', { class: 'mut', style: { textAlign: 'center', fontSize: '13px' } });
    const paint = () => { disp.textContent = val || ' '; sumL.textContent = val !== '' ? `до шкафа ${P.base ?? 0} + ${val} = ${(P.base ?? 0) + Number(val)} м в карточку` : `до шкафа ${P.base ?? 0} м + метраж точки`; };
    const key = (k) => { if (k === '⌫') val = val.slice(0, -1); else if (val.length < 4) val = (val === '0' ? '' : val) + k; paint(); };
    const cv = h('canvas', { style: { width: '100%', height: '23vh', display: 'block', borderRadius: '8px', background: '#fff', border: '1px solid #ddd', cursor: 'pointer' }, onclick: () => { padClose?.(); set({ pad: false }); viewer.focus(p.pos.x, p.pos.y, p.pos.page || 0, Math.max(viewer.view.s, 1.5)); } });
    const btn = (t, fn, style = {}) => h('button', { type: 'button', class: 'sec', style: { fontSize: '24px', padding: '10px 0', ...style }, onclick: fn }, t);
    const grid = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', margin: '6px 0' } },
      ...['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => btn(k, () => key(k))), btn('⌫', () => key('⌫')), btn('0', () => key('0')),
      h('button', { type: 'button', style: { fontSize: '20px', padding: '10px 0' }, onclick: () => enter() }, '✓ Ввод'));
    const goNext = (from, sk = skip) => {
      if (origin && ctx().points.has(origin) && origin !== from.id) { const id = origin; origin = null; hist.push(from.id); numpad(id, sk); return; }
      origin = null;
      const left = mchosen().filter((x) => !meas(x.id) && !sk.has(x.id) && x.id !== from.id);
      const nx = nearestPoint(from, left);
      if (nx) { hist.push(from.id); if (hist.length > 80) hist.shift(); numpad(nx.id, sk); return; }
      padClose?.(); padClose = null;
      if (chosen().every((x) => meas(x.id) || !needsLen(x))) { set({ screen: 'check', pad: false }); toast('Метраж у всех точек ✅'); screen(); }
      else if (mTypes.size && mchosen().every((x) => meas(x.id))) { set({ pad: false }); toast(`Все точки этого типа с метражом ✅ Выберите другой тип или сбросьте фильтр`); screen(); }
      else { set({ pad: false }); toast('Остались пропущенные — нажмите их на плане'); screen(); }
    };
    // several points on one mark of the plan (a pair «17-18», a triple, etc.) get one meter value at a time
    const grp = () => { const g = chosen().filter((x) => x.id === p.id || (p.pos && x.pos && posKey(x.pos) === posKey(p.pos) && (x.pos.page || 0) === (p.pos.page || 0))); return g.filter((x) => x.id === p.id || !finSet().has(x.id)); };
    const cardOf = (x) => (x.length !== undefined && x.length !== null && x.length !== '' ? Number(x.length) : null);
    function enter() {
      if (val === '') { toast('Введите метраж'); return; }
      const v = Math.round(Number(val)); const m = meters(); const k = kept(); const g = grp();
      g.forEach((x) => { m[x.id] = v; delete k[x.id]; });
      set({ meters: mapToPairs(m), kept: mapToPairs(k) });
      getRepo().save(currentProject().id, g.map((x) => ({ coll: 'points', id: x.id, data: { length: pullTotal(P, x.id) } })));
      goNext(p);
    }
    function keep() {
      const m = meters(); const k = kept(); const g = grp();
      g.forEach((x) => { delete m[x.id]; k[x.id] = x.id === p.id ? card : cardOf(x); });
      set({ meters: mapToPairs(m), kept: mapToPairs(k) }); goNext(p);
    }
    const onKey = (e) => { if (/^[0-9]$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('⌫'); else if (e.key === 'Enter') enter(); };
    document.addEventListener('keydown', onKey);
    const content = h('div', {},
      p.planName ? h('div', { class: 'mut', style: { fontSize: '13px', marginTop: '-4px' } }, p.planName) : null,
      grp().length > 1 ? h('div', { class: 'mut', style: { fontSize: '13px' } }, `На этой отметке точек: ${grp().length} — метраж запишется всем (${grp().map((x) => x.label).join(', ')})`) : null,
      cv, disp, sumL,
      (card != null && own == null) || kv != null ? h('button', { type: 'button', class: kv != null ? '' : 'sec', style: { width: '100%', marginTop: '6px' }, onclick: keep }, `✓ Оставить из карточки: ${card} м`) : null,
      grid,
      h('div', { style: { display: 'flex', gap: '6px' } },
        h('button', { type: 'button', class: 'sec', style: { flex: 1 }, disabled: !hist.length, onclick: () => {
          let id = hist.pop(); while (id === p.id && hist.length) id = hist.pop();
          if (!id || id === p.id || !ctx().points.has(id)) return;
          if (!origin) origin = p.id;
          numpad(id, skip); } }, '⏮ Предыдущая'),
        h('button', { type: 'button', class: 'sec', style: { flex: 1 }, onclick: () => { const sk = new Set([...skip, p.id]); goNext(p, sk); } }, '⏭ Другая'),
        h('button', { type: 'button', class: 'sec', style: { flex: 1 }, onclick: () => { padClose?.(); set({ pad: false }); } }, '🗺 На план')));
    paint();
    const gl = grp().map((x) => x.label); const c = openModal(`📏 ${gl.length > 1 ? gl.join(' + ') : p.label}${pulledBefore(p) ? ' (уже протянута)' : ''}`, content, { onClose: () => { document.removeEventListener('keydown', onKey); if (padClose === c) padClose = null; } });
    padClose = c;
    // a piece of the drawing around the point
    requestAnimationFrame(async () => {
      try {
        const r = cv.getBoundingClientRect(); const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
        const pg = o.pages[p.pos.page || 0]; const hw = 90; const hh = hw * r.height / r.width;
        const clip = [Math.max(0, p.pos.x - hw), Math.max(0, p.pos.y - hh), Math.min(pg.w, p.pos.x + hw), Math.min(pg.h, p.pos.y + hh)];
        const zoom = Math.min(8, cv.width / (clip[2] - clip[0]));
        const res = await wk.call('crop', { page: p.pos.page || 0, clip, zoom, raw: true });
        const img = await createImageBitmap(new ImageData(res.data, res.w, res.h));
        const g = cv.getContext('2d'); const sc = cv.width / (clip[2] - clip[0]);
        g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, (clip[2] - clip[0]) * sc, (clip[3] - clip[1]) * sc);
        const api = { view: { s: sc }, toScr: (x, y) => [(x - clip[0]) * sc, (y - clip[1]) * sc] };
        chosen().filter((x) => (x.pos.page || 0) === (p.pos.page || 0) && x.id !== p.id).forEach((x) => outline(g, api, x.pos, meas(x.id) ? '#34c759' : '#ff9500', { width: 2 * dpr }));
        outline(g, api, p.pos, '#e0007a', { width: 4 * dpr, pad: 3 });
      } catch { /* no picture */ }
    });
  }

  // ---- step 4: the «Протяжка» checklist ----
  function checkScreen() {
    const pts = chosen().sort(comparePoints); const chk = new Set(P.checked || []); const fin = finSet();
    const toDo = pts.filter((p) => chk.has(p.id) && !fin.has(p.id) && needsLen(p));
    const selectable = pts.filter((p) => !fin.has(p.id) && needsLen(p)); const allOn = selectable.length > 0 && selectable.every((p) => chk.has(p.id));
    const row = (p) => {
      const t = pullTotal(P, p.id); const f = fin.has(p.id); const nc = !f && !needsLen(p);
      const cb = h('input', { type: 'checkbox', checked: f || (!nc && chk.has(p.id)), disabled: f || nc, style: { width: '26px', height: '26px', flex: 'none' }, onchange: async (e) => {
        const on = e.target.checked;
        if (on && t === 0 && !(await confirmDialog(`${p.label}: «до шкафа» 0 и метраж точки 0 — длина будет 0 м. Всё равно отметить?`, { yes: 'Отметить' }))) { screen(); return; }
        const s = new Set(P.checked || []); if (on) s.add(p.id); else s.delete(p.id); set({ checked: [...s] }); screen(); } });
      return h('label', { class: 'item', style: { display: 'flex', alignItems: 'center', gap: '10px', background: f ? '#e8f8ec' : '' } },
        h('div', { class: 'name', style: { flex: 1 } }, p.label,
          h('div', { class: 'sub' }, nc ? 'нет кабеля — протягивать нечего' : f ? `✅ протянута${P.finishedAt ? ` ${new Date(P.finishedAt).toLocaleDateString('ru-RU')}` : ''}` : lostFin(p.id) ? '⚠ запись о протяжке удалена — отметьте и завершите снова' : pulledBefore(p) ? '⚠ уже протянута раньше' : (t == null ? 'без метража' : kept()[p.id] != null ? 'метраж из карточки' : `${P.base ?? 0} + ${meters()[p.id]}`))),
        h('b', { style: { whiteSpace: 'nowrap' } }, nc ? '' : t == null ? '— м' : `${t} м`), cb);
    };
    return [
      h('div', { class: 'mut', style: { fontSize: '13px' } }, h('b', {}, 'Протяжка'), ' — отмечайте протянутые. Всё сохраняется сразу.'),
      selectable.length ? h('div', { class: 'btns', style: { marginTop: '6px' } },
        h('button', { class: 'sec', onclick: () => {
          const s = new Set(P.checked || []);
          if (allOn) selectable.forEach((p) => s.delete(p.id)); else selectable.forEach((p) => s.add(p.id));
          set({ checked: [...s] }); screen(); } }, allOn ? `☐ Снять все (${selectable.length})` : `☑ Выбрать все (${selectable.length})`)) : null,
      h('div', { class: 'btns', style: { marginTop: '6px' } },
        h('button', { class: 'sec', onclick: () => { set({ screen: 'measure' }); screen(); } }, '🗺 Метраж на плане'),
        h('button', { class: 'sec', onclick: () => { set({ screen: 'select' }); screen(); } }, '➕ Точки')),
      h('div', { class: 'card', style: { padding: 0 } }, ...pts.map(row)),
      h('div', { class: 'card', style: { position: 'sticky', bottom: 0, padding: '8px', margin: '6px 0' } },
        h('button', { class: 'wide', disabled: !toDo.length, onclick: () => finish(toDo) }, `✅ Завершить протяжку (${toDo.length})`),
        fin.size ? h('div', { class: 'mut', style: { fontSize: '13px', marginTop: '4px' } }, `Уже протянуто в этой протяжке: ${fin.size} из ${pts.length}`) : null),
    ];
  }
  async function finish(list) {
    const nom = list.filter((p) => needsLen(p) && pullTotal(P, p.id) == null);
    if (nom.length && !(await confirmDialog(`У точек без метража: ${nom.length} (${nom.slice(0, 5).map((p) => p.label).join(', ')}${nom.length > 5 ? '…' : ''}). Протяжка запишется без длины. Завершить всё равно?`, { yes: 'Завершить' }))) return;
    const c = state.ctx; const works = [...c.catalog.values()].filter((w) => w.active !== false && w.workType === 'Протяжка');
    const w = works.find((x) => list.every((p) => workFits(p, c, x))) || works.find((x) => workFits(list[0], c, x)) || works[0];
    if (!w) { toast('В каталоге нет работы типа «Протяжка»'); return; }
    addWorkForPoints(list.map((p) => p.id), { workType: 'Протяжка', workId: w.id, lockPull: true, onSaved: (ids) => {
      const fin = new Set([...(P.finished || []), ...ids]);
      const fx = pairsToMap(P.fixed); ids.forEach((id) => { const t = pullTotal(P, id); if (t != null) fx[id] = t; });
      set({ finished: [...fin], fixed: mapToPairs(fx), finishedAt: Date.now() });
      toast(pullStatus(P, (id) => ctx().points.has(id), (id) => { const x = ctx().points.get(id); return !x || needsLen(x); }) === 'Завершена' ? 'Протяжка завершена ✅' : 'Протяжка завершена частично'); screen();
    } });
  }

  function screen() {
    if (!body.isConnected) return;
    const s = P.screen || 'select';
    const parts = s === 'select' ? selectScreen() : s === 'base' ? baseScreen() : s === 'measure' ? measureScreen() : checkScreen();
    // steps 1 and 3 keep their nodes: putting them back anew would take the focus out of the search field
    if (!['select', 'measure'].includes(s) || body.firstChild !== parts[0]) body.replaceChildren(...parts.filter(Boolean));
    if (s === 'select' || s === 'measure') { if (!started) startViewer(); else viewer.draw(); }
  }
  // the drawing starts when it is first on screen (it has no size before that)
  let started = null;
  function startViewer() {
    started = (async () => {
      await viewer.start();
      const f = (P.curId && ctx().points.get(P.curId)) || chosen()[0];
      if (f?.pos && drawingFor(f)?.id === d.id) await viewer.focus(f.pos.x, f.pos.y, f.pos.page || 0, 1.5);
    })().catch(() => {});
  }
  screen();
  if (P.screen === 'measure' && P.pad && P.curId) { await started; numpad(P.curId); }
  void close;
}
