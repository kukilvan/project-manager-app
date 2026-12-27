// «Открытые проблемы» (spec 13 § 2): every open problem of the project, newest on top, with a search, the funnel «▽», the photos, ticks for «Кому решать» and «Решено», and «📄 PDF»; live while open.
// The rows, filters and ticks are src/domain/problemlist.js; a row opens the point card over the list (points.js), the solver is chosen in solverwindow.js. Opened from «Проект».
// The filters are the list's own, not those of «Точки» and «План»: kept in memory per project while the app is open.
//
// Contents:
// - problemListModal() — the window
import { h, openModal, confirmDialog, toast } from '../ui.js';
import { state, getRepo, currentProject, subscribe } from '../store.js';
import { lang } from '../../i18n/index.js';
import {
  problemRows, daysSince, ageText, solverChoices, problemCountsOf, photoChoices, shownRows, keepTicks, rowMarks, commonChoice, solveRowsOps, NO_SOLVER,
  markName, markDesc, phoneOf, solverOps, solverText, listAnswer,
} from '../../domain/index.js';
import { problemOptions, rackOptions, prune, normalize } from '../../domain/filters.js';
import { typeOptions } from '../typegroups.js';
import { multiFilter } from './multifilter.js';
import { funnel } from './funnel.js';
import { searchField, findPoints, listLine } from './searchfield.js';
import { solverNode, solverWindow } from './solverwindow.js';
import { roleName } from './roles.js';
import { pointCard } from './points.js';
import { problemPreview } from './problempreview.js';
import { photoTile } from './phototiles.js';
import { openPhotos } from './photoview.js';

const KEYS = ['solver', 'prob', 'cab', 'type', 'photo'];
const noFilters = (pid) => ({ pid, ...Object.fromEntries(KEYS.map((k) => [k, new Set()])) });
let kept = noFilters(null);

const two = (n) => String(n).padStart(2, '0');
const dayText = (ms) => { const d = new Date(ms); return `${two(d.getDate())}.${two(d.getMonth() + 1)}`; };

export function problemListModal() {
  const pid = currentProject()?.id; if (!pid || !state.ctx) return;
  if (kept.pid !== pid) kept = noFilters(pid);
  const own = kept;
  let ticks = new Set(); let searchText = ''; let all = []; let shown = [];
  const L = () => (lang() === 'he' ? 'he' : 'ru');
  const problemText = (id) => markName({ problemId: id }, state.ctx, L());

  // ---- the funnel ----
  const countOf = (list) => { const n = new Map(); list.forEach((x) => n.set(x, (n.get(x) || 0) + 1)); return (k) => n.get(k); };
  const solverOpts = () => solverChoices(all).map(({ value, solver, count }) => ({ value, count, text: value === NO_SOLVER ? 'Не указано' : solverText(solver, L(), roleName) }));
  const options = {
    solver: solverOpts,
    // every row has a problem: the line «С проблемами» of «Точки» would mean nothing here
    prob: () => problemOptions(problemCountsOf(all), problemText).filter((o) => o.kind !== 'any').map((o) => ({ ...o, text: o.label })),
    cab: () => rackOptions(all.map((r) => r.point)),
    type: () => { const types = all.map((r) => r.point.typeId); return typeOptions(types, countOf(types)); },
    photo: () => photoChoices(all),
  };
  const covering = { cab: true, type: true, photo: true };
  // a value no row has any more is dropped, as on «Точки»: after «Кому решать» for all «Не указано» the list shows everything again
  const dropVanished = () => KEYS.forEach((k) => {
    if (!own[k].size) return;
    const o = options[k](); own[k] = normalize(prune(own[k], o), o, { covering: !!covering[k] });
  });
  const filter = (key, title, allText, prefix) => multiFilter({ title, allText, prefix, options: options[key], covering: !!covering[key], lazy: true,
    get: () => own[key], set: (s) => { own[key] = s; }, onChange: () => { fun.refresh(); fill(); } });
  const dropFilters = () => { KEYS.forEach((k) => { own[k] = new Set(); }); fun.refresh(); fill(); };
  const fun = funnel({ onReset: dropFilters, filters: [
    filter('solver', 'Кому решать', 'Кому решать: все', 'Кому решать'),
    filter('prob', 'Проблемы', 'Проблемы: все', 'Проблемы'),
    filter('cab', 'Шкафы', 'Все шкафы', 'Шкафы'),
    filter('type', 'Типы', 'Все типы', 'Типы'),
    ...(getRepo().files ? [filter('photo', 'Фото', 'Фото: все', 'Фото')] : []),   // only where photos can be taken
  ] });

  // ---- the screen ----
  const field = searchField({ pause: 0, placeholder: 'Точка или проблема', onSearch: (text) => { searchText = text; fill(); } });
  const searchRow = h('div', { class: 'plan-row' }, field.el, fun.el);
  const foundBox = h('div', {});
  const countText = h('div', { class: 'mut grow' });
  const allBtn = h('button', { type: 'button', class: 'sec', onclick: () => {
    const every = shown.length > 0 && shown.every((r) => ticks.has(r.key));
    ticks = new Set(every ? [] : shown.map((r) => r.key)); fill();
  } }, '☑ Все показанные');
  const list = h('div', { class: 'card', style: { padding: 0 } });
  const bar = h('div', { class: 'pl-bar' });
  const body = h('div', { class: 'pl-body' }, searchRow, foundBox, h('div', { class: 'pl-count' }, countText, allBtn), list, bar);

  const chosen = () => shown.filter((r) => ticks.has(r.key));
  const assign = () => solverWindow({ current: commonChoice(chosen(), state.ctx), onChoose: (choice) => {
    const rows = chosen(); const marks = rowMarks(rows, state.ctx);
    ticks = new Set();
    if (marks.length) getRepo().save(pid, solverOps(marks, choice, state.ctx));
    toast(`Записано. Проблем: ${rows.length}`); fill();
  } });
  const solve = async () => {
    const n = chosen().length; if (!n) return;
    if (n > 1 && !(await confirmDialog(`Отметить решёнными: ${n}?`, { yes: '✔ Решено' }))) return;
    if (currentProject()?.id !== pid) return;
    const repo = getRepo(); const ops = solveRowsOps(chosen(), repo.by, Date.now(), state.ctx);
    ticks = new Set();
    if (ops.length) repo.save(pid, ops);
    toast(`Решено. Отметок: ${ops.length}`); fill();
  };
  const pdf = (text, rows) => h('button', { type: 'button', class: ticks.size ? 'sec' : '', onclick: () => problemPreview(rows().map((r) => r.key)) }, text);
  function paintBar() {
    const n = ticks.size; bar.style.display = shown.length ? '' : 'none';
    // the bar is emptied too: replaceChildren writes null as a word (coding standards 9)
    bar.replaceChildren(...(n ? [h('div', { class: 'mut' }, `Выбрано: ${n}`),
      h('div', { class: 'btns', style: { marginTop: '6px' } }, h('button', { type: 'button', class: 'sec', onclick: assign }, '👤 Кому решать'),
        h('button', { type: 'button', class: 'sec', onclick: solve }, '✔ Решено'), pdf(`📄 PDF (${n})`, chosen))]
      : shown.length ? [h('div', { class: 'btns', style: { marginTop: 0 } }, pdf(`📄 PDF: все показанные (${shown.length})`, () => shown))] : []));
  }

  // the photos of a row as they are at the moment, for the full screen
  const photosOf = (key) => problemRows(state.ctx).find((r) => r.key === key)?.photos || [];
  function rowEl(r) {
    const cb = h('input', { type: 'checkbox', checked: ticks.has(r.key), onchange: () => { if (cb.checked) ticks.add(r.key); else ticks.delete(r.key); paintBar(); } });
    const desc = markDesc(r.mark, state.ctx, L());
    const { call, wa } = phoneOf(r.solver?.phone);
    const stop = (e) => e.stopPropagation();   // the tick and the links do their own work, the rest of the row opens the card
    const days = r.added ? `${dayText(r.added)} · ${ageText(daysSince(r.added, Date.now()), lang())}` : '';
    return h('div', { class: 'item pl-row', onclick: () => pointCard(r.point) },
      h('label', { class: 'pl-tick', onclick: stop }, cb),
      h('div', { class: 'name' },
        h('div', {}, h('bdi', { dir: 'ltr', 'data-notr': '' }, r.point.label), h('span', { class: 'sub' }, ' · '), h('span', { class: 'sub' }, r.point.typeId)),
        h('div', { class: 'pl-prob' }, h('span', {}, markName(r.mark, state.ctx, L())),
          desc ? [': ', h('bdi', { dir: 'auto', 'data-notr': r.mark.text ? '' : undefined }, desc)] : null),
        h('div', { class: 'sub' }, h('span', {}, 'Кому: '), solverNode(r.solver)),
        days ? h('div', { class: 'sub' }, days) : null),
      r.photos.length ? h('span', { onclick: stop }, photoTile(r.photos[0], (p) => openPhotos(() => photosOf(r.key), p.id), { count: r.photos.length })) : null,
      call ? h('a', { class: 'contact-act', href: `tel:${call}`, 'aria-label': 'Позвонить', onclick: stop }, '📞') : null,
      wa ? h('a', { class: 'contact-act', href: `https://wa.me/${wa}`, target: '_blank', rel: 'noopener', 'aria-label': 'WhatsApp', onclick: stop }, '💬') : null);
  }

  function fill() {
    all = problemRows(state.ctx);
    dropVanished();
    const found = findPoints(searchText);
    shown = shownRows(all, own, found && new Set(found.points.map((p) => p.id)));
    ticks = keepTicks(ticks, shown);
    const open = new Set(all.map((r) => r.point.id)); const seen = new Set(shown.map((r) => r.point.id));
    listLine(foundBox, found, found && listAnswer(found.points, { inList: (p) => open.has(p.id), pass: (p) => seen.has(p.id) }), dropFilters);
    searchRow.style.display = allBtn.style.display = countText.style.display = all.length ? '' : 'none';
    countText.textContent = shown.length < all.length ? `Открытых проблем: ${shown.length} из ${all.length} · новые сверху` : `Открытых проблем: ${all.length} · новые сверху`;
    list.style.display = found && !shown.length && all.length ? 'none' : '';   // nothing to list: the line of the search says why
    list.replaceChildren(...(shown.length ? shown.map(rowEl) : [h('div', { class: 'empty' }, all.length ? 'Ничего не найдено' : 'Открытых проблем нет')]));
    fun.refresh();
    paintBar();
  }

  let close = () => {};
  const off = subscribe(() => {
    if (!body.isConnected) return;
    if (currentProject()?.id !== pid) { close(); return; }
    if (state.ctx) fill();
  });
  close = openModal('Открытые проблемы', body, { wide: true, onClose: off });
  body.closest('.sheet').classList.add('tall');   // the window keeps its height while the search and the filters change the list
  body.parentElement.classList.add('pl-fill');
  fill();
}
