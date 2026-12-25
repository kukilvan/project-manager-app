// Dialog to choose a point of the project: the point search and the funnel «▽» with the type and rack filters and «only without a place on the drawing»; on choice it calls onPick(point, { rename }).
// The list and the filter values follow the data while the dialog is open. Reads points from state.ctx; drawingFor (src/app/drawings.js) tells whether a point is already on a drawing, typegroups.js builds the type options, src/domain/filters.js holds the matching.
import { h, openModal } from '../ui.js';
import { state, subscribe } from '../store.js';
import { comparePoints, listAnswer } from '../../domain/index.js';
import { drawingFor } from '../drawings.js';
import { typeOptions } from '../typegroups.js';
import { rackMatch, typeSetMatch, rackOptions, prune, normalize } from '../../domain/filters.js';
import { multiFilter } from './multifilter.js';
import { funnel } from './funnel.js';
import { searchField, findPoints, listLine } from './searchfield.js';

// onPickMany(points) — several points can be chosen for one mark on the plan (a double icon etc.)
export function choosePoint({ title, typeId = '', exclude = null, renameLabel = '', onPick, onPickMany = null }) {
  let all = []; let typeN = new Map(); let typeOpts = []; let cabOpts = [];
  const load = () => {
    all = [...state.ctx.points.values()].filter((p) => p.id !== exclude);
    typeN = new Map(); all.forEach((p) => typeN.set(p.typeId, (typeN.get(p.typeId) || 0) + 1));
    typeOpts = typeOptions([...typeN.keys()], (t) => typeN.get(t));
    cabOpts = rackOptions(all);
  };
  load();
  let text = ''; const field = searchField({ pause: 0, onSearch: (t) => { text = t; fill(); } }); const foundBox = h('div', {});
  // types and racks: several values; the call may open with one type ticked (a full set counts as off, D1)
  let fType = normalize(new Set(typeId && typeN.has(typeId) ? [typeId] : []), typeOpts, { covering: true }); let fCab = new Set();
  let noPos = true;
  const ren = renameLabel ? h('input', { type: 'checkbox', checked: false }) : null;
  const multi = onPickMany ? h('input', { type: 'checkbox', checked: false }) : null;
  const picked = new Map();
  const goMany = h('button', { style: { display: 'none' }, onclick: async () => { if (!picked.size) return; if ((await onPickMany([...picked.values()].sort(comparePoints))) !== false) c(); } });
  const updGo = () => { goMany.style.display = multi?.checked ? '' : 'none'; goMany.disabled = !picked.size; goMany.textContent = `🔗 Привязать выбранные (${picked.size})${picked.size ? `: ${[...picked.values()].sort(comparePoints).map((p) => p.label).join(', ')}` : ''}`; };
  const listEl = h('div', { class: 'card', style: { padding: 0, maxHeight: '45vh', overflow: 'auto' } });
  const fill = () => {
    fun.refresh();
    const passes = (p) => typeSetMatch(fType, p) && rackMatch(fCab, p) && (!noPos || !drawingFor(p));
    const found = findPoints(text); const hit = found && new Set(found.points.map((p) => p.id));
    listLine(foundBox, found, found && listAnswer(found.points, { inList: (p) => p.id !== exclude, pass: passes }), dropFilters);
    const rows = all.filter((p) => (!hit || hit.has(p.id)) && passes(p)).sort(comparePoints).slice(0, 200);
    listEl.style.display = found && !rows.length ? 'none' : '';
    listEl.replaceChildren(...(rows.length ? rows.map((p) => { const cb = multi?.checked ? h('input', { type: 'checkbox', checked: picked.has(p.id), style: { width: '22px', height: '22px', flex: 'none' } }) : null; return h('div', { class: 'item', onclick: async () => {
      if (cb) { if (picked.has(p.id)) picked.delete(p.id); else picked.set(p.id, p); cb.checked = picked.has(p.id); updGo(); return; }
      if ((await onPick(p, { rename: !!ren?.checked })) !== false) c(); } }, cb,
      h('div', { class: 'name' }, p.label, h('div', { class: 'sub' }, `${p.typeId}${p.cabinet ? ` · шкаф ${p.cabinet}` : ''}${drawingFor(p) ? ' · уже на чертеже' : ''}`))); }) : [h('div', { class: 'empty' }, 'Ничего не найдено')]));
  };
  const mf = (title, allText, prefix, options, get, set) => multiFilter({ title, allText, prefix, options, covering: true, get, set, lazy: true, onChange: fill });
  // the funnel's reset clears the two sets and ticks «only without a place» again, as when the dialog opens; «Сбросить фильтры» of the search line
  // shows every found point, so there the box goes off with the sets. The text of the search stays
  const clearSets = () => { fType = new Set(); fCab = new Set(); };
  const dropFilters = () => { clearSets(); noPos = false; fill(); };
  const fun = funnel({ onReset: () => { clearSets(); fill(); },
    boxes: [{ text: 'Только точки без места на чертеже', start: true, on: () => noPos, set: (v) => { noPos = v; fill(); } }],
    filters: [
      mf('Типы', 'Все типы', 'Типы', () => typeOpts, () => fType, (v) => { fType = v; }),
      mf('Шкафы', 'Все шкафы', 'Шкафы', () => (cabOpts.some((o) => o.value !== '__none') ? cabOpts : []), () => fCab, (v) => { fCab = v; }),
    ] });
  multi?.addEventListener('change', () => { if (ren) { ren.checked = false; ren.disabled = multi.checked; } fill(); updGo(); });
  const unsub = subscribe(() => {
    if (!listEl.isConnected || !state.ctx) return;
    load();
    fType = normalize(prune(fType, typeOpts), typeOpts, { covering: true }); fCab = normalize(prune(fCab, cabOpts), cabOpts, { covering: true });
    // the ticked points of a mark with several: as they are now, without the deleted ones
    [...picked.keys()].forEach((id) => { const p = state.ctx.points.get(id); if (p) picked.set(id, p); else picked.delete(id); });
    const at = listEl.scrollTop; fill(); updGo(); listEl.scrollTop = at;
  });
  const c = openModal(title, h('div', {},
    h('div', { class: 'plan-row' }, field.el, fun.el), foundBox,
    ren ? h('label', { class: 'pickrow' }, ren, h('span', {}, `Переименовать выбранную точку в «${renameLabel}» (как на чертеже)`)) : null,
    multi ? h('label', { class: 'pickrow' }, multi, h('span', {}, '☑ Несколько точек на эту отметку (например, двойной значок)')) : null,
    listEl, onPickMany ? h('div', { class: 'btns' }, goMany) : null), { sticky: true, onClose: () => unsub() });
  fill();
  return c;
}
