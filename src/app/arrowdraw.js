// Draws the arrows of a photo from the points of src/domain/arrows.js: as SVG over a picture on the screen (phototiles.js, photoview.js) and on a canvas for the shared photo (photo.js).
// The PDF draws the same points with MuPDF (src/tohnit/photojpeg.js), so an arrow looks alike everywhere.
import { ARROW, arrowShape } from '../domain/arrows.js';

/** An SVG node; `h` of ui.js makes only HTML ones */
export function svg(tag, attrs = {}, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v)); el.append(...kids); return el;
}

/** The arrows as SVG nodes in the pixels of the photo, size — { w, h } */
export const arrowNodes = (arrows, size) => arrows.map((a) => {
  const { line: [[x1, y1], [x2, y2]], width, head, edge } = arrowShape(a, size); const points = head.map((p) => p.join()).join(' ');
  const layer = (color, more, outline) => [svg('line', { x1, y1, x2, y2, stroke: color, 'stroke-width': width + more, 'stroke-linecap': 'round' }),
    svg('polygon', { points, fill: color, stroke: color, 'stroke-width': outline, 'stroke-linejoin': 'round' })];
  return svg('g', {}, ...layer(ARROW.edgeColor, 2 * edge, 3 * edge), ...layer(ARROW.color, 0, edge));
});

/** The arrows on a canvas that shows the whole photo in `size` */
export function paintArrows(g, arrows, size) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  arrows.forEach((a) => {
    const { line, width, head, edge } = arrowShape(a, size);
    const layer = (color, more, outline) => {
      g.strokeStyle = color; g.fillStyle = color;
      g.lineWidth = width + more; g.beginPath(); g.moveTo(...line[0]); g.lineTo(...line[1]); g.stroke();
      g.lineWidth = outline; g.beginPath(); g.moveTo(...head[0]); g.lineTo(...head[1]); g.lineTo(...head[2]); g.closePath(); g.fill(); g.stroke();
    };
    layer(ARROW.edgeColor, 2 * edge, 3 * edge); layer(ARROW.color, 0, edge);
  });
}
