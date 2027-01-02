// Drawing a project sheet with its points, shared by «План», «Протяжки» and the checks window: opening the PDF, the frames, tags and pull circles of the points, and which point a tap hits.
// The caller creates the worker (makeWorker of tohnitview.js) and the viewer (planview.js), gives the points and their colors and decides what a tap does; nothing is saved here.
// Reads the context from store.js and the drawing file through drawings.js.
//
// Contents:
// - outline(), placeTags(), markBox(), drawCameras(), nearestMark(), PULL_DOT — passed on from markdraw.js, which does the drawing
// - openSheet() — the file and the pages of a drawing, with the layers switched off on this device
// - shOf(), tagOf() — door short labels
// - drawPoints() — all points of a page, one frame per mark, in the caller's colors
// - chooseOnMark() — the question «Точки на этой отметке»
import { h, openModal } from '../ui.js';
import { state, currentProject } from '../store.js';
import { loadDrawing, posKey } from '../drawings.js';
import { comparePoints, doorCfgOf, doorCfgShort, doorShortColor, needsTag } from '../../domain/index.js';
import { drawMarks } from './markdraw.js';

export { outline, placeTags, markBox, drawCameras, nearestMark, PULL_DOT } from './markdraw.js';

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

/**
 * The points of the viewer's page: one frame per mark, an icon for the points that have one, a tag where the drawing does not name the point, circles of an unfinished pull.
 * look(group) → { color, width?, pull? } for the points of one mark; lit(point) — false: pale and without a tag; selected(point) — a blue frame around;
 * lineK, room, redraw — as in drawMarks() of markdraw.js.
 */
export function drawPoints(g, api, points, { look, lit = () => true, selected = () => false, lineK = 1, room = [], redraw }) {
  const icons = currentProject()?.typeIcons || {};
  // several points on one mark share one frame, color and tag
  const groups = new Map();
  for (const p of points) { if ((p.pos.page || 0) !== api.page) continue; const k = posKey(p.pos); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  const marks = [...groups.values()].map((grp) => ({
    width: 1, ...look(grp), pos: grp[0].pos, on: grp.some(lit), selected: grp.some(selected), labels: grp.map(tagOf), sh: shOf(grp[0]), tag: needsTag(grp),
    icons: grp.filter((q) => q.pos.icon && icons[q.typeId]).map((q) => ({ key: q.typeId, ...icons[q.typeId], pos: q.pos })),
  }));
  drawMarks(g, api, marks, { lineK, room, redraw });
}

// ---------- taps ----------
/** Several points on one mark: which one? */
export function chooseOnMark(points, onPick) {
  const close = openModal('Точки на этой отметке', h('div', { class: 'card', style: { padding: 0 } }, [...points].sort(comparePoints)
    .map((p) => h('div', { class: 'item', onclick: () => { close(); onPick(p); } }, h('div', { class: 'name' }, p.label, h('div', { class: 'sub' }, p.typeId))))), {});
}
