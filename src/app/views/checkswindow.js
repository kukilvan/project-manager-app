// «Проверки/Шилют», the checks window: the drawing with only the points ready for checking, and «ОК», «Ошибка», «Шилют», «Дальше» that lead from point to point (spec 10 § 3).
// Above the drawing are the point search and the funnel «▽» with types and racks (spec 12 § 7); a found point is chosen while typing, never because data changed.
// The rules are pure: which points, colours and what is next — src/domain/checkround.js; what a tap writes, its undo and taking back — src/domain/checkrecord.js. This module draws them and calls repo.save.
// «Ошибка» opens the fault window (faultwindow.js), which hands its record back here.
// The sheet is drawn by plandraw.js and planview.js; the day-off check and the environment of a tap come from doh.js. The filters, the drawing and its place are this window's own (D11), kept while the app is open.
// On this device: the order of the round (`pz.checksOrder`); the plan's view memory (`pz.planView.<projectId>`) is only read.
//
// Contents:
// - checksWindow() — the window: search and filters, the drawing or the list of points, the chosen point with its buttons, the line of the last record
//   - seek(), showFound() — the search: one found point is chosen, several are stepped through; show() — opens a drawing; refresh() — brings everything in line with the data; paintPanel() — the chosen point
//   - press(), record(), openFault(), takeBack(), write(), undo() — the buttons; goNext(), roundOver() — the next point or what is left
import { h, openModal, confirmDialog, messageDialog, toast, mousePc } from '../ui.js';
import { state, currentProject, getRepo, subscribe, infoOf } from '../store.js';
import { drawingsOf, drawingFor, drawingTitle, posKey } from '../drawings.js';
import { typeOptions } from '../typegroups.js';
import { rackMatch, typeSetMatch, rackOptions, prune, normalize } from '../../domain/filters.js';
import { listAnswer } from '../../domain/pointsearch.js';
import { readyForCheck, checkItem, checkMarkColour, nextPoint, roundEnd, CHECK_COLOURS, comparePoints, dateText, parsePlanMemory, viewFor, drawingToOpen } from '../../domain/index.js';
import { okOps, faultOps, solveOps, removeFaultOps, labelOps, takeBackOps, canUndo, inContext } from '../../domain/checkrecord.js';
import { multiFilter } from './multifilter.js';
import { funnel } from './funnel.js';
import { searchField, findPoints, stepLine } from './searchfield.js';
import { makeWorker } from './tohnitview.js';
import { createViewer } from './planview.js';
import { openSheet, nearestMark, chooseOnMark, drawPoints, outline } from './plandraw.js';
import { faultWindow } from './faultwindow.js';
import { todayBlocked, tapEnv, bumpLastWork } from './doh.js';

const ORDER_KEY = 'pz.checksOrder';
const REPEAT = 400;         // ms: a second press of the same button is a double tap, not a new press
const MIN_ZOOM = 1.2;       // the next point is shown at least this large
const HEIGHT = '46vh';

// what the window keeps while the app is open; another project starts clean
let kept = { pid: null, type: new Set(), cab: new Set(), drawing: null, views: {} };

export function checksWindow() {
  const pid = currentProject()?.id; if (!pid || !state.ctx) return;
  if (kept.pid !== pid) kept = { pid, type: new Set(), cab: new Set(), drawing: null, views: {} };
  const plan = (() => { try { return parsePlanMemory(localStorage.getItem(`pz.planView.${pid}`)); } catch { return parsePlanMemory(null); } })();
  let order = (() => { try { return localStorage.getItem(ORDER_KEY) === 'near' ? 'near' : 'names'; } catch { return 'names'; } })();
  let cur = null;             // the chosen point and cable: { id, i }
  let last = null;            // the last record: { text, tap, back: { id, i } }
  let skipped = new Set();    // «Дальше»: until the window closes
  let saving = null;          // a record the context does not show yet: { ops, done, timer }
  let quiet = { kind: null, until: 0 };

  // ---------- the points ----------
  let items = []; let byId = new Map(); let madeFor = null;
  function readItems() {
    if (madeFor === state.ctx) return; madeFor = state.ctx;
    items = [...state.ctx.points.values()].filter((p) => readyForCheck(p, state.ctx, infoOf(p))).map((p) => checkItem(p, state.ctx, infoOf(p)));
    byId = new Map(items.map((x) => [x.point.id, x]));
  }
  const passes = (x) => typeSetMatch(kept.type, x.point) && rackMatch(kept.cab, x.point);
  const sheetOf = (p) => (p.pos && drawingFor(p)?.id) || null;
  const itemsOn = (sheet) => items.filter((x) => passes(x) && sheetOf(x.point) === sheet);
  const leftOf = (list) => list.filter((x) => !x.dealt).length;

  // ---------- the screen ----------
  const typeOpts = () => { const n = new Map(); items.forEach((x) => n.set(x.point.typeId, (n.get(x.point.typeId) || 0) + 1)); return typeOptions([...n.keys()], (t) => n.get(t)); };
  const cabOpts = () => rackOptions(items.map((x) => x.point));
  const filter = (key, title, allText, options) => multiFilter({ title, allText, prefix: title, options, covering: true, lazy: true, get: () => kept[key], set: (s) => { kept[key] = s; }, onChange: () => refresh() });
  const typeF = filter('type', 'Типы', 'Все типы', typeOpts); const cabF = filter('cab', 'Шкафы', 'Все шкафы', cabOpts);
  const dropFilters = () => { kept.type = new Set(); kept.cab = new Set(); };
  const fun = funnel({ filters: [typeF, cabF], onReset: () => { dropFilters(); refresh(); } });
  // the search: among the points ready for checking; the typed text and the step live as long as the window
  let sought = ''; let found = null; let step = null;
  const field = searchField({ onSearch: (text) => seek(text) });
  const foundBox = h('div', {});
  const answerOfSearch = () => found && listAnswer(found.points, { inList: (p) => byId.has(p.id), pass: (p) => passes(byId.get(p.id)) });
  const sheetSel = h('select', { class: 'cw-sheet', 'aria-label': 'Чертёж', onchange: (e) => { kept.drawing = e.target.value; cur = null; refresh(); } });
  const holder = h('div', { class: 'cw-plan' });
  const offBtn = h('button', { type: 'button', class: 'cw-off', onclick: () => offList() });
  const noneLine = h('div', { class: 'mut' }, 'По этим фильтрам точек нет');
  const panel = h('div', { class: 'cw-point' });
  const orderSel = h('label', { class: 'cw-order' }, h('span', {}, 'Порядок'), h('select', { onchange: (e) => { order = e.target.value; try { localStorage.setItem(ORDER_KEY, order); } catch { /* storage not accessible: until the window closes */ } } },
    [['names', 'По названиям одного типа'], ['near', 'По ближайшим']].map(([v, t]) => h('option', { value: v, selected: v === order }, t))));
  const lastLine = h('div', { class: 'cw-last', 'aria-live': 'polite' });
  const main = h('div', {},
    h('div', { class: 'plan-row' }, field.el, fun.el), foundBox, sheetSel, holder,
    h('div', { class: 'cw-legend' }, [['none', 'не начато'], ['part', 'часть'], ['done', 'готово'], ['bad', 'ошибка']].map(([k, t]) => h('span', {}, h('i', { style: { background: CHECK_COLOURS[k] } }), h('span', {}, t)))),
    noneLine, offBtn, panel, lastLine, orderSel);
  const empty = h('div', { class: 'empty' }, 'Нет точек, готовых к проверке. Здесь появляются точки, у которых протянут cat7 и записан хивут с обеих сторон.');
  const unsub = subscribe(() => { if (saving && state.ctx && inContext(state.ctx, saving.ops)) saved(); else refresh(); });
  let closed = false;
  const close = openModal('Проверки/Шилют', h('div', { class: 'cw' }, empty, main), { sticky: true, wide: true, onClose: () => { closed = true; unsub(); clearTimeout(saving?.timer); run += 1; wk?.stop(); } });

  // ---------- the drawing ----------
  let run = 0;                // which opening of a drawing is the current one: an older one that ends later changes nothing
  let wk = null; let viewer = null; let opened; let pointsHere = [];   // opened: undefined — nothing yet, null — the project has no drawing, the list is in its place
  let failed = '';
  const list = h('div', { class: 'cw-list' });
  async function show(d) {
    run += 1; const mine = run; wk?.stop(); wk = null; viewer = null; failed = ''; opened = d?.id ?? null;
    if (!d) { holder.replaceChildren(list); return; }
    const status = h('div', { class: 'mut' }, 'Открываю чертёж…'); holder.replaceChildren(h('div', { style: { height: HEIGHT } }, status));
    const worker = makeWorker(); wk = worker; let v = null; let settled = false;
    try {
      const { pages } = await openSheet(d, worker, { onDownload: () => { status.textContent = 'Чертёж скачан с Google Диска (раньше на этом устройстве не был)…'; } });
      if (mine !== run) return;
      v = createViewer({ wk: worker, pages, height: HEIGHT,
        onView: () => { const c = settled && v.centre(); if (c) kept.views[d.id] = c; },
        onTap: (x, y, page) => {
          document.activeElement?.blur?.();   // a tap on the drawing puts the keyboard of the search away
          const best = nearestMark(v.view.s, pointsHere, (p) => p.pos, x, y, page); if (!best) return;
          const mark = pointsHere.filter((p) => posKey(p.pos) === posKey(best.pos));
          if (mark.length > 1) chooseOnMark(mark, (p) => choose(p.id)); else choose(best.id);
        },
        overlay: (g, api) => {
          const lineK = mousePc() ? 2 : 1;
          drawPoints(g, api, pointsHere, { look: (group) => ({ color: checkMarkColour(group.map((p) => byId.get(p.id)).filter(Boolean)), width: 1.5 }), lineK, redraw: () => viewer?.draw() });
          const p = cur && byId.get(cur.id)?.point;
          if (p?.pos && (p.pos.page || 0) === api.page && sheetOf(p) === d.id) outline(g, api, p.pos, CHECK_COLOURS.chosen, { width: 3, pad: 1.5 + 4 / api.view.s, fill: `${CHECK_COLOURS.chosen}40` });
        } });
      holder.replaceChildren(v.el); await v.start(); if (mine !== run) return;
      const view = viewFor({ views: { ...plan.views, ...kept.views } }, d.id, pages); if (view) await v.restore(view);
      if (mine !== run) return;
      viewer = v; settled = true; focusOn(cur && byId.get(cur.id)?.point); v.draw();
    } catch (e) {
      if (mine !== run) return;
      worker.stop(); wk = null; failed = e.message; holder.replaceChildren(h('div', { class: 'mut' }, failed), list); refresh();
    }
  }
  // the point in the middle of the sheet, the zoom kept but not too small; in the list — its row in sight
  const focusOn = (p) => {
    if (p && viewer && sheetOf(p) === opened) viewer.focus(p.pos.x, p.pos.y, p.pos.page || 0, Math.max(viewer.view.s, MIN_ZOOM));
    const row = list.isConnected && list.querySelector('.item.on'); if (!row) return;
    const a = list.getBoundingClientRect(); const b = row.getBoundingClientRect();
    if (b.top < a.top || b.bottom > a.bottom) list.scrollTop += b.top - a.top - a.height / 3;
  };

  // points as a list by rack: in place of a drawing and in «Нет на чертеже»
  const pointRows = (some, onPick) => {
    let rack = null;
    return [...some].sort((a, b) => (!a.point.cabinet) - (!b.point.cabinet) || comparePoints(a.point, b.point)).flatMap((x) => {
      const p = x.point; const head = rack === (p.cabinet || '') ? null : h('div', { class: 'group' }, p.cabinet ? `Шкаф ${p.cabinet}` : 'Без шкафа'); rack = p.cabinet || '';
      return [head, h('div', { class: `item${cur?.id === p.id ? ' on' : ''}`, onclick: () => onPick(p) }, h('i', { class: 'cw-dot', style: { background: x.colour } }), h('div', { class: 'name' }, x.short, h('div', { class: 'sub' }, p.typeId)))].filter(Boolean);
    });
  };
  function offList() {
    const some = itemsOn(null);
    const shut = openModal(`Нет на чертеже: ${some.length}`, h('div', {}, pointRows(some, (p) => { shut(); choose(p.id); })));
  }

  // ---------- keeping the window in line with the data ----------
  function refresh() {
    if (closed) return;
    if (currentProject()?.id !== pid) { close(); return; }
    if (!state.ctx) return;
    readItems();
    empty.style.display = items.length ? 'none' : ''; main.style.display = items.length ? '' : 'none';
    if (!items.length) { cur = null; return; }
    [['type', typeOpts()], ['cab', cabOpts()]].forEach(([key, opts]) => { kept[key] = normalize(prune(kept[key], opts), opts, { covering: true }); });
    fun.refresh();
    const x = cur && byId.get(cur.id);
    if (!x || !passes(x)) cur = null; else if (cur.i >= x.cables.length) cur.i = 0;
    // the drawing: the one of this window, else the last one of «План», else the first
    const sheets = drawingsOf();
    kept.drawing = drawingToOpen({ ids: sheets.map((d) => d.id), currentId: kept.drawing, last: plan.last });
    pointsHere = itemsOn(kept.drawing).map((it) => it.point);
    if (opened !== kept.drawing) show(sheets.find((d) => d.id === kept.drawing));
    sheetSel.style.display = sheets.length > 1 ? '' : 'none';
    const options = sheets.map((d) => [d.id, `${drawingTitle(d)} · осталось ${leftOf(itemsOn(d.id))}`]);
    if (redo(sheetSel, options)) sheetSel.replaceChildren(...options.map(([v, t]) => h('option', { value: v }, t)));
    sheetSel.value = kept.drawing ?? '';
    const off = sheets.length ? itemsOn(null).length : 0;
    offBtn.style.display = off ? '' : 'none'; offBtn.textContent = `Нет на чертеже: ${off}`;
    noneLine.style.display = items.some(passes) ? 'none' : '';
    if (list.isConnected) { const some = itemsOn(kept.drawing); if (redo(list, [some.map((it) => [it.point.id, it.point.label, it.point.cabinet, it.colour]), cur?.id])) list.replaceChildren(...pointRows(some, (p) => choose(p.id))); }
    showFound(); paintPanel(); viewer?.draw();
  }
  // whether what an element shows has changed: a button replaced under the finger would lose its press
  function redo(el, what) { const sig = JSON.stringify(what); if (el.dataset.sig === sig) return false; el.dataset.sig = sig; return true; }

  // ---------- the search ----------
  // a text is acted on once: Enter after the pause, or «ОК» in between, does not bring the choice back (D18)
  function seek(text) {
    if (text === sought) return;
    sought = text; step = null; found = findPoints(text); chooseFound();
  }
  // one point found: it is chosen and shown, on its own drawing; several wait for «‹» «›»
  function chooseFound() {
    const a = answerOfSearch();
    if (a?.shown.length === 1) choose(a.shown[0].id, null, { focus: true }); else showFound();
  }
  function showFound() {
    found = findPoints(sought);   // the data may have changed
    stepLine(foundBox, found, answerOfSearch(), { step, onStep: (next) => { step = next; choose(next.id, null, { focus: true }); }, onReset: () => { dropFilters(); refresh(); chooseFound(); } });
  }

  const firstLeft = (x) => x.cables.find((c) => !c.state)?.i ?? 0;
  function choose(id, i = null, { focus = false } = {}) {
    const x = byId.get(id); cur = x ? { id, i: i ?? firstLeft(x) } : null;
    const sheet = x && focus ? sheetOf(x.point) : null;
    if (sheet && sheet !== kept.drawing) { kept.drawing = sheet; refresh(); return; }   // show() centres the chosen point itself
    refresh(); if (focus) focusOn(x?.point);
  }

  function paintPanel() {
    const x = cur && byId.get(cur.id);
    if (!redo(panel, x ? [x.point.id, x.point.label, x.point.typeId, x.point.cabinet, x.cables, x.hasCheck, x.hasLabel, x.label, x.have, cur.i] : [opened === null || !!failed])) return;
    if (!x) { panel.replaceChildren(h('div', { class: 'mut' }, opened === null || failed ? 'Нажмите на точку в списке' : 'Нажмите на точку на чертеже')); return; }
    const p = x.point; const now = x.cables[cur.i]?.state;
    const button = (kind, text, on, has = true) => h('button', { type: 'button', class: `cw-${kind}${on ? ' on' : ''}`, 'aria-pressed': kind === 'next' ? null : String(on), disabled: !has, onclick: () => press(kind) }, text);
    panel.replaceChildren(...[
      h('div', { class: 'cw-name' },
        h('button', { type: 'button', onclick: () => import('./points.js').then((m) => m.pointCard(p, { fromPlan: !!sheetOf(p) })) }, x.short),
        h('span', {}, h('span', {}, p.typeId), ' · ', h('span', {}, p.cabinet ? `шкаф ${p.cabinet}` : 'без шкафа')),
        x.have ? h('span', { class: 'cw-have' }, '📦 есть шилют') : null),
      x.cables.length > 1 ? h('div', { class: 'cw-cables' }, x.cables.map((c) => h('button', { type: 'button', class: `sec${c.i === cur.i ? ' on' : ''}`, 'aria-pressed': String(c.i === cur.i), onclick: () => { cur = { ...cur, i: c.i }; refresh(); } },
        `${c.state === 'ok' ? '✔ ' : c.state === 'bad' ? '✖ ' : ''}${c.short}`))) : null,
      h('div', { class: 'cw-acts' }, button('ok', 'ОК', now === 'ok', x.hasCheck), button('bad', 'Ошибка', now === 'bad', x.hasCheck), button('label', 'Шилют', x.label, x.hasLabel), button('next', 'Дальше', false)),
    ].filter(Boolean));
  }
  const paintLast = () => lastLine.replaceChildren(...(last ? [h('span', {}, last.text), h('button', { type: 'button', class: 'sec', onclick: () => undo() }, '↩ Отменить')] : []));

  // ---------- the buttons ----------
  // a double tap must not record and take back at once, nor press the same button of the next point; after a window that covered the buttons none of them hears the second tap
  const rest = (kind = null) => { quiet = { kind, until: Date.now() + REPEAT }; };
  function repeated(kind) { const twice = Date.now() < quiet.until && (quiet.kind === null || quiet.kind === kind); if (!twice) rest(kind); return twice; }

  async function press(kind) {
    const x = cur && byId.get(cur.id); if (!x || saving || repeated(kind)) return;
    const { i } = cur; const cable = x.cables[i];
    if (kind === 'next') { skipped = new Set(skipped).add(x.point.id); goNext(x.point); return; }
    if (kind === 'ok' && cable.state === 'ok') { takeBack(x, 'check', i); return; }
    if (kind === 'label' && x.label) { takeBack(x, 'label', i); return; }
    if (todayBlocked()) return;
    if (kind === 'bad') { openFault(x.point.id, i); return; }
    if (kind === 'ok' && cable.state === 'bad') {
      const yes = await confirmDialog(`У кабеля ${cable.short} есть ошибка. Она исправлена?`, { yes: 'Да, кабель работает' }); rest();
      if (!yes) return;
    }
    record(kind, x.point.id, i, (env, point) => (kind === 'ok' ? okOps(env, point, i) : labelOps(env, point)));
  }
  // one tap: make(env, point) → { ops, undo, at }
  function record(kind, id, i, make) {
    const point = state.ctx?.points.get(id); if (closed || saving || !point) return;   // deleted while a question or the fault window was open
    const env = tapEnv(); const tap = make(env, point);
    write(tap.ops, () => recorded(kind, point, i, tap)); bumpLastWork(env.date);
  }
  // the window may end on another cable of the point than the one it was opened for
  function openFault(id, i) {
    faultWindow({ point: { id }, i, onClose: () => rest(),
      save: (k, marks) => record('bad', id, k, (env, p) => faultOps(env, p, k, marks)),
      solve: (k) => record('ok', id, k, (env, p) => solveOps(env, p, k)),
      remove: (k, fault) => {
        const p = state.ctx?.points.get(id); if (closed || saving || !p) return;
        const t = removeFaultOps(tapEnv(), p, fault);
        write(t.ops, () => { last = { text: `${byId.get(id)?.cables[k]?.short ?? p.label}: ошибка удалена`, tap: t, back: { id, i: k } }; paintLast(); choose(id, k); });
      } });
  }

  // save, and go on when the context shows it: the state of the point and the next one are computed from it
  function write(ops, done) { getRepo().save(pid, ops); saving = { ops, done, timer: setTimeout(saved, 1500) }; }
  function saved() { const { done, timer } = saving; clearTimeout(timer); saving = null; if (closed || !state.ctx) return; readItems(); done(); }

  function recorded(kind, before, i, tap) {
    const point = state.ctx.points.get(before.id) || before; const x = byId.get(point.id) || checkItem(point, state.ctx, infoOf(point));
    const text = x.dealt ? (x.cables.some((c) => c.state === 'bad') ? `${x.short}: ошибка записана` : `${x.short}: готово`)
      : kind === 'label' ? `${x.short}: шилют поклеен` : kind === 'ok' ? `${x.cables[i]?.short}: работает` : `${x.cables[i]?.short}: ошибка записана`;
    last = { text, tap, back: { id: point.id, i } }; paintLast();
    skipped = new Set(skipped); skipped.delete(point.id);
    if (x.dealt || !byId.has(point.id)) { goNext(point); return; }   // not shown any more: it was here only because of its fault
    const left = x.cables.filter((c) => !c.state).map((c) => c.i);
    choose(point.id, left.includes(i) || !left.length ? i : left.find((k) => k > i) ?? left[0]);
  }

  async function takeBack(x, kind, i) {
    const what = () => { const p = state.ctx?.points.get(x.point.id); return p ? takeBackOps(tapEnv(), p, kind, i) : { why: 'none' }; };
    let t = what(); if (t.why === 'none') return;
    const name = x.cables[i].short; const date = t.date ? dateText(t.date) : '';
    if (t.why) { await messageDialog(x.short, t.why === 'edit' ? `Это записано правкой истории ${date} сразу на всю точку. Изменить можно там.` : `Это записано в отчёте за ${date} сразу на всю точку. Изменить можно там.`); rest(); return; }
    if (t.old) {
      const yes = await confirmDialog(kind === 'check' ? `Проверка ${name} записана ${date}. Отчёт за этот день, возможно, уже отправлен. Снять запись?` : `Шилют точки ${x.short} записан ${date}. Отчёт за этот день, возможно, уже отправлен. Снять запись?`, { yes: 'Снять запись' }); rest();
      if (!yes || closed || saving) return;
      t = what(); if (t.why) return;
    }
    write(t.ops, () => { last = { text: kind === 'check' ? `${name}: запись снята` : 'Шилют: запись снята', tap: t, back: { id: x.point.id, i } }; paintLast(); choose(x.point.id, i); });
  }

  function undo() {
    if (!last || saving) return;
    const { tap, back } = last; last = null; paintLast();
    if (!canUndo(tap, tapEnv())) { toast('Запись уже изменена, отменить нельзя'); return; }
    write(tap.undo, () => { const x = byId.get(back.id); if (x && !passes(x)) dropFilters(); choose(back.id, back.i, { focus: true }); });
  }

  // ---------- the next point ----------
  function goNext(from) {
    const sheet = sheetOf(from); const how = sheet ? order : 'names'; const here = itemsOn(sheet);
    const r = nextPoint(here, from, { order: how, skipped }); skipped = r.skipped;
    if (!r.item) { roundOver(from, sheet, roundEnd(here, from, { order: how, others: drawingsOf().filter((d) => d.id !== sheet).map((d) => ({ id: d.id, items: itemsOn(d.id) })) })); return; }
    if (r.item.point.id === from.id) toast('Осталась только эта точка');
    choose(r.item.point.id, null, { focus: true });
  }
  // nothing is left in the rack, in the type on this drawing, or on the drawing: say so and offer the other racks
  function roundOver(from, sheet, end) {
    choose(null);
    const joined = (parts) => parts.flatMap((t, k) => [k ? ', ' : null, h('span', {}, t)]);
    const title = end.kind === 'drawing' ? 'На этом чертеже всё проверено.' : end.kind === 'type' ? `${end.typeId}: всё проверено.`
      : end.cabinet ? `Шкаф ${end.cabinet}, ${end.typeId}: всё проверено.` : `Без шкафа, ${end.typeId}: всё проверено.`;
    const names = new Map(drawingsOf().map((d) => [d.id, drawingTitle(d)]));
    const go = (cabinet) => { shut(); const r = nextPoint(itemsOn(sheet), { typeId: end.typeId, cabinet }, { skipped }); skipped = r.skipped; if (r.item) choose(r.item.point.id, null, { focus: true }); };
    const shut = openModal(title, h('div', {},
      end.bad ? h('p', {}, `С ошибками: ${end.bad}.`) : null,
      end.racks.length ? h('p', {}, h('span', {}, 'Осталось:'), ' ', joined(end.racks.map((r) => (r.cabinet ? `шкаф ${r.cabinet} — ${r.left}` : `без шкафа — ${r.left}`))), '.') : null,
      end.drawings.length ? h('p', {}, h('span', {}, 'На других чертежах осталось:'), ' ', joined(end.drawings.map((d) => `${names.get(d.id)} — ${d.left}`)), '.') : null,
      h('div', { class: 'btns' },
        end.racks.slice(0, 3).map((r) => h('button', { type: 'button', class: 'wide', onclick: () => go(r.cabinet) }, r.cabinet ? `Перейти в ${r.cabinet}` : 'Перейти к точкам без шкафа')),
        h('button', { type: 'button', class: end.racks.length ? 'wide sec' : 'wide', onclick: () => shut() }, end.racks.length ? 'Выбрать точку на плане' : 'Хорошо'))), { onClose: () => rest() });
  }

  refresh();
}
