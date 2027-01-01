// The words of the Hebrew problem list: from the place cards to the plain data the PDF is drawn from — the head, the lines and the photos of every card, dates and solvers in Hebrew (spec 13 § 4.2).
// Pure; reached through src/domain/index.js. The cards come from problemcards.js; src/tohnit/problempdf.js draws the result, in the worker of the preview and in the night job, so it holds only plain values.
// Days and times are Israel's, whatever the clock of the phone or the server says.
//
// Contents:
// - problemFile(cards, { ctx, project, now }) → the data of the file; the same data without `updated` means the same file
// - filePhotos(file) — the pictures the file needs, each once, and photoSide() — how large they go in
// - pictureId(photo), dayHe(day) — also for the photos in the PDF of a drawing (drawingphotos.js)
// - problemFileName(now) — «תקלות פתוחות 2026-12-26.pdf»
// - solverHe(solver) — a solver as a Hebrew file may name it
import { markName, markDesc, plainText, hasCyrillic } from './problems.js';
import { pdfName } from './solver.js';
import { solverKey, NO_SOLVER } from './problemlist.js';
import { phoneOf } from './contacts.js';
import { israelNow, daysBetween } from './urgent.js';
import { photoArrows } from './arrows.js';

const TITLE = 'תקלות פתוחות';
export const dayHe = (day) => day.split('-').reverse().join('.');
const agoHe = (days) => (days <= 0 ? 'היום' : days === 1 ? 'לפני יום' : days === 2 ? 'לפני יומיים' : `לפני ${days} ימים`);

export const problemFileName = (now) => `${TITLE} ${israelNow(now).day}.pdf`;

/** → { text, phone, call } or null: the role and the name without those that have no Hebrew; a person without either keeps the number */
export function solverHe(solver) {
  if (!solver) return null;
  const role = plainText(solver.role?.nameHe) || (hasCyrillic(solver.role?.name) ? '' : plainText(solver.role?.name));
  const name = solver.kind === 'person' ? plainText(pdfName(solver)) : '';
  const { call } = phoneOf(solver.phone);
  const text = [role, name].filter(Boolean).join(', ');
  return text || call ? { text, phone: call ? plainText(solver.phone) : '', call } : null;
}

// The points of a group: a line per mark on the drawing, «FA/D-03 · דלת»; points under one caption share a line, n — the number of the mark or null
function pointLines(points, numberOf, ctx) {
  const lines = new Map();
  points.forEach((p) => { const n = numberOf.get(p.id) ?? null; const key = n ?? `p ${p.id}`; lines.set(key, { n, points: [...(lines.get(key)?.points || []), p] }); });
  return [...lines.values()].map(({ n, points: list }) => {
    const types = new Map();
    list.forEach((p) => { const type = plainText(ctx.types?.get(p.typeId)?.nameHe) || p.typeId || ''; types.set(type, [...(types.get(type) || []), p.label]); });
    return { n, text: [...types].map(([type, labels]) => [labels.join(', '), type].filter(Boolean).join(' · ')).join(', ') };
  });
}

/** One picture: with other arrows it is another one */
export const pictureId = (photo) => `${photo.file}|${photoArrows(photo).map((a) => [a.ax, a.ay, a.bx, a.by].join()).join(';')}`;
// The photos of a card in the order of its problems: one picture once, with the numbers of all its points (several points marked at once share the file); with other arrows it is another picture.
// names — the points without a number: the drawing does not have them
function photosOf(card, numberOf) {
  const by = new Map();
  card.groups.flatMap((g) => g.rows).forEach(({ point, photos }) => (photos || []).forEach((p) => {
    const arrows = photoArrows(p); const id = pictureId(p);
    const at = by.get(id) || by.set(id, { id, file: p.file, w: p.w || 4, h: p.h || 3, arrows, ns: new Set(), names: new Set() }).get(id);
    const n = numberOf.get(point.id); if (n) at.ns.add(n); else at.names.add(point.label);
  }));
  return [...by.values()].map((p) => ({ ...p, ns: [...p.ns].sort((a, b) => a - b), names: [...p.names] }));
}

/** The pictures the file needs → [{ id, file, arrows }], each once */
export const filePhotos = (file) => [...new Map(file.cards.flatMap((c) => c.photos).map(({ id, file: key, arrows }) => [id, { id, file: key, arrows }])).values()];
/** The long side of a photo in the file, px: with many photos they are smaller, so the file can still be sent */
export const photoSide = (count) => (count > 40 ? 700 : 1000);

/**
 * cards — of problemCards(); now — a moment.
 * → { title, project, solver, updated, cards: [{ room, drawing: id or null, page, height, clip, frames: [{ n, box, x, y, tag, icon }], groups: [{ problem, points: [{ n, text }], solver, added }],
 *   photos: [{ id, file, w, h, arrows, ns: [numbers], names: [labels of the points without a number] }] }] };
 * solver of the head — when one stands on every problem of the list
 */
export function problemFile(cards, { ctx, project, now }) {
  const { day, time } = israelNow(now);
  const groups = cards.flatMap((c) => c.groups); const count = groups.reduce((n, g) => n + g.rows.length, 0);
  const keys = new Set(groups.map((g) => solverKey(g.solver)));
  const one = keys.size === 1 && !keys.has(NO_SOLVER) ? solverHe(groups[0].solver)?.text : '';
  return {
    title: count ? `${TITLE}: ${count}` : 'אין תקלות פתוחות',
    project: plainText(project?.nameHe) || plainText(project?.name),
    solver: one ? `לטיפול: ${one}` : '',
    updated: `עודכן: ${dayHe(day)} ${time}`,
    cards: cards.map((c) => {
      const numberOf = new Map(c.frames.flatMap((f) => f.points.map((p) => [p.id, f.n])));
      return {
        room: c.numbers.length ? `חדר ${c.numbers.join(' / ')}` : '',
        drawing: c.drawing?.id || null, page: c.page || 0, height: c.height || 0, clip: c.clip,
        frames: c.frames.map((f) => ({ n: f.n, box: f.box, x: f.pos.x, y: f.pos.y, tag: f.tag, icon: f.icon })),
        photos: photosOf(c, numberOf),
        groups: c.groups.map((g) => {
          const added = g.added ? israelNow(g.added).day : '';
          return {
            problem: [markName(g.mark, ctx, 'he'), markDesc(g.mark, ctx, 'he')].map(plainText).filter(Boolean).join(': '),
            points: pointLines(g.points, numberOf, ctx),
            solver: solverHe(g.solver),
            added: added ? `נוסף: ${dayHe(added)}, ${agoHe(daysBetween(added, day))}` : '',
          };
        }),
      };
    }),
  };
}
