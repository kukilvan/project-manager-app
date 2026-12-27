// Small pictures of photos: the row of a problem or a point with «📷 Фото» after it, and the tile that says where a photo is — waits, refused, on its way, no network (spec 13 § 7.3, § 8).
// Used by the problem window and the point card (problems.js) and by «Открытые проблемы» (problemlist.js); the pictures come from `repo.files`, a tap opens photoview.js. Without a file store nothing here is drawn.
//
// Contents:
// - photoTile(photo, onTap, { count }) — one small picture with its arrows that repaints itself when the state of its file changes
// - photoRow({ photos, target }) — the tiles and, with a target, «📷 Фото»
// - photoDrafts() — the photos of a form that is not saved yet
// - pointPhotos(point) — the block «Фото точки» of the point card
import { h, toast } from '../ui.js';
import { state, getRepo, currentProject, subscribe } from '../store.js';
import { photoOps, photosOfPoint, missingText, photoArrows } from '../../domain/index.js';
import { pickPhotos, makePhotos, keepPhotos } from '../photo.js';
import { arrowNodes, svg } from '../arrowdraw.js';
import { openPhotos } from './photoview.js';

const UNREAD = 'Это фото не открылось. Попробуйте другое.'; const NO_ROOM = 'Фото не сохранено: на телефоне нет места';
const LOOK_AGAIN = 20000;   // a tile without its picture asks for it again this often while it is on the screen
const MAX_URLS = 300;

// The addresses of small pictures, so a card drawn anew shows them at once
const urls = new Map();
function keepUrl(key, blob) {
  const url = URL.createObjectURL(blob); urls.set(key, url);
  if (urls.size > MAX_URLS) { const [old, u] = urls.entries().next().value; urls.delete(old); URL.revokeObjectURL(u); }
  return url;
}

let store = null; let timer = null;   // the file store the tiles listen to
const onScreen = () => [...document.querySelectorAll('.ph-tile')].filter((el) => el.look);
function watch(files) {
  if (store !== files) { store = files; files.onChange(() => onScreen().forEach((el) => el.look())); }
  if (!timer) timer = setInterval(() => { const lost = onScreen().filter((el) => el.classList.contains('lost')); if (lost.length) lost.forEach((el) => el.look()); else { clearInterval(timer); timer = null; } }, LOOK_AGAIN);
}

// the arrows over a small picture: the drawing is cut to the square exactly as the picture is
function tileArrows(photo) {
  const arrows = photoArrows(photo); const { w, h: hh } = photo; if (!arrows.length || !w || !hh) return null;
  return svg('svg', { class: 'ph-arrows', viewBox: `0 0 ${w} ${hh}`, preserveAspectRatio: 'xMidYMid slice' }, ...arrowNodes(arrows, { w, h: hh }));
}

/** onTap(photo); count — how many photos stand behind the tile, a number in its corner */
export function photoTile(photo, onTap, { count = 0 } = {}) {
  const { files } = getRepo(); const key = photo.file;
  const img = h('img', { alt: '', draggable: false }); const note = h('span', { class: 'ph-note' }); const mark = h('span', { class: 'ph-mark' });
  const el = h('button', { type: 'button', class: 'ph-tile', 'aria-label': 'Фото', onclick: () => onTap(photo) }, img, tileArrows(photo), note, mark, count > 1 ? h('span', { class: 'ph-count', 'data-notr': '' }, String(count)) : null);
  const paint = () => {
    const s = files.state(key); const has = !!img.src; const text = has ? '' : missingText(photo, s);
    el.classList.toggle('lost', !has && !!text); note.replaceChildren(...(text ? [text] : []));
    mark.replaceChildren(...(s === 'wait' ? ['⬆'] : s === 'refused' ? ['⚠'] : [])); mark.classList.toggle('bad', s === 'refused');
  };
  let asking = false;
  el.look = async () => {
    if (img.src || asking) { paint(); return; }
    asking = true; const blob = await files.get(key, { small: true }).catch(() => null); asking = false;
    if (blob) img.src = urls.get(key) || keepUrl(key, blob);
    paint();
  };
  if (urls.has(key)) img.src = urls.get(key);
  watch(files); el.look();
  return el;
}

const addButton = (onFiles) => h('button', { type: 'button', class: 'sec ph-add', onclick: () => pickPhotos(onFiles) }, '📷 Фото');

// The chosen files become photos of the target at once; the first of them opens on the full screen when it is in the data
async function addNow(files, { pointId, markId = null }, photosNow) {
  const repo = getRepo(); const pid = currentProject().id; toast('Готовлю фото…');
  const { shots, bad } = await makePhotos(files); const { kept, lost } = await keepPhotos(pid, shots);
  if (bad || lost) toast(bad ? UNREAD : NO_ROOM, 5000);
  if (!kept.length) return;
  const known = new Set((state.data.photos || []).map((p) => p.id));
  const show = () => { const first = currentProject()?.id === pid && photosNow().find((p) => p.file === kept[0].file && !known.has(p.id)); if (first) openPhotos(photosNow, first.id); return !!first; };
  const off = subscribe(() => { if (show()) off(); }); setTimeout(off, 5000);
  repo.save(pid, photoOps(kept, [{ pointId, markId }]));
}

/** photosNow() — the photos as they are at the moment (the full screen goes through them); target { pointId, markId } — where «📷 Фото» adds, without it the button is not drawn. Null when there is nothing to draw */
export function photoRow(photosNow, target = null) {
  if (!getRepo().files) return null;
  const photos = photosNow(); if (!photos.length && !target) return null;
  return h('div', { class: 'ph-row' }, photos.map((p) => photoTile(p, () => openPhotos(photosNow, p.id))), target ? addButton((files) => addNow(files, target, photosNow)) : null);
}

/** The photos of a form: { el, count(), ready() → a promise of the photos made so far, free() } */
export function photoDrafts() {
  const shots = []; let work = Promise.resolve(); let busy = 0; const el = h('div', { class: 'ph-row' });
  const draw = () => el.replaceChildren(...shots.map((s) => h('span', { class: 'ph-draft' }, h('img', { src: s.url, alt: '' }),
    h('button', { type: 'button', class: 'ph-x', 'aria-label': 'Убрать', onclick: () => { URL.revokeObjectURL(s.url); shots.splice(shots.indexOf(s), 1); draw(); } }, '✕'))),
  ...(busy ? [h('span', { class: 'ph-draft ph-busy' }, '…')] : []), addButton((files) => {
    busy++; draw();
    work = work.then(() => makePhotos(files)).then(({ shots: more, bad }) => { more.forEach((s) => shots.push({ ...s, url: URL.createObjectURL(s.small) })); if (bad) toast(UNREAD, 5000); }).finally(() => { busy--; draw(); });
  }));
  draw();
  return { el, count: () => shots.length + busy, ready: async () => { await work; return shots; }, free: () => shots.forEach((s) => URL.revokeObjectURL(s.url)) };
}
export const NOT_KEPT = NO_ROOM;

/** «Фото точки» of the point card; null without a file store */
export function pointPhotos(point) {
  if (!getRepo().files) return null;
  return h('div', {}, h('div', { class: 'group', style: { padding: '12px 0 2px' } }, 'Фото точки'),
    h('div', { class: 'mut' }, 'Как было, как сделано. В PDF проблем не попадают.'),
    photoRow(() => photosOfPoint(point, state.ctx), { pointId: point.id }));
}
