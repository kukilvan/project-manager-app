// The funnel «▽»: one button beside a search that holds every filter of its screen and shows how many are on (spec 11 § 5.1, spec 12 § 7).
// Its window «Фильтры» lists the filters one under another, each with its caption; a choice is applied when the window of that filter closes, and the screen behind changes at once.
//
// - funnel({ filters, boxes, onReset }) → { el, refresh() }. A filter is what multiFilter() of multifilter.js returns, or the same shape around a drop-down:
//   { title, el, refresh(), on() — it narrows the screen, any() — it has something to choose }. One without options is shown only while it is on.
//   A box is a tick under the filters that is set from the start or not: { text, on(), set(v) — stores it and redraws the screen, start }; it never counts in the number.
//   «✖ Сбросить фильтры» of the window puts the boxes back and calls onReset, which clears the filters. Without options and without a box there is no button.
//   refresh() is called by the screen after every change of its data or filters; the filters themselves are drawn only while the window is open.
//   The rules of the number, the reset and the button are funnelState() and resetBoxes() of src/domain/filters.js.
import { h, openModal } from '../ui.js';
import { resetButton } from './multifilter.js';
import { funnelState, resetBoxes } from '../../domain/filters.js';

export function funnel({ filters, boxes = [], onReset }) {
  const badge = h('b', { hidden: true });
  const el = h('button', { type: 'button', class: 'sec funnel', onclick: () => openWindow() }, h('span', { 'aria-hidden': 'true' }, '▽'), badge);
  let drawWindow = null;   // only while the window is open

  function refresh() {
    const { n, shown } = funnelState(filters, boxes);
    el.hidden = !shown;
    badge.textContent = String(n); badge.hidden = !n; el.classList.toggle('on', n > 0);
    el.setAttribute('aria-label', n ? `Фильтры: ${n}` : 'Фильтры');
    drawWindow?.();
  }

  function openWindow() {
    const rows = filters.map((f) => [f, h('div', { class: 'funnel-row' }, h('div', { class: 'mut' }, f.title), f.el)]);
    const ticks = boxes.map((b) => {
      const cb = h('input', { type: 'checkbox', onchange: () => { b.set(cb.checked); refresh(); } });
      return [b, cb, h('label', { class: 'pickrow' }, cb, h('span', {}, b.text))];
    });
    const reset = resetButton({ active: () => funnelState(filters, boxes).reset, onReset: () => { resetBoxes(boxes); onReset(); refresh(); } });
    drawWindow = () => {
      rows.forEach(([f, row]) => { f.refresh(); row.style.display = f.on() || f.any() ? '' : 'none'; });
      ticks.forEach(([b, cb]) => { cb.checked = b.on(); });
      reset.refresh();
    };
    drawWindow();
    const close = openModal('Фильтры', h('div', {}, ...rows.map(([, row]) => row), ...ticks.map(([, , line]) => line), reset.el,
      h('div', { class: 'btns' }, h('button', { type: 'button', onclick: () => close() }, 'Готово'))), { onClose: () => { drawWindow = null; } });
  }

  refresh();
  return { el, refresh };
}
