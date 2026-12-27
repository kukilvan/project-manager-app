// The preview of the problem list (spec 13 § 5): a card per place with a piece of the drawing and its problems, the Hebrew PDF made of them with their photos, and the window «Какое место показать».
// The cards are src/domain/problemcards.js, the rooms and the pictures come from the tohnit worker, one drawing at a time; a piece set by a finger is written to the points (`point.piece`).
// The file is made in the background by the worker (src/tohnit/problempdf.js from the data of src/domain/problemfile.js) and is ready before «➡️ Отправить» is tapped: the iPhone opens the share window only right inside a tap.
// Opened from «Открытые проблемы» (problemlist.js) and from the selection bars (problemButtons of problems.js); follows the data while it is open.
//
// Contents:
// - createDesk() — the one worker of the window: jobs for a drawing, those of the open window first
// - loadIcon() — the type icon of a point added on site; drawFrames() — the red frames, their numbers, and the icons and names the drawing does not have, on a card and on the drawing
// - problemPreview(keys) — the window «PDF: проблем N»: the lines on top, the cards, their pictures, the file with «➡️ Отправить» and «👁 Открыть PDF»
// - pieceWindow() — «Какое место показать»: the blue frame, «Как было», «Готово»
import { h, openModal, toast } from '../ui.js';
import { shareFile } from '../share.js';
import { state, getRepo, currentProject, subscribe } from '../store.js';
import { drawingsOf, drawingTitle, loadDrawing, cacheGet } from '../drawings.js';
import { lang } from '../../i18n/index.js';
import { info, warn } from '../../log.js';
import {
  problemRows, daysSince, ageText, markName, markDesc, pdfName, problemCards, pageHeights, pageKey, markKey, numberSpots, tagSpots,
  moveBox, resizeBox, cornerAt, leastPiece, holds, pieceOps, onDrawing,
  problemFile, problemFileName, filePhotos, photoSide,
} from '../../domain/index.js';
import { makeWorker } from './tohnitview.js';
import { createViewer } from './planview.js';
import { pagesWindow } from './pdfview.js';
import { solverNode } from './solverwindow.js';
import { contactForm } from './contacts.js';
import { roleForm, roleName } from './roles.js';

const RED = '#e11d2e'; const BLUE = '#0a84ff';
const PIC = { w: 460, h: 340 };   // the largest picture on the screen, px
const LAZY = 100;                 // with more problems a picture is drawn when it comes into view and dropped when it is far
const CALM = 500;                 // ms without a change before the file is made
const PATIENCE = 45000;           // ms of waiting for photos that did not come, after which the file is made without the rest
const AGAIN = 20000;              // ms between two looks for the photos that are not here yet
const CORNER = 24;                // px around a corner of the blue frame that take the finger

const two = (n) => String(n).padStart(2, '0');
const dateText = (ms) => { const d = new Date(ms); return `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()}`; };
const typed = (text) => h('bdi', { dir: 'auto', 'data-notr': '' }, text);
const ltr = (text) => h('bdi', { dir: 'ltr', 'data-notr': '' }, text);

// The rooms found while the app is open: drawing, its file, page and height → Map(mark → room or null)
const foundRooms = new Map();
const roomsKey = (d, page, height) => `${d.id}|${d.addedAt || ''}|${d.size || ''}|${page}|${height}`;

// One worker for the window: it holds one document at a time, so a phone never keeps two of them in memory. d — a drawing, or { id, data } for a document that is not one, or null when the job opens nothing;
// args — a value, or a function (it may be async) called when the turn comes; the command 'pages' gives the sizes of the pages
function createDesk() {
  const wk = makeWorker(); const jobs = []; let open = null; let sizes = []; let busy = false; let stopped = false;
  async function work() {
    if (busy) return; busy = true;
    while (jobs.length && !stopped) {
      const { d, cmd, args, resolve, reject } = jobs.shift();
      try {
        if (d && open !== d.id) {
          open = null; const buf = d.data || await cacheGet(d.id); if (!buf) throw new Error('Чертёж не загружен');
          if (stopped) return;
          sizes = (await wk.call('openDoc', { data: buf })).pages; open = d.id;
        }
        resolve(cmd === 'pages' ? sizes : await wk.call(cmd, typeof args === 'function' ? await args() : args));
      } catch (e) { reject(e); }
    }
    busy = false;
  }
  const call = (d, cmd, args, { first = false } = {}) => new Promise((resolve, reject) => { jobs[first ? 'unshift' : 'push']({ d, cmd, args, resolve, reject }); work(); });
  return { call, stop: () => { stopped = true; jobs.length = 0; wk.stop(); } };
}

// The type icons (cut from a drawing by a person) that stand for points added on site, as on «План»: type → { img, w, h }, loaded before a picture is drawn
const icons = new Map();
const iconKey = (type) => `${type}|${currentProject()?.typeIcons?.[type]?.png?.length || 0}`;
async function loadIcon(type) {
  const ic = type && currentProject()?.typeIcons?.[type]; const key = iconKey(type); if (!ic?.png || icons.has(key)) return;
  const img = new Image(); img.src = ic.png;
  try { await img.decode(); icons.set(key, { img, w: ic.w || 12, h: ic.h || 12 }); } catch { /* a broken picture: the frame and the name are enough */ }
}

// frames — of a card; clip — what of the page is shown; at(x, y) → its place on the canvas, k — px per unit of the page, unit — px per CSS px
function drawFrames(g, frames, clip, { at, k, unit, height }) {
  const pad = 1.5; const radius = Math.max(1.1 * height, 9 * unit / k);
  g.lineWidth = 2 * unit; g.strokeStyle = RED;
  const boxes = frames.map((f) => ({ box: [f.box[0] - pad, f.box[1] - pad, f.box[2] + pad, f.box[3] + pad] }));
  frames.forEach((f) => { const ic = f.icon && icons.get(iconKey(f.icon)); if (!ic) return; const [x, y] = at(f.pos.x - ic.w / 2, f.pos.y - ic.h / 2); g.drawImage(ic.img, x, y, ic.w * k, ic.h * k); });
  boxes.forEach(({ box }) => { const [x, y] = at(box[0], box[1]); g.strokeRect(x, y, (box[2] - box[0]) * k, (box[3] - box[1]) * k); });
  const spots = numberSpots(boxes, clip, radius);
  // the names the drawing does not have: of the size of its captions, but always readable
  const size = Math.max(height * k, 11 * unit); const row = size * 1.2; const gap = size * 0.3; g.font = `bold ${size}px system-ui`; g.textBaseline = 'middle';
  const sizes = frames.map(({ tag }) => (tag.length ? [(Math.max(...tag.map((t) => g.measureText(t).width)) + 2 * gap) / k, (tag.length * row + gap) / k] : null));
  tagSpots(boxes, sizes, spots, clip, radius).forEach((spot, i) => {
    if (!spot) return;
    const [x, y] = at(...spot); const [w, h2] = sizes[i].map((v) => v * k);
    g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(x, y, w, h2); g.lineWidth = unit; g.strokeRect(x, y, w, h2);
    g.fillStyle = '#111'; frames[i].tag.forEach((t, n) => g.fillText(t, x + gap, y + gap / 2 + row * (n + 0.5) + size * 0.06));
  });
  g.textAlign = 'center';
  spots.forEach((spot, i) => {
    if (!spot) return;   // the frame is outside a piece set by hand
    const [x, y] = at(...spot); const r = radius * k; const n = String(frames[i].n);
    g.fillStyle = RED; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.font = `bold ${r * (n.length > 2 ? 0.95 : 1.3)}px system-ui`; g.fillText(n, x, y + r * 0.06);
  });
  g.textAlign = 'start'; g.textBaseline = 'alphabetic';
}

/** keys — of the rows of problemRows(): what was shown or ticked in the list */
export function problemPreview(keys) {
  const pid = currentProject()?.id; if (!pid || !state.ctx || !keys.length) return;
  const wanted = new Set(keys); const desk = createDesk(); const files = new Map();   // drawing id → is its file on this phone
  const L = () => (lang() === 'he' ? 'he' : 'ru');
  const lines = h('div', {}); const status = h('div', { class: 'mut' }); const list = h('div', {});
  const bar = h('div', { class: 'pl-bar' });
  const body = h('div', { class: 'pl-body' }, lines, status, list, bar);
  let closed = false; let cards = []; let started = performance.now(); let looking = false; let shownOnce = false;

  // ---- the pictures ----
  const pics = new Map();   // what is on a picture → { el, draw, drawn }
  let left = 0; let drawnN = 0;
  const watcher = 'IntersectionObserver' in window ? new IntersectionObserver((seen) => seen.forEach((s) => { const p = s.target.pic; if (!p) return; if (s.isIntersecting) p.draw(); else p.drop(); }), { rootMargin: '600px 0px' }) : null;
  function picture(card) {
    const { drawing: d, page, clip, frames, height } = card;
    const key = JSON.stringify([d.id, d.addedAt, page, clip, height, frames.map((f) => [f.n, f.box, f.tag, f.icon && iconKey(f.icon)])]);
    if (pics.has(key)) return pics.get(key);
    const w = clip[2] - clip[0]; const hh = clip[3] - clip[1]; const width = Math.min(PIC.w, (list.clientWidth || 320) - 28, PIC.h * w / hh);
    const unit = Math.min(2, window.devicePixelRatio || 1); const z = width * unit / w;
    const el = h('canvas', { class: 'pc-pic', style: { width: `${Math.round(width)}px`, aspectRatio: `${w} / ${hh}` } }); el.width = 1; el.height = 1;
    const pic = { el, wanted: false, drop() { if (pic.wanted) { pic.wanted = false; el.width = 1; el.height = 1; } },
      async draw() {
        if (pic.wanted) return; pic.wanted = true; left += 1;
        try {
          for (const f of frames) await loadIcon(f.icon);
          const r = await desk.call(d, 'crop', { page, clip, zoom: z, raw: true });
          if (closed || !pic.wanted) return;
          el.width = r.w; el.height = r.h; const g = el.getContext('2d');
          g.putImageData(new ImageData(r.data, r.w, r.h), 0, 0);
          drawFrames(g, frames, clip, { at: (x, y) => [(x - clip[0]) * z, (y - clip[1]) * z], k: z, unit, height }); drawnN += 1;
        } catch (e) { if (!closed) { pic.wanted = false; warn('Карточки проблем: картинка', e.message); } } finally {
          left -= 1; if (!left && drawnN && started) { info(`Карточки проблем: ${cards.length}, картинок ${drawnN}, ${Math.round(performance.now() - started)} мс`); started = 0; }
        }
      } };
    el.pic = pic; pics.set(key, pic); return pic;
  }

  // ---- the lines on top ----
  const line = (text, button) => h('div', { class: 'pc-line' }, h('span', {}, text), button ? h('button', { type: 'button', class: 'sec', onclick: button[1] }, button[0]) : null);
  function paintLines(rows, missing) {
    const people = new Map(); const roles = new Map();
    rows.forEach(({ solver }) => {
      if (solver?.kind === 'person') { const c = state.ctx.contacts.get(solver.id); if (c && !pdfName(c)) people.set(c.id, c); }
      const role = solver?.role && state.ctx.roles?.get(solver.role.id); if (role && !role.deleted && !role.nameHe) roles.set(role.id, role);
    });
    const none = rows.filter((r) => !r.solver).length;
    lines.replaceChildren(
      ...[...people.values()].map((c) => line(`У «${c.name}» нет имени на иврите: в PDF будут только роль и телефон.`, ['Вписать', () => contactForm(c)])),
      ...[...roles.values()].map((r) => line(`У роли «${roleName(r)}» нет названия на иврите.`, ['Вписать', () => roleForm(r)])),
      ...(none ? [line(`Без «Кому решать»: ${none}`)] : []),
      ...missing.map((d) => line(`Чертёж «${drawingTitle(d)}» не загружен: карточки будут без картинок`, ['Загрузить', (e) => download(d, e.currentTarget)])));
  }
  async function download(d, button) {
    button.disabled = true;
    try { await loadDrawing(d); files.set(d.id, true); started = performance.now(); } catch (e) { toast(`Не получилось: ${e.message}`, 5000); button.disabled = false; warn('Карточки проблем: чертёж', e.message); }
    if (!closed) fill();
  }

  // ---- the cards ----
  function cardEl(card) {
    const numberOf = new Map(card.frames.flatMap((f) => f.points.map((p) => [p.id, f.n])));
    const ready = card.drawing && files.get(card.drawing.id); const pic = ready ? picture(card) : null;
    if (pic) pic.el.onclick = () => { placing = true; pieceWindow({ card, desk, onClose: () => { placing = false; clearTimeout(timer); timer = setTimeout(makeFile, CALM); } }); };
    const none = !card.drawing ? 'Нет места на чертеже' : files.get(card.drawing.id) === false ? 'Чертёж не загружен' : null;
    return h('div', { class: 'card pc-card' }, pic?.el, none ? h('div', { class: 'mut' }, none) : null,
      card.numbers.length ? h('b', { class: 'pc-room' }, `Комната ${card.numbers.join(' / ')}`) : null,
      card.groups.map((g) => {
        const desc = markDesc(g.mark, state.ctx, L());
        return h('div', { class: 'pc-group' },
          h('div', { class: 'pl-prob' }, h('span', {}, markName(g.mark, state.ctx, L())), desc ? [': ', h('bdi', { dir: 'auto', 'data-notr': g.mark.text ? '' : undefined }, desc)] : null),
          g.points.map((p) => h('div', {}, numberOf.has(p.id) ? h('span', { class: 'pc-n', 'data-notr': '' }, String(numberOf.get(p.id))) : null, ltr(p.label), h('span', { class: 'mut' }, ' · '), h('span', { class: 'mut' }, p.typeId))),
          h('div', { class: 'mut' }, h('span', {}, 'Кому: '), solverNode(g.solver)),
          g.added ? h('div', { class: 'mut' }, `${dateText(g.added)} · ${ageText(daysSince(g.added, Date.now()), lang())}`) : null);
      }));
  }

  // ---- the file ----
  let wantedFile = '';   // what the file has to hold; '' — the cards are not ready
  let made = null; let failed = ''; let making = false; let placing = false; let timer = 0; let opened = 0; let getting = null; let later = 0;   // getting — the photos on their way: { done, all }
  function paintBar() {
    const wait = !made && !failed;
    bar.style.display = cards.length && shownOnce ? '' : 'none';
    const photos = getting ? `Загружаю фото: ${getting.done} из ${getting.all}…` : made?.lost ? `Фото ещё не на этом телефоне: ${made.lost}. В PDF их нет.` : '';
    bar.replaceChildren(...[failed ? h('div', { class: 'err' }, `PDF не получился: ${failed}`) : null, photos ? h('div', { class: getting ? 'mut' : 'pc-missed' }, photos) : null,
      h('div', { class: 'btns', style: { marginTop: failed || photos ? '6px' : 0 } },
        h('button', { type: 'button', disabled: !made, onclick: () => made && shareFile(made.file) }, wait ? 'Готовлю PDF…' : '➡️ Отправить'),
        h('button', { type: 'button', class: 'sec', disabled: !made, onclick: openFile }, '👁 Открыть PDF'))].filter(Boolean));
  }
  const fileData = () => problemFile(cards, { ctx: state.ctx, project: currentProject(), now: Date.now() });
  const drawingsInFile = () => [...new Map(cards.filter((c) => c.drawing && files.get(c.drawing.id)).map((c) => [c.drawing.id, c.drawing])).values()];
  const iconsInFile = () => { const all = currentProject()?.typeIcons || {}; return Object.fromEntries(cards.flatMap((c) => c.frames).filter((f) => all[f.icon]?.png).map((f) => [f.icon, all[f.icon]])); };
  // ready — the cards are final: every room is looked for and it is known which drawings are on the phone
  function planFile(ready) {
    // the time of making is not a change
    const now = ready && cards.length ? JSON.stringify([{ ...fileData(), updated: '' }, drawingsInFile().map((d) => [d.id, d.addedAt, d.size]), iconsInFile()]) : '';
    if (now && now === wantedFile) return;
    wantedFile = now; made = null; failed = ''; clearTimeout(timer); clearTimeout(later);
    if (now) timer = setTimeout(makeFile, CALM);
    paintBar();
  }
  // The photos made ready for the file, kept while the window is open: a changed text or arrow does not make them all again
  const pictures = new Map(); const pictureKey = (p, side) => `${side}|${p.id}`;
  async function photoReady(p, side) {
    const key = pictureKey(p, side); if (pictures.has(key)) return true;
    const blob = await getRepo().files?.get(p.file).catch(() => null); if (!blob || closed) return false;
    try { pictures.set(key, await desk.call(null, 'photo', async () => ({ data: await blob.arrayBuffer(), arrows: p.arrows, side }))); return true; } catch (e) { if (!closed) warn('PDF проблем: фото не прочитано', e.message); return false; }
  }
  // goal — of wantedFile: a change while the photos are on their way stops it → how many are not on this phone
  async function getPhotos(photos, side, goal) {
    let lost = 0; let wasted = 0; const todo = photos.filter((p) => !pictures.has(pictureKey(p, side)));
    for (const [i, p] of todo.entries()) {
      getting = { done: i, all: todo.length }; paintBar(); const t0 = performance.now();
      if (!(await photoReady(p, side))) { lost += 1; wasted += performance.now() - t0; }
      if (closed || goal !== wantedFile) break;
      if (wasted > PATIENCE) { lost += todo.length - i - 1; break; }   // a bad network: the file is made without the rest, lookAgain() goes on asking
    }
    getting = null; return lost;
  }
  // the photos of another phone may come while the window is open: then the file is made once more
  function lookAgain(photos, side, goal) {
    clearTimeout(later);
    later = setTimeout(async () => {
      let came = false; for (const p of photos) { if (closed || goal !== wantedFile) return; if (!pictures.has(pictureKey(p, side)) && await photoReady(p, side)) came = true; }
      if (closed || goal !== wantedFile) return;
      if (came) { made = null; paintBar(); makeFile(); } else lookAgain(photos, side, goal);
    }, AGAIN);
  }
  async function makeFile() {
    if (closed || making || placing || made || failed || !wantedFile) return;   // while a place is being chosen the worker draws the drawing for it
    const goal = wantedFile; const t0 = performance.now(); making = true;
    try {
      const photos = filePhotos(fileData()); const side = photoSide(photos.length); const lost = await getPhotos(photos, side, goal);
      const out = closed || goal !== wantedFile ? null : await desk.call(null, 'problems', async () => {
        const bytes = {}; for (const d of drawingsInFile()) { const buf = await cacheGet(d.id); if (buf) bytes[d.id] = buf; }
        return { input: { ...fileData(), files: bytes, icons: iconsInFile(), pictures: Object.fromEntries(photos.map((p) => [p.id, pictures.get(pictureKey(p, side))])) } };
      });
      if (out && goal === wantedFile) {
        made = { lost, bytes: out, file: new File([out], problemFileName(Date.now()), { type: 'application/pdf' }) };
        info(`PDF проблем: ${Math.round(performance.now() - t0)} мс, ${Math.round(out.length / 1024)} КБ${photos.length ? `, фото ${photos.length - lost} из ${photos.length}` : ''}`); if (lost) lookAgain(photos, side, goal);
      }
    } catch (e) { if (goal === wantedFile) failed = e.message; warn('PDF проблем: не получился', e.message); }
    making = false;
    if (closed) return;
    paintBar(); makeFile();   // changed while it was being made: once more
  }
  async function openFile() {
    if (!made) return;
    const doc = { id: `file ${++opened}`, data: made.bytes }; const win = pagesWindow('PDF');
    try { await win.pages((cmd, args) => desk.call(doc, cmd, args, { first: true }), await desk.call(doc, 'pages', {}, { first: true })); } catch (e) { win.fail(e.message); warn('PDF проблем: просмотр', e.message); }
  }

  // the rooms not looked for yet: [{ d, page, height, key, marks }]; a page is asked once more only for new captions
  function unknownRooms(rows, drawings, heights) {
    const by = new Map();
    rows.forEach(({ point }) => {
      const d = drawings.find((x) => onDrawing(point, x)); if (!d || files.get(d.id) === false) return;
      const page = point.pos.page || 0; const height = heights.get(pageKey(d, page)); const key = roomsKey(d, page, height);
      if (foundRooms.get(key)?.has(markKey(point.pos))) return;
      const job = by.get(key) || by.set(key, { d, page, height, key, marks: new Map() }).get(key); job.marks.set(markKey(point.pos), point.pos);
    });
    return [...by.values()];
  }
  async function lookForRooms(jobs) {
    if (looking) return;   // the cards are made again when it ends
    looking = true;
    for (const { d, page, height, key, marks } of jobs) {
      if (closed) return;
      const known = foundRooms.get(key) || foundRooms.set(key, new Map()).get(key); const ids = [...marks.keys()];
      try {
        const r = await desk.call(d, 'rooms', { page, height, marks: [...marks.values()] });
        files.set(d.id, true); ids.forEach((id, i) => known.set(id, r.found[i]));
        if (r.ms !== undefined) info(`Комнаты: ${r.ms} мс, областей ${r.count}`);
      } catch (e) {   // without the rooms the cards get fixed pieces
        if (closed) return;
        const there = !!(await cacheGet(d.id)); files.set(d.id, there);
        if (there) { ids.forEach((id) => known.set(id, null)); warn('Комнаты: не получилось', e.message); }
      }
    }
    looking = false;
    if (closed) return;
    fill();
  }

  function fill() {
    const drawings = drawingsOf(); const rows = problemRows(state.ctx).filter((r) => wanted.has(r.key));
    title.textContent = `PDF: проблем ${rows.length}`;
    const heights = pageHeights([...state.ctx.points.values()], drawings);
    const jobs = unknownRooms(rows, drawings, heights);
    const used = drawings.filter((d) => rows.some((r) => onDrawing(r.point, d)));
    paintLines(rows, used.filter((d) => files.get(d.id) === false));
    if (jobs.length) { planFile(false); lookForRooms(jobs); if (!shownOnce) { status.textContent = 'Ищу комнаты на чертеже…'; return; } }
    shownOnce = true;
    // a drawing whose rooms are all known from an earlier look: its file is asked for here
    used.filter((d) => !files.has(d.id)).forEach(async (d) => { files.set(d.id, undefined); files.set(d.id, !!(await cacheGet(d.id))); if (!closed) fill(); });
    const roomOf = (point, d) => foundRooms.get(roomsKey(d, point.pos.page || 0, heights.get(pageKey(d, point.pos.page))))?.get(markKey(point.pos)) || null;
    cards = problemCards(rows, { ctx: state.ctx, drawings, heights, roomOf });
    status.textContent = !rows.length ? 'Открытых проблем нет' : cards.some((c) => c.drawing && files.get(c.drawing.id)) ? 'Нажмите на картинку, если место вырезано неудачно.' : '';
    watcher?.disconnect();
    list.replaceChildren(...cards.map(cardEl));
    const now = new Set([...list.querySelectorAll('canvas')].map((el) => el.pic));
    pics.forEach((p, key) => { if (!now.has(p)) { p.drop(); pics.delete(key); } });
    planFile(!jobs.length && used.every((d) => files.get(d.id) !== undefined));
    if (rows.length > LAZY && watcher) now.forEach((p) => watcher.observe(p.el)); else now.forEach((p) => p.draw());
  }

  const off = subscribe(() => {
    if (closed) return;
    if (currentProject()?.id !== pid) { close(); return; }
    if (state.ctx && !looking) fill();
  });
  const close = openModal('PDF', body, { wide: true, onClose: () => { closed = true; clearTimeout(timer); clearTimeout(later); off(); watcher?.disconnect(); desk.stop(); } });
  const sheet = body.closest('.sheet'); sheet.classList.add('tall'); body.parentElement.classList.add('pl-fill');
  const title = sheet.querySelector('.sheet-head b');
  fill();
}

function pieceWindow({ card, desk, onClose }) {
  const { drawing: d, page, height, clip, frames, points } = card;
  const pid = currentProject().id; const pages = d.pages; const size = pages?.[page]; if (!size) { onClose(); return; }
  const least = leastPiece(height); let box = [...clip]; let changed = false;
  const missed = h('div', { class: 'pc-missed' });
  const put = (b) => {
    box = b; changed = true;
    const out = frames.filter((f) => !holds(box, f.pos, height)).flatMap((f) => f.points);
    missed.replaceChildren(...out.map((p) => h('div', {}, `Точка ${p.label} не попадёт в картинку`)));
  };
  const grab = (x, y) => {
    const s = viewer.view.s; const from = [...box]; const was = changed;
    const near = Math.min(CORNER / s, (box[2] - box[0]) / 3, (box[3] - box[1]) / 3); const corner = cornerAt(box, x, y, near);
    if (!corner && !(x > box[0] && x < box[2] && y > box[1] && y < box[3])) return null;   // outside the frame the finger drags the drawing
    return (dx, dy) => {
      if (!dx && !dy) { put(from); changed = was; return; }
      put(corner ? resizeBox(from, corner, dx, dy, least, size) : moveBox(from, dx, dy, size));
    };
  };
  const overlay = (g, api) => {
    if (api.page !== page) return;
    drawFrames(g, frames, [0, 0, size.w, size.h], { at: api.toScr, k: api.view.s, unit: 1, height });
    const [x0, y0] = api.toScr(box[0], box[1]); const [x1, y1] = api.toScr(box[2], box[3]);
    g.fillStyle = 'rgba(15,23,42,.35)'; g.beginPath(); g.rect(0, 0, 10000, 10000); g.rect(x0, y0, x1 - x0, y1 - y0); g.fill('evenodd');   // what stays out of the picture is dimmed
    g.strokeStyle = BLUE; g.lineWidth = 3; g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = BLUE; [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); });
  };
  const viewer = createViewer({ wk: { call: (cmd, args) => desk.call(d, cmd, args, { first: true }) }, pages, height: '56vh', twoPan: true, onGrab: grab, overlay });
  const save = (b) => {
    // the points as they are now: one may have been moved to another place meanwhile
    const now = points.map((p) => state.ctx.points.get(p.id)).filter((p) => p && !p.deleted && (!b || onDrawing(p, d)));
    const ops = pieceOps(now, b); if (ops.length) getRepo().save(pid, ops);
  };
  const close = openModal('Какое место показать', h('div', {},
    h('div', { class: 'mut', style: { marginBottom: '8px' } }, 'Рамку двигайте одним пальцем, размер меняйте за угол. Два пальца двигают и увеличивают чертёж.'),
    viewer.el, missed,
    h('div', { class: 'btns' }, h('button', { type: 'button', class: 'sec', onclick: () => { close(); save(null); } }, 'Как было'),
      h('button', { type: 'button', onclick: () => { close(); if (changed) save(box); } }, 'Готово'))), { wide: true, sticky: true, onClose });
  // the frame takes three quarters of the window, the drawing around it is seen
  viewer.start().then(() => {
    const r = viewer.el.getBoundingClientRect(); const s = Math.min(r.width / (clip[2] - clip[0]), r.height / (clip[3] - clip[1])) * 0.75;
    return viewer.focus((clip[0] + clip[2]) / 2, (clip[1] + clip[3]) / 2, page, s);
  }).catch((e) => { toast(`Не получилось: ${e.message}`, 5000); warn('Какое место показать', e.message); });
}
