// Photos on the live page: the small pictures of a card and of «Проблемы», and the full screen with left and right, zoom and the red arrows (spec 14 § 6.4).
// View only: no author, no saving, no changing. The bytes come from loading.js, kept or asked for at once; the gestures are rules of src/domain/photozoom.js and gesture.js, the arrows of the app's arrowdraw.js.
// Gets «shots» of points.js: a photo with the point and the problem that stand over it. Every text gets onto the screen as text (coding standard 19).
//
// Contents:
// - isPhoto(bytes) — whether a file is a photo of the app
// - createPhotos({ root, load }) → { tile, row, open, arrived, close, reset }
import { h } from '../app/ui.js';
import { arrowNodes, svg } from '../app/arrowdraw.js';
import { createFingers } from '../domain/gesture.js';
import { fitSize, zoomStep, swipeTo, WHOLE } from '../domain/photozoom.js';
import { dateText } from './points.js';
import { say } from './texts.js';

const LOOK_AGAIN = 20000;   // a picture on the full screen that is not here is asked for again this often

/** A JPEG, as src/app/photo.js makes them, and not a page of somebody else that came with the status 200 */
export function isPhoto(bytes) { const b = new Uint8Array(bytes, 0, Math.min(3, bytes.byteLength)); return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff; }
const addressOf = (bytes) => URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
const arrowsOf = (photo) => (photo.arrows || []).map(([ax, ay, bx, by]) => ({ ax, ay, bx, by }));

/** root — where the full screen is put; load(file, small) → { bytes } or { lost: 'missing' | 'offline' } */
export function createPhotos({ root, load }) {
  const urls = new Map();     // file → the address of its small picture, so a card drawn anew shows it at once
  let screen = null;          // the full screen that is open: { close, arrived }

  // ---- small pictures ----
  /** count — how many photos stand behind it, a number in the corner */
  function tile(shot, lang, onTap, { count = 0 } = {}) {
    const { photo } = shot; const { file, w, h: hh } = photo; const arrows = arrowsOf(photo);
    const img = h('img', { alt: '', draggable: false }); const note = h('span', { class: 'th-note' });
    const el = h('button', { type: 'button', class: 'th', 'aria-label': say(lang, 'photo'), onclick: (e) => { e.stopPropagation(); onTap(); } }, img,
      arrows.length && w && hh ? svg('svg', { viewBox: `0 0 ${w} ${hh}`, preserveAspectRatio: 'xMidYMid slice' }, ...arrowNodes(arrows, { w, h: hh })) : null, note, count > 1 ? h('em', { dir: 'ltr' }, String(count)) : null);
    el.file = file;
    el.look = async () => {
      if (img.src) return;
      const got = urls.has(file) ? {} : await load(file, true); if (got.bytes && !urls.has(file)) urls.set(file, addressOf(got.bytes));
      if (urls.has(file)) img.src = urls.get(file);
      el.classList.toggle('lost', !img.src); note.textContent = img.src ? '' : got.lost === 'missing' ? say(lang, 'photoWaits') : '📷';
    };
    el.classList.add('lost'); el.look();
    return el;
  }
  const row = (shots, lang) => (shots.length ? h('div', { class: 'ths' }, shots.map((s, i) => tile(s, lang, () => open(shots, i, lang)))) : null);

  // ---- the full screen ----
  function open(shots, start, lang) {
    close(); if (!shots.length) return;
    let at = start; let view = WHOLE; let url = null; let sharp = false; let turn = 0;   // sharp — the full picture is drawn; turn — +1 with every photo that is shown
    const shot = () => shots[at];
    const img = h('img', { alt: '', draggable: false }); const over = svg('svg', { class: 'full-arrows' }); const stage = h('div', { class: 'full-stage' }, img, over);
    const title = h('b', {}); const about = h('div', { class: 'full-about' }); const day = h('small', { dir: 'ltr' }); const note = h('div', { class: 'full-note' });
    const prev = h('button', { type: 'button', 'aria-label': '‹', onclick: () => step(-1) }, '‹'); const next = h('button', { type: 'button', 'aria-label': '›', onclick: () => step(1) }, '›'); const count = h('span', {});
    const el = h('div', { class: 'full', role: 'dialog' },
      h('div', { class: 'full-top' }, h('div', { class: 'grow' }, title, about, day), h('button', { type: 'button', 'aria-label': say(lang, 'close'), onclick: () => close() }, '✕')),
      stage, note, h('div', { class: 'full-steps', dir: 'ltr', hidden: shots.length < 2 }, prev, count, next));

    const room = () => ({ w: stage.clientWidth, h: stage.clientHeight });
    const pixels = () => { const { w, h: hh } = shot().photo; return w && hh ? { w, h: hh } : { w: img.naturalWidth || 4, h: img.naturalHeight || 3 }; };
    const size = () => fitSize(pixels(), room());
    function place(dx = 0) {
      const s = size(); const p = pixels(); const r = room(); const k = (s.w * view.k) / p.w;
      Object.assign(img.style, { width: `${s.w}px`, height: `${s.h}px`, transform: `translate(-50%, -50%) translate(${view.x + dx}px, ${view.y}px) scale(${view.k})` });
      // over the picture and not inside it: the phone enlarges the picture, the arrows are drawn at the size they are seen
      over.replaceChildren(svg('g', { transform: `translate(${r.w / 2 + view.x + dx - (p.w * k) / 2} ${r.h / 2 + view.y - (p.h * k) / 2}) scale(${k})` }, ...arrowNodes(url ? arrowsOf(shot().photo) : [], p)));
    }
    function put(bytes) { const old = url; url = addressOf(bytes); img.src = url; img.style.visibility = ''; if (old) URL.revokeObjectURL(old); place(); }
    let asking = 0;
    async function fetchNow() {
      if (sharp || asking === turn) return;
      const mine = turn; asking = mine; const { file } = shot().photo; const here = () => turn === mine && el.isConnected;
      // both at once: a kept full photo is there as soon as the small one
      const little = load(file, true).then((a) => { if (a.bytes && here() && !url) put(a.bytes); return a; });
      const a = await load(file, false); if (a.bytes && here()) { sharp = true; put(a.bytes); }
      if (!sharp) await little;
      if (asking === mine) asking = 0;
      if (here()) { note.textContent = sharp ? '' : say(lang, a.lost === 'missing' ? 'photoWaits' : 'fullOnline'); place(); }
    }
    function show() {
      const s = shot(); turn += 1; sharp = false; view = WHOLE; if (url) URL.revokeObjectURL(url); url = null; img.removeAttribute('src'); img.style.visibility = 'hidden'; note.textContent = '';
      title.replaceChildren(s.label ? h('bdi', { dir: 'ltr' }, s.label) : say(lang, 'place')); about.replaceChildren(...(s.problem ? [h('bdi', {}, s.problem)] : [])); day.textContent = dateText(s.photo.day);
      count.textContent = `${at + 1} / ${shots.length}`; prev.disabled = at === 0; next.disabled = at === shots.length - 1;
      place(); fetchNow();
    }
    function step(by) { if (shots[at + by]) { at += by; show(); } else place(); }

    // ---- the fingers and the mouse ----
    const fingers = createFingers(); let drag = null;
    const middle = (x, y) => { const r = stage.getBoundingClientRect(); return { x: x - r.left - r.width / 2, y: y - r.top - r.height / 2 }; };
    stage.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      try { stage.setPointerCapture(e.pointerId); } catch { /* the finger is up already */ }
      drag = fingers.down(e.pointerId, e.clientX, e.clientY) === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, dy: 0 } : null; if (!drag) place();
    });
    stage.addEventListener('pointermove', (e) => {
      const g = fingers.move(e.pointerId, e.clientX, e.clientY);
      if (g) { view = zoomStep(view, { by: g.k, at: middle(g.x, g.y), move: { x: g.dx, y: g.dy } }, size(), room()); place(); return; }
      if (drag?.id !== e.pointerId) return;
      const dx = e.clientX - drag.x; const dy = e.clientY - drag.y;
      if (view.k > 1) { view = zoomStep(view, { move: { x: dx - drag.dx, y: dy - drag.dy } }, size(), room()); place(); } else place(shots.length > 1 ? dx : 0);
      drag.dx = dx; drag.dy = dy;
    });
    const lift = (e) => {
      fingers.up(e.pointerId); if (drag?.id !== e.pointerId) return;
      const by = view.k > 1 || e.type === 'pointercancel' ? 0 : swipeTo(drag.dx, drag.dy, e.timeStamp - drag.t, room().w); drag = null;
      if (by) step(by); else place();
    };
    stage.addEventListener('pointerup', lift); stage.addEventListener('pointercancel', lift);
    stage.addEventListener('wheel', (e) => { e.preventDefault(); view = zoomStep(view, { by: Math.exp(-e.deltaY / 400), at: middle(e.clientX, e.clientY) }, size(), room()); place(); }, { passive: false });
    const key = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); };
    document.addEventListener('keydown', key, true);
    const sizes = new ResizeObserver(() => { view = WHOLE; place(); }); const timer = setInterval(fetchNow, LOOK_AGAIN);

    screen = {
      arrived: (id) => { if (id.endsWith(shot().photo.file)) fetchNow(); },
      close() { document.removeEventListener('keydown', key, true); sizes.disconnect(); clearInterval(timer); if (url) URL.revokeObjectURL(url); el.remove(); },
    };
    root.append(el); sizes.observe(stage); show();
  }
  function close() { const was = screen; screen = null; was?.close(); }

  return {
    tile, row, open, close,
    /** A file has been loaded: the pictures that wait for it */
    arrived(id) { document.querySelectorAll('.th.lost').forEach((el) => { if (id === `small:${el.file}`) el.look(); }); screen?.arrived(id); },
    /** Another link, or a dead one: nothing of the one before stays */
    reset() { close(); urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear(); },
  };
}
