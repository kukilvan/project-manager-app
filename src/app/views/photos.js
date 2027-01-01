// «Фото проекта» (spec 13 § 9): every photo of the project and the space they take, ticks to delete the ones not needed, and «↩ Вернуть» for 30 days.
// A screen of the shell, opened from «Ещё» where there is a file store; rebuilt on every change of the data. The rows and writes are src/domain/photolist.js,
// the small pictures phototiles.js, the full screen photoview.js. The line about the copy on Google Drive and its button: src/app/photocopy.js. The files of deleted photos are erased later by the night job (scripts/server-backup-lib.mjs).
//
// Contents:
// - photosView() — the screen
// - deletedWindow() — the deleted photos that can still be returned
import { h, openModal, confirmDialog, toast } from '../ui.js';
import { state, getRepo, currentProject, subscribe } from '../store.js';
import { lang } from '../../i18n/index.js';
import { photoFiles, shownFiles, totalSize, sizeText, SPACE_WARN, deletedPhotos, deletePhotoOps, returnPhotoOps, placeTitle, problemLabel, copyLine } from '../../domain/index.js';
import { photoFilesMade, photoFilesNeeded, makePhotoFiles } from '../photocopy.js';
import { photoTile } from './phototiles.js';
import { openPhotos } from './photoview.js';

const REASONS = [['solved', 'Проблема решена'], ['old', 'Старше месяца'], ['gone', 'Точка удалена']];
let kept = { pid: null, on: new Set(), ticks: new Set() };   // the pressed buttons and the ticks live as long as the app is open

const two = (n) => String(n).padStart(2, '0');
const dayText = (ms) => { if (!ms) return ''; const d = new Date(ms); return `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()}`; };
const data = (text) => h('bdi', { 'data-notr': '' }, text);

// A project may hold hundreds of photos: a small picture is asked for when its row comes near the screen
const seen = new Set(); let watcher = null;
function lazyTile(photo, onTap) {
  const make = () => { seen.add(photo.file); return photoTile(photo, onTap); };
  if (seen.has(photo.file) || typeof IntersectionObserver !== 'function') return make();
  watcher ||= new IntersectionObserver((list) => list.filter((e) => e.isIntersecting).forEach(({ target }) => { watcher.unobserve(target); target.replaceWith(target.make()); }), { rootMargin: '300px' });
  const box = h('span', { class: 'ph-tile ph-later' }); box.make = make; watcher.observe(box);
  return box;
}

// The lines of a row: the points, what the photo shows, the day and the size; of a place of the plan — its drawing
function about(row) {
  const days = h('div', { class: 'sub' }, data(dayText(row.at)), ' · ', h('span', {}, sizeText(row.size)));
  if (row.kind === 'place') return [h('div', {}, 'Место на плане'), h('div', { class: 'sub' }, data(placeTitle(row.photo, currentProject()?.drawings))), days];
  const [first, ...rest] = row.points.map((p) => p.label);
  const label = row.mark ? problemLabel(row.mark, state.ctx, lang() === 'he' ? 'he' : 'ru') : '';
  const what = { open: 'Проблема:', solved: 'Проблема решена:', lost: 'Проблема удалена:', point: 'Фото точки' }[row.kind];
  return [
    h('div', {}, h('bdi', { dir: 'ltr', 'data-notr': '' }, first || '—'), rest.length ? h('span', {}, ` и ещё ${rest.length}`) : null),
    h('div', { class: 'sub' }, h('span', {}, what), label ? [' ', data(label)] : null),
    row.pointGone ? h('div', { class: 'sub ph-lostpoint' }, 'точка удалена') : null,
    days,
  ];
}

export function photosView() {
  const pid = currentProject().id;
  if (kept.pid !== pid) kept = { pid, on: new Set(), ticks: new Set() };
  const own = kept; const el = h('div', {});
  const rowsNow = () => shownFiles(photoFiles(state.data, state.ctx), own.on);

  const erase = async () => {
    const chosen = () => rowsNow().filter((r) => own.ticks.has(r.file));
    const n = chosen().length; if (!n) return;
    if (!(await confirmDialog(`Удалить фото: ${n}? Вернуть можно 30 дней, потом они сотрутся совсем.`, { yes: 'Удалить', danger: true }))) return;
    if (currentProject()?.id !== pid) return;
    const rows = chosen(); const repo = getRepo(); own.ticks = new Set();
    if (!rows.length) return;
    repo.save(pid, deletePhotoOps(rows, repo.by, Date.now()));
    rows.forEach((r) => repo.files.drop(r.file));   // only a refused one leaves the phone: it is nowhere else
    toast(`Удалено фото: ${rows.length}`);
    paint();
  };

  function rowEl(r) {
    const cb = h('input', { type: 'checkbox', checked: own.ticks.has(r.file), onchange: () => { if (cb.checked) own.ticks.add(r.file); else own.ticks.delete(r.file); paintBar(); } });
    const stop = (e) => e.stopPropagation();   // the tick and the picture do their own work, the rest of the row ticks it
    return h('div', { class: 'item pl-row', onclick: () => cb.click() },
      h('label', { class: 'pl-tick', onclick: stop }, cb),
      h('span', { onclick: stop }, lazyTile(r.photo, (p) => openPhotos(() => rowsNow().map((x) => x.photo), p.id))),
      h('div', { class: 'name' }, about(r)));
  }

  // the copy on the owner's Google Drive as the last night left it; the administrator makes its files here
  function copyEls(any) {
    const p = currentProject(); const line = any || p.photoCopy?.run ? copyLine(p, photoFilesMade(p), Date.now()) : null; const need = photoFilesNeeded(p);
    return [
      line ? h('div', { class: line.ok ? 'mut ph-copy' : 'gap ph-space' }, line.parts.map((t) => h('div', {}, t))) : null,
      need?.length ? h('button', { type: 'button', class: 'sec ph-bin', onclick: () => makePhotoFiles() }, 'Завести файлы для копии на Диске') : null,
    ];
  }

  const bar = h('div', { class: 'ph-bar' }); const gap = h('div', { class: 'ph-gap' });
  function paintBar() {
    const chosen = rowsNow().filter((r) => own.ticks.has(r.file));
    bar.style.display = gap.style.display = chosen.length ? '' : 'none';
    // above the tabs, whose height depends on how their words wrap
    const tabs = document.querySelector('#app > nav')?.offsetHeight; if (tabs) bar.style.bottom = `${tabs}px`;
    // emptied too: replaceChildren writes null as a word (coding standards 9)
    bar.replaceChildren(...(chosen.length ? [h('button', { type: 'button', class: 'danger', onclick: erase }, `Удалить выбранные (${chosen.length}, ${sizeText(totalSize(chosen))})`)] : []));
  }

  function paint() {
    watcher?.disconnect();
    const all = photoFiles(state.data, state.ctx); const rows = shownFiles(all, own.on); const size = totalSize(all);
    own.ticks = new Set(rows.filter((r) => own.ticks.has(r.file)).map((r) => r.file));   // what is seen is what is acted on
    const bin = deletedPhotos(state.data, state.ctx).length;
    const press = (key) => () => { if (own.on.has(key)) own.on.delete(key); else own.on.add(key); paint(); };
    const every = rows.length > 0 && rows.every((r) => own.ticks.has(r.file));
    el.replaceChildren(...[
      h('div', { class: 'mut' }, `Фото: ${all.length}, занимают ${sizeText(size)}`),
      size >= SPACE_WARN ? h('div', { class: 'gap ph-space' }, `Фото занимают ${sizeText(size)}. Удалите ненужные.`) : null,
      ...copyEls(all.length > 0),
      all.length ? h('div', { class: 'daychips ph-reasons' },
        REASONS.map(([key, text]) => h('button', { type: 'button', class: own.on.has(key) ? 'sec on' : 'sec', 'aria-pressed': String(own.on.has(key)), onclick: press(key) }, text)),
        rows.length ? h('button', { type: 'button', class: 'sec', onclick: () => { own.ticks = new Set(every ? [] : rows.map((r) => r.file)); paint(); } }, '☑ Все показанные') : null) : null,
      h('div', { class: 'card', style: { padding: 0 } }, rows.length ? rows.map(rowEl) : h('div', { class: 'empty' }, all.length ? 'Таких фото нет' : 'Фото пока нет')),
      bin ? h('button', { type: 'button', class: 'sec ph-bin', onclick: deletedWindow }, `↩ Вернуть удалённые (${bin})`) : null,
      gap, bar,
    ].filter(Boolean));
    paintBar();
  }

  paint();
  return el;
}

/** The deleted photos of the last 30 days, each with the days left and «↩ Вернуть»; live while open */
function deletedWindow() {
  const pid = currentProject()?.id; if (!pid) return;
  const box = h('div', {});
  const give = (r) => { if (currentProject()?.id !== pid) return; getRepo().save(pid, returnPhotoOps(r)); toast('Фото возвращено'); };
  const rowEl = (r) => h('div', { class: 'item pl-row' },
    photoTile(r.photo, () => {}),
    h('div', { class: 'name' }, about(r), h('div', { class: 'sub' }, `Осталось дней: ${r.left}`)),
    h('button', { type: 'button', class: 'sec ph-return', onclick: () => give(r) }, '↩ Вернуть'));
  const paint = () => {
    const rows = deletedPhotos(state.data, state.ctx);
    box.replaceChildren(...(rows.length ? [h('div', { class: 'card', style: { padding: 0 } }, rows.map(rowEl))] : [h('div', { class: 'empty' }, 'Удалённого нет')]));
  };
  let close = () => {};
  const off = subscribe(() => { if (!box.isConnected) return; if (currentProject()?.id !== pid) { close(); return; } if (state.ctx) paint(); });
  close = openModal('Удалённые фото', box, { onClose: off });
  paint();
}
