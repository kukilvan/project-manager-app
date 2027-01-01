// A photo on the full screen: the point, date and author; left and right through the photos of a problem or point, zoom, red arrows, «📷 Ещё фото», «💾 В галерею», «Поделиться», «Удалить» (spec 13 § 8).
// Opened by the small pictures of phototiles.js and by the cameras of the plan (planmodal.js). The small picture is shown at once, the full one when it is there; the gestures are rules of src/domain/photozoom.js and gesture.js, the arrows of arrows.js.
// An arrow is written into the photo's record when the finger is lifted. The shared picture is made and the original read beforehand: the iPhone opens the share window only right inside a tap.
// «💾 В галерею» hands the untouched shot, without arrows, to that window (idea 033); where this phone has none, the compressed picture. On a computer there is no such button.
import { h, openFull, confirmDialog, toast, mousePc } from '../ui.js';
import { state, getRepo, currentProject, subscribe } from '../store.js';
import { sameFile, isPlacePhoto, missingText, photoArrows, newArrow, grabArrow, pullArrow } from '../../domain/index.js';
import { createFingers } from '../../domain/gesture.js';
import { fitSize, zoomStep, swipeTo, WHOLE } from '../../domain/photozoom.js';
import { arrowNodes, svg } from '../arrowdraw.js';
import { photoWithArrows, pickPhotos, addPhotos } from '../photo.js';
import { shareFile } from '../share.js';
import { warn } from '../../log.js';

const two = (n) => String(n).padStart(2, '0');
const EXT = { 'image/png': 'png', 'image/heic': 'heic', 'image/heif': 'heif', 'image/webp': 'webp' };   // of an original; anything else is a JPEG
const when = (ms) => { const d = new Date(ms); return ms ? `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}` : ''; };
const LOOK_AGAIN = 20000;
const TOUCH = 24;      // px around an end, the middle or the line of an arrow that take the finger
const TAP = 8;         // px a finger may move and still tap
const CALM = 400;      // ms without a change before the shared picture is made
const SETTLE = 2500;   // ms a written arrow is shown as it was drawn here, until the data has it

/** photosNow() — the photos to go through, as they are at the moment; id — the one to begin with; more — «📷 Ещё фото» for the point of a photo (opened from its camera); a photo of a place has it always */
export function openPhotos(photosNow, id, { more = false } = {}) {
  const { files } = getRepo(); const pid = currentProject().id;
  let list = photosNow(); let at = Math.max(0, list.findIndex((p) => p.id === id)); if (!list.length) return;
  let view = WHOLE; let shown = null; let url = null; let sharp = false;   // shown — the photo on the screen, sharp — its full picture is drawn
  let full = null; let chosen = -1; let draft = null; let pull = null;   // full — the full picture; chosen — the arrow with the handles; draft — arrows the data does not have yet: { id, arrows, till }; pull — the arrow under the finger
  const now = () => list[at];

  const img = h('img', { alt: '', draggable: false }); const over = svg('svg', { class: 'phv-arrows' }); const stage = h('div', { class: 'phv-stage' }, img, over);
  const title = h('b', {}); const who = h('div', { class: 'phv-who' }); const note = h('div', { class: 'phv-note' }); const hint = h('div', { class: 'phv-hint' });
  const prev = h('button', { type: 'button', class: 'sec phv-step', 'aria-label': 'Предыдущее фото', onclick: () => step(-1) }, '‹'); const next = h('button', { type: 'button', class: 'sec phv-step', 'aria-label': 'Следующее фото', onclick: () => step(1) }, '›');
  const count = h('span', { class: 'phv-count', dir: 'ltr', 'data-notr': '' });
  const addBtn = h('button', { type: 'button', class: 'sec', onclick: addArrow }, '➡️ Стрелка'); const offBtn = h('button', { type: 'button', class: 'sec', onclick: removeArrow }, 'Убрать стрелку');
  const shareBtn = h('button', { type: 'button', class: 'sec', onclick: () => { if (ready?.file && ready.key === shareKey()) shareFile(ready.file); } }, 'Поделиться');
  const moreBtn = h('button', { type: 'button', class: 'sec', onclick: addMore }, '📷 Ещё фото');
  const saveBtn = mousePc() ? null : h('button', { type: 'button', class: 'sec', onclick: toGallery }, '💾 В галерею'); const from = h('div', { class: 'phv-hint' });
  const delBtn = h('button', { type: 'button', class: 'danger', onclick: remove }, 'Удалить');
  let orig;   // the original of the photo on the screen: undefined — not looked for yet, null — not on this phone
  const close = openFull([
    h('div', { class: 'phv-top' }, h('div', { class: 'phv-name' }, title, who), h('button', { type: 'button', class: 'x', 'aria-label': 'Закрыть', onclick: () => close() }, '✕')),
    stage, h('div', { class: 'phv-say' }, note, from, hint),
    h('div', { class: 'phv-bar' }, h('div', { class: 'phv-steps', dir: 'ltr' }, prev, count, next), addBtn),
    ...(saveBtn ? [[offBtn, moreBtn, saveBtn], [shareBtn, delBtn]] : [[offBtn, moreBtn, shareBtn, delBtn]]).map((row) => h('div', { class: 'phv-bar' }, ...row)),   // four do not fit 375 px
  ], { className: 'phv', onKey: (e) => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); }, onClose: () => { offs.forEach((f) => f()); sizes.disconnect(); clearInterval(timer); clearTimeout(shareTimer); if (url) URL.revokeObjectURL(url); } });

  // ---- the picture ----
  const screen = () => ({ w: stage.clientWidth, h: stage.clientHeight });
  const pixels = () => { const p = now(); return p.w && p.h ? { w: p.w, h: p.h } : { w: img.naturalWidth || 4, h: img.naturalHeight || 3 }; };
  const size = () => fitSize(pixels(), screen());
  const place = (dx = 0) => { const s = size(); img.style.width = `${s.w}px`; img.style.height = `${s.h}px`; img.style.transform = `translate(-50%, -50%) translate(${view.x + dx}px, ${view.y}px) scale(${view.k})`; paintArrowsAt(dx); };
  const put = (blob) => { const old = url; url = URL.createObjectURL(blob); img.src = url; img.style.visibility = ''; if (old) URL.revokeObjectURL(old); place(); };
  const say = () => {
    const p = now(); const s = files.state(p.file); const lost = sharp ? '' : missingText(p, s);
    note.replaceChildren(...(s === 'refused' ? ['⚠ не принято сервером'] : s === 'wait' ? ['⬆ Ждёт отправки'] : lost ? [lost] : []));
    tools();
  };
  let asking = '';
  async function load() {
    const p = now(); if (sharp || asking === p.id) return;
    asking = p.id; const mine = () => shown === p.id && !closed();
    if (!url) { const small = await files.get(p.file, { small: true }).catch(() => null); if (small && mine() && !sharp) put(small); }
    if (mine()) { const blob = await files.get(p.file).catch(() => null); if (blob && mine()) { sharp = true; full = blob; put(blob); prepare(); } }
    if (asking === p.id) asking = '';
    if (mine()) say();
  }
  const closed = () => !stage.isConnected;
  function paint() {
    const p = now(); const n = list.length;
    title.replaceChildren(isPlacePhoto(p) ? h('span', {}, 'Место на плане') : h('span', { 'data-notr': '' }, (state.ctx?.points.get(p.pointId) || state.data.points.find((x) => x.id === p.pointId))?.label || ''));
    who.replaceChildren(h('bdi', { dir: 'ltr', 'data-notr': '' }, when(p.takenAt || p.createdAt)), ...(p.createdByName ? [' · ', h('bdi', { 'data-notr': '' }, p.createdByName)] : []));
    count.textContent = `${at + 1} / ${n}`; count.parentElement.style.display = n > 1 ? '' : 'none'; prev.disabled = at === 0; next.disabled = at === n - 1;
    if (shown !== p.id) { shown = p.id; sharp = false; full = null; chosen = -1; pull = null; view = WHOLE; if (url) URL.revokeObjectURL(url); url = null; img.removeAttribute('src'); img.style.visibility = 'hidden'; lookOriginal(p); }
    say(); place(); prepare(); load();
  }
  // one more photo where this one is; it opens here when it is in the data
  const moreFor = (p) => (isPlacePhoto(p) ? { place: p.place } : more && state.ctx?.points.has(p.pointId) ? { pointId: p.pointId } : null);
  function addMore() {
    const target = moreFor(now()); if (!target) return;
    pickPhotos(async (chosenFiles) => { const fresh = await addPhotos(chosenFiles, target); if (!fresh || closed()) return; const i = photosNow().findIndex((p) => p.id === fresh); if (i >= 0) { list = photosNow(); at = i; paint(); } });
  }
  function step(by) { if (!list[at + by]) { place(); return; } at += by; paint(); }

  // ---- the arrows ----
  const arrowsNow = () => (draft?.id === now().id ? draft.arrows : photoArrows(now()));
  const editable = () => !!url && files.state(now().file) !== 'refused';   // a refused photo can only be deleted
  const scale = () => (size().w * view.k) / pixels().w;   // px of the screen per px of the photo
  // over the picture and not inside it: the picture is enlarged by the phone, the arrows are drawn at the size they are seen
  function paintArrowsAt(dx) {
    const arrows = url ? arrowsNow() : []; const p = pixels(); const k = scale(); const { w, h: hh } = screen(); const x = w / 2 + view.x + dx - (p.w * k) / 2; const y = hh / 2 + view.y - (p.h * k) / 2;
    const own = arrows[chosen]; const spots = own ? [[own.ax, own.ay], [own.bx, own.by]] : [];
    over.replaceChildren(svg('g', { transform: `translate(${x} ${y}) scale(${k})` }, ...arrowNodes(arrows, p)), ...spots.map(([ax, ay]) => svg('circle', { class: 'phv-end', cx: x + ax * p.w * k, cy: y + ay * p.h * k, r: 13 })));
  }
  function tools() {
    const n = arrowsNow().length; const can = editable();
    hint.replaceChildren(...(!can || !n ? [] : [n > chosen && chosen >= 0 ? 'Тяните за концы, чтобы вытянуть и повернуть. За середину — передвинуть.' : 'Нажмите на стрелку, чтобы изменить её.']));
    addBtn.disabled = !can; offBtn.style.display = can && chosen >= 0 ? '' : 'none'; moreBtn.style.display = moreFor(now()) && !(can && chosen >= 0) ? '' : 'none'; shareBtn.disabled = !can || !ready?.file || ready.key !== shareKey();
    if (saveBtn) { saveBtn.disabled = !toSave(); from.replaceChildren(...(orig === null && full ? ['Оригинала на этом телефоне нет — сохранится сжатое фото'] : [])); }
  }
  function write(arrows) {
    const p = now(); const same = JSON.stringify(arrows) === JSON.stringify(photoArrows(p)); draft = { id: p.id, arrows, till: Date.now() + SETTLE };
    if (!same && currentProject()?.id === pid) { getRepo().save(pid, [{ coll: 'photos', id: p.id, data: { arrows } }]); setTimeout(refresh, SETTLE + 50); }
    tools(); place(); prepare();
  }
  function addArrow() {
    if (!editable()) return;
    const p = pixels(); const list0 = arrowsNow(); const k = scale();
    const fresh = pullArrow(newArrow(p, list0), 'mid', -view.x / k, -view.y / k, p);   // of an enlarged photo: the middle of what is seen
    chosen = list0.length; write([...list0, fresh]);
  }
  function removeArrow() { const arrows = arrowsNow().filter((_, i) => i !== chosen); chosen = -1; write(arrows); }

  // ---- «💾 В галерею» ----
  const toSave = () => orig || (orig === null ? full : null);
  function lookOriginal(p) {
    orig = undefined; if (!saveBtn) return;
    files.original(p.file).catch(() => null).then((blob) => { if (!closed() && shown === p.id) { orig = blob; tools(); } });
  }
  const fileName = (p, type) => {
    const d = new Date(p.takenAt || p.createdAt || Date.now()); const name = String(state.ctx?.points.get(p.pointId)?.label || 'photo').replace(/[\\/:*?"<>|\s]+/g, '-');
    return `${name} ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.${EXT[type] || 'jpg'}`;
  };
  // the share window is not waited for: some iPhones never say that it was closed
  function toGallery() { const blob = toSave(); if (blob) shareFile(new File([blob], fileName(now(), blob.type), { type: blob.type })); }

  // ---- «Поделиться» ----
  let ready = null; let shareTimer = 0;   // ready — the picture for the share window: { key, file }
  const shareKey = () => `${now().id}|${JSON.stringify(arrowsNow())}`;
  function prepare() {
    const key = shareKey(); clearTimeout(shareTimer); if (!full || ready?.key === key) { tools(); return; }
    ready = null; tools(); const arrows = arrowsNow();
    shareTimer = setTimeout(async () => {
      const p = now(); const blob = full;
      try {
        const out = await photoWithArrows(blob, arrows); if (closed() || !blob || shareKey() !== key) return;
        ready = { key, file: new File([out], fileName(p, 'image/jpeg'), { type: 'image/jpeg' }) };
      } catch (e) { warn(`Фото: картинка для «Поделиться» не получилась (${e?.message || e})`); }
      tools();
    }, arrows.length ? CALM : 0);
  }

  // ---- the fingers and the mouse ----
  const fingers = createFingers(); let drag = null;
  const onPhoto = (e) => { const m = middle(e); const p = pixels(); const k = scale(); return [(m.x - view.x) / k + p.w / 2, (m.y - view.y) / k + p.h / 2]; };
  const middle = (e) => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }; };
  stage.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    try { stage.setPointerCapture(e.pointerId); } catch { /* the finger is up already */ }
    const first = fingers.down(e.pointerId, e.clientX, e.clientY) === 1; drag = null;
    if (!first) { if (pull) { draft = pull.draft; pull = null; } place(); return; }   // two fingers zoom: the arrow goes back
    const arrows = arrowsNow(); const got = editable() ? grabArrow(arrows, chosen, onPhoto(e), TOUCH / scale(), pixels()) : null;
    if (got && got.index === chosen) pull = { id: e.pointerId, x: e.clientX, y: e.clientY, part: got.part, from: arrows[chosen], arrows, draft, moved: false };
    else drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, dy: 0, arrow: got ? got.index : -1 };
  });
  stage.addEventListener('pointermove', (e) => {
    const g = fingers.move(e.pointerId, e.clientX, e.clientY);
    if (g) { view = zoomStep(view, { by: g.k, at: middle({ clientX: g.x, clientY: g.y }), move: { x: g.dx, y: g.dy } }, size(), screen()); place(); return; }
    if (pull?.id === e.pointerId) {
      const dx = e.clientX - pull.x; const dy = e.clientY - pull.y; if (!pull.moved && Math.hypot(dx, dy) < 3) return;
      const k = scale(); const moved = pullArrow(pull.from, pull.part, dx / k, dy / k, pixels()); pull.moved = true;
      draft = { id: now().id, arrows: pull.arrows.map((a, i) => (i === chosen ? moved : a)), till: Infinity }; place(); return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x; const dy = e.clientY - drag.y;
    if (view.k > 1) { view = zoomStep(view, { move: { x: dx - drag.dx, y: dy - drag.dy } }, size(), screen()); place(); } else place(list.length > 1 && chosen < 0 ? dx : 0);   // with a chosen arrow a finger that missed it does not turn the page
    drag.dx = dx; drag.dy = dy;
  });
  const lift = (e) => {
    fingers.up(e.pointerId);
    if (pull?.id === e.pointerId) { const { moved, draft: before } = pull; pull = null; if (moved && e.type === 'pointercancel') { draft = before; place(); } else if (moved) write(draft.arrows); return; }
    if (!drag || drag.id !== e.pointerId) return;
    if (e.type === 'pointerup' && Math.hypot(drag.dx, drag.dy) < TAP) { chosen = drag.arrow; drag = null; tools(); place(); return; }
    const by = view.k > 1 || chosen >= 0 || e.type === 'pointercancel' ? 0 : swipeTo(drag.dx, drag.dy, e.timeStamp - drag.t, screen().w); drag = null;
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
    const same = fresh.findIndex((x) => x.id === p.id); list = fresh; at = same >= 0 ? same : Math.min(at, fresh.length - 1);
    if (draft && !pull && (draft.till < Date.now() || JSON.stringify(photoArrows(now())) === JSON.stringify(draft.arrows) || draft.id !== now().id)) draft = null;
    if (chosen >= arrowsNow().length) { chosen = -1; pull = null; }
    paint();
  };
  const resize = () => { view = WHOLE; place(); };
  const offs = [subscribe(refresh), files.onChange(() => { if (!closed()) { say(); load(); } }), () => window.removeEventListener('resize', resize)];
  window.addEventListener('resize', resize);
  const sizes = new ResizeObserver(() => place()); sizes.observe(stage);   // a line above the buttons that comes or goes changes the room of the picture
  const timer = setInterval(load, LOOK_AGAIN);
  paint();
}
