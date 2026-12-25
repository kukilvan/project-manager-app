// The funnel «▽»: one button beside the search that holds every filter of «План» or «Точки» and shows how many are on (spec 11 § 5.1).
// Its window «Фильтры» lists the filters one under another, each with its caption; a choice is applied when the window of that filter closes, and the screen behind changes at once.
//
// - funnel({ filters, onReset }) → { el, refresh() }. A filter is what multiFilter() of multifilter.js returns, or the same shape around a drop-down:
//   { title, el, refresh(), on() — it narrows the screen, any() — it has something to choose }. One without options is shown only while it is on.
//   refresh() is called by the screen after every change of its data or filters; the filters themselves are drawn only while the window is open.
import { h, openModal } from '../ui.js';
import { resetButton } from './multifilter.js';

export function funnel({ filters, onReset }) {
  const count = () => filters.filter((f) => f.on()).length;
  const badge = h('b', { hidden: true });
  const el = h('button', { type: 'button', class: 'sec funnel', onclick: () => openWindow() }, h('span', { 'aria-hidden': 'true' }, '▽'), badge);
  let drawWindow = null;   // only while the window is open

  function refresh() {
    const n = count();
    badge.textContent = String(n); badge.hidden = !n; el.classList.toggle('on', n > 0);
    el.setAttribute('aria-label', n ? `Фильтры: ${n}` : 'Фильтры');
    drawWindow?.();
  }

  function openWindow() {
    const rows = filters.map((f) => [f, h('div', { class: 'funnel-row' }, h('div', { class: 'mut' }, f.title), f.el)]);
    const reset = resetButton({ active: () => count() > 0, onReset });
    drawWindow = () => { rows.forEach(([f, row]) => { f.refresh(); row.style.display = f.on() || f.any() ? '' : 'none'; }); reset.refresh(); };
    drawWindow();
    const close = openModal('Фильтры', h('div', {}, ...rows.map(([, row]) => row), reset.el,
      h('div', { class: 'btns' }, h('button', { type: 'button', onclick: () => close() }, 'Готово'))), { onClose: () => { drawWindow = null; } });
  }

  refresh();
  return { el, refresh };
}
