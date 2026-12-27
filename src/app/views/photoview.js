// A photo on the full screen: the point, the date and who took it; left and right through the photos of the same problem or point, two fingers zoom, «Удалить» (spec 13 § 8).
// Opened by the small pictures of phototiles.js. The small picture is shown at once, the full one when it is there; the gestures are rules of src/domain/photozoom.js and gesture.js.
import { h, openFull, confirmDialog, toast } from '../ui.js';
import { state, getRepo, currentProject, subscribe } from '../store.js';
import { sameFile, missingText } from '../../domain/index.js';
import { createFingers } from '../../domain/gesture.js';
import { fitSize, zoomStep, swipeTo, WHOLE } from '../../domain/photozoom.js';

const two = (n) => String(n).padStart(2, '0');
const when = (ms) => { const d = new Date(ms); return ms ? `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}` : ''; };
const LOOK_AGAIN = 20000;

/** photosNow() — the photos to go through, as they are at the moment; id — the one to begin with */
export function openPhotos(photosNow, id) {
  const { files } = getRepo(); const pid = currentProject().id;
  let list = photosNow(); let at = Math.max(0, list.findIndex((p) => p.id === id)); if (!list.length) return;
  let view = WHOLE; let shown = null; let url = null; let sharp = false;   // shown — the photo on the screen, sharp — its full picture is drawn
  const now = () => list[at];

  const img = h('img', { alt: '', draggable: false }); const stage = h('div', { class: 'phv-stage' }, img);
  const title = h('b', {}); const who = h('div', { class: 'phv-who' }); const note = h('div', { class: 'phv-note' });
  const prev = h('button', { type: 'button', class: 'sec phv-step', 'aria-label': 'Предыдущее фото', onclick: () => step(-1) }, '‹'); const next = h('button', { type: 'button', class: 'sec phv-step', 'aria-label': 'Следующее фото', onclick: () => step(1) }, '›');
  const count = h('span', { class: 'phv-count', dir: 'ltr', 'data-notr': '' });
  const close = openFull([
    h('div', { class: 'phv-top' }, h('div', { class: 'phv-name' }, title, who), h('button', { type: 'button', class: 'x', 'aria-label': 'Закрыть', onclick: () => close() }, '✕')),
    stage, note,
    h('div', { class: 'phv-bar' }, h('div', { class: 'phv-steps', dir: 'ltr' }, prev, count, next), h('button', { type: 'button', class: 'danger', onclick: remove }, 'Удалить')),
  ], { className: 'phv', onKey: (e) => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); }, onClose: () => { offs.forEach((f) => f()); clearInterval(timer); if (url) URL.revokeObjectURL(url); } });

  // ---- the picture ----
  const screen = () => ({ w: stage.clientWidth, h: stage.clientHeight });
  const size = () => { const p = now(); return fitSize(p.w && p.h ? p : { w: img.naturalWidth || 4, h: img.naturalHeight || 3 }, screen()); };
  const place = (dx = 0) => { const s = size(); img.style.width = `${s.w}px`; img.style.height = `${s.h}px`; img.style.transform = `translate(-50%, -50%) translate(${view.x + dx}px, ${view.y}px) scale(${view.k})`; };
  const put = (blob) => { const old = url; url = URL.createObjectURL(blob); img.src = url; img.style.visibility = ''; if (old) URL.revokeObjectURL(old); place(); };
  const say = () => {
    const p = now(); const s = files.state(p.file); const lost = sharp ? '' : missingText(p, s);
    note.replaceChildren(...(s === 'refused' ? ['⚠ не принято сервером'] : s === 'wait' ? ['⬆ Ждёт отправки'] : lost ? [lost] : []));
  };
  let asking = '';
  async function load() {
    const p = now(); if (sharp || asking === p.id) return;
    asking = p.id; const mine = () => shown === p.id && !closed();
    if (!url) { const small = await files.get(p.file, { small: true }).catch(() => null); if (small && mine() && !sharp) put(small); }
    if (mine()) { const full = await files.get(p.file).catch(() => null); if (full && mine()) { sharp = true; put(full); } }
    if (asking === p.id) asking = '';
    if (mine()) say();
  }
  const closed = () => !stage.isConnected;
  function paint() {
    const p = now(); const n = list.length;
    title.textContent = state.ctx?.points.get(p.pointId)?.label || ''; title.setAttribute('data-notr', '');
    who.replaceChildren(h('bdi', { dir: 'ltr', 'data-notr': '' }, when(p.takenAt || p.createdAt)), ...(p.createdByName ? [' · ', h('bdi', { 'data-notr': '' }, p.createdByName)] : []));
    count.textContent = `${at + 1} / ${n}`; count.parentElement.style.visibility = n > 1 ? '' : 'hidden'; prev.disabled = at === 0; next.disabled = at === n - 1;
    if (shown !== p.id) { shown = p.id; sharp = false; view = WHOLE; if (url) URL.revokeObjectURL(url); url = null; img.removeAttribute('src'); img.style.visibility = 'hidden'; }
    place(); say(); load();
  }
  function step(by) { if (!list[at + by]) { place(); return; } at += by; paint(); }

  // ---- the fingers and the mouse ----
  const fingers = createFingers(); let drag = null;
  const middle = (e) => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }; };
  stage.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    try { stage.setPointerCapture(e.pointerId); } catch { /* the finger is up already */ }
    drag = fingers.down(e.pointerId, e.clientX, e.clientY) === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, dy: 0 } : null;
    if (!drag) place();
  });
  stage.addEventListener('pointermove', (e) => {
    const g = fingers.move(e.pointerId, e.clientX, e.clientY);
    if (g) { view = zoomStep(view, { by: g.k, at: middle({ clientX: g.x, clientY: g.y }), move: { x: g.dx, y: g.dy } }, size(), screen()); place(); return; }
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x; const dy = e.clientY - drag.y;
    if (view.k > 1) { view = zoomStep(view, { move: { x: dx - drag.dx, y: dy - drag.dy } }, size(), screen()); place(); } else place(list.length > 1 ? dx : 0);
    drag.dx = dx; drag.dy = dy;
  });
  const lift = (e) => {
    fingers.up(e.pointerId); if (!drag || drag.id !== e.pointerId) return;
    const by = view.k > 1 || e.type === 'pointercancel' ? 0 : swipeTo(drag.dx, drag.dy, e.timeStamp - drag.t, screen().w); drag = null;
    if (by) step(by); else place();
  };
  stage.addEventListener('pointerup', lift); stage.addEventListener('pointercancel', lift);
  stage.addEventListener('wheel', (e) => { e.preventDefault(); view = zoomStep(view, { by: Math.exp(-e.deltaY / 400), at: middle(e) }, size(), screen()); place(); }, { passive: false });

  async function remove() {
    const p = now(); const others = sameFile(p, state.data.photos).some((x) => x.pointId !== p.pointId && state.ctx.points.has(x.pointId));
    const lines = ['Удалить фото? Вернуть можно 30 дней.', others ? 'Оно убирается только у этой точки.' : ''].filter(Boolean);
    if (!(await confirmDialog(lines.map((t) => h('span', { style: { display: 'block', marginBottom: '8px' } }, t)), { yes: 'Удалить', danger: true }))) return;
    if (currentProject()?.id !== pid) { close(); return; }
    const alone = !sameFile(p, state.data.photos).length;
    getRepo().remove(pid, 'photos', p.id); if (alone) files.drop(p.file);
    toast('Фото удалено');
  }

  // the list may change under the window: another phone adds or deletes, a merge moves the photos away
  const refresh = () => {
    if (closed()) return;
    if (currentProject()?.id !== pid || !state.ctx) { close(); return; }
    const p = now(); const fresh = photosNow(); if (!fresh.length) { close(); return; }
    const same = fresh.findIndex((x) => x.id === p.id); list = fresh; at = same >= 0 ? same : Math.min(at, fresh.length - 1); paint();
  };
  const resize = () => { view = WHOLE; place(); };
  const offs = [subscribe(refresh), files.onChange(() => { if (!closed()) { say(); load(); } }), () => window.removeEventListener('resize', resize)];
  window.addEventListener('resize', resize);
  const timer = setInterval(load, LOOK_AGAIN);
  paint();
}
