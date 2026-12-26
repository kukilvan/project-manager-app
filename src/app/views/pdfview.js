// The window that shows pages inside the app: a picture or a PDF page by page, with «➖» and «➕»; for the manuals (manualsview.js) and for the problem list (problempreview.js).
// The pages of a PDF are drawn by the tohnit worker of the caller: call(cmd, args) with the document already open in it.
import { h, openModal } from '../ui.js';

const WIDEST = 3000;   // px of a page: the full plan of the problem list is a sheet of 9,000 pt, too much memory for a phone

/** → { bar, image(data, type), pages(call, sizes), fail(text), closed() }; until something is shown the window says «Загружаю…» */
export function pagesWindow(title, { onClose } = {}) {
  let zoom = 1; let closed = false; const imgs = []; const blobs = [];
  const body = h('div', { class: 'mut' }, 'Загружаю…');
  const step = (by) => { zoom = Math.min(5, Math.max(0.5, zoom + by)); imgs.forEach((i) => { i.style.width = `${zoom * 100}%`; }); };
  const bar = h('div', { class: 'btns', style: { position: 'sticky', top: 0, background: 'var(--bg, #fff)', zIndex: 2 } },
    h('button', { type: 'button', class: 'sec', onclick: () => step(-0.5) }, '➖'), h('button', { type: 'button', class: 'sec', onclick: () => step(0.5) }, '➕'));
  openModal(title, h('div', {}, bar, h('div', { style: { overflow: 'auto', maxHeight: '70vh' } }, body)), { wide: true, onClose: () => { closed = true; blobs.forEach((u) => URL.revokeObjectURL(u)); onClose?.(); } });
  function image(data, type) {
    if (closed) return;
    const src = URL.createObjectURL(new Blob([data], { type })); blobs.push(src);
    if (!imgs.length) body.replaceChildren();
    const im = h('img', { src, style: { width: `${zoom * 100}%`, display: 'block', marginBottom: '6px', background: '#fff' } }); imgs.push(im); body.appendChild(im);
  }
  async function pages(call, sizes) {
    for (let i = 0; i < sizes.length && !closed; i++) {
      const { w, h: hh } = sizes[i];
      image(await call('crop', { page: i, clip: [0, 0, w, hh], zoom: Math.min(4, Math.max(1600 / w, Math.min(1, WIDEST / w))) }), 'image/png');
    }
  }
  return { bar, image, pages, closed: () => closed, fail: (text) => body.replaceChildren(h('div', { class: 'err' }, text)), say: (text) => body.replaceChildren(h('div', { class: 'mut' }, text)) };
}
