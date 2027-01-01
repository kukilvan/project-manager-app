// Makes the pictures of a photo on the phone: from the camera or the gallery into the full and the small JPEG of the file store, and the picture with its arrows for «Поделиться» (spec 13 § 7.4, § 8).
// Drawing the photo anew drops the place and the camera data written in it; the chosen file itself goes untouched to the originals of this phone («💾 В галерею») and is never sent. The records are made by src/domain/photos.js, the files kept by `repo.files`;
// addPhotos() does all of it for a point, a problem or a place of the plan (phototiles.js, photoview.js, planmodal.js).
import { state, getRepo, currentProject, subscribe } from './store.js';
import { toast } from './ui.js';
import { photoOps, placeNow } from '../domain/index.js';
import { info, warn } from '../log.js';
import { paintArrows } from './arrowdraw.js';

const FULL = 1600; const SMALL = 320;       // the long side, px
const HEAVY = 1024 * 1024;                  // a full picture over this is made once more, smaller

export const UNREAD = 'Это фото не открылось. Попробуйте другое.'; export const NO_ROOM = 'Фото не сохранено: на телефоне нет места';

let input = null; let chosen = () => {};
/** Opens the phone's own menu (camera, gallery); call it right inside a tap. onFiles(files) — what was chosen; nothing happens when the person gives up */
export function pickPhotos(onFiles) {
  if (!input) {
    // on the page itself, not in a window: a card is drawn anew while the camera is open, and the iPhone forgets an input that left the page
    input = document.createElement('input'); Object.assign(input, { type: 'file', accept: 'image/*', multiple: true, tabIndex: -1 });
    input.style.cssText = 'position:fixed;left:-9999px;width:1px;height:1px;opacity:0'; input.setAttribute('aria-hidden', 'true');
    input.addEventListener('change', () => { const files = [...input.files]; input.value = ''; if (files.length) chosen(files); });
    document.body.appendChild(input);
  }
  chosen = onFiles; input.value = ''; input.click();
}

const jpeg = (canvas, quality) => new Promise((res, rej) => { canvas.toBlob((b) => (b && b.type === 'image/jpeg' ? res(b) : rej(new Error('no JPEG'))), 'image/jpeg', quality); });
function drawn(source, w, h, side) {
  const s = Math.min(1, side / Math.max(w, h)); const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(source, 0, 0, c.width, c.height);
  return c;
}
const free = (c) => { c.width = 0; c.height = 0; };   // the iPhone counts the memory of canvases until they are empty

// One chosen file → { full, small, original, w, h, size, takenAt }; rejects when it cannot be read
async function shrink(file) {
  const url = URL.createObjectURL(file); const img = new Image();
  try {
    img.src = url; await img.decode();   // the browser turns the photo as the camera says
    const { naturalWidth: w, naturalHeight: h } = img; if (!w || !h) throw new Error('no size');
    const big = drawn(img, w, h, FULL); const little = drawn(big, big.width, big.height, SMALL);
    try {
      let full = await jpeg(big, 0.8); if (full.size > HEAVY) full = await jpeg(big, 0.65);
      const small = await jpeg(little, 0.7); const at = Number(file.lastModified);
      info(`Фото: ${w}×${h}, ${Math.round(file.size / 1024)} КБ → ${big.width}×${big.height}, ${Math.round(full.size / 1024)} + ${Math.round(small.size / 1024)} КБ`);
      return { full, small, original: file, w: big.width, h: big.height, size: full.size + small.size, takenAt: at > 0 && at <= Date.now() ? at : Date.now() };
    } finally { free(big); free(little); }
  } finally { img.src = ''; URL.revokeObjectURL(url); }
}

let line = Promise.resolve();   // one photo at a time: a large one takes hundreds of megabytes while it is open
/** The chosen files as photos, one after another → { shots, bad }; bad — how many could not be read */
export function makePhotos(files) {
  const work = async () => {
    const shots = []; let bad = 0;
    for (const f of files) { try { shots.push(await shrink(f)); } catch (e) { bad++; warn(`Фото: файл не открылся (${f.type || '?'}, ${Math.round(f.size / 1024)} КБ): ${e?.message || e}`); } }
    return { shots, bad };
  };
  const mine = line.then(work); line = mine.catch(() => {});
  return mine;
}

/** Puts the photos into the file store → { kept: what photoOps() takes, lost: how many the phone had no room for } */
export async function keepPhotos(pid, shots) {
  const kept = []; let lost = 0; const { files } = getRepo();
  for (const { full, small, original, w, h, size, takenAt } of shots) {
    try { kept.push({ file: await files.add(pid, { full, small, original }), w, h, size, takenAt }); } catch (e) { lost++; warn(`Фото: не сохранено на телефоне (${e?.name || ''} ${e?.message || e})`); }
  }
  return { kept, lost };
}

/**
 * The chosen files become photos of the target at once: { pointId, markId } or { place } — a place of the plan, where it stands when they are written.
 * Nothing is written before the pictures are made. → the id of the first new record when it is in the data, or null
 */
export async function addPhotos(files, { pointId = null, markId = null, place = null }) {
  const repo = getRepo(); const pid = currentProject().id; toast('Готовлю фото…');
  const { shots, bad } = await makePhotos(files); const { kept, lost } = await keepPhotos(pid, shots);
  if (bad || lost) toast(bad ? UNREAD : NO_ROOM, 5000);
  if (!kept.length) return null;
  const known = new Set((state.data.photos || []).map((p) => p.id));
  const target = place ? { place: currentProject()?.id === pid && state.ctx ? placeNow(place, state.ctx) : place } : { pointId, markId };
  return new Promise((done) => {
    const look = () => { const first = currentProject()?.id === pid && (state.data.photos || []).find((p) => p.file === kept[0].file && !known.has(p.id)); if (first) { off(); done(first.id); } };
    const off = subscribe(look); setTimeout(() => { off(); done(null); }, 5000);
    repo.save(pid, photoOps(kept, [target]));
  });
}

/** The photo with its arrows drawn in, as large as it is kept; without arrows — the photo as it is. blob — the full picture */
export async function photoWithArrows(blob, arrows) {
  if (!arrows.length) return blob;
  const url = URL.createObjectURL(blob); const img = new Image();
  try {
    img.src = url; await img.decode(); const c = drawn(img, img.naturalWidth, img.naturalHeight, FULL);
    try { paintArrows(c.getContext('2d'), arrows, { w: c.width, h: c.height }); return await jpeg(c, 0.85); } finally { free(c); }
  } finally { img.src = ''; URL.revokeObjectURL(url); }
}
