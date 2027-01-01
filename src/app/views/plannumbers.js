// Builds the «📄 PDF с номерами» file of a drawing: the plan as the app shows it, with frames in the plan's progress colors, non-overlapping captions, hidden marks in white and a legend.
// The photos of the drawing go in too, behind cameras (src/domain/drawingphotos.js): always into the owner's own file, into a copy of the management folder only with its box.
// Builds it with the tohnit worker (tohnitview.js); downloads it to the device, or uploads it to Google Drive («☁️ На Диск»), where the server refreshes it every night when something changed.
import { makeWorker } from './tohnitview.js';
import { toast } from '../ui.js';
import { state, currentProject, getRepo } from '../store.js';
import { drawingTitle, putNumbered, shareWithServer, updateDrawing } from '../drawings.js';
import { numberedInput, numberedHash, withRowLinks, managerExtra, drawingPhotos, drawingPictures, photosExtra } from '../../domain/index.js';
import { info, warn } from '../../log.js';
import { tr } from '../../i18n/index.js';

export const numberedName = (d) => `${drawingTitle(d).replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]/g, '_')}_с_номерами.pdf`;
const PATIENCE = 45000;   // ms of waiting for photos that did not come, after which the file is made without the rest
// The pictures of the file, made ready in the worker; a photo that is not on this phone is asked of the server
async function loadPictures(photos, wk) {
  const { files } = getRepo(); let wasted = 0; let said = 0;
  return drawingPictures(photos, async (p, side, i) => {
    const t0 = performance.now(); if (wasted > PATIENCE) return null;   // a bad network
    if (!said || t0 - said > 2500) { toast(`Загружаю фото: ${i} из ${photos.pictures.length}…`); said = t0; }
    const blob = await files?.get(p.file).catch(() => null);
    try { if (blob) return await wk.call('photo', { data: await blob.arrayBuffer(), arrows: p.arrows, side }); } catch (e) { warn('PDF с номерами: фото не прочитано', e.message); }
    wasted += performance.now() - t0; return null;
  });
}
/** A message that also says how many photos are not in the file */
export const withLost = (text, lost) => (lost ? `${tr(text).replace(/\.$/, '')}. ${tr(`Фото ещё не на этом телефоне: ${lost}. В PDF их нет.`)}` : text);

// manager — a copy of the management folder: the marks drawn into the page, every point opening its row by `links` (rowLinks). → { out, hash, lost — how many photos are not in it } or null: nothing to show
export async function build(drawing, buf, { title = drawingTitle(drawing), lang = 'ru', quiet = false, manager = false, links = null, withPhotos = true } = {}) {
  const points = numberedInput(state.ctx.points.values(), state.ctx, drawing); const input = manager ? withRowLinks(points, links) : points;
  const photos = withPhotos ? drawingPhotos(state.ctx, drawing) : null;
  if (!input.length && !photos?.cameras.length) { if (!quiet) toast('На этом чертеже нет точек'); return null; }
  const icons = currentProject()?.typeIcons || {};
  const typeNames = Object.fromEntries([...state.ctx.types.values()].map((t) => [t.id, t.nameHe || t.id]));
  const updated = new Date().toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', dateStyle: 'short', timeStyle: 'short' });
  const wk = makeWorker(); const t0 = performance.now();
  try {
    const { bytes, lost } = photos?.cameras.length ? await loadPictures(photos, wk) : { bytes: {}, lost: [] };
    const out = await wk.call('numbered', { data: buf.slice(0), title, points: input, icons, hidden: drawing.hidden || [], lang, typeNames, updated, flat: manager, photos: photos && { ...photos, bytes } });
    if (photos?.cameras.length) info(`PDF с номерами: фото ${photos.pictures.length - lost.length} из ${photos.pictures.length}, ${Math.round(performance.now() - t0)} мс, ${Math.round(out.length / 1024)} КБ`);
    return { out, lost: lost.length, hash: numberedHash(input, { ...drawing, title }, icons, photosExtra(manager ? managerExtra(input, lang) : lang, photos, lost)) };
  } finally { wk.stop(); }
}

/** Download to this device */
export async function exportNumberedPdf(drawing, buf) {
  toast('Готовлю PDF…');
  const r = await build(drawing, buf); if (!r) return;
  const name = numberedName(drawing);
  const url = URL.createObjectURL(new Blob([r.out], { type: 'application/pdf' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  toast(withLost(`Готово: ${name}`, r.lost), r.lost ? 6000 : undefined);
}

/** To Google Drive (the project's «Чертежи с номерами» folder), without downloading; share it with the server for the nightly refresh */
export async function publishNumbered(drawing, buf) {
  toast('Готовлю PDF для Диска…');
  const r = await build(drawing, buf); if (!r) return;
  const p = currentProject(); const name = numberedName(drawing);
  const id = await putNumbered(name, r.out, p, drawing.numberedFileId || '');
  if (!id) { toast('На iPhone сначала дайте доступ к Google Диску (например, «💾 Резервная копия на Диск»), потом повторите'); return; }
  const patch = { numberedFileId: id, numberedHash: r.hash, numberedAt: new Date().toISOString(), numberedLost: r.lost };
  if (p.serverEmail && drawing.numberedServer !== p.serverEmail) {
    try { await shareWithServer(id, p.serverEmail, 'writer'); await shareWithServer(drawing.fileId, p.serverEmail, 'reader'); patch.numberedServer = p.serverEmail; } catch (e) { console.warn('share server', e); }
  }
  updateDrawing(drawing.id, patch);
  toast(withLost(`«${name}» на Google Диске (Чертежи с номерами). Дальше он обновляется сам каждую ночь, если что-то поменялось.`, r.lost), r.lost ? 6000 : undefined);
  void getRepo;
}
