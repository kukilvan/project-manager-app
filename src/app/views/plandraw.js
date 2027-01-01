// Drawing a project sheet with its points, shared by «План», «Протяжки» and the checks window: opening the PDF, the frames, tags and pull circles of the points, and which point a tap hits.
// The caller creates the worker (makeWorker of tohnitview.js) and the viewer (planview.js), gives the points and their colors and decides what a tap does; nothing is saved here.
// Reads the context from store.js and the drawing file through drawings.js.
//
// Contents:
// - openSheet() — the file and the pages of a drawing, with the layers switched off on this device
// - shOf(), tagOf(), isText(), outline(), placeTags() — door short labels, frames, non-overlapping tags, circles of an unfinished pull
// - drawPoints() — all points of a page, one frame per mark, in the caller's colors
// - markBox(), drawCameras() — the box of a mark on the screen; the cameras of the photos («Значки фото»), placed by src/domain/photoplaces.js
// - nearestMark(), chooseOnMark() — the point under a tap; the question «Точки на этой отметке»
import { h, openModal } from '../ui.js';
import { state, currentProject } from '../store.js';
import { loadDrawing, posKey } from '../drawings.js';
import { comparePoints, combineLabels, doorCfgOf, doorCfgShort, doorShortColor, PLAN_PALETTE } from '../../domain/index.js';

/** Opens a drawing in the worker → { buf, from, pages, t0, t1, t2, tw }: the file, where it came from, its pages and the times for the log line. onDownload() — it was not on this device */
export async function openSheet(d, wk, { onDownload } = {}) {
  // the PDF reader module loads and starts at the same time as the drawing file is read
  const t0 = performance.now(); const warm = wk.call('warm').then(() => performance.now() - t0, () => 0);
  const buf = await loadDrawing(d); const from = loadDrawing.from || 'устройства'; const t1 = performance.now();
  if (from === 'Диска') onDownload?.();
  const o = await wk.call('openDoc', { data: buf.slice(0) }); const t2 = performance.now();
  const tw = await warm;
  const offLayers = (() => { try { return JSON.parse(localStorage.getItem(`pz.layers.${d.id}`) || '[]'); } catch { return []; } })();
  if (offLayers.length) await wk.call('setLayers', { off: offLayers });
  return { buf, from, pages: o.pages, t0, t1, t2, tw };
}

// the point's tag on the plan: a door with a configuration also gets «ЭМ» / «МХ»
export const shOf = (p) => { const c = doorCfgOf(p, state.ctx); const t = c ? doorCfgShort(state.ctx, c) : ''; return t ? { text: t, color: doorShortColor(state.ctx, c) || '#111' } : null; };
export const tagOf = (p) => { const c = doorCfgOf(p, state.ctx); const sh = c ? doorCfgShort(state.ctx, c) : ''; return sh ? `${p.label} ${sh}` : p.label; };
// a caption on the drawing — a frame around the text; an icon without a caption — a circle of its size
export const isText = (pos) => { const w = pos.w || 0; const hh = pos.h || 0; return w && hh && Math.max(w, hh) / Math.min(w, hh) > 1.6; };
export function outline(g, api, pos, color, { width = 1.5, pad = 1.5, fill = null } = {}) {
  const s = api.view.s; const [x, y] = api.toScr(pos.x, pos.y);
  g.strokeStyle = color; g.lineWidth = width; g.beginPath();
  if (isText(pos)) { const w = (pos.w / 2 + pad) * s; const hh = (pos.h / 2 + pad) * s; g.rect(x - Math.max(w, 4), y - Math.max(hh, 3), 2 * Math.max(w, 4), 2 * Math.max(hh, 3)); }
  else g.arc(x, y, Math.max(5, (Math.max(pos.w || 8, pos.h || 8) / 2 + pad) * s), 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
  g.stroke();
}
// the font of the tags and the pull circles: they grow with the zoom
const tagFont = (api) => Math.round(Math.min(26, Math.max(12, 5.5 * api.view.s)));
// the circles of an unfinished pull: one per cable (at most 10 shown), filled for a pulled one
export const PULL_DOT = PLAN_PALETTE.pulled;
const dotsRad = (fs) => Math.max(2.5, fs * 0.22);
const dotsRow = (fs) => 2 * dotsRad(fs) + 3;
const dotsCount = (pull) => Math.min(pull.total, 10);
const dotsWidth = (pull, fs) => dotsCount(pull) * (2 * dotsRad(fs) + 2) - 2;
function drawPullDots(g, pull, x0, cy, fs) {
  const rad = dotsRad(fs); const n = dotsCount(pull);
  const filled = n === pull.total ? pull.done : Math.min(n - 1, Math.max(pull.done > 0 ? 1 : 0, Math.round((pull.done / pull.total) * n)));
  g.lineWidth = 1; g.strokeStyle = PULL_DOT;
  for (let i = 0; i < n; i++) { g.beginPath(); g.arc(x0 + rad + i * (2 * rad + 2), cy, rad - 0.5, 0, Math.PI * 2); g.fillStyle = i < filled ? PULL_DOT : '#fff'; g.fill(); g.stroke(); }
}
// tags of icons (points with no caption on the drawing): they grow with the zoom, sit in a frame of the point's color,
// and are placed where they do not cover icons and other tags; t.width thickens the frame (a finished point), t.line — all lines (2 on a computer, 0.75 on a phone);
// t.pull ({ done, total }) adds a row of circles to the tag, one per cable of an unfinished pull
export function placeTags(g, api, tags, circles, frames = []) {
  const fs = tagFont(api);
  g.font = `bold ${fs}px system-ui`; g.textBaseline = 'middle';
  const placed = [...frames]; const padX = 4;
  const hitsBox = (b) => placed.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
  const hitsCircle = (b) => circles.some(([cx, cy, cr]) => { const dx = Math.max(b[0] - cx, 0, cx - b[2]); const dy = Math.max(b[1] - cy, 0, cy - b[3]); return dx * dx + dy * dy < cr * cr; });
  for (const t of tags.sort((a, b) => a.y - b.y || a.x - b.x)) {
    const lines = combineLabels(t.labels || [t.p.label]); const lh = fs + 2; const hh = lines.length * lh + 4 + (t.pull ? dotsRow(fs) : 0);
    const w = Math.max(...lines.map((l) => g.measureText(l).width), t.pull ? dotsWidth(t.pull, fs) : 0) + 2 * padX; const gap = 3; const r = t.r;
    const opts = [[t.x + r + gap, t.y - r - hh + 4], [t.x + r + gap, t.y - hh / 2], [t.x + r + gap, t.y + r - 4], [t.x - w / 2, t.y - r - hh - gap], [t.x - w / 2, t.y + r + gap],
      [t.x - r - gap - w, t.y - r - hh + 4], [t.x - r - gap - w, t.y - hh / 2], [t.x - r - gap - w, t.y + r - 4],
      [t.x + r + gap, t.y - r - 2 * hh], [t.x - w / 2, t.y + r + gap + hh], [t.x - w / 2, t.y - r - 2 * hh - gap], [t.x + r + gap, t.y + r + hh]];
    const box = ([x0, y0]) => [x0, y0, x0 + w, y0 + hh];
    const best = opts.map(box).find((b) => !hitsBox(b) && !hitsCircle(b)) || opts.map(box).find((b) => !hitsCircle(b)) || box(opts[0]);
    placed.push(best);
    // a line from the icon to its tag when the tag is moved aside
    const cx = Math.max(best[0], Math.min(t.x, best[2])); const cy = Math.max(best[1], Math.min(t.y, best[3]));
    if (Math.hypot(cx - t.x, cy - t.y) > r + gap + 4) { g.strokeStyle = t.col; g.lineWidth = t.line || 1; g.beginPath(); g.moveTo(t.x, t.y); g.lineTo(cx, cy); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(best[0], best[1], w, hh);
    g.strokeStyle = t.col; g.lineWidth = 2 * (t.width || 1) * (t.line || 1); g.strokeRect(best[0], best[1], w, hh);
    g.fillStyle = '#111'; lines.forEach((l, i) => {
      const yy = best[1] + 2 + lh * i + lh / 2 + 1;
      if (t.sh && lines.length === 1 && l.endsWith(` ${t.sh.text}`)) {  // «ЭМ» / «МХ» — by color
        const main = l.slice(0, -t.sh.text.length); g.fillText(main, best[0] + padX, yy);
        g.fillStyle = t.sh.color; g.fillText(t.sh.text, best[0] + padX + g.measureText(main).width, yy); g.fillStyle = '#111'; return;
      }
      g.fillText(l, best[0] + padX, yy);
    });
    if (t.pull) drawPullDots(g, t.pull, best[0] + padX, best[1] + 2 + lines.length * lh + dotsRad(fs) + 1, fs);
  }
  g.textBaseline = 'alphabetic';
}
// type icons (an image taken from the drawing): they draw the points added on site, on the plan and in the «PDF с номерами»
const iconImgs = new Map();
function iconImg(t, png, redraw) {
  const k = `${t}|${png.length}`; if (iconImgs.has(k)) return iconImgs.get(k);
  const im = new Image(); im.onload = redraw; im.src = png; iconImgs.set(k, im); return im;
}

/**
 * The points of the viewer's page: one frame per mark, an icon for the points that have one, a tag where the drawing does not name the point, circles of an unfinished pull.
 * look(group) → { color, width?, pull? } for the points of one mark; lit(point) — false: pale and without a tag; selected(point) — a blue frame around;
 * lineK — all lines are that much thicker; room — boxes the tags keep free (the cameras); redraw() — an icon image has loaded.
 */
export function drawPoints(g, api, points, { look, lit = () => true, selected = () => false, lineK = 1, room = [], redraw }) {
  const big = api.view.s > 0.6;
  const icons = currentProject()?.typeIcons || {}; const tags = []; const circles = []; const frames = [...room];
  // several points on one mark share one frame, color and tag
  const groups = new Map();
  const capDots = [];
  for (const p of points) { if ((p.pos.page || 0) !== api.page) continue; const k = posKey(p.pos); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  for (const grp of groups.values()) {
    const p = grp[0]; const on = grp.some(lit); const pc = { width: 1, ...look(grp) }; const col = on ? pc.color : '#d0d0d0';
    for (const q of grp) {
      const ic = q.pos.icon && icons[q.typeId];
      if (ic) { const im = iconImg(q.typeId, ic.png, redraw); if (im.complete && im.naturalWidth) { const [sx, sy] = api.toScr(q.pos.x, q.pos.y); const w = (ic.w || 12) * api.view.s; const hh = (ic.h || 12) * api.view.s; g.globalAlpha = on ? 1 : 0.4; g.drawImage(im, sx - w / 2, sy - hh / 2, w, hh); g.globalAlpha = 1; } }
    }
    outline(g, api, p.pos, col, { width: (on ? (big ? 1.5 : 2) * pc.width : 1) * lineK });
    if (grp.some(selected)) outline(g, api, p.pos, '#00b7ff', { width: 3, pad: 1.5 + 3 / api.view.s });
    const labels = grp.map(tagOf); const [x, y] = api.toScr(p.pos.x, p.pos.y);
    if (!isText(p.pos)) {
      const r = Math.max(5, (Math.max(p.pos.w || 8, p.pos.h || 8) / 2 + 1.5) * api.view.s); circles.push([x, y, r]);
      if (on && big) tags.push({ p, col, x, y, r, labels, sh: shOf(p), width: pc.width, line: lineK, pull: pc.pull });
    } else {
      // a caption on the drawing: no tag of our own is needed if there is one point and it is named the same; otherwise (several points, another name) — a tag
      const hw = (p.pos.w / 2 + 2) * api.view.s; const hh2 = (p.pos.h / 2 + 2) * api.view.s;
      const need = grp.length > 1 || !!(p.pos.text && p.pos.text !== p.label);
      // no tag of its own: the circles of an unfinished pull go right under the caption's frame, and the tags keep that room
      const dots = on && big && !need && pc.pull; frames.push([x - hw, y - hh2, x + hw, y + hh2 + (dots ? dotsRow(tagFont(api)) : 0)]);
      if (dots) capDots.push({ pull: pc.pull, x: x - dotsWidth(pc.pull, tagFont(api)) / 2, y: y + hh2 + dotsRow(tagFont(api)) / 2 });
      if (on && big && need) tags.push({ p, col, x, y, r: Math.max(hw, hh2), labels, sh: shOf(p), width: pc.width, line: lineK, pull: pc.pull });
    }
  }
  placeTags(g, api, tags, circles, frames);
  capDots.forEach((c) => drawPullDots(g, c.pull, c.x, c.y, tagFont(api)));
}

// ---------- the cameras ----------
/** The frame or the circle of a mark on the screen → [x0, y0, x1, y1] */
export function markBox(api, pos) {
  const [x, y] = api.toScr(pos.x, pos.y); const { s } = api.view;
  const r = Math.max(5, (Math.max(pos.w || 8, pos.h || 8) / 2 + 1.5) * s);
  const hw = isText(pos) ? Math.max(4, (pos.w / 2 + 1.5) * s) : r; const hh = isText(pos) ? Math.max(3, (pos.h / 2 + 1.5) * s) : r;
  return [x - hw, y - hh, x + hw, y + hh];
}
// violet: no frame, filter or focus of the plan has it. White or dark cameras are lost among the lines of a drawing (compared in ticket 13.11)
const CAMERA = '#6d28d9';
const LOOK = { place: { edge: '#fff', body: CAMERA, lens: '#fff', dot: CAMERA }, point: { edge: CAMERA, body: '#ddd6fe', lens: CAMERA, dot: '#ddd6fe' } };
const rounded = (g, x, y, w, h2, r) => (g.roundRect ? g.roundRect(x, y, w, h2, r) : g.rect(x, y, w, h2));   // an old phone has no roundRect: square corners, not a broken plan
/** list — of layoutCameras(): a full one on a place of its own, a pale one by a point, so that it does not outshine the frames */
export function drawCameras(g, list) {
  for (const { kind, x, y, w, h: hh } of list) {
    const look = LOOK[kind];
    const top = y - hh / 2 + hh * 0.16; const body = hh * 0.84;
    const shape = (pad) => {
      g.beginPath(); rounded(g, x - w / 2 - pad, top - pad, w + 2 * pad, body + 2 * pad, w * 0.16 + pad);
      rounded(g, x - w * 0.2 - pad, y - hh / 2 - pad, w * 0.4 + 2 * pad, hh * 0.3 + 2 * pad, w * 0.06 + pad); g.fill();
    };
    g.fillStyle = look.edge; shape(1.4); g.fillStyle = look.body; shape(0);
    g.beginPath(); g.arc(x, top + body / 2, body * 0.3, 0, Math.PI * 2); g.fillStyle = look.lens; g.fill();
    g.beginPath(); g.arc(x, top + body / 2, body * 0.15, 0, Math.PI * 2); g.fillStyle = look.dot; g.fill();
  }
}

// ---------- taps ----------
// inside the frame or circle with a 10 px margin; of several, the nearest edge wins
function hitDist(s, pos, x, y) {
  const pad = 2 + 10 / s;
  if (isText(pos)) { const dx = Math.max(0, Math.abs(x - pos.x) - pos.w / 2 - pad); const dy = Math.max(0, Math.abs(y - pos.y) - pos.h / 2 - pad); return Math.hypot(dx, dy); }
  return Math.max(0, Math.hypot(x - pos.x, y - pos.y) - Math.max(pos.w || 8, pos.h || 8) / 2 - pad);
}
/** The item of the list whose mark is under the tap, or null. s — the zoom, getPos(item) — its place on the sheet */
export function nearestMark(s, list, getPos, x, y, page) {
  let best = null; let bd = Infinity;
  for (const it of list) { const pos = getPos(it); if ((pos.page || 0) !== page) continue; const dd = hitDist(s, pos, x, y); if (dd < bd) { bd = dd; best = it; } }
  return bd === 0 ? best : null;
}
/** Several points on one mark: which one? */
export function chooseOnMark(points, onPick) {
  const close = openModal('Точки на этой отметке', h('div', { class: 'card', style: { padding: 0 } }, [...points].sort(comparePoints)
    .map((p) => h('div', { class: 'item', onclick: () => { close(); onPick(p); } }, h('div', { class: 'name' }, p.label, h('div', { class: 'sub' }, p.typeId))))), {});
}
