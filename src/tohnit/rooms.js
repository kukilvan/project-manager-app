// Rooms of a drawing page: the wall and door layers of the PDF are drawn into a grid, its empty regions are the rooms, and a point gets the one its caption stands in (ADR 0029, spec 13 § 3.2).
// Runs through MuPDF in the worker (worker.js, command `rooms`) and later in the night job, so both show the same pieces; the cards made of them are src/domain/problemcards.js.
// Coordinates are PDF points on the rotated sheet from its top-left corner, as `point.pos`; sizes are counted in caption heights, because the scale of a drawing is not known.
//
// Contents:
// - prepareRooms(mupdf, bytes, page, height) — once per page; null — the drawing has no wall layers (or is too big for the grid)
// - roomOf(rooms, pos) → { id, box, numbers } or null — the point gets a fixed piece

// The names of the layers; another office's names are added here (ADR 0029)
const WALL = /WALL|GLAZ|COLS|COLUMN|קיר/i; const NOT_WALL = /CWMG/i;
const DOOR = /DOOR|דלת/i; const NOT_DOOR = /TXT|TEXT/i;
const NUMBER_LAYER = /AREA-IDEN|ROOM/i;
const ROOM_NUMBER = /^[A-Z]{1,3}-?\d{1,3}[A-Z]?$/;
// The grid: cells per height, the fewest that still show a wall, the most cells of a page; a cell darker than `ink` is wall
const GRID = { cells: 6, least: 4, most: 8e6, ink: 235 };
// Heights: the smallest region that counts, the part of the caption's box it must take, the longest side of a room, how much of its own box it fills, and a corridor — longer than `long` with a side ratio over `ratio`
const LIMIT = { area: 40, share: 0.3, side: 62, fill: 0.45, long: 30, ratio: 5 };
const GROW = [0, 1, 2];   // the caption's box is widened by this many heights until a region is found

const isWall = (name) => WALL.test(name) && !NOT_WALL.test(name);
const isDoor = (name) => DOOR.test(name) && !NOT_DOOR.test(name);
const isNumber = (name) => NUMBER_LAYER.test(name) && !isWall(name) && !isDoor(name);

// The page with only the walls and doors, black on white, and the texts of the room numbers
function drawPage(mupdf, doc, page, z, W, H) {
  const I = mupdf.Matrix.identity; const gray = mupdf.ColorSpace.DeviceGray;
  const pix = new mupdf.Pixmap(gray, [0, 0, W, H], false); pix.clear(255);
  const out = new mupdf.DrawDevice(I, pix); const texts = [];
  const layers = []; const inside = (test) => layers.some(test);
  const barrier = (name) => isWall(name) || isDoor(name);
  const text = (t, ctm) => {
    if (!inside(isNumber)) return;
    let word = ''; let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
    t.walk({ showGlyph(font, trm, glyph, unicode) {
      const x = ctm[0] * trm[4] + ctm[2] * trm[5] + ctm[4]; const y = ctm[1] * trm[4] + ctm[3] * trm[5] + ctm[5];
      word += typeof unicode === 'number' ? String.fromCodePoint(Math.max(0, unicode)) : unicode; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    } });
    if (ROOM_NUMBER.test(word.trim())) texts.push({ t: word.trim(), x: (x0 + x1) / 2, y: (y0 + y1) / 2 });
  };
  const filter = new mupdf.Device({
    beginLayer(name) { layers.push(String(name)); }, endLayer() { layers.pop(); },
    fillPath(path, evenOdd, ctm) { if (inside(barrier)) out.fillPath(path, evenOdd, ctm, gray, [0], 1); },
    strokePath(path, stroke, ctm) { if (inside(barrier)) out.strokePath(path, stroke, ctm, gray, [0], 1); },
    fillText(t, ctm) { text(t, ctm); }, strokeText(t, stroke, ctm) { text(t, ctm); },
  });
  page.run(filter, mupdf.Matrix.scale(z, z)); filter.close(); out.close();
  return { pix, texts };
}

// The empty cells as runs of a row, joined into regions with the runs they touch in the row above (memory for the runs, not for every cell: an iPhone draws the page too)
function regionsOf(px, stride, W, H) {
  const rows = new Int32Array(H + 1); let from = new Int32Array(1 << 16); let to = new Int32Array(1 << 16); let up = new Int32Array(1 << 16); let n = 0;
  const grown = (a) => { const b = new Int32Array(a.length * 2); b.set(a); return b; };
  const root = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  const ink = (x, y) => px[y * stride + x] < GRID.ink;
  // walls are widened by one cell against hairline gaps; the edge of the page is a wall
  const wall = (x, y) => x === 0 || y === 0 || x === W - 1 || y === H - 1 || ink(x, y) || ink(x - 1, y) || ink(x + 1, y) || ink(x, y - 1) || ink(x, y + 1);
  for (let y = 0; y < H; y++) {
    rows[y] = n; let above = y ? rows[y - 1] : 0; const aboveEnd = n;
    for (let x = 0; x < W; x++) {
      if (wall(x, y)) continue;
      const start = x; while (x < W && !wall(x, y)) x++;
      if (n === from.length) { from = grown(from); to = grown(to); up = grown(up); }
      from[n] = start; to[n] = x; up[n] = n;
      while (above < aboveEnd && to[above] <= start) above++;
      for (let k = above; k < aboveEnd && from[k] < x; k++) { const a = root(k); const b = root(n); if (a !== b) up[Math.max(a, b)] = Math.min(a, b); }
      n++;
    }
  }
  rows[H] = n;
  const regions = new Map();
  for (let y = 0; y < H; y++) for (let i = rows[y]; i < rows[y + 1]; i++) {
    const id = root(i); up[i] = id;
    const r = regions.get(id) || regions.set(id, { id, n: 0, x0: W, y0: y, x1: 0, y1: 0, numbers: new Set() }).get(id);
    r.n += to[i] - from[i]; r.x0 = Math.min(r.x0, from[i]); r.x1 = Math.max(r.x1, to[i]); r.y1 = y + 1;
  }
  return { rows, from, to, of: up, regions };
}

// The region with the most cells of a box of cells: [region or null, the part of the box it takes]
function mostOf(rooms, x0, y0, x1, y1) {
  const { rows, from, to, of, regions, least } = rooms; const count = new Map();
  for (let y = Math.max(0, y0); y <= Math.min(rooms.H - 1, y1); y++) for (let i = rows[y]; i < rows[y + 1]; i++) {
    const n = Math.min(to[i], x1 + 1) - Math.max(from[i], x0);
    if (n > 0 && regions.get(of[i]).n >= least) count.set(of[i], (count.get(of[i]) || 0) + n);
  }
  const [id, n] = [...count].reduce((a, b) => (b[1] > a[1] ? b : a), [null, 0]);
  return [id === null ? null : regions.get(id), n / ((x1 - x0 + 1) * (y1 - y0 + 1))];
}

/** The rooms of a page; bytes — the PDF file, height — the caption height of the page (captionHeight of problemcards.js). Null — no wall layer is switched on, or the page is too big */
export function prepareRooms(mupdf, bytes, page, height) {
  const t0 = Date.now();
  // its own copy of the document: here layers are switched off that the pictures need
  const doc = mupdf.Document.openDocument(bytes, 'application/pdf').asPDF(); let sheet = null; let pix = null;
  try {
    let walls = 0;
    for (let i = 0; i < doc.countLayers(); i++) {
      const name = doc.getLayerName(i); const on = doc.isLayerVisible(i);   // a layer the drawing itself switches off stays off
      if (on && isWall(name)) walls += 1;
      doc.setLayerVisible(i, on && (isWall(name) || isDoor(name) || isNumber(name)));
    }
    if (!walls) return null;
    sheet = doc.loadPage(page); const [bx0, by0, bx1, by1] = sheet.getBounds(); const w = bx1 - bx0; const h = by1 - by0;
    const cells = Math.min(GRID.cells, height * Math.sqrt(GRID.most / (w * h)));
    if (cells < GRID.least) return null;
    const z = cells / height; const W = Math.ceil(w * z); const H = Math.ceil(h * z);
    const drawn = drawPage(mupdf, doc, sheet, z, W, H); pix = drawn.pix;
    const rooms = { ...regionsOf(pix.getPixels(), pix.getStride(), W, H), W, H, z, cells, height, least: LIMIT.area * cells * cells };
    drawn.texts.forEach(({ t, x, y }) => { const c = Math.round(cells / 2); mostOf(rooms, Math.round(x) - c, Math.round(y) - c, Math.round(x) + c, Math.round(y) + c)[0]?.numbers.add(t); });
    rooms.count = [...rooms.regions.values()].filter((r) => r.n >= rooms.least).length;
    rooms.ms = Date.now() - t0;
    return rooms;
  } finally { pix?.destroy(); sheet?.destroy(); doc.destroy(); }
}

// Too long, too thin or a corridor is not a room: the point gets a fixed piece
function isRoom(r, cells) {
  const w = (r.x1 - r.x0) / cells; const h = (r.y1 - r.y0) / cells; const long = Math.max(w, h);
  return long <= LIMIT.side && r.n / (cells * cells * w * h) >= LIMIT.fill && !(long > LIMIT.long && long / Math.min(w, h) > LIMIT.ratio);
}

/** The room a caption stands in → { id, box: [x0, y0, x1, y1], numbers: ['FA-03'] } (at most two numbers, else none) or null */
export function roomOf(rooms, pos) {
  if (!rooms || !pos) return null;
  const { z, height, cells } = rooms; const w = pos.w || height; const h = pos.h || height;
  for (const grow of GROW) {
    const g = grow * height;
    const [r, share] = mostOf(rooms, Math.floor((pos.x - w / 2 - g) * z), Math.floor((pos.y - h / 2 - g) * z), Math.ceil((pos.x + w / 2 + g) * z), Math.ceil((pos.y + h / 2 + g) * z));
    if (!r || share < LIMIT.share) continue;
    if (!isRoom(r, cells)) return null;
    return { id: r.id, box: [r.x0, r.y0, r.x1, r.y1].map((v) => +(v / z).toFixed(1)), numbers: r.numbers.size <= 2 ? [...r.numbers].sort() : [] };
  }
  return null;
}
