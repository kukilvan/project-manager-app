// «🗺 План»: the project's drawing with points colored by progress (brown — pulled, then yellow → green); tapping a point opens its card, and «📍 На чертеже» on a card opens the plan there.
// Draws the sheets with the planview.js viewer through the tohnit worker (MuPDF) and the points with plandraw.js, reads and writes drawings with drawings.js, and saves points through repo.save;
// the tools on the plan call planversion.js (new drawing version), planlink.js (link points), plannumbers.js (PDF with numbers), tohnitview.js (parse, icons) and pointmerge.js.
// It remembers on this device the last drawing and each drawing's place and zoom (`pz.planView.<projectId>`, planmemory.js), so the plan opens where the owner left it.
//
// The screen is a few rows around the drawing (spec 11 § 2): the drawing and «🔧», the search and the filters, «➕ Точка на плане» and the choice, the drawing, the legend, «⚙️» and «☁️»;
// the rare actions are lines of the three windows of menuWindow() (menuwindow.js), and the drawing is as high as planlayout.js says.
//
// Contents:
// - planModal() — the plan screen: sheet pages, the filters behind the funnel (funnel.js: types with the two modes, door configurations, racks hide; stages and problems
//   pale the others; all shared with «Точки» through sharedfilters.js), the focus point shown through the filters, the legend, layers, the «🚪 Двери» wizard and the brush;
//   the search (searchfield.js, plananswer.js): the found points of the drawing are bright whatever the filters say, one found point is shown at once, «‹» «›» walk over several
// - addPdf() — add a drawing to the project from a PDF
// - tap handling and addCard(), existingCard(), pickGroup() — «➕ Точка на плане»: add a point, link a place to a point, draw or remove a type icon
// - markCard(), moveMark(), chooseFor(), hideArea() — an unlinked caption («Не размеченная»): hide it or link it to a project point
// - the type-icons tool «📌 Значки типов» and the drawing layers (AutoCAD) switcher
// - «📷» under the drawing and the cameras of photos («Значки фото», src/domain/photoplaces.js): a tap adds a photo to a place, a point or a camera; a tap on a camera opens its photos;
//   a camera of a free place held for a moment is dragged to another place
// - namesModal() — the user's own drawing names and their order
import { pickPdf } from './pdfpick.js';
import { menuWindow } from './menuwindow.js';
import { h, openModal, toast, confirmDialog, mousePc } from '../ui.js';
import { info } from '../../log.js';
import { state, currentProject, infoOf, getRepo, subscribe } from '../store.js';
import { drawingsOf, drawingTitle, drawingFor, addDrawing, pushDrawing, removeDrawing, updateDrawing, patchDrawings, posKey } from '../drawings.js';
import { comparePoints, nextLabel, combineLabels, sameLabelClash, placesOn, photosOfPlace, cameraPhotos, isOnSheet, layoutCameras, cameraAt, boxGap, placeMove } from '../../domain/index.js';
import { newId } from '../repo.js';
import { typePicker } from './tohnitview.js';
import { cablesPicker } from './cablespick.js';
import { addWorksForPoints } from './doh.js';
import { makeWorker, pointsFromDrawing } from './tohnitview.js';
import { newVersion, reviewOf, reviewModal } from './planversion.js';
import { sameGroups, mergeModal } from './pointmerge.js';
import { createViewer } from './planview.js';
import { openSheet, nearestMark, chooseOnMark, drawPoints, drawCameras, markBox, outline, PULL_DOT } from './plandraw.js';
import { openPhotos } from './photoview.js';
import { pickPhotos, addPhotos } from '../photo.js';
import { parsePlanMemory, viewFor, rememberView, drawingToOpen } from '../../domain/planmemory.js';
import { drawingHeight, visibleMiddle } from '../../domain/planlayout.js';
import { stepPoint } from '../../domain/pointsearch.js';
import { searchField, findPoints } from './searchfield.js';
import { answerOf, answerView } from './plananswer.js';
import { exportNumberedPdf, publishNumbered } from './plannumbers.js';
import { linkPoints } from './planlink.js';
import { choosePoint } from './pointchooser.js';
import { bulkEditForm, renameForm } from './points.js';
import { problemButtons } from './problems.js';
import { editForm as historyEditForm } from './journal.js';
import { doorCfgOf, usesConfig } from '../../domain/index.js';
import { cfgOptions, cfgSetMatch } from '../cfgfilter.js';
import { rackMatch, typeSetMatch, rackOptions, missingValues, problemMatch, problemOptions } from '../../domain/filters.js';
import { stageOptions, stageOptionsHere, stageMatch, shownPoints, noneUnderFilters } from '../../domain/planfilters.js';
import { sharedFilters, setShared, clearShared } from '../sharedfilters.js';
import { multiFilter } from './multifilter.js';
import { funnel } from './funnel.js';
import { allDoorCfgs, pinsOf as doorPins, ensureDoorCfg } from '../doorpool.js';
import { doorPicker } from './doorcfgview.js';
import { doorChips } from './doorchips.js';
import { typeOptions } from '../typegroups.js';

import { markColor, gradientColor, PLAN_LEGEND, LEFT_FILTERS, waitingWorks, problemName, problemCounts, openKindsOf } from '../../domain/index.js';
import { lang, tr } from '../../i18n/index.js';
const labelLike = (t = '') => /\d/.test(t) && !/[\u0590-\u05FF]/.test(t) && t.length <= 24 && !/\s{2,}/.test(t);
const UNL = '__unlinked'; const HID = '__hidden';
const CAMERAS_KEY = 'pz.planCameras';   // 'off' — «Значки фото» are hidden on this device

const toDataUrl = (bytes) => { let s = ''; const u = new Uint8Array(bytes); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return `data:image/png;base64,${btoa(s)}`; };

// the swatch of a legend line: a frame in the color, a strip for the gradient, two circles (filled and empty) for the cables
function legendSwatch(x) {
  if (x.gradient) return h('span', { style: { display: 'inline-block', width: '34px', height: '11px', borderRadius: '2px', background: `linear-gradient(to right, ${[0, 0.25, 0.5, 0.75, 1].map((t) => gradientColor(t)).join(', ')})` } });
  if (x.circles) { const dot = (fill) => h('span', { style: { display: 'inline-block', width: '9px', height: '9px', boxSizing: 'border-box', border: `1px solid ${PULL_DOT}`, background: fill, borderRadius: '50%' } }); return h('span', { style: { display: 'inline-flex', gap: '2px' } }, dot(PULL_DOT), dot('#fff')); }
  return h('span', { style: { display: 'inline-block', width: '11px', height: '11px', border: `${x.thick ? 3.5 : 2}px solid ${x.color}`, background: '#fff', borderRadius: '2px' } });
}

// «🔧», «⚙️» and «☁️»: every line is a button with a small explanation; a tap closes the window and then does the action
export function planModal({ point = null, placeFor = null } = {}) {
  const box = h('div', {});
  let wk = null; let viewer = null; let current = null; let focusId = point?.id || null;
  // filters: the shared sets of «Точки» (sharedfilters.js) and the mode («❔ Не размеченные» / «🙈 Скрытые»), which lives while the plan is open
  let fMode = '';
  let dimDrawing = false; let selMode = false; let rectSel = false; const sel = new Set(); let selBar = () => {};
  let openCard = null; let doorPts = () => []; let goDoor = () => {}; let brushTap = () => {};
  const doorSkip = new Set(); let doorCur = null; let doorMode = 'wizard'; let brushId = ''; let pipette = false;  // «Кисть»: a configuration applied by a tap; the pipette takes it from a door  // the «🚪 Двери» wizard: skipped doors and the current door
  let tool = placeFor ? 'place' : null; let iconType = ''; let temp = null; let toolBar = () => {};  // tool: add — «➕ Точка на плане», icon — «📌 Значки типов», place — «📍 Отметить на плане», doors — «🚪 Двери», photo — «📷»
  const store = !!getRepo().files; let showCams = (() => { try { return localStorage.getItem(CAMERAS_KEY) !== 'off'; } catch { return true; } })();   // photos are there only with a file store
  let sizes = null;  // watches what the height of the drawing is computed from
  // the search (spec 11 § 4) lives while the plan is open, over all drawings: the found points, the step of «‹» «›» and the point framed by the search
  let found = null; let step = null; let framed = null; let onFound = () => {};
  const field = searchField({ onSearch: (text) => { found = findPoints(text); step = null; if (framed && focusId === framed) focusId = null; framed = null; onFound(); } });
  let updateInfo = () => {}; const unsub = subscribe(() => { found = findPoints(field.text()); updateInfo(); viewer?.draw(); if (tool === 'doors') toolBar(); });  // statuses and numbers change — the plan and the search follow
  // the view memory of this device (spec 8 § 2): the place and zoom are kept 0.5 s after the view stops changing, when the plan closes and when the page is hidden
  const memKey = `pz.planView.${currentProject()?.id}`; let pendingView = null; let viewTimer = null; let openPoint = point; let placeFresh = !!placeFor;
  const readMem = () => { try { return parsePlanMemory(localStorage.getItem(memKey)); } catch { return parsePlanMemory(null); } };
  function flushView() {
    clearTimeout(viewTimer); viewTimer = null; const p = pendingView; pendingView = null; if (!p) return;
    try { localStorage.setItem(memKey, JSON.stringify(rememberView(readMem(), p.id, p.view, drawingsOf().map((x) => x.id)))); } catch { /* storage blocked or full: the plan works without it */ }
  }
  const queueView = (id, view) => { pendingView = { id, view }; clearTimeout(viewTimer); viewTimer = setTimeout(flushView, 500); };
  function onHide() { if (document.visibilityState === 'hidden') flushView(); }
  document.addEventListener('visibilitychange', onHide);
  const close = openModal('🗺 План', box, { sticky: true, wide: true, onClose: () => { unsub(); sizes?.disconnect(); wk?.stop(); flushView(); document.removeEventListener('visibilitychange', onHide); } });
  const sheetPts = (d) => [...state.ctx.points.values()].filter((p) => p.pos && drawingFor(p)?.id === d.id);

  function addPdf() {
    (async () => {
      const r = await pickPdf({ title: '➕ Чертёж в план', project: false }); if (!r) return;
      const f = { name: r.name }; const buf = r.buf;
      const dup = drawingsOf().find((x) => x.name === f.name);
      if (dup && !(await confirmDialog(`Этот файл уже добавлен: «${drawingTitle(dup)}» (файл ${f.name}). Заменить чертёж новым файлом? Точки и отметки останутся.`, { yes: 'Заменить' }))) return;
      // points whose drawing is not added yet: offer to link them to this file
      const orphan = [...new Set([...state.ctx.points.values()].filter((p) => p.pos?.sheet && !drawingFor(p)).map((p) => p.pos.sheet))];
      let alias = null;
      if (orphan.length && !orphan.includes(f.name)) {
        alias = await new Promise((res) => {
          const c = openModal('Чей это чертёж?', h('div', {},
            h('div', { class: 'mut' }, `Точки проекта ссылаются на чертежи: ${orphan.join(', ')}. Если «${f.name}» — один из них (переименованный), выберите его — точки появятся на плане.`),
            ...orphan.map((o) => h('button', { class: 'wide', style: { margin: '6px 0' }, onclick: () => { c(); res(o); } }, `Это «${o}» (${[...state.ctx.points.values()].filter((p) => p.pos?.sheet === o).length} точек)`)),
            h('button', { class: 'sec wide', onclick: () => { c(); res(null); } }, 'Нет, это другой чертёж')), { onClose: () => res(null) });
        });
      }
      toast('Сохраняю чертёж…');
      try {
        const tmp = makeWorker(); const o = await tmp.call('openDoc', { data: buf.slice(0) }); tmp.stop();
        const fl = [...state.ctx.points.values()].find((p) => p.pos?.sheet === (alias || f.name))?.floor || '';
        let d = await addDrawing(buf, { name: f.name, floor: fl, pages: o.pages, fileId: r.fileId || null }).catch((e) => { toast(`Чертёж сохранён на этом устройстве, на Диск — не получилось: ${e.message}`); return null; });
        d = d || drawingsOf().find((x) => x.name === f.name);
        if (alias && d) updateDrawing(d.id, (x) => ({ aliases: [...new Set([...(x.aliases || []), alias])] }));
        toast('Чертёж добавлен'); setTimeout(() => draw(d?.id), 300);
        if (d && state.ctx.points.size) linkPoints(d, buf, { onDone: () => draw(d.id) }).catch((e) => toast(`Связать точки не получилось: ${e.message}`));
      } catch (e) { toast(`Не получилось: ${e.message}`); }
    })();
  }

  async function show(d) {
    flushView(); current = d; step = null; wk?.stop(); wk = makeWorker(); sizes?.disconnect(); viewer = null; sel.clear(); selMode = false; temp = null; doorCur = null;
    selBar = () => {}; toolBar = () => {};
    let settled = false;  // false until the view is chosen below: the fit of start() and a page load on the way must not replace the remembered view
    let opened = false;   // the file of the drawing is open: the count line takes the place of «Открываю чертёж…»
    const status = h('div', { class: 'mut', style: { margin: '6px 2px' } }, 'Открываю чертёж…');
    const holder = h('div', {});
    const cur = () => drawingsOf().find((x) => x.id === d.id) || d;
    const unl = () => (cur().unlinked || []); const hid = () => (cur().hidden || []);
    // a point passes the type, rack and door-configuration filters (the shared sets; values of one filter add up)
    const pass = (p) => { const f = sharedFilters(); return rackMatch(f.cab, p) && typeSetMatch(f.type, p) && cfgSetMatch(f.cfg, p); };
    // ---- the filters behind the funnel: racks, types (with the two modes), door configurations, stages, problems — several-value buttons (multifilter.js) ----
    // options are built from this drawing's points; counts are points of this drawing
    const countIn = (key) => { const n = new Map(); sheetPts(d).forEach((p) => { const k = key(p); n.set(k, (n.get(k) || 0) + 1); }); return n; };
    const typeOpts = () => { const n = countIn((p) => p.typeId);
      return [...typeOptions([...n.keys()], (t) => n.get(t)),
        { value: UNL, text: '❔ Не размеченные', kind: 'mode', count: unl().length }, { value: HID, text: '🙈 Скрытые', kind: 'mode', count: hid().length }]; };
    const cabOpts = () => rackOptions(sheetPts(d));
    const cfgOpts = () => cfgOptions(sheetPts(d));
    const stageOpts = () => { const pts = sheetPts(d); return stageOptionsHere(stageOptions(waitingWorks(pts, state.ctx, infoOf)), sharedFilters().stage, pts, state.ctx, infoOf); };
    const problemLabel = (id) => problemName(state.ctx.problems?.get(id), lang()) || id;
    const probOpts = () => problemOptions(problemCounts(sheetPts(d), state.ctx), problemLabel);
    // a shared value absent on this drawing (rack FC ticked in «Точки») stays ticked, greyed at the end of the window (spec 7 D2); the plan never prunes shared sets
    const cfgName = (v) => (v === '__nolock' ? '⚠ Без запирания' : v === '__none' ? 'Без конфигурации' : allDoorCfgs().get(v)?.name || state.ctx.configs?.get(v)?.name || v);
    const missingOf = (key, opts, nameOf) => () => missingValues(sharedFilters()[key], opts()).map((v) => { const label = nameOf(v); return { value: v, label, text: `${label} — нет на этом чертеже` }; });
    const cabMissing = missingOf('cab', cabOpts, (v) => (v === '__none' ? 'Без шкафа' : v));
    const typeMissing = missingOf('type', typeOpts, (v) => v);
    const cfgMissing = missingOf('cfg', cfgOpts, cfgName);
    // a work no point of this drawing waits for is named as in the whole project; the last one of it may be done meanwhile
    const stageName = (v) => { const left = LEFT_FILTERS.find(([value]) => value === v); if (left) return left[1];
      const id = v.slice(4); return waitingWorks(state.ctx.points.values(), state.ctx, infoOf).find((w) => `w|${w.key}` === v)?.label || state.ctx.catalog.get(id)?.name || id; };
    const stageMissing = missingOf('stage', stageOpts, stageName);
    const probMissing = missingOf('prob', probOpts, (v) => (v === '__any' ? '⚠ С проблемами' : problemLabel(v)));
    const changed = (clearSel) => { if (clearSel) { sel.clear(); selBar(); } refreshFilters(); viewer?.draw(); };
    const shared = (key, title, allText, prefix, options, missing, covering, clearSel) => multiFilter({ title, allText, prefix, options, missing, covering, lazy: true,
      get: () => sharedFilters()[key], set: (s) => setShared(key, s), onChange: () => changed(clearSel) });
    // types: the shared set plus the plan-local mode; ticking a mode clears the shared type set (so «Точки» shows every type after it)
    const typeF = multiFilter({ title: 'Типы', allText: 'Все типы', prefix: 'Типы', options: typeOpts, missing: typeMissing, covering: true, lazy: true,
      get: () => { const s = new Set(sharedFilters().type); if (fMode) s.add(fMode); return s; },
      set: (s) => { fMode = s.has(UNL) ? UNL : s.has(HID) ? HID : ''; if (fMode && tool === 'photo') { tool = null; toolBar(); } setShared('type', fMode ? new Set() : [...s].filter((v) => v !== UNL && v !== HID)); },
      onChange: () => changed(true) });
    const cfgF = shared('cfg', 'Конфигурации дверей', 'Все конфигурации дверей', 'Двери', cfgOpts, cfgMissing, false, true);
    // covering is against this drawing's racks: all of them ticked — the filter is off here, the button «Все шкафы»
    const cabF = shared('cab', 'Шкафы', 'Все шкафы', 'Шкафы', cabOpts, cabMissing, true, false);
    const stageF = shared('stage', 'Этапы', 'Все этапы', 'Этапы', stageOpts, stageMissing, false, false);
    const probF = shared('prob', 'Проблемы', 'Проблемы: все', 'Проблемы', probOpts, probMissing, false, false);
    const filters = [cabF, typeF, cfgF, stageF, probF];
    // «✖ Сбросить фильтры»: the shared sets (for «Точки» too) and the mode; the selection is cleared as a type change clears it; the text of the search stays
    const fun = funnel({ filters, onReset: () => { clearShared(); fMode = ''; changed(true); } });
    const noneLine = h('div', { class: 'mut', style: { fontSize: '13px', margin: '6px 2px 0' } }, 'Под фильтры на этом чертеже точек нет');
    // ---- the search: the found points by drawings, their set on this one, the lines under the field ----
    // «Этапы» and «Проблемы» narrow each other: the points that fit both stay bright
    const bright = (p) => { const f = sharedFilters(); return stageMatch(f.stage, p, state.ctx, infoOf) && (!f.prob.size || problemMatch(f.prob, openKindsOf(p, state.ctx))); };
    let answer = null; let hereIds = new Set(); const answerBox = h('div', {});
    const frame = (p, s) => { framed = p.id; focusId = p.id; viewer.focus(p.pos.x, p.pos.y, p.pos.page || 0, s, () => visibleMiddle(viewer.el.getBoundingClientRect(), sheetBody.getBoundingClientRect())); };
    // captions, not points, are shown by «❔ Не размеченные» and «🙈 Скрытые»: points found here switch the mode off
    const modeOff = () => { if (fMode && hereIds.size) fMode = ''; };
    // the screen scrolls so that `el` stands at the top of the window (after the rows above it have taken their place)
    const toTop = (el) => setTimeout(() => sheetBody.scrollTo({ top: sheetBody.scrollTop + el.getBoundingClientRect().top - sheetBody.getBoundingClientRect().top, behavior: 'smooth' }), 50);
    const goStep = (dir) => { step = stepPoint(answer.here, step, dir); const p = answer.here.find((x) => x.id === step?.id); if (!p) return; modeOff(); refreshFilters(); frame(p, Math.max(viewer.view.s, 1.2)); };
    const pickFound = () => { modeOff(); const on = !selMode; if (on) { selMode = true; rectSel = false; tool = null; temp = null; } hereIds.forEach((id) => sel.add(id)); refreshFilters(); toolBar(); selBar(); viewer.draw(); if (on) toTop(viewer.el); };
    const paintAnswer = () => {
      answer = found && answerOf(found.points, d, (p) => pass(p) && bright(p)); hereIds = new Set(answer?.here.map((p) => p.id));
      answerView(answerBox, found, answer, { ready: settled, step, onStep: goStep, onPick: pickFound, onOpen: (id) => draw(id) });
    };
    // one point found on this drawing is shown at once; with several nothing moves (spec 11 D5)
    const goOne = () => { if (answer?.here.length === 1) frame(answer.here[0]); };
    onFound = () => { paintAnswer(); modeOff(); refreshFilters(); if (settled) goOne(); viewer?.draw(); };
    const refreshFilters = () => {
      fun.refresh();
      noneLine.style.display = noneUnderFilters(sheetPts(d), (p) => pass(p) && bright(p), { active: filters.some((f) => f.on()), mode: !!fMode }) ? '' : 'none';
      paintAnswer();
    };
    // after a «Новая версия чертежа»: points to check (moved on the new sheet, missing from it, icon not in place)
    const revBtn = h('button', { class: 'plan-warn', style: { display: 'none', background: '#ff9500' }, onclick: () => reviewModal(cur(), {
      onFocus: (id) => { const p = state.ctx.points.get(id); focusId = id; if (p?.pos) viewer?.focus(p.pos.x, p.pos.y, p.pos.page || 0); viewer?.draw(); },
      onOpen: (id) => { const p = state.ctx.points.get(id); if (p) openCard?.(p); },
      onChange: () => setTimeout(() => { updateInfo(); viewer?.draw(); }, 300) }) });
    const mergeBtn = h('button', { class: 'plan-warn', style: { display: 'none' }, onclick: () => mergeModal({ onDone: () => setTimeout(() => draw(d.id), 300) }) });
    updateInfo = () => {
      const nr = reviewOf(cur()).length; revBtn.style.display = nr ? '' : 'none'; revBtn.textContent = `⚠ Проверить после новой версии (${nr})`;
      const same = sameGroups().length; mergeBtn.style.display = same ? '' : 'none'; mergeBtn.textContent = `🔀 Одинаковые точки: ${same}`;
      // each part is a text of its own, so the translation layer finds its pattern
      if (opened) status.replaceChildren(...[h('span', {}, `Точек на чертеже: ${sheetPts(d).length}`), unl().length ? h('span', {}, ` · не размеченных: ${unl().length}`) : null].filter(Boolean));
      refreshFilters();
    };
    body.replaceChildren(h('div', { class: 'plan-row', style: { marginTop: '8px' } }, field.el, fun.el), answerBox, revBtn, mergeBtn, status, noneLine, holder);
    paintAnswer(); modeOff(); updateInfo();
    try {
      const { buf, from, pages, t0, t1, t2, tw } = await openSheet(d, wk, { onDownload: () => { status.textContent = 'Чертёж скачан с Google Диска (раньше на этом устройстве не был)…'; } });
      if (!holder.isConnected) return;   // another drawing was chosen or the plan was closed meanwhile
      // drawn points: those passing the filters, the found ones and the point in focus even when the filters hide them; both are bright and tappable
      const pts = () => (fMode ? [] : shownPoints(sheetPts(d), (p) => pass(p) || hereIds.has(p.id), focusId));
      // while the search has found points here, it says what is bright, not the stage and problem filters
      const lit = (p) => (hereIds.size ? hereIds.has(p.id) : bright(p)) || p.id === focusId;
      const marks = () => (fMode === UNL ? unl() : fMode === HID ? hid() : []);
      const nearest = (list, getPos, x, y, page) => nearestMark(viewer.view.s, list, getPos, x, y, page);
      // ---- the cameras of the photos: as they were drawn last, so a tap means what is seen; while a photo is being placed they are shown even when they are switched off ----
      let cams = []; let held = null; let justMoved = null;   // the camera under a finger; a move just saved, until the records say the same
      const camerasNow = (api) => {
        if (!store || !(showCams || tool === 'photo')) return [];
        const by = new Map(); pts().filter((p) => (p.pos.page || 0) === api.page).forEach((p) => { const k = posKey(p.pos); by.set(k, [...(by.get(k) || []), p]); });
        // a pale mark has no camera, as it has no tag
        const spots = [...by.values()].map((points) => { const photos = cameraPhotos(points, state.ctx); return { points, box: markBox(api, points[0].pos), photos: photos.length && points.some(lit) ? photos : [] }; });
        const places = placesOn(state.ctx, cur()).filter((p) => (p.pos.page || 0) === api.page && p.id !== held?.item.id)
          .map((p) => (justMoved?.id === p.id && (Number(p.movedAt) || 0) < justMoved.movedAt ? { ...p, ...justMoved } : p))
          .map((p) => { const [sx, sy] = api.toScr(p.pos.x, p.pos.y); return { ...p, x: sx, y: sy }; });
        return layoutCameras({ s: api.view.s, places, marks: spots });
      };
      // the camera under the tap, unless the mark the tap would hit otherwise is nearer
      const cameraUnder = (sx, sy, point) => cameraAt(cams, sx, sy, point ? boxGap(markBox(viewer, point.pos), sx, sy) : Infinity);
      const photosBehind = (c) => (c.kind === 'place' ? () => photosOfPlace(c.item.id, state.ctx) : () => cameraPhotos(c.item.points, state.ctx));
      // a camera of a free place is dragged (planview.js: held still for a moment); one by a point stands where the point is
      const cameraHold = (x, y, page, sx, sy) => {
        if (selMode || fMode || (tool && tool !== 'photo')) return null;
        const cam = cameraUnder(sx, sy, nearest(tool ? pts() : pts().filter(lit), (p) => p.pos, x, y, page)); if (cam?.kind !== 'place') return null;
        const { id, pos, movedAt } = cam.item;
        return {
          x: pos.x, y: pos.y,
          take: () => { held = cam; },
          paint: (g, px, py, k) => drawCameras(g, [{ ...cam, x: px, y: py, w: cam.w * k, h: cam.h * k }]),
          top: () => Math.max(0, sheetBody.getBoundingClientRect().top - viewer.el.getBoundingClientRect().top),
          end: (at) => {
            held = null; if (!at) return;
            const move = placeMove(state.data.photos || [], { id, pos, movedAt }, at[0], at[1], Date.now()); if (!move.ops.length) return;
            justMoved = move.place; getRepo().save(currentProject().id, move.ops);
          },
        };
      };
      // «📷»: one tap — one place. The phone opens its menu only right inside the click, so nothing is awaited before pickPhotos()
      const photoTap = (x, y, page, sx, sy) => {
        const take = (target, photosNow) => {
          pickPhotos((files) => addPhotos(files, target).then((id) => { if (id && photosNow().some((p) => p.id === id)) openPhotos(photosNow, id, { more: true }); }));
          toolOff();
        };
        const best = nearest(pts(), (p) => p.pos, x, y, page); const cam = cameraUnder(sx, sy, best);
        if (cam?.kind === 'place') { const { id, pos, movedAt } = cam.item; take({ place: { id, pos, movedAt } }, photosBehind(cam)); return; }
        const group = cam ? cam.item.points : best ? pts().filter((p) => posKey(p.pos) === posKey(best.pos)) : [];
        const ofPoint = (p) => take({ pointId: p.id }, () => cameraPhotos([p], state.ctx));
        if (group.length) { if (group.length > 1) chooseOnMark(group, ofPoint); else ofPoint(group[0]); return; }
        const pg = pages[page] || {}; const pos = { page, x: +x.toFixed(1), y: +y.toFixed(1), pw: pg.w, ph: pg.h, sheet: d.name };
        if (!isOnSheet(pos)) { toast('Это мимо чертежа. Нажмите место на нём'); return; }
        const id = newId(); take({ place: { id, pos, movedAt: Date.now() } }, () => photosOfPlace(id, state.ctx));
      };
      viewer = createViewer({ wk, pages, height: '260px', dim: () => (dimDrawing ? 0.35 : 1), rectMode: () => selMode && rectSel,
        onView: () => { if (current !== d || !settled) return; const c = viewer?.centre(); if (c) queueView(d.id, c); },
        onRect: (b, page) => { pts().filter((p) => lit(p) && (p.pos.page || 0) === page && p.pos.x >= b[0] && p.pos.x <= b[2] && p.pos.y >= b[1] && p.pos.y <= b[3]).forEach((p) => sel.add(p.id)); selBar(); viewer.draw(); },
        onClick: (...at) => { if (tool === 'photo') photoTap(...at); },
        onHold: cameraHold,
        onTap: (x, y, page, sx, sy) => {
          if (tool === 'photo') return;   // waits for the click
          if (tool === 'doors') { const p = nearest(doorPts(), (q) => q.pos, x, y, page); if (p) (doorMode === 'brush' ? brushTap(p) : goDoor(p)); else if (nearest(sheetPts(d), (q) => q.pos, x, y, page)) toast('Это не дверь'); return; }
          if (tool) { toolTap(d, pages, x, y, page, nearest); return; }
          if (fMode) { const m = nearest(marks(), (it) => it.pos, x, y, page); if (m) markCard(d, m, fMode === HID); return; }
          const best = nearest(pts().filter(lit), (p) => p.pos, x, y, page);
          const cam = selMode ? null : cameraUnder(sx, sy, best); if (cam) { const now = photosBehind(cam); openPhotos(now, now().at(-1)?.id, { more: true }); return; }
          if (!best) { if (focusId) { focusId = null; viewer.draw(); } return; }  // a tap on an empty spot drops the focus frame
          if (selMode) sel.has(best.id) ? sel.delete(best.id) : sel.add(best.id);
          const group = pts().filter((p) => p.id !== best.id && posKey(p.pos) === posKey(best.pos));
          if (selMode) { [best, ...group].forEach((p) => (sel.has(best.id) ? sel.add(p.id) : sel.delete(p.id))); selBar(); viewer.draw(); return; }
          focusId = best.id; viewer.draw();
          if (group.length) { chooseOnMark([best, ...group], (p) => openCard?.(p)); return; }
          openCard?.(best);
        },
        overlay: (g, api) => {
          cams = fMode ? [] : camerasNow(api);
          if (fMode) { for (const m of marks()) { if ((m.pos.page || 0) !== api.page) continue; if (fMode === HID) { outline(g, api, m.pos, '#c7c7cc', { width: 1, fill: 'rgba(255,255,255,.9)' }); } else outline(g, api, m.pos, '#ff9500', { width: 2 }); } return; }
          // hidden captions and icons are painted white so they do not get in the way
          for (const m of hid()) { if ((m.pos.page || 0) === api.page) outline(g, api, m.pos, '#ffffff', { width: 2, pad: 2, fill: '#ffffff' }); }
          // on a computer the colored lines are twice as thick: on a big screen without zooming in the color is hard to tell (the owner's wish); on a phone every point frame is a quarter thinner (ticket 6.8)
          drawPoints(g, api, pts(), { lit, look: (grp) => markColor(grp, state.ctx, infoOf), selected: (q) => sel.has(q.id), lineK: mousePc() ? 2 : 0.75, room: [...cams, ...(held ? [held] : [])].map((c) => c.box), redraw: () => viewer?.draw() });
          const rv = reviewOf(cur()); if (rv.length) { g.setLineDash([4, 3]); for (const x of rv) { const p = state.ctx.points.get(x.id); if (p?.pos && (p.pos.page || 0) === api.page) outline(g, api, p.pos, '#ff9500', { width: 2.5, pad: 3 + 4 / api.view.s }); } g.setLineDash([]); }
          const f = focusId && state.ctx.points.get(focusId);
          if (f?.pos && (f.pos.page || 0) === api.page && drawingFor(f)?.id === d.id) { outline(g, api, f.pos, '#e0007a', { width: 3, pad: 1.5 + 4 / api.view.s }); }
          if (tool === 'doors') for (const p of doorPts()) { if ((p.pos.page || 0) !== api.page || p.id === doorCur) continue; outline(g, api, p.pos, doorCfgOf(p, state.ctx) ? '#34c759' : doorSkip.has(p.id) ? '#8e8e93' : '#ff9500', { width: 3, pad: 1.5 + 3 / api.view.s }); }
          drawCameras(g, cams);
          if (temp && (temp.page || 0) === api.page) { g.setLineDash([5, 3]); outline(g, api, temp, '#e0007a', { width: 2.5, pad: 2 + 3 / api.view.s, fill: 'rgba(224,0,122,.12)' }); g.setLineDash([]); }
        } });
      const endSel = () => { selMode = false; sel.clear(); selBar(); };
      // one tool at a time: the same one again switches it off, a tool ends the choice of points
      const toggleTool = (name) => { tool = tool === name ? null : name; doorCur = null; temp = null; if (tool) endSel(); if (tool === 'photo' && fMode) { fMode = ''; refreshFilters(); } toolBar(); viewer.draw(); };
      const toolOff = () => { tool = null; temp = null; doorCur = null; pipette = false; toolBar(); viewer.draw(); };
      const selBtn = h('button', { class: 'sec', onclick: () => { selMode = !selMode; rectSel = false; if (!selMode) sel.clear(); if (selMode) tool = null; toolBar(); selBar(); viewer.draw(); if (selMode) toTop(viewer.el); } });
      const addBtn = h('button', { class: 'sec', onclick: () => toggleTool('add') });
      const photoBtn = h('button', { type: 'button', class: 'sec plan-icon', 'aria-label': 'Фото на плане', onclick: () => pickTool('photo') }, '📷');
      const row3 = h('div', { class: 'plan-two' }, addBtn, selBtn);
      const tbar = h('div', { class: 'card plan-strip', style: { display: 'none' } });
      const doorBar = h('div', { class: 'card', style: { display: 'none', margin: '6px 0', padding: '8px', gap: '6px', flexWrap: 'wrap', alignItems: 'center' } });  // under the plan: the door is visible above
      // ---- the «🚪 Двери» wizard: tap a door → choose a configuration → the next nearest unmarked one ----
      const isDoor = (p) => usesConfig(state.ctx.types.get(p.typeId));
      doorPts = () => sheetPts(d).filter(isDoor);
      const doorDone = (p) => !!doorCfgOf(p, state.ctx);
      const nextDoor = (from) => {
        const left = doorPts().filter((p) => p.id !== from?.id && !doorDone(p) && !doorSkip.has(p.id)); if (!left.length) return null;
        const pg = from?.pos?.page || 0; const dist = (p) => ((p.pos.page || 0) === pg ? 0 : 1e9) + (from ? Math.hypot(p.pos.x - from.pos.x, p.pos.y - from.pos.y) : 0);
        return left.sort((a, b) => dist(a) - dist(b))[0];
      };
      goDoor = (p) => { doorCur = p?.id || null; focusId = doorCur; toolBar(); if (p) viewer.focus(p.pos.x, p.pos.y, p.pos.page || 0, Math.max(viewer.view.s, 1.2)); else viewer.draw(); };
      const setDoor = (p, cfgId) => {
        const id = ensureDoorCfg(cfgId); if (!id) return;
        getRepo().save(currentProject().id, [{ coll: 'points', id: p.id, data: { configId: id, devices: null, cables: null, cableOverride: null } }]);
        doorSkip.delete(p.id); const nx = nextDoor({ ...p, configId: id }); toast(`${p.label}: ${allDoorCfgs().get(id)?.name || 'готово'}`);
        setTimeout(() => goDoor(nx), 250);
      };
      // all configurations in the order of the «Конфигурации дверей» tab: pinned ones first, then the rest (the more used ones higher)
      const cfgOrder = () => { const all = allDoorCfgs(); const pins = doorPins(); const used = (id) => [...state.ctx.points.values()].filter((q) => q.configId === id).length;
        return [...pins.map((id) => all.get(id)).filter(Boolean), ...[...all.values()].filter((c) => !pins.includes(c.id)).sort((a, b) => used(b.id) - used(a.id) || a.name.localeCompare(b.name, 'ru'))]; };
      brushTap = (p) => {
        focusId = p.id;
        if (pipette) { const c = doorCfgOf(p, state.ctx); if (!c) { toast(`У ${p.label} конфигурации нет`); return; } brushId = c.id; pipette = false; toast(`Кисть: ${c.name}`); toolBar(); viewer.draw(); return; }
        if (!brushId) { toast('Сначала выберите конфигурацию кисти'); return; }
        if (p.configId === brushId) { toast(`${p.label}: уже такая`); viewer.draw(); return; }
        const id = ensureDoorCfg(brushId); if (!id) return;
        getRepo().save(currentProject().id, [{ coll: 'points', id: p.id, data: { configId: id, devices: null, cables: null, cableOverride: null } }]);
        doorSkip.delete(p.id); toast(`${p.label} ✓`);
      };
      const brushPanel = (head) => {
        const list = cfgOrder(); if (!brushId || !list.some((c) => c.id === brushId)) brushId = list[0]?.id || '';
        const pins = new Set(doorPins());
        const selEl = h('select', { style: { flex: 1, minWidth: '200px' }, onchange: (e) => { brushId = e.target.value; pipette = false; toolBar(); } },
          h('optgroup', { label: '📌 Закреплённые' }, ...list.filter((c) => pins.has(c.id)).map((c) => h('option', { value: c.id, selected: c.id === brushId }, c.name))),
          h('optgroup', { label: 'Остальные' }, ...list.filter((c) => !pins.has(c.id)).map((c) => h('option', { value: c.id, selected: c.id === brushId }, c.name))));
        return [head,
          h('span', { style: { flexBasis: '100%', fontSize: '13px' } }, pipette ? '💧 Пипетка: нажмите дверь — её конфигурация станет кистью.' : 'Нажимайте двери — каждой сразу записывается выбранная конфигурация.'),
          selEl,
          brushId && allDoorCfgs().get(brushId) ? h('div', { style: { flexBasis: '100%' } }, doorChips(allDoorCfgs().get(brushId), { big: true })) : null,
          h('button', { class: pipette ? '' : 'sec', onclick: () => { pipette = !pipette; toolBar(); } }, pipette ? '💧 Пипетка (вкл.)' : '💧 Пипетка')];
      };
      const doorPanel = () => {
        const all = doorPts(); const done = all.filter(doorDone).length; const skipped = all.filter((p) => !doorDone(p) && doorSkip.has(p.id)).length;
        const head = h('div', { style: { flexBasis: '100%', fontSize: '13px' } }, h('b', {}, '🚪 Двери: '), `размечено ${done} из ${all.length}`, skipped ? ` · пропущено ${skipped}` : '',
          h('span', { class: 'mut' }, '  · зелёные — размечены, оранжевые — нет, серые — пропущены'));
        const modes = h('div', { style: { flexBasis: '100%', display: 'flex', gap: '6px' } },
          h('button', { class: doorMode === 'wizard' ? '' : 'sec', style: { flex: 1 }, onclick: () => { doorMode = 'wizard'; pipette = false; toolBar(); } }, '🧭 Мастер'),
          h('button', { class: doorMode === 'brush' ? '' : 'sec', style: { flex: 1 }, onclick: () => { doorMode = 'brush'; doorCur = null; toolBar(); viewer.draw(); } }, '🖌 Кисть'),
          h('button', { class: 'sec', onclick: toolOff }, 'Готово'));
        if (doorMode === 'brush') return [modes, ...brushPanel(head)];
        const p = doorCur && state.ctx.points.get(doorCur);
        if (!p) {
          const left = all.filter((x) => !doorDone(x) && !doorSkip.has(x.id)).length;
          return [modes, head, h('span', { style: { flexBasis: '100%' } }, !all.length ? 'На этом чертеже нет дверей (точек с типом двери).' : left ? 'Нажмите на дверь, с которой начать, — дальше приложение само поведёт к ближайшим неразмеченным.' : skipped ? 'Неразмеченных больше нет, остались пропущенные.' : 'Все двери на этом чертеже размечены ✅'),
            left ? h('button', { class: 'sec', onclick: () => goDoor(nextDoor(null)) }, '▶ С любой неразмеченной') : null,
            skipped ? h('button', { class: 'sec', onclick: () => { doorSkip.clear(); goDoor(nextDoor(null)); } }, `↩ К пропущенным (${skipped})`) : null];
        }
        const cur = doorCfgOf(p, state.ctx); const cfgs = allDoorCfgs();
        return [modes, head,
          h('div', { style: { flexBasis: '100%' } }, h('b', { style: { fontSize: '17px' } }, p.label), p.planName ? h('span', { class: 'mut' }, `  (${p.planName})`) : null,
            h('div', { class: 'mut', style: { fontSize: '13px', marginTop: '2px' } }, cur ? h('span', {}, 'Сейчас: ', doorChips(cur)) : 'Конфигурация не выбрана')),
          ...doorPins().map((id) => cfgs.get(id)).filter(Boolean).map((c) => h('div', { class: `wk ${cur?.id === c.id ? 'done' : 'cfg'}`, style: { cursor: 'pointer', margin: 0, padding: '6px 10px' }, onclick: () => setDoor(p, c.id) }, doorChips(c, { big: true }))),
          h('button', { class: 'sec', onclick: () => doorPicker({ current: cur?.id || null, title: `🚪 ${p.label}`, onPick: (id) => setDoor(p, id) }) }, '🧩 Другая / собрать…'),
          h('button', { class: 'sec', onclick: () => { doorSkip.add(p.id); goDoor(nextDoor(p)); } }, '⏭ Пропустить'),
          cur ? h('button', { class: 'sec', onclick: () => goDoor(nextDoor(p)) }, '▶ Следующая') : null,
          h('button', { class: 'sec', onclick: () => goDoor(null) }, '✖ Стоп')];
      };
      toolBar = () => {
        addBtn.textContent = tool === 'add' ? '✔ Нажмите место' : '➕ Точка на плане'; addBtn.className = tool === 'add' ? '' : 'sec'; photoBtn.classList.toggle('sec', tool !== 'photo'); photoBtn.setAttribute('aria-pressed', String(tool === 'photo'));
        tbar.style.display = tool ? 'flex' : 'none';
        const off = () => h('button', { class: 'sec', onclick: toolOff }, 'Выключить');
        doorBar.style.display = tool === 'doors' ? 'flex' : 'none'; if (tool === 'doors') doorBar.replaceChildren(...doorPanel().filter(Boolean)); else doorBar.replaceChildren();
        if (tool === 'add') tbar.replaceChildren(h('span', {}, 'Нажмите на значок, надпись или свободное место — приложение прицепится к ближайшему значку/надписи. Потом: оставить отметку, привязать к точке или создать новую.'));
        else if (tool === 'photo') tbar.replaceChildren(h('span', { class: 'grow' }, '📷 Нажмите место на плане'), off());
        else if (tool === 'doors') tbar.replaceChildren(h('span', { class: 'grow' }, '🚪 Двери: панель под чертежом'), off());
        else if (tool === 'place') tbar.replaceChildren(h('span', {}, h('b', {}, `📍 Где точка «${placeFor?.label}»? `), drawingsOf().length > 1 ? 'Выберите чертёж сверху, если не этот, и ' : '', 'нажмите на её значок или надпись.'),
          h('button', { class: 'sec', onclick: () => { tool = null; placeFor = null; temp = null; toolBar(); viewer.draw(); } }, 'Отмена'));
        else if (tool === 'icon') {
          const icons = currentProject()?.typeIcons || {};
          const tp = typePicker({ onChange: (t) => { iconType = t; } }); const s = tp.querySelector('select'); if (iconType) s.value = iconType;
          tbar.replaceChildren(h('div', { style: { flexBasis: '100%' } }, 'Выберите тип и нажмите на его значок на чертеже. Этим значком будут нарисованы точки этого типа, добавленные на объекте (на плане и в «📄 PDF с номерами»).'),
            h('div', { style: { flex: 1, minWidth: '200px' } }, tp),
            ...Object.entries(icons).map(([t, ic]) => h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px', border: '1px solid #ddd', borderRadius: '6px', padding: '2px 6px' } },
              h('img', { src: ic.png, style: { height: '22px', background: '#fff' } }), t,
              h('button', { class: 'sec', style: { padding: '0 6px' }, title: 'Убрать значок', onclick: async () => { if (!(await confirmDialog(`Убрать значок типа «${t}»?`, { yes: 'Убрать' }))) return; const p = currentProject(); const n = { ...(p.typeIcons || {}) }; delete n[t]; getRepo().saveProject(p.id, { typeIcons: n }, { replace: true }); setTimeout(() => { toolBar(); viewer.draw(); }, 300); } }, '✕'))),
            off());
        } else tbar.replaceChildren();
      };
      selBar = () => {
        selBtn.textContent = selMode ? '✔ Выбор' : '☑ Выбрать на плане'; selBtn.className = selMode ? '' : 'sec';
        bar.style.display = selMode ? 'block' : 'none';
        const done = () => { selBar(); viewer.draw(); };
        bar.replaceChildren(
          h('div', { class: 'row' }, h('b', { class: 'grow' }, `Выбрано: ${sel.size}`),
            h('button', { class: rectSel ? '' : 'sec', onclick: () => { rectSel = !rectSel; selBar(); } }, rectSel ? '▭ Рамкой (вкл.)' : '▭ Рамкой'),
            h('button', { class: 'sec', onclick: () => { sel.clear(); done(); } }, 'Снять')),
          h('div', { class: 'btns' },
            h('button', { disabled: !sel.size, onclick: () => { addWorksForPoints([...sel]); } }, `➕ Работа на выбранные (${sel.size})`),
            h('button', { disabled: !sel.size, onclick: () => historyEditForm([...sel], done) }, `✔ Работы: сделано / не сделано (${sel.size})`),
            h('button', { disabled: !sel.size, onclick: () => bulkEditForm([...sel], done) }, '✏️ Изменить'),
            h('button', { disabled: !sel.size, onclick: () => renameForm([...sel], done) }, '🏷 Переименовать'),
            ...problemButtons([...sel], done)));
      };
      const bar = h('div', { class: 'card plan-strip', style: { display: 'none' } });
      const pickTool = (name) => { toggleTool(name); if (tool) toTop(row3); };
      const removeThis = async () => { if (await confirmDialog(`Убрать чертёж «${drawingTitle(d)}» из проекта? Точки останутся, файл на Диске — тоже.`, { yes: 'Убрать', danger: true })) { removeDrawing(d); setTimeout(() => draw(), 300); } };
      const toolsMenu = () => menuWindow('⚙️ Инструменты чертежа', [
        { text: tool === 'doors' ? '✔ Двери' : '🚪 Двери', note: 'Отметить конфигурации дверей одну за другой', run: () => pickTool('doors') },
        { text: tool === 'icon' ? '✔ Значки типов' : '📌 Значки типов', note: 'Выбрать значок, которым рисуются новые точки этого типа', run: () => pickTool('icon') },
        { text: dimDrawing ? '🌕 Чертёж ярче' : '🌗 Чертёж бледнее', note: dimDrawing ? 'Вернуть обычную яркость' : 'Чтобы цвет точек был заметнее', run: () => { dimDrawing = !dimDrawing; viewer.draw(); } },
        ...(store ? [{ text: showCams ? '📷 Значки фото: скрыть' : '📷 Значки фото: показать', note: 'Маленькие камеры на плане — там, где есть фото',
          run: () => { showCams = !showCams; try { localStorage.setItem(CAMERAS_KEY, showCams ? 'on' : 'off'); } catch { /* storage blocked: until the plan closes */ } viewer.draw(); } }] : []),
        { text: '🗂 Слои чертежа', note: 'Скрыть лишнее: мебель, размеры, другие системы', run: () => layersModal(d) },
        { text: '🔗 Связать точки', note: 'Найти на чертеже места точек, которых на нём ещё нет', run: () => linkPoints(d, buf, { onDone: () => draw(d.id) }).catch((e) => toast(e.message)) },
        { text: '✏️ Редактировать', note: 'Исправить точки, найденные на этом чертеже', run: () => pointsFromDrawing({ drawing: d, buf }) },
        { text: '🔄 Новая версия чертежа', note: 'Прислали обновлённый чертёж — точки переедут на него', run: () => newVersion(cur(), { onDone: (id) => setTimeout(() => draw(id), 300) }) },
        { text: '🔎 Значки без номеров', note: 'Найти значки без подписи и сделать из них точки', run: () => pointsFromDrawing({ drawing: d, buf, iconsOnly: true, onDone: () => draw(d.id) }) },
        { text: '🗑 Убрать чертёж', note: 'Точки и файл на Диске останутся', danger: true, run: removeThis }]);
      const cloudMenu = () => {
        const x = cur();
        menuWindow('☁️ PDF и Диск', [
          { text: '📄 Скачать PDF с номерами', note: 'Чертёж с цветными точками — в телефон', run: async () => { try { await exportNumberedPdf(cur(), buf); } catch (e) { toast(`Не получилось: ${e.message}`); } } },
          { text: x.numberedFileId ? '☁️ Обновить на Диске сейчас' : '☁️ PDF с номерами на Диск', note: x.numberedFileId && x.numberedAt ? `На Диске с ${new Date(x.numberedAt).toLocaleString('ru-RU')}` : 'Положить чертёж с цветными точками на Google Диск',
            run: async () => { if (!cur().fileId) { toast('Сначала «⬆ На Диск» — исходный чертёж'); return; } try { await publishNumbered(cur(), buf); } catch (e) { toast(`Не получилось: ${e.message}`); } } },
          x.fileId ? null : { text: '⬆ На Диск', note: 'Чертёж есть только на этом устройстве', run: async () => { try { toast('Отправляю на Диск…'); await pushDrawing(cur()); toast('Чертёж на Диске — откроется и на других устройствах'); draw(d.id); } catch (e) { toast(`Не получилось: ${e.message}`); } } }]);
      };
      opened = true; updateInfo();
      holder.replaceChildren(row3, tbar, bar, h('div', { style: { marginTop: '8px' } }, viewer.el), doorBar,
        // the legend: brown — pulled, yellow → green — the works after the pull, circles — the cables of an unfinished pull
        h('div', { class: 'plan-legend' },
          h('div', { class: 'head' }, 'Цвет — протяжка и работы после неё:'),
          ...PLAN_LEGEND.map((x) => h('span', {}, legendSwatch(x), h('span', {}, x.ru)))),
        h('div', { class: 'plan-two' },
          h('button', { class: 'sec', onclick: toolsMenu }, '⚙️ Инструменты'), ...(store ? [photoBtn] : []),
          h('button', { class: 'sec', onclick: cloudMenu }, '☁️ PDF и Диск')));
      selBar(); toolBar();
      // the drawing is as high as the screen allows; computed again when the strip comes, changes or goes, and with the window (the panel of the choice does not count)
      const fitHeight = () => {
        if (document.documentElement.classList.contains('kb')) return;   // the keyboard is open: computed again when it closes
        viewer.setHeight(drawingHeight({ visible: sheetBody.clientHeight, row: row3.offsetHeight, strip: tbar.offsetHeight }));
      };
      fitHeight(); sizes = new ResizeObserver(fitHeight); [sheetBody, row3, tbar].forEach((el) => sizes.observe(el));
      await viewer.start(); const t3 = performance.now();
      const sec = (a, b) => `${((b - a) / 1000).toFixed(1)} с`;
      info(`Открытие плана: ${sec(t0, t3)} · файл чертежа с ${from} ${sec(t0, t1)} (${(buf.byteLength / 1048576).toFixed(1)} МБ) · модуль PDF ${(tw / 1000).toFixed(1)} с · открытие ${sec(t1, t2)} · лист ${sec(t2, t3)}`);
      // the view: the opening point (once), else fitted for a plan opened to place a point (once), else the one remembered for this drawing (spec 8 D10)
      // then `last` moves to this drawing; a plan opened for placing keeps the drawing's old view (it shows the sheet fitted only this once)
      const f = openPoint && (state.ctx.points.get(openPoint.id) || openPoint); let keepOld = false;
      if (f?.pos && drawingFor(f)?.id === d.id) { openPoint = null; placeFresh = false; await viewer.focus(f.pos.x, f.pos.y, f.pos.page || 0); }
      else if (placeFresh) { placeFresh = false; keepOld = true; }
      else { const v = viewFor(readMem(), d.id, pages); if (v) await viewer.restore(v); }
      if (current !== d) return;
      settled = true; const now = keepOld ? readMem().views[d.id] || null : viewer.centre();
      if (keepOld || now) queueView(d.id, now);
      paintAnswer(); if (!keepOld && f?.id !== focusId) goOne();   // the text stays when another drawing is opened
    } catch (e) { status.textContent = e.message; }
  }

  // a tap in a tool mode: snap to the nearest caption or icon, then act by the tool
  async function toolTap(d, pages, x, y, page, nearest) {
    const all = sheetPts(d);
    if (tool === 'add') { const hit = nearest(all, (p) => p.pos, x, y, page); if (hit) { focusId = hit.id; viewer.draw(); existingCard(d, hit); return; } }
    let sn = null; try { sn = await wk.call('snap', { page, x, y, r: 14 / viewer.view.s }); } catch { /* no snapping */ }
    if (sn?.kind === 'text' && !labelLike(sn.label)) sn = null;  // a foreign caption (Hebrew, long text) — not a point number
    if (tool !== 'icon' && sn?.kind === 'shape' && Math.max(sn.w || 0, sn.h || 0) > 24) sn = null;  // something large (a wall, a line, hatching) — not an icon: place it where tapped
    const pg = pages[page] || {}; const ic = (t) => currentProject()?.typeIcons?.[t];
    // icon — draw the type's icon (there is none on the drawing): the default when nothing was found nearby
    const at = (t, icon = !sn) => {
      const tap = { page, x: +x.toFixed(1), y: +y.toFixed(1) };
      const base = sn && !(icon && sn.kind === 'text') ? { page, x: sn.x, y: sn.y, w: sn.w, h: sn.h, ...(sn.kind === 'text' ? { text: sn.label } : {}) } : tap;
      return icon ? { ...base, w: ic(t)?.w || base.w || 10, h: ic(t)?.h || base.h || 10, icon: true } : { ...base, w: base.w || 10, h: base.h || 10 };
    };
    const posFor = (t, icon) => ({ ...at(t, icon), pw: pg.w, ph: pg.h, sheet: d.name });
    temp = at(''); viewer.draw();
    const done = () => { temp = null; viewer?.draw(); };
    if (tool === 'icon') return iconTap(d, sn, page, x, y, done);
    if (tool === 'place') {
      const p = placeFor; const ok = await confirmDialog(`Поставить «${p.label}» сюда${sn?.kind === 'text' ? ` (надпись «${sn.label}»)` : sn ? ' (значок)' : ''}?`, { yes: '📍 Сюда' });
      if (!ok) { done(); return; }
      getRepo().save(currentProject().id, [{ coll: 'points', id: p.id, data: { pos: posFor(p.typeId) } }]);
      toast(`«${p.label}» на чертеже`); focusId = p.id; tool = null; placeFor = null; temp = null; toolBar(); setTimeout(() => viewer?.draw(), 300); return;
    }
    addCard(d, sn, posFor, done);
  }

  // «➕ Точка на плане» on an already marked point: link this place to another point, or draw or remove the type icon
  function existingCard(d, p) {
    const ic = currentProject()?.typeIcons?.[p.typeId];
    const group = sheetPts(d).filter((q) => posKey(q.pos) === posKey(p.pos)).sort(comparePoints);
    const c = openModal(`«${combineLabels(group.map((q) => q.label)).join(', ')}» на плане`, h('div', {},
      h('div', { class: 'mut' }, group.length > 1 ? `На этой отметке точек: ${group.length}.` : `${p.typeId}${p.cabinet ? ` · шкаф ${p.cabinet}` : ''}. Здесь уже стоит эта точка.`),
      h('div', { class: 'btns' },
        h('button', { class: 'sec', onclick: () => { c(); choosePoint({ title: `🔗 Какая точка здесь вместо «${p.label}»?`, exclude: p.id, onPick: (q) => {
          getRepo().save(currentProject().id, [{ coll: 'points', id: q.id, data: { pos: { ...p.pos } } }, { coll: 'points', id: p.id, data: { pos: null } }]);
          toast(`Здесь теперь «${q.label}». «${p.label}» — без места на плане`); focusId = q.id; setTimeout(() => viewer?.draw(), 300); return true;
        } }); } }, '🔗 Привязать другую точку'),
        h('button', { class: 'sec', onclick: () => {
          const on = !p.pos.icon;
          const pos = on ? { ...p.pos, icon: true, w: ic?.w || p.pos.w || 10, h: ic?.h || p.pos.h || 10 } : { ...p.pos, icon: false };
          getRepo().save(currentProject().id, [{ coll: 'points', id: p.id, data: { pos } }]);
          toast(on ? (ic ? 'Значок типа нарисован' : 'У типа значок не задан — «📌 Значки типов»') : 'Значок убран'); c(); setTimeout(() => viewer?.draw(), 300);
        } }, p.pos.icon ? '🖼 Убрать значок типа' : '🖼 Значок по типу точки'),
        h('button', { class: 'sec', onclick: async () => {
          const list = await pickGroup(group, `Убрать с плана${group.length > 1 ? ' — какие точки этой отметки?' : ` «${p.label}»?`}`, 'Точки останутся в проекте (фильтр «📍 Нет на плане»), их можно будет отметить снова.', '🗑 Убрать'); if (!list) return;
          getRepo().save(currentProject().id, list.map((q) => ({ coll: 'points', id: q.id, data: { pos: null } }))); toast(`Убрано с плана: ${combineLabels(list.map((q) => q.label)).join(', ')}`); c(); setTimeout(() => viewer?.draw(), 300);
        } }, '🗑 Убрать с плана'),
        h('button', { class: 'sec', onclick: async () => {
          const list = await pickGroup(group, `Скрыть${group.length > 1 ? ' — какие точки этой отметки?' : ` «${p.label}»?`}`, 'Место закрасится белым, точки останутся в проекте без места на плане. Вернуть — фильтр «🙈 Скрытые».', '🙈 Скрыть'); if (!list) return;
          if (list.length === group.length) hideArea(d, { label: combineLabels(list.map((q) => q.label)).join(', '), typeId: p.typeId, pos: { ...p.pos } });
          getRepo().save(currentProject().id, list.map((q) => ({ coll: 'points', id: q.id, data: { pos: null } }))); toast(`Скрыто: ${combineLabels(list.map((q) => q.label)).join(', ')}`); c();
        } }, '🙈 Скрыть'),
        h('button', { class: 'sec', onclick: () => { c(); openCard?.(p); } }, '📋 Карточка точки'))), {});
  }
  // which of the mark's points (all by default); a single point — just a confirmation
  function pickGroup(group, title, note, yes) {
    if (group.length === 1) return confirmDialog(`${title} ${note}`, { yes }).then((ok) => (ok ? group : null));
    return new Promise((res) => {
      const boxes = group.map((q) => ({ q, cb: h('input', { type: 'checkbox', checked: true }) })); let done = false;
      const cc = openModal(title, h('div', {}, h('div', { class: 'mut' }, note),
        h('div', { class: 'picklist' }, boxes.map((b) => h('label', { class: 'pickrow' }, b.cb, h('span', {}, b.q.label)))),
        h('div', { class: 'btns' }, h('button', { onclick: () => { const l = boxes.filter((b) => b.cb.checked).map((b) => b.q); if (!l.length) { toast('Ничего не выбрано'); return; } done = true; cc(); res(l); } }, yes))),
      { onClose: () => { if (!done) res(null); } });
    });
  }
  // add the place to the drawing's «Скрытые» (and remove it from «Не размеченных» if it was there)
  function hideArea(d, m) {
    const k = posKey(m.pos); const pos = { ...m.pos }; delete pos.icon;
    updateDrawing(d.id, (x) => ({ unlinked: (x.unlinked || []).filter((y) => posKey(y.pos) !== k), hidden: [...(x.hidden || []).filter((y) => posKey(y.pos) !== k), { label: m.label, typeId: m.typeId || '', pos }] }));
    setTimeout(() => viewer?.draw(), 300);
  }

  // «➕ Точка на плане»: keep the mark / link it to a point / a new point
  function addCard(d, sn, posFor, done) {
    const what = sn?.kind === 'text' ? `Надпись «${sn.label}»` : sn ? 'Значок на чертеже' : 'Свободное место (рядом нет значка или надписи)';
    const area = h('div', {});
    let saved = false;
    const c = openModal('➕ Точка на плане', h('div', {}, h('div', { class: 'mut', style: { marginBottom: '6px' } }, what),
      h('div', { class: 'btns' },
        h('button', { class: 'sec', onclick: () => leaveMark() }, '❔ Оставить отметку'),
        h('button', { class: 'sec', onclick: () => bind() }, '🔗 Привязать к точке'),
        h('button', { onclick: () => fresh() }, '➕ Новая точка'),
        sn ? h('button', { class: 'sec', onclick: () => { const pos = posFor('', false); hideArea(d, { label: sn.label || '(значок)', typeId: '', pos }); toast('Скрыто — закрашено белым. Вернуть: фильтр «🙈 Скрытые»'); finish(); } }, '🙈 Скрыть') : null), area), { sticky: true, onClose: () => { if (!saved) done(); } });
    const finish = () => { saved = true; c(); done(); setTimeout(() => viewer?.draw(), 300); };
    function leaveMark() {
      const cap = h('input', { value: sn?.label || '', placeholder: 'Подпись отметки (например: «датчик над дверью?»)' });
      area.replaceChildren(h('div', { class: 'mut', style: { margin: '8px 0 4px' } }, 'Отметка попадёт в «❔ Не размеченные» (фильтр типов в плане) — потом её можно связать с точкой или скрыть.'), cap,
        h('div', { class: 'btns' }, h('button', { onclick: () => {
          const pos = posFor(''); delete pos.icon;
          updateDrawing(d.id, (x) => ({ unlinked: [...(x.unlinked || []), { label: cap.value.trim() || '(без подписи)', typeId: '', pos }] }));
          toast('Отметка сохранена — «❔ Не размеченные»'); finish();
        } }, 'Сохранить отметку')));
      cap.focus();
    }
    function bind() {
      choosePoint({ title: '🔗 Какая это точка?', renameLabel: sn?.kind === 'text' ? sn.label : '', onPick: (p, { rename }) => {
        if (rename && [...state.ctx.points.values()].some((x) => x.id !== p.id && sameLabelClash(x, { label: sn.label, cabinet: p.cabinet }))) { toast(`«${sn.label}» уже есть в этом шкафу — переименовать нельзя`); return false; }
        const data = { pos: posFor(p.typeId) };
        if (rename) { data.label = sn.label; data.planName = p.label; } else if (sn?.kind === 'text' && p.label !== sn.label) data.planName = sn.label;
        getRepo().save(currentProject().id, [{ coll: 'points', id: p.id, data }]);
        toast(`«${rename ? sn.label : p.label}» на чертеже`); focusId = p.id; finish(); return true;
      }, onPickMany: (list) => {
        getRepo().save(currentProject().id, list.map((p) => ({ coll: 'points', id: p.id, data: { pos: posFor(p.typeId) } })));
        toast(`На эту отметку: ${combineLabels(list.map((p) => p.label)).join(', ')}`); focusId = list[0].id; finish(); return true;
      } });
    }
    function fresh() {
      const pts = [...state.ctx.points.values()];
      const cabs = [...new Set(pts.map((p) => p.cabinet || ''))].filter(Boolean).sort((a, b) => a.localeCompare(b, 'ru', { numeric: true }));
      const near = sheetPts(d).filter((p) => p.cabinet).sort((a, b) => Math.hypot(a.pos.x - temp.x, a.pos.y - temp.y) - Math.hypot(b.pos.x - temp.x, b.pos.y - temp.y))[0];
      const one = [...sharedFilters().cab].filter((c) => c !== '__none'); let tid = ''; let cab = (one.length === 1 ? one[0] : '') || near?.cabinet || ''; let edited = false;
      const name = h('input', { placeholder: 'Название точки', oninput: () => { edited = true; hint.textContent = ''; } });
      const hint = h('small', { class: 'mut' });
      const cabSel = h('select', { onchange: () => { cab = cabSel.value; cp.setType(tid, cab); suggest(); } }, h('option', { value: '' }, '— выберите шкаф —'), ...cabs.map((x) => h('option', { value: x, selected: x === cab }, `Шкаф ${x}`)));
      const cp = cablesPicker({ compact: true });
      const iconCb = h('input', { type: 'checkbox', checked: false });
      const iconNote = h('small', { class: 'mut' });
      const iconRow = h('label', { class: 'pickrow' }, iconCb, h('span', {}, '🖼 Нарисовать значок типа (на чертеже значка этой точки нет) ', iconNote));
      const iconInfo = () => { iconNote.textContent = tid && !currentProject()?.typeIcons?.[tid] ? '— у этого типа значок не задан («📌 Значки типов»), пока будет кружок' : ''; };
      const tp = typePicker({ onChange: (t) => { tid = t; cp.setType(t, cab); suggest(); iconInfo(); } });
      function suggest() {
        if (edited) return;
        if (sn?.kind === 'text') { name.value = sn.label; hint.textContent = 'Как надпись на чертеже'; return; }
        const n = tid ? nextLabel(pts, tid, cab) : '';
        name.value = n; hint.textContent = n ? `Предложено: следующий номер после последней точки этого типа${cab ? ` в шкафу ${cab}` : ''}. Можно исправить.` : (tid ? 'Таких точек ещё нет — впишите название.' : '');
      }
      area.replaceChildren(h('div', { class: 'form', style: { marginTop: '8px' } },
        h('label', {}, 'Шкаф'), cabSel, h('label', {}, 'Тип'), tp, h('label', {}, 'Название'), name, hint,
        h('label', {}, 'Кабели'), cp.el, iconRow,
        h('div', { class: 'btns' }, h('button', { onclick: () => {
          const label = name.value.trim();
          if (!tid) { toast('Выберите тип'); return; } if (!cab) { toast('Выберите шкаф — точка добавляется только с шкафом'); return; } if (!label) { toast('Впишите название'); return; }
          if (pts.some((p) => sameLabelClash(p, { label, cabinet: cab }))) { toast(cab ? `«${label}» уже есть в шкафу ${cab}` : `«${label}» уже есть среди точек без шкафа`); return; }
          const data = { label, typeId: tid, pos: posFor(tid, iconCb.checked), note: 'добавлено на плане' };
          if (cab) data.cabinet = cab; if (d.floor) data.floor = d.floor; const ov = cp.override(); if (ov) data.cableOverride = ov;
          const id = newId(); getRepo().save(currentProject().id, [{ coll: 'points', id, data }]);
          toast(`Точка «${label}» добавлена${data.pos.icon && !currentProject()?.typeIcons?.[tid] ? ' — значок этого типа можно задать в «📌 Значки типов»' : ''}`); focusId = id; finish();
        } }, '✔ Создать точку'))));
      suggest();
    }
  }

  // «📌 Значки типов»: a tap on an icon → its picture (a small PNG) is stored in the project
  async function iconTap(d, sn, page, x, y, done) {
    if (!iconType) { toast('Сначала выберите тип'); done(); return; }
    let png = null; let size;
    if (sn?.kind === 'text') {
      // a caption in a frame (e.g. «TV-140»): take the caption with its frame; a slanted one is turned horizontal
      const a = sn.angle || 0; const rad = a * Math.PI / 180; const c = Math.abs(Math.cos(rad)); const s = Math.abs(Math.sin(rad));
      const H = sn.size ? sn.size * 1.1 : Math.min(sn.w, sn.h);
      let L = c > 0.3 ? (sn.w - H * s) / c : (sn.h - H * c) / s; if (!(L > 0)) L = Math.max(sn.w, sn.h);
      size = { w: L + H * 1.4, h: H * 2.6 };
      for (const z of [6, 4, 3, 2]) { png = await wk.call('png', { page, rot: { cx: sn.x, cy: sn.y, w: size.w, h: size.h, angle: a }, zoom: Math.min(z, 200 / size.w) }); if (png.byteLength < 24000) break; }
    } else {
      const b = sn ? [sn.x - sn.w / 2, sn.y - sn.h / 2, sn.x + sn.w / 2, sn.y + sn.h / 2] : [x - 6, y - 6, x + 6, y + 6];
      const w = b[2] - b[0]; const hh = b[3] - b[1]; const pad = Math.max(0.5, Math.max(w, hh) * 0.06);
      const clip = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad]; size = { w: clip[2] - clip[0], h: clip[3] - clip[1] };
      for (const z of [6, 4, 3, 2]) { png = await wk.call('png', { page, clip, zoom: Math.min(z, 160 / (clip[2] - clip[0])) }); if (png.byteLength < 24000) break; }
    }
    const url = toDataUrl(png);
    const ok = await confirmDialog(h('div', {}, h('div', {}, `Значок для типа «${iconType}»:`), h('img', { src: url, style: { maxHeight: '80px', background: '#fff', border: '1px solid #ddd', margin: '8px 0' } }), h('div', { class: 'mut' }, sn ? '' : 'Рядом не нашёлся значок — взят кусок вокруг нажатия.')), { yes: 'Сохранить значок' });
    done();
    if (!ok) return;
    const p = currentProject(); getRepo().saveProject(p.id, { typeIcons: { ...(p.typeIcons || {}), [iconType]: { png: url, w: +size.w.toFixed(1), h: +size.h.toFixed(1) } } });
    toast(`Значок типа «${iconType}» сохранён`); setTimeout(() => { toolBar(); viewer?.draw(); }, 300);
  }

  // drawing layers (AutoCAD): switch off what is extra — furniture, hatching, dimensions; remembered on this device
  async function layersModal(d) {
    const list = await wk.call('layers');
    if (!list.length) { toast('В этом чертеже нет слоёв'); return; }
    const boxes = list.map((l) => ({ l, cb: h('input', { type: 'checkbox', checked: l.on }) }));
    const c = openModal('🗂 Слои чертежа', h('div', {},
      h('div', { class: 'mut' }, 'Снимите галочки со слоёв, которые мешают (мебель, штриховки, размеры). Точки и номера не скрываются. Запоминается на этом устройстве.'),
      h('div', { class: 'btns' }, h('button', { class: 'sec', onclick: () => boxes.forEach((b) => { b.cb.checked = true; }) }, 'Все'), h('button', { class: 'sec', onclick: () => boxes.forEach((b) => { b.cb.checked = false; }) }, 'Ничего')),
      h('div', { class: 'picklist', style: { maxHeight: '50vh' } }, boxes.map((b) => h('label', { class: 'pickrow' }, b.cb, h('span', {}, b.l.name)))),
      h('div', { class: 'btns' }, h('button', { onclick: async () => {
        const off = boxes.filter((b) => !b.cb.checked).map((b) => b.l.name);
        try { localStorage.setItem(`pz.layers.${d.id}`, JSON.stringify(off)); } catch { /* ok */ }
        await wk.call('setLayers', { off }); c(); await viewer.refreshImage();
      } }, 'Применить'))), { sticky: true });
  }

  // an «Не размеченная» caption on the drawing: hide it or link it to a project point
  function markCard(d, m, isHidden) {
    const c = openModal(`«${m.label}» на чертеже`, h('div', {},
      h('div', { class: 'mut' }, isHidden ? 'Скрытая подпись: на плане почти не видна.' : `Подпись есть на чертеже, но не связана с точкой проекта.${m.typeId ? ` Похоже на: ${m.typeId}.` : ''}`),
      h('div', { class: 'btns' },
        isHidden ? h('button', { class: 'sec', onclick: () => { moveMark(d, m, 'hidden', 'unlinked'); c(); } }, '👁 Вернуть в «Не размеченные»')
          : h('button', { class: 'sec', onclick: () => { moveMark(d, m, 'unlinked', 'hidden'); c(); } }, '🙈 Скрыть'),
        h('button', { onclick: () => { c(); chooseFor(d, m); } }, '🔗 Связать с точкой'))), {});
  }
  function moveMark(d, m, from, to) {
    const k = posKey(m.pos);
    updateDrawing(d.id, (x) => ({ [from]: (x[from] || []).filter((y) => posKey(y.pos) !== k), [to]: [...(x[to] || []), m] }));
    setTimeout(() => viewer?.draw(), 300);
  }
  // choosing a project point for a caption: search, type, rack; by default the points with no place on the drawing
  function chooseFor(d, m) {
    choosePoint({ title: `🔗 Точка для «${m.label}»`, typeId: m.typeId, renameLabel: m.label, onPick: (p, { rename }) => {
      if (rename && [...state.ctx.points.values()].some((x) => x.id !== p.id && sameLabelClash(x, { label: m.label, cabinet: p.cabinet }))) { toast(`«${m.label}» уже есть в этом шкафу — переименовать нельзя`); return false; }
      const data = { pos: { ...m.pos, sheet: d.name } };
      if (rename) { data.label = m.label; data.planName = p.label; } else if (p.label !== m.label) data.planName = m.label;
      getRepo().save(currentProject().id, [{ coll: 'points', id: p.id, data }]);
      const k = posKey(m.pos); updateDrawing(d.id, (x) => ({ unlinked: (x.unlinked || []).filter((y) => posKey(y.pos) !== k), hidden: (x.hidden || []).filter((y) => posKey(y.pos) !== k) }));
      toast(`«${rename ? m.label : p.label}» связана с чертежом`); return true;
    }, onPickMany: (list) => {
      getRepo().save(currentProject().id, list.map((p) => ({ coll: 'points', id: p.id, data: { pos: { ...m.pos, sheet: d.name }, planName: m.label } })));
      const k = posKey(m.pos); updateDrawing(d.id, (x) => ({ unlinked: (x.unlinked || []).filter((y) => posKey(y.pos) !== k), hidden: (x.hidden || []).filter((y) => posKey(y.pos) !== k) }));
      toast(`На «${m.label}»: ${combineLabels(list.map((p) => p.label)).join(', ')}`); return true;
    } });
  }

  const body = h('div', {});
  const sheetBody = box.closest('.sheet-body');
  function draw(selectId) {
    const list = drawingsOf();
    const want = drawingToOpen({ ids: list.map((x) => x.id), selectId, pointId: point && drawingFor(point)?.id, placeId: placeFor && list.find((x) => x.floor && x.floor === placeFor.floor)?.id, currentId: current?.id, last: readMem().last });
    const d = list.find((x) => x.id === want);
    const name = (x) => `${drawingTitle(x)}${x.floor ? ` (этаж ${x.floor})` : ''}`;
    const picker = !d ? null : list.length > 1 ? h('select', { onchange: (e) => show(list.find((x) => x.id === e.target.value)) }, list.map((x) => h('option', { value: x.id, selected: x.id === d.id }, name(x))))
      : h('b', { class: 'plan-name' }, name(d));
    const hub = () => import('./tohnitview.js').then((m) => m.drawingsHub());
    const drawingsMenu = () => menuWindow('🔧 Чертежи проекта', [
      { text: '➕ Чертёж (PDF)', note: 'Добавить в проект ещё один чертёж заказчика', run: addPdf },
      { text: '📐 Добавить точки из чертежа', note: 'Приложение само найдёт на чертеже подписи точек', run: hub },
      { text: '✏️ Названия и порядок', note: 'Свои названия чертежей и порядок в списке', run: namesModal }]);
    // with a drawing the window has its full height, so the drawing can be sized from it
    box.closest('.sheet').classList.toggle('tall', !!d);
    box.replaceChildren(...(d ? [h('div', { class: 'plan-row' }, picker, h('button', { type: 'button', class: 'sec plan-icon', 'aria-label': 'Чертежи проекта', onclick: drawingsMenu }, '🔧')), body]
      : [h('div', { class: 'btns', style: { marginTop: 0 } }, h('button', { onclick: addPdf }, '➕ Чертёж (PDF)'), h('button', { class: 'sec', onclick: hub }, '📐 Добавить точки из чертежа')),
        h('div', { class: 'empty', style: { marginTop: '10px' } }, 'Чертежей пока нет. Добавьте PDF тохнита — точки с местом на чертеже (после разбора «📐 Добавить точки из чертежа» или из файла) появятся на нём. Чертёж хранится на вашем Google Диске и открыт участникам проекта.')]));
    if (d) show(d);
  }
  // the user's own drawing names and their order in the list (the file name does not change — points are linked and duplicates found by it)
  function namesModal() {
    const rows = drawingsOf().map((d) => ({ d, inp: h('input', { value: d.title || '', placeholder: d.name }) }));
    const list = h('div', {});
    const paint = () => list.replaceChildren(...rows.map((r, i) => h('div', { class: 'card', style: { margin: '6px 0', padding: '8px', display: 'flex', gap: '6px', alignItems: 'center' } },
      h('div', { style: { flex: 1, minWidth: 0 } }, r.inp, h('small', { class: 'mut' }, `Файл: ${r.d.name}${r.d.floor ? ` · этаж ${r.d.floor}` : ''}`)),
      h('button', { class: 'sec', style: { padding: '6px 10px' }, disabled: i === 0, title: 'Выше', onclick: () => { [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]]; paint(); } }, '↑'),
      h('button', { class: 'sec', style: { padding: '6px 10px' }, disabled: i === rows.length - 1, title: 'Ниже', onclick: () => { [rows[i + 1], rows[i]] = [rows[i], rows[i + 1]]; paint(); } }, '↓'))));
    paint();
    const c = openModal('✏️ Названия и порядок чертежей', h('div', {},
      h('div', { class: 'mut' }, 'Впишите удобное название (пусто — как имя файла). Стрелками — порядок в списке чертежей. Имя файла остаётся: по нему приложение узнаёт этот же файл при повторном добавлении.'),
      list, h('div', { class: 'btns' }, h('button', { onclick: () => {
        const p = currentProject(); const pos = new Map(rows.map((r, i) => [r.d.id, { order: i, title: r.inp.value.trim() }]));
        patchDrawings(p.id, (list) => list.map((d) => (pos.has(d.id) ? { ...d, ...pos.get(d.id) } : d)));
        c(); toast('Сохранено'); setTimeout(() => draw(current?.id), 300);
      } }, 'Сохранить'))), { sticky: true });
  }

  // the card of a point opened from the plan: the focus frame goes (the owner acts on the point there; back on the plan it is not in the way)
  openCard = (p) => { focusId = null; viewer?.draw(); return import('./points.js').then((m) => m.pointCard(p, { fromPlan: true })); };
  draw();
  void close;
}
