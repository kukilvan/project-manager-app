// «План» of the live page: the search of a point, a tab per sheet, the sheet under the fingers with the marks of its points and the cameras of its photos, and the legend as a filter (spec 14 § 6.3).
// The sheet is moved by the viewer of the app (src/app/views/planview.js) and the marks are drawn by the app's markdraw.js; the picture comes from a drawing pack (pack.js), which the loader has put on the phone.
// The part stays alive while the page is open: new data changes the marks under the fingers, and a sheet that was left comes back at its place. What is on the sheets is counted by pure functions. What a tap opens is decided by main.js.
// The search field is searchbox.js. A tap on a line of the legend leaves only its points bright, the others pale and without labels and cameras; the second tap gives all back.
//
// Contents:
// - sheetsOf(extract), marksOf(extract, sheet, line), placesOf(extract, sheet) — the tabs; the marks as drawMarks() takes them, with the numbers of their points; the places with photos
// - createPlan({ file, onSheet, onMark, onPhotos, onFind, covered }) → { el, show(extract, lang, loading), go(n), select(ids), shown(), arrived(name), reset() }
import { h, mousePc } from '../app/ui.js';
import { createViewer } from '../app/views/planview.js';
import { drawMarks, drawCameras, markBox, nearestMark } from '../app/views/markdraw.js';
import { PLAN_PALETTE, FULL_WIDTH, gradientColor } from '../domain/plan.js';
import { boxGap, cameraAt, layoutCameras } from '../domain/photoplaces.js';
import { readPack, drawPiece } from './pack.js';
import { createSearchBox } from './searchbox.js';
import { markShots, placeOf, placeShots } from './points.js';
import { LEGEND, nameIn, say } from './texts.js';

const CLOSE_UP = 2;       // the zoom a point is shown at, when the sheet is smaller on the screen
const UPPER = 0.2;        // how far from the top of the sheet it is put: the card lies over the lower part
const EDGE = 20;          // px: never closer to the top of the sheet than this, however high the card is

/** → [{ id, drawing, page, name, number, w, h, pack }]; number — of the page, when the drawing has several; pack: null — not made yet */
export const sheetsOf = (extract) => extract.drawings.flatMap((d, drawing) => d.pages.map((p) => ({
  id: `${d.id}|${p.page}`, drawing, page: p.page, name: d.name, number: d.pages.length > 1 ? p.page + 1 : 0, w: p.w, h: p.h, pack: p.pack || null })));

/** line — the chosen line of the legend: a mark is bright (`on`) when one of its points is of it; '' — all are */
export function marksOf(extract, sheet, line = '') {
  const icons = new Map(extract.icons.map((i) => [i.type, i]));
  return extract.marks.filter((m) => m.drawing === sheet.drawing && m.page === sheet.page).map((m) => {
    const pos = { x: m.x, y: m.y, w: m.w, h: m.h }; const icon = icons.get(m.icon);
    return { pos, color: m.color, width: m.full ? FULL_WIDTH : 1, on: !line || m.points.some((n) => extract.points[n].kind === line), points: m.points, labels: m.points.map((n) => extract.points[n].label), tag: !!m.label, icons: icon ? [{ key: icon.type, png: icon.png, w: icon.w, h: icon.h, pos }] : [] };
  });
}

export const placesOf = (extract, sheet) => (extract.places || []).filter((p) => p.drawing === sheet.drawing && p.page === sheet.page);

const SWATCH = { new: PLAN_PALETTE.gray, measured: PLAN_PALETTE.blue, pulled: PLAN_PALETTE.pulled, ready: PLAN_PALETTE.full, problem: PLAN_PALETTE.red };
const strip = `linear-gradient(to right, ${[0, 0.25, 0.5, 0.75, 1].map((t) => gradientColor(t)).join(', ')})`;
const swatch = (kind) => h('i', kind === 'after' ? { class: 'strip', style: { background: strip } } : { style: { border: `${kind === 'ready' ? 3.5 : 2}px solid ${SWATCH[kind]}` } });

/** file(name) → the bytes of a pack that is on the phone, or null; onSheet(name) — the pack of the sheet that is looked at now; onMark(ids) — a tap on a mark with these points, [] — beside all marks; onPhotos(shots) — on a camera;
 * onFind(id) — a point chosen in the search; covered() → how high the card lies over the lower part of the screen, px */
export function createPlan({ file, onSheet = () => {}, onMark = () => {}, onPhotos = () => {}, onFind = () => {}, covered = () => 0 }) {
  const tabs = h('div', { class: 'sheets' }); const box = h('div', { class: 'plan', dir: 'ltr' }); const note = h('div', { class: 'plan-note' }); const legend = h('div', { class: 'legend' }); const none = h('div', { class: 'note' });
  const search = createSearchBox({ onPick: onFind });
  const el = h('div', { class: 'planpage' });
  let extract = null; let lang = 'ru'; let loading = false; let sheets = []; let chosen = ''; let marks = []; let places = []; let cams = [];   // cams — the cameras as they were drawn last, so a tap means what is seen
  let selected = new Set(); let goal = null;   // the points with a blue frame, by id; the place to show when the sheet is ready
  let open = null;   // the sheet on the screen: { sheet, viewer, size, pack — of readPack(), ready — its first picture stands }
  const views = new Map();   // sheet → where it was left
  let line = '';   // the chosen line of the legend, '' — none

  const close = () => { if (!open) return; const cv = open.viewer.el.querySelector('canvas'); open = null; cv.width = 0; };   // the iPhone counts the memory of canvases
  const read = async (name) => { const bytes = name && await file(name); return bytes ? readPack(bytes) : null; };
  const isSelected = (m) => m.points.some((n) => selected.has(extract.points[n].id));
  const button = (text, onclick) => h('button', { type: 'button', onclick }, text);

  function notes() {
    const s = open?.sheet; const text = s && !s.pack ? say(lang, 'drawingWaits') : '';
    note.replaceChildren(...(text ? [h('span', { dir: 'auto' }, text)] : s && !open.pack && loading ? [h('div', { class: 'wait' })] : []));
  }
  function overlay(g, api, mine) {
    const at = (p) => { const [x, y] = api.toScr(p.x, p.y); return { x, y, shots: p.shots }; };
    cams = layoutCameras({ s: api.view.s, places: places.map(at), marks: marks.map((m) => ({ box: markBox(api, m.pos), photos: m.shots, shots: m.shots })) });
    drawMarks(g, api, marks, { lineK: mousePc() ? 2 : 0.75, room: cams.map((c) => c.box), redraw: () => { if (open === mine) api.draw(); } });
    drawCameras(g, cams);
  }
  // the nearer of a mark and a camera wins, as on the plan of the app
  function tap(api, x, y, sx, sy) {
    const mark = nearestMark(api.view.s, marks, (m) => m.pos, x, y, 0); const cam = cameraAt(cams, sx, sy, mark ? boxGap(markBox(api, mark.pos), sx, sy) : Infinity);
    if (cam) onPhotos(cam.item.shots); else onMark(mark ? mark.points.map((n) => extract.points[n].id) : []);
  }
  async function toGoal(mine) {
    const at = goal; goal = null; const wrap = mine.viewer.el;
    // in the upper part of the sheet, and in the middle of what the card leaves of it when that is less
    const midY = () => Math.max(EDGE, Math.min(wrap.clientHeight * UPPER, (window.innerHeight - covered() - wrap.getBoundingClientRect().top) / 2));
    await mine.viewer.focus(at.x, at.y, 0, Math.max(CLOSE_UP, mine.viewer.view.s || 0), midY);
  }
  async function start(sheet) {
    close();
    const size = { w: sheet.w || 1000, h: sheet.h || 700 }; const mine = { sheet, size, pack: null, ready: false, viewer: null };
    const viewer = createViewer({
      pages: [size], height: '100%', wait: '', twoPan: true, sharpest: 4, render: (_page, clip, zoom) => drawPiece(mine.pack, clip, zoom),
      onView: () => { const c = mine.ready && viewer.centre(); if (c) views.set(sheet.id, c); },
      onClick: (x, y, _page, sx, sy) => tap(viewer, x, y, sx, sy), overlay: (g, api) => overlay(g, api, mine),
    });
    mine.viewer = viewer; open = mine;
    box.replaceChildren(h('div', { class: 'plan-sheet' }, viewer.el), note, h('div', { class: 'zoom' }, button('＋', () => viewer.zoomBy(1.5)), button('－', () => viewer.zoomBy(1 / 1.5)), button('⤢', () => viewer.fit())));
    notes(); onSheet(sheet.pack || '');
    await put(mine, await read(sheet.pack)); if (open !== mine) return;
    const first = mine.pack; await viewer.start(); if (open !== mine) return;
    const was = views.get(sheet.id); if (goal) await toGoal(mine); else if (was) await viewer.restore(was);
    mine.ready = true; if (goal) await toGoal(mine);   // chosen while the first picture was being drawn
    if (mine.pack !== first) { const { pack } = mine; mine.pack = first; await put(mine, pack); }   // it came while the first picture was being drawn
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
    legend.replaceChildren(...Object.keys(LEGEND).map((kind) => h('button', { type: 'button', class: kind === line ? 'on' : '', 'aria-pressed': String(kind === line), onclick: () => { line = kind === line ? '' : kind; draw(); } },
      swatch(kind), nameIn(lang, LEGEND[kind]))), h('p', {}, say(lang, line ? 'legendAll' : 'legendTap')));   // that the lines can be tapped is not seen by itself
  }
  function draw() {
    const sheet = sheets.find((s) => s.id === chosen) || sheets[0];
    // the search stands on a page without drawings too: a point is found and its card opens. It is not moved while it is there, or the keyboard would close
    if (!sheet) { close(); chosen = ''; none.textContent = say(lang, 'noDrawings'); if (none.parentNode !== el) el.replaceChildren(search.el, none); return; }
    chosen = sheet.id; marks = marksOf(extract, sheet, line).map((m) => ({ ...m, selected: isSelected(m), shots: m.on ? markShots(extract, m.points, lang) : [] }));   // a pale mark has no camera, as in the app
    places = placesOf(extract, sheet).map((p) => ({ x: p.x, y: p.y, shots: placeShots(p) })); drawTabs();
    if (tabs.parentNode !== el) el.replaceChildren(search.el, tabs, box, legend);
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
      extract = next; lang = nextLang; sheets = sheetsOf(extract); search.show(extract, lang); draw();
    },
    /** The sheet with the point number n, the point in its upper part; false — it has no place */
    go(n) {
      const mark = placeOf(extract, n); const sheet = mark && sheets.find((s) => s.drawing === mark.drawing && s.page === mark.page); if (!sheet) return false;
      const pale = !!line && extract.points[n].kind !== line; if (pale) line = '';   // a point of a pale line switches the legend off
      const other = sheet.id !== chosen; goal = { x: mark.x, y: mark.y }; chosen = sheet.id;
      if (pale || other) draw();
      if (other) tabs.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (open?.ready) toGoal(open);
      return true;
    },
    /** ids — the points whose card is open */
    select(ids) {
      if (ids.length === selected.size && ids.every((id) => selected.has(id))) return;
      selected = new Set(ids); if (!extract) return;
      marks.forEach((m) => { m.selected = isSelected(m); }); if (open?.ready) open.viewer.draw();
    },
    /** The tab is on the screen again; a viewer that was started while it was hidden has no size yet */
    shown() { const mine = open; requestAnimationFrame(() => { if (open === mine && mine?.ready && !(mine.viewer.view.s > 0 && Number.isFinite(mine.viewer.view.ox))) mine.viewer.fit(); }); },
    /** A file has been loaded */
    arrived(name) { const mine = open; if (mine && mine.sheet.pack === name && !mine.pack) read(name).then((pack) => put(mine, pack)); },
    /** Another link: nothing of the one before stays */
    reset() { close(); views.clear(); search.reset(); extract = null; sheets = []; marks = []; places = []; chosen = ''; selected = new Set(); goal = null; line = ''; el.replaceChildren(); },
  };
}
