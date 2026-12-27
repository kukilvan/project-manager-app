// Problems on points (ADR 0017, 0031): the «Проблемы» reference screen and its form, the window «⚠ Проблема» (marking and editing), «✔ Решено» for selected points, the block of the point card.
// The list lives in the shared pool `pool_problems` (written with repo.savePool; only the pool administrator deletes), marks in the project subcollection
// `problemMarks` (written with repo.save), photos of a problem in `photos` (phototiles.js; ADR 0030). Fit, labels and write operations come from src/domain/problems.js, «Кому решать» from src/domain/solver.js and solverwindow.js; the selection bars of «Точки», the plan and the rack screen use problemButtons().
//
// Contents:
// - problemsRefView() — the reference screen: rows with «N открыто», «➕ Добавить проблему»; problemForm(existing, { types, onSaved }) — add and edit one problem of the list
// - descForm(problem, onSaved) — one more ready description of a problem, from the window «⚠ Проблема»
// - markForm(ids, done) — «⚠ Проблема» for one or several points; editForm(mark) — the same window for one open problem; solveForm(ids, done) — «✔ Решено» for several points
// - problemButtons(ids, done) — the three buttons of a selection bar
// - problemsBlock(point) — the block of the point card: open problems in red, a tap edits one, «✔ Решено»; solved ones in grey; «⚠ Проблема»
import { h, openModal, formModal, confirmDialog, toast } from '../ui.js';
import { state, getRepo, currentProject } from '../store.js';
import { newId } from '../repo.js';
import { isPoolAdmin } from '../pool.js';
import { lang } from '../../i18n/index.js';
import {
  liveProblems, problemsForPoints, openProblemsOf, marksOf, markOps, editOps, solveOps, solveMarkOps, openCopies, problemKey, withDesc, problemName, descText, markName, markDesc,
  problemCounts, hasCyrillic, isOpenMark, isSystemType, nameEnPatch,
  photosOfMark, photoOps,
  choiceOf, phoneOf, solverFields, solverOf, solverOfChoice, solverOps, problemRows,
} from '../../domain/index.js';
import { solverNode, solverWindow } from './solverwindow.js';
import { photoRow, photoDrafts, NOT_KEPT } from './phototiles.js';
import { keepPhotos } from '../photo.js';
import { problemPreview } from './problempreview.js';

// Names and descriptions in the UI language (Hebrew UI — Hebrew, otherwise Russian)
const L = () => (lang() === 'he' ? 'he' : 'ru');
const ctx = () => state.ctx;
const pointsOf = (ids) => ids.map((id) => ctx().points.get(id)).filter(Boolean);
const two = (n) => String(n).padStart(2, '0');
const when = (ms, withTime) => { if (!ms) return ''; const d = new Date(ms); return `${two(d.getDate())}.${two(d.getMonth() + 1)}${withTime ? ` ${two(d.getHours())}:${two(d.getMinutes())}` : ''}`; };

// ---- the reference screen ----
export function problemsRefView() {
  const c = ctx(); const counts = problemCounts([...c.points.values()], c).byProblem;
  const typesText = (pr) => ((pr.types || []).length ? pr.types.join(', ') : 'все типы');
  const rows = liveProblems(c).map((pr) => h('div', { class: 'item', onclick: () => problemForm(pr) },
    h('div', { class: 'name' }, `${problemName(pr, L())} · ${typesText(pr)}`, h('div', { class: 'sub' }, pr.nameHe || '—')),
    counts.get(pr.id) ? h('span', { class: 'pill st-bad' }, `${counts.get(pr.id)} открыто`) : null));
  return h('div', {},
    h('div', { class: 'mut', style: { marginBottom: '6px' } }, '🔗 Общий список для всех проектов этой базы. Удаляет только администратор.'),
    h('div', { class: 'mut', style: { marginBottom: '10px' } }, 'Конкретная неполадка на точке, например «не просверлены двери». Отмечается кнопкой «⚠ Проблема» у выбранных точек.'),
    h('div', { class: 'btns', style: { marginTop: 0 } }, h('button', { onclick: () => problemForm(null) }, '➕ Добавить проблему')),
    h('div', { class: 'card', style: { padding: 0, marginTop: '12px' } }, rows.length ? rows : h('div', { class: 'empty' }, 'Список пуст.')));
}

// Type ticks: the type ids of the current project, the group names of its types and what the problem already lists (even if this project lacks it)
function typeTicks(current) {
  const types = [...ctx().types.values()].filter((t) => !isSystemType(t));
  const ids = new Set(types.map((t) => t.id));
  const groups = new Set(types.map((t) => String(t.group || '').trim()).filter(Boolean));
  const on = new Set(current || []);   // the ticked ones on top: the list is long and scrolls
  const all = [...new Set([...ids, ...groups, ...on])].sort((a, b) => on.has(b) - on.has(a) || a.localeCompare(b, 'ru'));
  const boxes = new Map();
  const el = h('div', { class: 'picklist', style: { maxHeight: '220px' } }, all.length ? all.map((v) => {
    const cb = h('input', { type: 'checkbox', checked: on.has(v) }); boxes.set(v, cb);
    return h('label', { class: 'pickrow' }, cb, h('span', {}, v, groups.has(v) && !ids.has(v) ? h('small', { class: 'mut' }, ' · группа типов') : null));
  }) : h('div', { class: 'empty' }, 'Список пуст.'));
  return { el, get: () => all.filter((v) => boxes.get(v).checked) };
}

// Ready descriptions: one row per live description (both texts editable, ✕ marks it deleted — marks that use it keep its text) and «➕ Добавить описание»
function descRows(current) {
  const rows = (current || []).map((d) => ({ ...d }));
  const box = h('div', {});
  const draw = () => {
    box.replaceChildren(...rows.filter((r) => !r.deleted).map((r) => {
      const ru = h('input', { type: 'text', value: r.ru || '', placeholder: 'Описание (русский)', oninput: (e) => { r.ru = e.target.value; } });
      const he = h('input', { type: 'text', dir: 'rtl', value: r.he || '', placeholder: 'Описание (иврит)', oninput: (e) => { r.he = e.target.value; } });
      return h('div', { class: 'qtyrow', style: { alignItems: 'center' } }, h('div', { style: { flex: 1, minWidth: 0, display: 'grid', gap: '4px' } }, ru, he),
        h('button', { type: 'button', class: 'sec x', onclick: () => { if (r.id) r.deleted = true; else rows.splice(rows.indexOf(r), 1); draw(); } }, '✕'));
    }), h('div', { class: 'btns', style: { marginTop: '4px' } }, h('button', { type: 'button', class: 'sec', onclick: () => { rows.push({ ru: '', he: '' }); draw(); } }, '➕ Добавить описание')));
  };
  draw();
  // → the list to save, or null when a row has only one of the two texts; a row emptied completely is dropped (an old one is marked deleted)
  const get = () => {
    const out = [];
    for (const r of rows) {
      const ru = String(r.ru || '').trim(); const he = String(r.he || '').trim();
      if (r.deleted) { if (r.id) out.push({ id: r.id, ru: r.ru || '', he: r.he || '', deleted: true }); continue; }
      if (!ru && !he) { if (r.id) out.push({ id: r.id, ru: r.ru || '', he: r.he || '', deleted: true }); continue; }
      if (!ru || !he) return null;
      out.push({ id: r.id || `d_${newId(6)}`, ru, he });
    }
    return out;
  };
  return { el: box, get };
}

// types — ticked in a new problem from the start; onSaved(problem) — after saving (the window «⚠ Проблема» chooses it)
export function problemForm(existing, { types = [], onSaved } = {}) {
  const repo = getRepo();
  let ticks; let descs;
  formModal({
    title: existing ? problemName(existing, L()) : 'Новая проблема',
    values: existing || {},
    fields: [
      { key: 'name', label: 'Название' },
      { key: 'nameHe', label: 'Название на иврите' },
      { key: 'nameEn', label: 'Название (English)', hint: 'Необязательно. Если указано, в английском интерфейсе показывается оно.' },
      { key: 'types', label: 'Для типов точек (пусто — для всех)', type: 'custom', build: () => { ticks = typeTicks(existing ? existing.types : types); return ticks; } },
      { key: 'descs', label: 'Готовые описания', type: 'custom', build: () => { descs = descRows(existing?.descs); return descs; } },
    ],
    extra: existing && isPoolAdmin() ? [{ label: 'Удалить', kind: 'danger', onClick: async () => {
      if (!(await confirmDialog(`Удалить проблему «${problemName(existing, L())}» из общего списка? Её нельзя будет выбрать для новых отметок. Отметки на точках останутся.`, { yes: 'Удалить', danger: true }))) return false;
      repo.savePool([{ coll: 'problems', id: existing.id, data: { deleted: true } }]); toast('Удалено из общего списка'); return true;
    } }] : [],
    onSubmit: (v) => {
      const name = String(v.name || '').trim(); const nameHe = String(v.nameHe || '').trim();
      if (!name || !nameHe) { toast('Впишите название на русском и на иврите'); return false; }
      const list = descs.get();
      if (!list) { toast('У описания нужны оба текста: русский и иврит'); return false; }
      const id = existing?.id || `pr_${newId(8)}`;
      const data = { name, nameHe, ...nameEnPatch(v.nameEn, existing), types: ticks.get(), descs: list, deleted: false };
      repo.savePool([{ coll: 'problems', id, data }]);
      toast('Сохранено в общем списке');
      onSaved?.({ ...data, id });
    },
  });
}

// A ready description added to a problem of the list for good; onSaved(problem, id) — the problem as it is now and the description to choose
function descForm(problem, onSaved) {
  formModal({
    title: `Новое описание — ${problemName(problem, L())}`,
    fields: [
      { key: 'ru', label: 'Описание (русский)' },
      { key: 'he', label: 'Описание (иврит)', dir: 'rtl', hint: 'Останется в списке у этой проблемы во всех проектах. Разовый случай пишите в «Своё описание».' },
    ],
    onSubmit: (v, { fail }) => {
      const ru = String(v.ru || '').trim(); const he = String(v.he || '').trim();
      if (!ru || !he) return fail('У описания нужны оба текста: русский и иврит');
      if (hasCyrillic(he)) return fail('Описание на иврите пишется без русских букв');
      const { descs, id } = withDesc(problem, { id: `d_${newId(6)}`, ru, he });
      if (descs) { getRepo().savePool([{ coll: 'problems', id: problem.id, data: { descs } }]); toast('Сохранено в общем списке'); }
      onSaved(descs ? { ...problem, descs } : problem, id);
      return true;
    },
  });
}

// ---- marking ----
const field = (label, input, hint, required) => h('label', { class: 'field' }, h('span', {}, label, required ? ' *' : ''), input, hint ? h('small', {}, hint) : null);

const OWN = '__own'; const NEW = '__new';

/** «⚠ Проблема» for one or several points */
export function markForm(ids, done) {
  const pts = pointsOf(ids); if (!pts.length) return;
  problemWindow({ pts, done });
}
/** One open problem of a point in the same window, filled with what it has */
export function editForm(mark) {
  const pt = ctx().points.get(mark.pointId); if (!pt) return;
  problemWindow({ pts: [pt], mark });
}

// mark — the problem being changed; without it a problem is marked on all of `pts`
function problemWindow({ pts, mark = null, done }) {
  let last = ''; let lastDesc = '';   // what the drop-downs show when a form opened from them is closed without saving
  const added = new Map();   // problems made or given a description from this window: the context may not hold that yet
  const problemOf = (id) => added.get(id) || ctx().problems?.get(id);
  const { list, partial } = problemsForPoints(pts, ctx());
  const option = (value, text) => h('option', { value }, text);
  const newOption = option(NEW, '➕ Новая проблема');
  // the problem of the mark is offered even when it is deleted from the list or no longer for this type
  const foreign = mark && !list.some((pr) => pr.id === mark.problemId);
  const prSel = h('select', {}, option('', '—'), foreign ? option(mark.problemId, markName(mark, ctx(), L())) : null,
    ...list.map((pr) => option(pr.id, problemName(pr, L()))), newOption);
  const descSel = h('select', {});
  const own = h('input', { type: 'text', dir: 'rtl', autocomplete: 'off', value: mark?.text || '', oninput: () => fillSolver() });
  const ownRow = field('Своё описание', own, 'Только иврит — так попадёт в таблицу для руководства.');
  const fillDescs = () => {
    const pr = problemOf(prSel.value);
    const descs = (pr?.descs || []).filter((d) => !d.deleted).map((d) => option(d.id, descText(d, L())));
    if (mark?.descId && prSel.value === mark.problemId && !descs.some((o) => o.value === mark.descId)) descs.push(option(mark.descId, markDesc(mark, ctx(), L()) || '—'));
    descSel.replaceChildren(...[option('', '— без описания —'), ...descs, option(OWN, '✍️ Своё описание'), pr && !pr.deleted ? option(NEW, '➕ Новое описание') : null].filter(Boolean));
    // the problem being changed keeps its description, also after a look at another problem
    descSel.value = !mark || prSel.value !== mark.problemId ? '' : mark.text ? OWN : mark.descId || '';
    lastDesc = descSel.value; showOwn();
  };
  const showOwn = () => { ownRow.style.display = descSel.value === OWN ? '' : 'none'; };
  const chosen = () => ({ problemId: prSel.value, descId: descSel.value === OWN ? null : descSel.value || null, text: descSel.value === OWN ? own.value.trim() : null });
  // «Кому решать»: written only when it was touched; until then the field shows the solver of the problem being changed,
  // or of the one point's open problem that this choice would update
  let picked;
  const shownMark = () => mark || (pts.length === 1 && prSel.value ? openProblemsOf(pts[0], ctx()).find((m) => problemKey(m) === problemKey(chosen())) || null : null);
  const solverBtn = h('button', { type: 'button', class: 'sec solver-pick', onclick: () => {
    const at = shownMark();
    solverWindow({ current: picked !== undefined ? picked : at ? choiceOf(at) : pts.length === 1 ? null : undefined, onChoose: (choice) => { picked = choice; fillSolver(); } });
  } });
  const fillSolver = () => solverBtn.replaceChildren(solverNode(picked !== undefined ? solverOfChoice(picked, ctx()) : solverOf(shownMark(), ctx())));
  const choose = (id) => { prSel.value = id; last = id; fillDescs(); fillSolver(); };
  prSel.onchange = () => {
    if (prSel.value !== NEW) { choose(prSel.value); return; }
    prSel.value = last;
    // the types of the points are ticked, or the new problem would not be offered for them the next time
    problemForm(null, { types: [...new Set(pts.map((p) => p.typeId).filter(Boolean))], onSaved: (problem) => {
      added.set(problem.id, problem); newOption.before(option(problem.id, problemName(problem, L()))); choose(problem.id);
    } });
  };
  descSel.onchange = () => {
    if (descSel.value === NEW) {
      descSel.value = lastDesc;
      descForm(problemOf(prSel.value), (problem, id) => { added.set(problem.id, problem); fillDescs(); descSel.value = lastDesc = id; showOwn(); fillSolver(); });
      return;
    }
    lastDesc = descSel.value; showOwn(); if (descSel.value === OWN) own.focus(); fillSolver();
  };
  choose(mark ? mark.problemId : list.length === 1 ? list[0].id : '');

  // photos taken in this window: written with «Сохранить»; a problem that is already there gets them in the point card
  const drafts = !mark && getRepo().files ? photoDrafts() : null; let saving = false;
  const save = async () => {
    if (saving) return;
    let choice = chosen();
    if (!choice.problemId) { toast('Выберите проблему'); return; }
    if (descSel.value === OWN) {
      if (!choice.text) { toast('Впишите своё описание'); return; }
      if (hasCyrillic(choice.text)) { toast('Своё описание пишется на иврите (без русских букв)'); return; }
    }
    const repo = getRepo(); const pid = currentProject().id;
    if (picked !== undefined) choice = { ...choice, solver: solverFields(picked, ctx()) };
    if (mark) {
      const { ops, refuse } = editOps(mark, choice, ctx());
      if (refuse === 'taken') { toast('Такая проблема на этой точке уже есть'); return; }
      if (refuse) toast('Эта проблема уже решена или удалена');
      else if (ops.length) { repo.save(pid, ops); toast('Проблема изменена'); }
    } else {
      const taken = drafts?.count(); let kept = []; let lost = 0;
      if (taken) { saving = true; saveBtn.disabled = true; ({ kept, lost } = await keepPhotos(pid, await drafts.ready())); }
      // the photos name their marks, so the marks get their ids here
      const marks = markOps(pts.map((p) => p.id), choice, repo.by, Date.now(), ctx()).map((op) => ({ ...op, id: op.id || newId() }));
      repo.save(pid, [...marks, ...photoOps(kept, marks.map((op, i) => ({ pointId: pts[i].id, markId: op.id })))]);
      if (lost) toast(NOT_KEPT, 5000); else toast(`Проблема отмечена. Точек: ${pts.length}`);
    }
    close(); done?.();
  };
  const title = mark ? `✏️ Проблема — ${pts[0].label}` : pts.length === 1 ? `⚠ Проблема — ${pts[0].label}` : `⚠ Проблема — выбрано точек: ${pts.length}`;
  const saveBtn = h('button', { class: 'grow', onclick: save }, 'Сохранить');
  const mayClose = () => !drafts?.count() || confirmDialog('Закрыть без сохранения? Снятые фото пропадут.', { yes: 'Закрыть', danger: true });
  const close = openModal(title, h('div', {},
    field('Проблема', prSel, partial ? 'Показаны проблемы, подходящие всем выбранным точкам.' : '', true),
    field('Описание', descSel), ownRow,
    h('div', { class: 'field' }, h('span', {}, 'Кому решать'), solverBtn),
    drafts ? h('div', { class: 'field' }, h('span', {}, 'Фото'), drafts.el, pts.length > 1 ? h('small', {}, `Фото будет у каждой из ${pts.length} точек.`) : null) : null,
    h('div', { class: 'row' }, saveBtn)), { mayClose, onClose: () => drafts?.free() });
}

export function solveForm(ids, done) {
  const c = ctx(); const pts = pointsOf(ids);
  const counts = problemCounts(pts, c);
  if (!counts.points) { toast('У выбранных точек нет открытых проблем'); return; }
  const ALL = '__all';
  const opts = [...counts.byProblem.entries()].map(([id, n]) => ({ id, n, name: markName({ problemId: id }, c, L()) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  const sel = h('select', {}, h('option', { value: ALL }, `Все открытые (${counts.points})`), ...opts.map((o) => h('option', { value: o.id }, `${o.name} (${o.n})`)));
  const close = openModal(`✔ Решено — выбрано точек: ${pts.length}`, h('div', {},
    field('Какая проблема решена', sel),
    h('div', { class: 'row' }, h('button', { class: 'grow', onclick: () => {
      const repo = getRepo();
      const ops = solveOps(pts.map((p) => p.id), sel.value === ALL ? null : sel.value, repo.by, Date.now(), c);
      if (ops.length) repo.save(currentProject().id, ops);
      toast(`Решено. Отметок: ${ops.length}`); close(); done?.();
    } }, '✔ Решено'))));
}

// The three buttons of a selection bar: «⚠ Проблема» (any selection), «✔ Решено» and «📄 PDF» (a selection with an open problem); the PDF takes every open problem of the points
export function problemButtons(ids, done) {
  const pdf = () => { const chosen = new Set(ids); problemPreview(problemRows(ctx()).filter((r) => chosen.has(r.point.id)).map((r) => r.key)); };
  const anyOpen = pointsOf(ids).some((p) => openProblemsOf(p, ctx()).length);
  return [
    h('button', { class: 'sec third', disabled: !ids.length, onclick: () => markForm(ids, done) }, '⚠ Проблема'),
    h('button', { class: 'sec third', disabled: !anyOpen, onclick: () => solveForm(ids, done) }, '✔ Решено'),
    h('button', { class: 'sec third', disabled: !anyOpen, onclick: pdf }, '📄 PDF'),
  ];
}

// ---- the point card block ----
// what can be tapped to change it
const EDIT = () => h('span', { class: 'prob-edit', 'aria-hidden': 'true' }, '✎');
// «Кому: …» under an open problem with «📞» and «💬»; a tap on the line opens «Кому решать»
function solverRow(mark) {
  const solver = solverOf(mark, ctx());
  const choose = () => solverWindow({ current: choiceOf(mark), onChoose: (choice) => {
    const marks = openCopies(mark, ctx());   // two members may have marked the problem offline: both marks get the same solver
    if (marks.length) getRepo().save(currentProject().id, solverOps(marks, choice, ctx()));
  } });
  if (!solver) return h('div', { class: 'prob-who' }, h('button', { type: 'button', class: 'sec', onclick: choose }, '👤 Кому решать'));
  const { call, wa } = phoneOf(solver.phone);
  return h('div', { class: 'prob-who' },
    h('div', { class: 'who-text', onclick: choose }, h('span', {}, 'Кому: '), solverNode(solver), EDIT()),
    call ? h('a', { class: 'contact-act', href: `tel:${call}`, 'aria-label': 'Позвонить' }, '📞') : null,
    wa ? h('a', { class: 'contact-act', href: `https://wa.me/${wa}`, target: '_blank', rel: 'noopener', 'aria-label': 'WhatsApp' }, '💬') : null);
}

export function problemsBlock(point) {
  const c = ctx(); const open = openProblemsOf(point, c);
  const solved = marksOf(point, c).filter((m) => !isOpenMark(m));
  const row = (m, isOpen) => {
    const desc = markDesc(m, c, L());
    return h('div', { class: `prob${isOpen ? '' : ' solved'}` },
      h('div', isOpen ? { class: 'prob-text tap', role: 'button', onclick: () => editForm(m) } : { class: 'prob-text' }, h('b', {}, markName(m, c, L())), isOpen ? EDIT() : null, desc ? h('div', { dir: 'auto' }, desc) : null,
        h('div', { class: 'prob-sub' }, isOpen ? `отмечено: ${m.markedByName || '—'}, ${when(m.markedAt, true)}`
          : `отмечено: ${m.markedByName || '—'}, ${when(m.markedAt)} · решено: ${m.solvedByName || '—'}, ${when(m.solvedAt)}`)),
      isOpen ? h('button', { class: 'sec', onclick: () => {
        const repo = getRepo(); const ops = solveMarkOps(m, repo.by, Date.now(), ctx());
        if (ops.length) repo.save(currentProject().id, ops);
        toast(`Решено. Отметок: ${ops.length}`);
      } }, '✔ Решено') : null,
      isOpen ? solverRow(m) : null,
      // an open problem takes photos any day, a solved one only shows its own
      photoRow(() => photosOfMark(ctx().marksByPoint.get(point.id)?.find((x) => x.id === m.id) || m, ctx()), isOpen ? { pointId: point.id, markId: m.id } : null));
  };
  return h('div', {},
    h('div', { class: 'group', style: { padding: '12px 0 6px' } }, 'Проблемы'),
    ...open.map((m) => row(m, true)), ...solved.map((m) => row(m, false)),
    h('div', { class: 'btns', style: { marginTop: '6px' } }, h('button', { class: 'sec', onclick: () => markForm([point.id]) }, '⚠ Проблема')));
}
