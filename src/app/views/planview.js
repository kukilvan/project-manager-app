// Viewer of one drawing sheet on a canvas: one finger drags, two fingers zoom or scroll the page around it, the wheel zooms; a sharp tile is re-rendered when zoomed in.
// What two fingers do and the glide of the page are rules of src/domain/gesture.js; here they move the drawing or the nearest thing that scrolls.
// Renders sheet images through the tohnit worker (wk.call('crop')), or takes them from the caller (render: the live page has ready pictures); draws the caller's marks on top (overlay) and reports taps (onTap) and a frame (onRect, while rectMode() is true).
// What needs the phone's own menu (the camera) waits for the click of a tap (onClick): only there may a page open it.
// A screen may take the finger for something of its own (onGrab: the frame of «Какое место показать») and leave both fingers to the drawing (twoPan: no page to scroll).
// A finger held still may take a thing of the drawing along instead (onHold: a camera of the plan), which is then seen in a magnifier above the finger; the drawing stands still.
// Reports every change of the view (onView), gives the point at its centre (centre()), shows a remembered view (restore()) and keeps that centre and zoom when its size changes (it watches its own box).
import { h } from '../ui.js';
import { centreOf, cornerOf } from '../../domain/planmemory.js';
import { createFingers, glideSpeed, glideAt, createHold, keepOnSheet, lensSpot, GLIDE, HOLD, LENS } from '../../domain/gesture.js';

// What scrolls under two fingers: the nearest ancestor that can, else the page; null — nothing to scroll, or the drawing is in a window (the page behind it stays)
function scrollerOf(el) {
  for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    const st = getComputedStyle(p);
    if (/auto|scroll/.test(st.overflowY) && p.scrollHeight > p.clientHeight) return p;
    if (st.position === 'fixed') return null;
  }
  const page = document.scrollingElement; return page && page.scrollHeight > page.clientHeight ? page : null;
}

// The page under two fingers: start() finds it, by() moves it, lift() lets it glide on, stop() stops the glide and says whether there was one
function pageScroll(el) {
  let box = null; let pos = 0; let places = []; let end = null;
  const put = (v) => { pos = Math.min(box.scrollHeight - box.clientHeight, Math.max(0, v)); box.scrollTop = pos; return pos === v; };   // false — an end of the page
  const start = (t) => { box = scrollerOf(el); if (box) { pos = box.scrollTop; places = [{ t, pos }]; } };
  const by = (dy, t) => { if (!box) return; put(pos + dy); places = [...places.filter((p) => t - p.t <= GLIDE.last), { t, pos }]; };
  const stop = () => { if (!end) return false; end(); return true; };
  const lift = (t) => {
    if (!box) return; const v = glideSpeed(places, t); if (glideAt(v, 0).done) return;
    const b = box; const from = pos; const t0 = performance.now(); let raf = 0; let seen = b.scrollTop;
    end = () => { end = null; cancelAnimationFrame(raf); b.removeEventListener('wheel', stop); b.removeEventListener('pointerdown', stop); };
    b.addEventListener('wheel', stop, { passive: true }); b.addEventListener('pointerdown', stop);
    const step = () => {
      if (!el.isConnected || Math.abs(b.scrollTop - seen) > 2) { stop(); return; }   // the window was closed, or something else moved the page
      const g = glideAt(v, performance.now() - t0);
      if (!put(from + g.by) || g.done) { stop(); return; }
      seen = b.scrollTop; raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  return { start, by, lift, stop };
}

// onHold(x, y, page, sx, sy) — as onTap, when a finger comes down: null, or the thing to take if it stays still: { x, y — its place on the sheet; take() — it is taken, overlay no longer draws it;
// paint(g, sx, sy, k) — draws it at a place of the viewer, k times its size; top() — from where down the viewer is on the screen; end(at) — let go: at = [x, y] of its new place, null — where it was }
// render(page, clip, zoom) — a picture of this piece of the sheet, anything a canvas can draw, instead of the worker's; sharpest — the largest zoom worth asking for; wait — what stands there until the sheet has come
export function createViewer({ wk, pages, render = null, sharpest = 8, wait = 'Загружаю лист…', height = '58vh', onTap, onClick, onRect, onView, rectMode = () => false, onGrab, onHold, twoPan = false, overlay, dim = () => 1 }) {  // onClick — as onTap, a moment later, right inside the browser's click; onGrab(x, y) — a finger came down on this place of the sheet: a function (dx, dy) that follows it, or null to drag the drawing; dim — brightness of the drawing (0..1); onView() — the page, place or zoom changed (not a redraw alone)
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let page = 0; let base = null; let baseSize = [1, 1]; let baseZ = 1; let tile = null; let tileTimer = null; let rectNow = null; let sz = null;  // sz — the measured size { w, h }
  const view = { s: 1, ox: 0, oy: 0 };
  const wrap = h('div', { style: { position: 'relative', height, overflow: 'hidden', background: '#fff', borderRadius: '8px', touchAction: 'none', userSelect: 'none', webkitUserSelect: 'none', webkitTouchCallout: 'none' } });
  wrap.addEventListener('contextmenu', (e) => e.preventDefault());   // a held finger is not a question for the phone's menu
  const cv = h('canvas', { style: { position: 'absolute', inset: 0, width: '100%', height: '100%' } }); wrap.append(cv);
  const g = cv.getContext('2d');
  const msg = h('div', { style: { position: 'absolute', left: '8px', top: '8px', color: '#555', font: '13px system-ui' } }, wait); wrap.append(msg);

  const toScr = (x, y) => [(x - view.ox) * view.s, (y - view.oy) * view.s];
  const toPt = (sx, sy) => [sx / view.s + view.ox, sy / view.s + view.oy];
  function size() { const r = wrap.getBoundingClientRect(); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); sz = { w: r.width, h: r.height }; return r; }
  // the drawing and the caller's marks on a canvas; k — its pixels per px of the viewer
  function scene(c, k) {
    c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
    c.globalAlpha = dim();
    if (base) c.drawImage(base, -view.ox * view.s, -view.oy * view.s, baseSize[0] * view.s, baseSize[1] * view.s);
    if (tile && tile.page === page) { const [x0, y0] = toScr(tile.clip[0], tile.clip[1]); c.drawImage(tile.img, x0, y0, (tile.clip[2] - tile.clip[0]) * view.s, (tile.clip[3] - tile.clip[1]) * view.s); }
    c.globalAlpha = 1;
    overlay?.(c, api);
  }
  function draw() {
    if (!cv.width) size();
    if (holding?.taken) { drawHeld(); return; }
    scene(g, dpr);
    if (rectNow) { g.strokeStyle = '#ff453a'; g.setLineDash([6, 4]); g.lineWidth = 2; g.strokeRect(rectNow[0], rectNow[1], rectNow[2] - rectNow[0], rectNow[3] - rectNow[1]); g.setLineDash([]); }
  }

  // ---- a thing taken by a held finger ----
  let holding = null;   // { grip, press, at — its place on the sheet, finger — px, timer, taken, still, big, sharp — how many times the size of the screen `big` is }
  // The drawing stands still, so the scene without the thing is drawn once — as large as the screen and for the magnifier — and every move of the finger only copies from the two
  const layer = (m) => { const c = document.createElement('canvas'); c.width = cv.width * m; c.height = cv.height * m; scene(c.getContext('2d'), dpr * m); return c; };
  const stale = () => { if (holding) { holding.still = null; holding.big = null; } };   // the picture under the thing has changed
  function drawHeld() {
    const held = holding; const { r, zoom } = LENS;
    held.still ||= layer(1);
    if (!held.big) { held.sharp = Math.min(zoom, Math.sqrt(15e6 / (cv.width * cv.height))); held.big = layer(held.sharp); }   // a canvas of an iPad holds some 16 million pixels
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(held.still, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const [x, y] = toScr(...held.at); held.grip.paint(g, x, y, HOLD.grow);
    const [cx, cy] = lensSpot(...held.finger, sz.w, held.grip.top?.() || 0); const k = dpr * held.sharp;
    const ring = () => { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); };
    g.save(); ring(); g.fillStyle = '#fff'; g.fill(); g.clip();
    g.drawImage(held.big, (x - r / zoom) * k, (y - r / zoom) * k, (2 * r / zoom) * k, (2 * r / zoom) * k, cx - r, cy - r, 2 * r, 2 * r);
    g.translate(cx, cy); g.scale(zoom, zoom); g.globalAlpha = 0.7; held.grip.paint(g, 0, 0, 1); g.restore();   // a little clear: the exact place is under its middle
    ring(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#333'; g.stroke();
  }
  // a finger came down at sx, sy: if the screen has something there, it is taken after a while without a move
  function waitHold(sx, sy) {
    const [x, y] = toPt(sx, sy); const grip = onHold?.(x, y, page, sx, sy); if (!grip) return;
    const held = { grip, press: createHold(sx, sy, performance.now()), at: [grip.x, grip.y], finger: [sx, sy], taken: false, still: null, big: null };
    held.timer = setTimeout(() => { if (holding !== held || !wrap.isConnected || !held.press.due(performance.now())) return; held.taken = true; grip.take(); draw(); }, HOLD.time + 10);
    holding = held;
  }
  // at — where the thing was put, null — it goes back (or was never taken)
  function letGo(at = null) {
    const held = holding; if (!held) return;
    holding = null; clearTimeout(held.timer); if (!held.taken) return;
    [held.still, held.big].forEach((c) => { if (c) c.width = 0; });   // the iPhone counts the memory of canvases
    held.grip.end(at); draw();
  }
  async function piece(p, clip, zoom) { if (render) return render(p, clip, zoom); const r = await wk.call('crop', { page: p, clip, zoom, raw: true }); return createImageBitmap(new ImageData(r.data, r.w, r.h)); }
  // the whole sheet: the worker draws it at the zoom it was asked for, ready pictures come at a zoom of their own
  // → false: another sheet was chosen meanwhile
  async function whole() {
    const at = page; const pg = pages[page]; if (!render) baseZ = Math.min(1, 2400 / Math.max(pg.w, pg.h));
    const img = await piece(at, [0, 0, pg.w, pg.h], render ? 1 : baseZ); if (at !== page) return false;
    if (render) baseZ = img.width / pg.w;
    base = img; baseSize = render ? [pg.w, pg.h] : [img.width / baseZ, img.height / baseZ]; return true;
  }
  function fit() { const r = wrap.getBoundingClientRect(); const pg = pages[page]; view.s = Math.min(r.width / pg.w, r.height / pg.h); view.ox = -(r.width / view.s - pg.w) / 2; view.oy = -(r.height / view.s - pg.h) / 2; draw(); schedTile(); onView?.(); }
  async function load(p = page) {
    page = p; tile = null; base = null; msg.style.display = ''; draw();
    if (!(await whole())) return;
    msg.style.display = 'none'; fit();
  }
  // a sharp image of the visible part: rendered with a margin around it (a small pan needs no re-render); the old one stays in place until the new one is ready
  let busy = false; let again = false;
  function schedTile() { clearTimeout(tileTimer); tileTimer = setTimeout(renderTile, 70); }
  async function renderTile() {
    if (busy) { again = true; return; }
    const r = wrap.getBoundingClientRect(); const z = Math.min(sharpest, view.s * dpr);
    if (z <= baseZ * 1.2) { if (tile) { tile = null; draw(); } return; }
    const pg = pages[page]; const [x0, y0] = toPt(0, 0); const [x1, y1] = toPt(r.width, r.height);
    if (tile && tile.page === page && tile.z >= z * 0.9 && tile.z <= z * 1.6 && tile.clip[0] <= Math.max(0, x0) && tile.clip[1] <= Math.max(0, y0) && tile.clip[2] >= Math.min(pg.w, x1) && tile.clip[3] >= Math.min(pg.h, y1)) return;
    const mx = (x1 - x0) * 0.25; const my = (y1 - y0) * 0.25;
    const clip = [Math.max(0, x0 - mx), Math.max(0, y0 - my), Math.min(pg.w, x1 + mx), Math.min(pg.h, y1 + my)]; if (clip[2] <= clip[0] || clip[3] <= clip[1]) return;
    busy = true;
    try { const at = page; const img = await piece(at, clip, z); tile = { page: at, clip, img, z }; stale(); draw(); } catch { /* harmless: the base image stays */ }
    busy = false; if (again) { again = false; renderTile(); }
  }
  function zoomAt(sx, sy, f) { const [px, py] = toPt(sx, sy); view.s = Math.min(20, Math.max(0.05, view.s * f)); view.ox = px - sx / view.s; view.oy = py - sy / view.s; draw(); schedTile(); onView?.(); }
  const zoomBy = (f) => { const r = wrap.getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, f); };
  // show a place of the sheet enlarged (e.g. the point of an opened card); midY() — how far from the top it is put, when only a part of the viewer is on the screen
  async function focus(x, y, p = page, s = 2.5, midY = null) {
    if (p !== page || !base) await load(p);
    const r = wrap.getBoundingClientRect(); view.s = s; view.ox = x - r.width / 2 / s; view.oy = y - (midY ? midY() : r.height / 2) / s; tile = null; draw(); schedTile(); onView?.();
  }
  // the page and the drawing point at the middle of the viewer, or null while there is no size or no page
  const centre = () => (sz?.w && sz.h && base ? { page, ...centreOf(view, sz.w, sz.h) } : null);
  // show a remembered view { page, x, y, s }
  const restore = ({ page: p, x, y, s }) => focus(x, y, p, Math.min(20, Math.max(0.05, s)));

  const fingers = createFingers(); const paper = pageScroll(wrap);
  // of one finger: where it came down, where it was last, whether it moved, whether it stopped a gliding page (then it is not a tap)
  let downAt = null; let last = null; let moved = false; let caught = false; let hold = null; let tapped = null;   // tapped — the tap whose click has not come yet
  const local = (e) => { const r = wrap.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  wrap.addEventListener('pointerdown', (e) => {
    try { wrap.setPointerCapture(e.pointerId); } catch { /* harmless: the finger is already up */ }
    const glided = paper.stop(); tapped = null;
    const count = fingers.down(e.pointerId, e.clientX, e.clientY);
    if (count === 1) { downAt = local(e); last = downAt; moved = false; caught = glided; hold = onGrab?.(...toPt(...downAt)) || null; letGo(); if (!hold && !glided && e.button === 0) waitHold(...downAt); }
    else if (hold) { hold(0, 0); hold = null; draw(); }   // a second finger: what the first one took goes back
    else if (rectNow) { rectNow = null; draw(); }   // a second finger drops the unfinished frame
    if (count > 1 && holding) { holding.press.second(); letGo(); }   // and so does a thing held still
  });
  wrap.addEventListener('pointermove', (e) => {
    const was = fingers.mode; const step = fingers.move(e.pointerId, e.clientX, e.clientY);
    if (fingers.two) {
      if (!twoPan && !was && fingers.mode === 'scroll') paper.start(e.timeStamp);
      if (!twoPan && step?.mode === 'scroll') paper.by(-step.dy, e.timeStamp);
      if (step?.mode === 'zoom' || (twoPan && step)) {   // the place of the sheet under the middle of the fingers stays under it
        const r = wrap.getBoundingClientRect(); const mx = step.x - r.left; const my = step.y - r.top; const [px, py] = toPt(mx - step.dx, my - step.dy);
        view.s = Math.min(20, Math.max(0.05, view.s * step.k)); view.ox = px - mx / view.s; view.oy = py - my / view.s; draw(); onView?.();
      }
      return;
    }
    if (!last) return;
    const cur = local(e); const prev = last; last = cur;
    if (Math.hypot(cur[0] - downAt[0], cur[1] - downAt[1]) > 6) moved = true;
    if (holding) {
      const way = holding.press.move(...cur);
      if (holding.press.state === 'off') letGo();   // it moved too soon: an ordinary drag
      else if (way) { const pg = pages[page]; holding.at = keepOnSheet(holding.grip.x + way[0] / view.s, holding.grip.y + way[1] / view.s, pg.w, pg.h); holding.finger = cur; draw(); return; }
    }
    if (hold) { hold((cur[0] - downAt[0]) / view.s, (cur[1] - downAt[1]) / view.s); draw(); return; }
    if (rectMode()) { rectNow = [Math.min(downAt[0], cur[0]), Math.min(downAt[1], cur[1]), Math.max(downAt[0], cur[0]), Math.max(downAt[1], cur[1])]; draw(); return; }
    view.ox -= (cur[0] - prev[0]) / view.s; view.oy -= (cur[1] - prev[1]) / view.s; draw(); schedTile(); onView?.();
  });
  // a finger is lifted, or the phone took the gesture away (cancelled): then no tap, no frame and no glide
  const up = (e, cancelled) => {
    const g = fingers.up(e.pointerId); if (!g) return;
    if (g.last) { last = null; hold = null; }
    if (holding) { const { taken, press, at } = holding; letGo(!cancelled && press.moved ? at : null); if (taken) return; }   // a thing that was taken is no tap
    if (g.two) {
      if (!twoPan && g.last && g.mode === 'scroll' && !cancelled) paper.lift(e.timeStamp);
      if (g.last && (twoPan || g.mode === 'zoom')) schedTile();
      return;
    }
    if (rectNow) { const f = rectNow; rectNow = null; if (!cancelled) onRect?.([...toPt(f[0], f[1]), ...toPt(f[2], f[3])], page); draw(); return; }
    if (moved) { schedTile(); return; }
    if (cancelled || caught) return;
    const [sx, sy] = local(e); const [x, y] = toPt(sx, sy); tapped = [x, y, page, sx, sy]; onTap?.(...tapped);
  };
  wrap.addEventListener('pointerup', (e) => up(e, false)); wrap.addEventListener('pointercancel', (e) => up(e, true));
  wrap.addEventListener('click', () => { const t = tapped; tapped = null; if (t) onClick?.(...t); });
  wrap.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = local(e); zoomAt(x, y, e.deltaY < 0 ? 1.25 : 0.8); }, { passive: false });
  // a new size keeps the middle of the view and the zoom (the centre is taken with the old size)
  const remeasure = () => {
    const c = centre(); const r = size();
    if (c && r.width && r.height) { const k = cornerOf(c, r.width, r.height); view.ox = k.ox; view.oy = k.oy; }
    stale(); draw(); if (c) schedTile();
  };
  // The box changes for more reasons than the window's `resize`: the keyboard, a scrollbar, a screen that puts the viewer back (KI-44). The viewer watches
  // its own box; out of the page or hidden it has no size and is measured when it is back. An observer of a node that left the page keeps nothing alive
  const onSize = () => {
    if (!sz) return;   // nothing is measured before start()
    const r = wrap.getBoundingClientRect(); if (!r.width || !r.height) return;
    if (Math.abs(r.width - sz.w) < 0.5 && Math.abs(r.height - sz.h) < 0.5) return;
    remeasure();
  };
  new ResizeObserver(onSize).observe(wrap);
  // another height, in px (the screen around the viewer changed)
  const setHeight = (px) => { const v = `${px}px`; if (wrap.style.height === v) return; wrap.style.height = v; onSize(); };

  const zoomBtns = () => [
    h('button', { type: 'button', class: 'sec', style: { padding: '6px 12px' }, onclick: () => zoomBy(1.5) }, '＋'),
    h('button', { type: 'button', class: 'sec', style: { padding: '6px 12px' }, onclick: () => zoomBy(1 / 1.5) }, '－'),
    h('button', { type: 'button', class: 'sec', style: { padding: '6px 10px' }, onclick: () => fit() }, '⤢ Весь лист')];
  // re-render the sheet image keeping the view (e.g. after drawing layers are switched on or off)
  async function refreshImage() { if (!(await whole())) return; tile = null; stale(); draw(); schedTile(); }
  const api = { el: wrap, view, toScr, toPt, draw, fit, load, focus, centre, restore, zoomBy, zoomBtns, refreshImage, setHeight, get page() { return page; }, start: () => new Promise((res) => requestAnimationFrame(() => { size(); res(load(page)); })) };
  return api;
}

// A mark on the plan: a circle + a caption
export function mark(g, api, it, color, label, { crossed = false, fill = false, minR = 6, rPt = null } = {}) {
  const [x, y] = api.toScr(it.x, it.y); const r = Math.max(minR, (rPt ?? (Math.max(it.w || 8, it.h || 8) / 2 + 2)) * api.view.s);
  const w0 = it.w || 0; const h0 = it.h || 0; const text = !rPt && w0 && h0 && Math.max(w0, h0) / Math.min(w0, h0) > 1.6;  // a text caption — a frame
  g.lineWidth = 2; g.strokeStyle = color; g.beginPath();
  if (text) { const hw = Math.max(4, (w0 / 2 + 2) * api.view.s); const hh = Math.max(3, (h0 / 2 + 2) * api.view.s); g.rect(x - hw, y - hh, 2 * hw, 2 * hh); } else g.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { g.fillStyle = `${color}33`; g.fill(); }
  g.stroke();
  if (crossed) { g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); }
  if (label && api.view.s > 0.35) { g.font = 'bold 12px system-ui'; const w = g.measureText(label).width; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(x + r, y - r - 12, w + 4, 14); g.fillStyle = color; g.fillText(label, x + r + 2, y - r); }
}
