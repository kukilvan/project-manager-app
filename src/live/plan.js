// «План» of the live page: a tab per sheet, the sheet under the fingers with the marks of its points, and the legend (spec 14 § 6.3).
// The sheet is moved by the viewer of the app (src/app/views/planview.js) and the marks are drawn by the app's markdraw.js; the picture comes from a drawing pack (pack.js), which the loader has put on the phone.
// The part stays alive while the page is open: new data changes the marks under the fingers, and a sheet that was left comes back at its place. What is on the sheets is counted by two pure functions.
//
// Contents:
// - sheetsOf(extract), marksOf(extract, sheet) — the tabs; the marks as drawMarks() takes them
// - createPlan({ file, onSheet }) → { el, show(extract, lang, loading), arrived(name), reset() }
import { h, mousePc } from '../app/ui.js';
import { createViewer } from '../app/views/planview.js';
import { drawMarks } from '../app/views/markdraw.js';
import { PLAN_PALETTE, FULL_WIDTH, gradientColor } from '../domain/plan.js';
import { readPack, drawPiece } from './pack.js';
import { LEGEND, nameIn, say } from './texts.js';

/** → [{ id, drawing, page, name, number, w, h, pack }]; number — of the page, when the drawing has several; pack: null — not made yet */
export const sheetsOf = (extract) => extract.drawings.flatMap((d, drawing) => d.pages.map((p) => ({
  id: `${d.id}|${p.page}`, drawing, page: p.page, name: d.name, number: d.pages.length > 1 ? p.page + 1 : 0, w: p.w, h: p.h, pack: p.pack || null })));

export function marksOf(extract, sheet) {
  const icons = new Map(extract.icons.map((i) => [i.type, i]));
  return extract.marks.filter((m) => m.drawing === sheet.drawing && m.page === sheet.page).map((m) => {
    const pos = { x: m.x, y: m.y, w: m.w, h: m.h }; const icon = icons.get(m.icon);
    return { pos, color: m.color, width: m.full ? FULL_WIDTH : 1, on: true, labels: m.points.map((n) => extract.points[n].label), tag: !!m.label, icons: icon ? [{ key: icon.type, png: icon.png, w: icon.w, h: icon.h, pos }] : [] };
  });
}

const SWATCH = { new: PLAN_PALETTE.gray, measured: PLAN_PALETTE.blue, pulled: PLAN_PALETTE.pulled, ready: PLAN_PALETTE.full, problem: PLAN_PALETTE.red };
const strip = `linear-gradient(to right, ${[0, 0.25, 0.5, 0.75, 1].map((t) => gradientColor(t)).join(', ')})`;
const swatch = (kind) => h('i', kind === 'after' ? { class: 'strip', style: { background: strip } } : { style: { border: `${kind === 'ready' ? 3.5 : 2}px solid ${SWATCH[kind]}` } });

/** file(name) → the bytes of a pack that is on the phone, or null; onSheet(name) — the pack of the sheet that is looked at now */
export function createPlan({ file, onSheet = () => {} }) {
  const tabs = h('div', { class: 'sheets' }); const box = h('div', { class: 'plan', dir: 'ltr' }); const note = h('div', { class: 'plan-note' }); const legend = h('div', { class: 'legend' }); const none = h('div', { class: 'note' });
  const el = h('div', { class: 'planpage' });
  let extract = null; let lang = 'ru'; let loading = false; let sheets = []; let chosen = ''; let marks = [];
  let open = null;   // the sheet on the screen: { sheet, viewer, size, pack — of readPack(), ready — its first picture stands }
  const views = new Map();   // sheet → where it was left

  const close = () => { if (!open) return; const cv = open.viewer.el.querySelector('canvas'); open = null; cv.width = 0; };   // the iPhone counts the memory of canvases
  const read = async (name) => { const bytes = name && await file(name); return bytes ? readPack(bytes) : null; };
  const button = (text, onclick) => h('button', { type: 'button', onclick }, text);

  function notes() {
    const s = open?.sheet; const text = s && !s.pack ? say(lang, 'drawingWaits') : '';
    note.replaceChildren(...(text ? [h('span', { dir: 'auto' }, text)] : s && !open.pack && loading ? [h('div', { class: 'wait' })] : []));
  }
  async function start(sheet) {
    close();
    const size = { w: sheet.w || 1000, h: sheet.h || 700 }; const mine = { sheet, size, pack: null, ready: false, viewer: null };
    const viewer = createViewer({
      pages: [size], height: '100%', wait: '', twoPan: true, sharpest: 4, render: (_page, clip, zoom) => drawPiece(mine.pack, clip, zoom),
      onView: () => { const c = mine.ready && viewer.centre(); if (c) views.set(sheet.id, c); },
      overlay: (g, api) => drawMarks(g, api, marks, { lineK: mousePc() ? 2 : 0.75, redraw: () => { if (open === mine) viewer.draw(); } }),
    });
    mine.viewer = viewer; open = mine;
    box.replaceChildren(h('div', { class: 'plan-sheet' }, viewer.el), note, h('div', { class: 'zoom' }, button('＋', () => viewer.zoomBy(1.5)), button('－', () => viewer.zoomBy(1 / 1.5)), button('⤢', () => viewer.fit())));
    notes(); onSheet(sheet.pack || '');
    await put(mine, await read(sheet.pack)); if (open !== mine) return;
    const first = mine.pack; await viewer.start(); if (open !== mine) return;
    const was = views.get(sheet.id); if (was) await viewer.restore(was);
    mine.ready = true; if (mine.pack !== first) { const { pack } = mine; mine.pack = first; await put(mine, pack); }   // it came while the first picture was being drawn
  }
  // the pictures of a sheet came, or went with a new version of the drawing
  async function put(mine, pack) {
    if (open !== mine || mine.pack === pack) return;
    mine.pack = pack; notes();
    const sized = mine.sheet.w > 0 || !pack; if (!sized) Object.assign(mine.size, { w: pack.w, h: pack.h });   // a drawing without a point says its size only now
    if (mine.ready) await (sized ? mine.viewer.refreshImage() : mine.viewer.load());
  }

  function drawTabs() {
    tabs.replaceChildren(...sheets.map((s) => h('button', { type: 'button', class: s.id === chosen ? 'on' : '', onclick: () => { if (s.id !== chosen) { chosen = s.id; draw(); tabs.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } } },
      h('bdi', {}, s.name), s.number ? ` · ${s.number}` : '')));
    legend.replaceChildren(...Object.keys(LEGEND).map((kind) => h('span', {}, swatch(kind), nameIn(lang, LEGEND[kind]))));
  }
  function draw() {
    const sheet = sheets.find((s) => s.id === chosen) || sheets[0];
    if (!sheet) { close(); chosen = ''; none.textContent = say(lang, 'noDrawings'); el.replaceChildren(none); return; }
    chosen = sheet.id; marks = marksOf(extract, sheet); drawTabs();
    if (!tabs.isConnected || tabs.parentNode !== el) el.replaceChildren(tabs, box, legend);
    if (open?.sheet.id !== sheet.id) { start(sheet); return; }
    const mine = open; const other = mine.sheet.pack !== sheet.pack; mine.sheet = sheet;
    if (other) { onSheet(sheet.pack || ''); read(sheet.pack).then((pack) => put(mine, pack)); }
    notes(); if (mine.ready) mine.viewer.draw();
  }

  return {
    el,
    /** loading — files are on their way */
    show(next, nextLang, nextLoading) {
      const same = next === extract && nextLang === lang; loading = nextLoading; if (same) { notes(); return; }
      extract = next; lang = nextLang; sheets = sheetsOf(extract); draw();
    },
    /** The tab is on the screen again; a viewer that was started while it was hidden has no size yet */
    shown() { const mine = open; requestAnimationFrame(() => { if (open === mine && mine?.ready && !(mine.viewer.view.s > 0 && Number.isFinite(mine.viewer.view.ox))) mine.viewer.fit(); }); },
    /** A file has been loaded */
    arrived(name) { const mine = open; if (mine && mine.sheet.pack === name && !mine.pack) read(name).then((pack) => put(mine, pack)); },
    /** Another link: nothing of the one before stays */
    reset() { close(); views.clear(); extract = null; sheets = []; chosen = ''; el.replaceChildren(); },
  };
}
