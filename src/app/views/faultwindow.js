// The fault window «Ошибка»: what is wrong with one cat7 cable — the side, the standard, the wires cut, swapped or shorted on a drawn RJ45 connector, a note (spec 10 § 4).
// «✔ Решено» and «🗑 Удалить ошибку» close or remove a fault that is recorded.
// A fault of a cable the point no longer has shows no connector, only those two buttons (§ 5).
// The marks and the wire colours are src/domain/cablefaults.js, what is written — src/domain/checkrecord.js. The checks window passes its own `save`, `solve`, `remove`,
// because a record there leads to the next cable and may be undone; without them (the list of faults, the point card) the window writes by itself and records no check when it saves (D7).
import { lang as uiLang } from '../../i18n/index.js';
import { h, openModal, confirmDialog, toast } from '../ui.js';
import { state, currentProject, getRepo, infoOf } from '../store.js';
import { drawingFor } from '../drawings.js';
import { cableShortName, faultCableName, isOpenFault, wiringStdOf, WIRES, SHIELD, WIRE_COLOURS, wireName, contactOf, toggleCut, swapWires, toggleShort, marksLine } from '../../domain/index.js';
import { faultOps, solveOps, removeFaultOps } from '../../domain/checkrecord.js';
import { todayBlocked, tapEnv, bumpLastWork } from './doh.js';

const FIRST_TAP = 400;      // ms: the second tap of a double tap on the button that opened the window must not mark a wire or press «✔ Решено»

// ---------- the connector ----------
// Drawn as the real plug, wire 1 on the left, in Hebrew too. A wire keeps its column below; a swapped one crosses to its contact on top
const PAINT = { orange: '#f58220', green: '#3fae49', blue: '#3949a3', brown: '#7b5123', gray: '#8a8f98' };
const RED = '#e02020';
const X = (wire) => wire * 37 - 5;
function connectorSvg({ cut, pin, shorts }, std, chosen) {
  const line = (d, color, width, more = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"${more}/>`;
  const contacts = WIRES.map((w) => `<text x="${X(w)}" y="19" text-anchor="middle" font-size="15" font-weight="600" fill="#222">${wireName(w)}</text><rect x="${X(w) - 10}" y="28" width="20" height="26" fill="${w === SHIELD ? '#c9ccd1' : '#ffc222'}"/>`);
  const moved = (w) => contactOf(pin, w) !== w;
  const wires = [...WIRES].sort((a, b) => moved(a) - moved(b)).map((w) => {   // the swapped ones lie on top
    const x = X(w); const from = `M${X(contactOf(pin, w))} 54V62L${x} 118V`;
    const name = WIRE_COLOURS[std][w]; const striped = name.startsWith('white-'); const color = PAINT[name.replace('white-', '')];
    const wire = (d) => (striped ? line(d, '#777', 20) + line(d, '#fff', 18) + line(d, color, 18, ' stroke-dasharray="13 15"') : line(d, color, 20));
    const cutEnd = (y) => line(`M${x - 13} ${y}l8 -9 8 9 8 -9 4 5`, RED, 3);
    return (chosen === w ? line(`${from}290`, '#1d6fe0', 29) : '')
      + (cut.includes(w) ? wire(`${from}236`) + wire(`M${x} 262V290`) + cutEnd(240) + cutEnd(262) : wire(`${from}290`));
  });
  // one line per short, each at its own height: a wire it passes has no dot
  const bars = shorts.map(({ w }, k) => {
    const y = 138 + k * 24; const d = `M${X(w[0])} ${y}H${X(w[w.length - 1])}`;
    return line(d, '#fff', 10) + line(d, RED, 5) + w.map((n) => `<circle cx="${X(n)}" cy="${y}" r="9" fill="${RED}" stroke="#fff" stroke-width="2"/>`).join('');
  });
  const taps = WIRES.map((w) => `<rect data-wire="${w}" x="${X(w) - 18.5}" y="0" width="37" height="300" fill="transparent"/>`);
  return `<svg viewBox="0 0 360 300" aria-hidden="true"><rect x="8" y="26" width="344" height="268" rx="6" fill="#fff" stroke="#555"/>${[...contacts, ...wires, ...bars, ...taps].join('')}</svg>`;
}
const icon = (paths) => { const el = h('span', { class: 'fw-icon' }); el.innerHTML = `<svg viewBox="0 0 34 22" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true">${paths}</svg>`; return el; };
const KINDS = [
  ['cut', 'Порезан', '<path d="M1 11h10M23 11h10M11 11l3-5M23 11l-3 5"/>'],
  ['swap', 'Перепутан', '<path d="M1 5h7l18 12h7M1 17h7L26 5h7"/>'],
  ['short', 'Кецер', '<path d="M9 1v20M25 1v20M9 11h16"/><circle cx="9" cy="11" r="3" fill="currentColor"/><circle cx="25" cy="11" r="3" fill="currentColor"/>'],
];

/**
 * Opens the window for cable i of a point. In the checks window: save(i, marks), solve(i), remove(i, fault) write the record there, onClose() is called when the window is gone.
 * fromCard: opened from the point card, which therefore is not offered again.
 */
export function faultWindow({ point: { id }, i = 0, save, solve, remove, onClose, fromCard = false } = {}) {
  const pid = currentProject()?.id; const start = state.ctx?.points.get(id); if (!pid || !start) return;
  const inRound = !!save;
  const n = infoOf(start).cables7.states.length;
  const pointNow = () => state.ctx?.points.get(id);
  const faultOn = (k) => (state.ctx?.faultsByPoint.get(id) || []).find((f) => f.i === k && isOpenFault(f)) || null;   // the newest open one goes first
  const gone = i >= n;   // the point no longer has this cable: its fault can only be closed or removed
  const goneName = gone && faultOn(i) ? faultCableName(start, faultOn(i)) : '';
  const nameOf = (k) => (k >= n ? goneName : cableShortName(pointNow() || start, k, n));

  let fault = null; let form = null; let asOpened = ''; let kind = 'cut'; let chosen = null;
  const signature = () => JSON.stringify([form.side, form.std, form.cut, form.pin, form.shorts.map((s) => s.w.join()).sort(), form.note.trim()]);
  const changed = () => signature() !== asOpened;
  function load(k) {
    i = k; fault = faultOn(k); chosen = null;
    form = { side: fault?.side ?? null, std: fault?.std ?? wiringStdOf(currentProject()), cut: fault?.cut || [], pin: fault?.pin || null, shorts: fault?.shorts || [], note: fault?.note || '' };
    asOpened = signature(); note.value = form.note; problem.textContent = '';
  }

  // ---------- the screen ----------
  const cableSel = n > 1 ? h('select', { 'aria-label': 'Кабель', onchange: () => changeCable(Number(cableSel.value)) }, Array.from({ length: n }, (_, k) => h('option', { value: k }, `Кабель ${nameOf(k)}`))) : null;
  // a row of buttons, one of them pressed
  const choice = (options, now, pick, cls = '') => {
    const els = options.map(([v, ...content]) => [v, h('button', { type: 'button', class: 'sec', onclick: () => { pick(v); paint(); } }, content)]);
    return { el: h('div', { class: `fw-row ${cls}` }, els.map(([, el]) => el)), paint: () => els.forEach(([v, el]) => { el.classList.toggle('on', v === now()); el.setAttribute('aria-pressed', String(v === now())); }) };
  };
  const sideRow = choice([['rack', 'В шкафу'], ['field', 'На шетахе']], () => form.side, (v) => { form.side = v; problem.textContent = ''; });
  const stdRow = choice([['A', 'A'], ['B', 'B']], () => form.std, (v) => { form.std = v; });
  const kindRow = choice(KINDS.map(([v, text, paths]) => [v, icon(paths), h('span', {}, text)]), () => kind, (v) => { kind = v; chosen = null; }, 'fw-kinds');
  const plug = h('div', { class: 'fw-plug', dir: 'ltr', role: 'img', 'aria-label': 'Разъём RJ45', onclick: (e) => { const w = Number(e.target.dataset?.wire); if (w) tapWire(w); } });
  const words = h('div', { class: 'fw-words', 'aria-live': 'polite' });
  const note = h('input', { type: 'text', 'aria-label': 'Примечание', placeholder: 'например: обрыв на 27 м', autocomplete: 'off', oninput: () => { form.note = note.value; } });
  const problem = h('div', { class: 'err', 'aria-live': 'polite' });
  const known = h('div', {});     // the buttons of a fault that is already recorded
  const body = h('div', { class: 'fw' }, cableSel, sideRow.el, stdRow.el, plug, kindRow.el, words, h('label', { class: 'field' }, h('span', {}, 'Примечание'), note), problem,
    h('div', { class: 'fw-row' }, h('button', { type: 'button', onclick: () => submit() }, inRound ? 'Далее' : 'Сохранить')), known);

  function paint() {
    [sideRow, stdRow, kindRow].forEach((r) => r.paint());
    plug.innerHTML = connectorSvg(form, form.std, chosen);
    const line = marksLine(form, uiLang());
    words.replaceChildren(...[
      line ? h('span', {}, line) : chosen === null ? h('span', {}, 'Нажмите на провод') : null, ' ',
      chosen === null ? null : h('span', {}, line ? `— выбран ${wireName(chosen)}, нажмите второй` : `Выбран ${wireName(chosen)}, нажмите второй`)].filter(Boolean));
    if (cableSel) cableSel.value = String(i);
  }
  function paintKnown() {
    const p = pointNow() || start;
    known.replaceChildren(...(!fault ? [] : [
      inRound || gone ? null : h('div', { class: 'fw-row' },
        fromCard ? null : h('button', { type: 'button', class: 'sec', onclick: () => import('./points.js').then((m) => m.pointCard(p)) }, 'Карточка точки'),
        p.pos && drawingFor(p) ? h('button', { type: 'button', class: 'sec', onclick: () => import('./planmodal.js').then((m) => m.planModal({ point: p })) }, 'Показать на плане') : null),
      h('div', { class: 'fw-row' },
        h('button', { type: 'button', class: 'sec fw-solve', onclick: () => solved() }, '✔ Решено'),
        h('button', { type: 'button', class: 'danger', onclick: () => removed() }, '🗑 Удалить ошибку')),
    ].filter(Boolean)));
  }
  function tapWire(w) {
    if (kind === 'cut') form = { ...form, ...toggleCut(form, w) };
    else if (kind === 'swap' && w === SHIELD) return;
    else if (chosen === null) chosen = w;
    else { if (chosen !== w) form = { ...form, ...(kind === 'swap' ? swapWires : toggleShort)(form, chosen, w) }; chosen = null; }
    paint();
  }
  async function changeCable(k) {
    if (changed() && !(await confirmDialog('Отметки не сохранены. Перейти к другому кабелю?', { yes: 'Перейти' }))) { paint(); return; }
    load(k); paint(); paintKnown();
  }

  // ---------- the buttons ----------
  // the window without a round behind it writes by itself; the point may be deleted meanwhile on another phone
  const write = (make, text) => { const p = pointNow(); if (!p) return; getRepo().save(pid, make(tapEnv(), p).ops); toast(text); };
  function submit() {
    if (!form.side) { problem.textContent = 'Укажите, где ошибка: в шкафу или на шетахе'; return; }
    if (inRound && todayBlocked()) return;   // midnight has passed into a day off: the marks stay on the screen
    close();
    if (inRound) save(i, form); else write((env, p) => faultOps(env, p, i, form, { check: false }), 'Сохранено');
  }
  function solved() {
    const p = pointNow(); if (!p) return;
    const checks = !!infoOf(p).cables7.workId && i < n;   // a point whose check work or cable is removed: the fault is only closed
    if (checks && todayBlocked()) return;
    close(); const text = checks ? `${nameOf(i)}: ошибка закрыта, проверка записана в сегодня` : `${nameOf(i)}: ошибка закрыта`;
    if (inRound) { solve(i); toast(text); return; }
    write((env, q) => solveOps(env, q, i), text); if (checks) bumpLastWork(tapEnv().date);
  }
  async function removed() {
    const p = pointNow(); if (!p) return;
    const withCheck = removeFaultOps(tapEnv(), p, fault).ops.some((op) => op.coll === 'entries');   // a check of the whole point stays, and the question must not promise otherwise
    const yes = await confirmDialog(withCheck ? `Удалить ошибку кабеля ${nameOf(i)}? Её проверка «Не работает» тоже снимется.` : `Удалить ошибку кабеля ${nameOf(i)}?`, { yes: 'Удалить', danger: true });
    if (!yes) return;
    close();
    if (inRound) remove(i, fault); else write((env, q) => removeFaultOps(env, q, fault), `${nameOf(i)}: ошибка удалена`);
  }

  load(i); paint(); paintKnown();
  if (gone) {
    if (!fault) return;   // closed meanwhile on another phone
    body.replaceChildren(h('p', {}, `У точки ${cableShortName(start, 0, 1)} больше нет этого кабеля`), note.value ? h('p', { class: 'mut', 'data-notr': '' }, note.value) : '', known);
  }
  const quietUntil = Date.now() + FIRST_TAP;
  body.addEventListener('click', (e) => { if (Date.now() < quietUntil) { e.stopPropagation(); e.preventDefault(); } }, true);
  const close = openModal(`Ошибка — ${gone ? goneName : cableShortName(start, 0, 1)}`, body, { sticky: true, onClose,
    mayClose: () => !changed() || confirmDialog('Закрыть без сохранения?', { yes: 'Закрыть' }) });
}
