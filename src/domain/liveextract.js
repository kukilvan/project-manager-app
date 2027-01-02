// The extract: the only data the live page of a project gets, built field by field from its records, and the fingerprint that says whether it changed (spec 14 § 2, ADR 0026).
// Nothing is copied from a record as a whole and no record is spread (coding standard 19): a new field of a record stays private until somebody adds it here. The words that never go out: lengths, cables, MAC,
// serial numbers, ports, notes, door configurations, delays, to-dos, contacts, days, who did or marked anything, members, ids of Drive files, solved problems with their photos.
// Pure; made by the job `live` of the NAS (scripts/live-job.mjs), so it is not re-exported by src/domain/index.js. The rules are those of the app: plan.js, status.js, problems.js, solver.js, photos.js, photoplaces.js.
//
// Contents:
// - LIVE_V — the format of the extract
// - statusCode(status), legendKind(color) — a status and a color of the app as the codes of the page
// - shownDrawings(project) — the drawings of the page: ticked for the management folder
// - pageKey(drawing, page) — what a pack is asked for by
// - liveExtract(ctx, project, { packs, dict }) → { extract, names }
// - liveTag(extract) — the fingerprint
import { pointInfo } from './status.js';
import { planColor, markColor, pointStages, pullCables, inPlanColour, PLAN_PALETTE, onDrawing, sortedDrawings, needsTag } from './plan.js';
import { comparePoints } from './points.js';
import { openProblemsOf, markName, plainText } from './problems.js';
import { solverOf, addedAt } from './solver.js';
import { phoneOf } from './contacts.js';
import { photosOfPoint, photosOfMark } from './photos.js';
import { placesOn } from './photoplaces.js';
import { photoArrows } from './arrows.js';
import { israelNow } from './urgent.js';
import { managerName } from './managers.js';

/** The format: +1 when the page must read the extract in another way; the job then makes every page anew */
export const LIVE_V = 1;

// ---------- codes ----------
const STATUS = { 'Новая': 'new', 'Посчитана': 'measured', 'Протянута': 'pulled', 'Захивучена': 'terminated', 'Установлена': 'installed', 'Проверена': 'checked', 'Неисправна': 'faulty' };
const PARTS = [[/^Протянуто (\d+)\/(\d+)$/, 'pullPart'], [/^Установлено (\d+)\/(\d+)$/, 'instPart']];
/** A status of status.js → [code] or [code, done, total]; null — the table does not know it */
export function statusCode(status) {
  if (Object.hasOwn(STATUS, status)) return [STATUS[status]];
  for (const [re, code] of PARTS) { const m = re.exec(status); if (m) return [code, Number(m[1]), Number(m[2])]; }
  return null;
}
/** An answer of planColor() or markColor() → the line of the legend it belongs to */
export function legendKind(c) {
  if (c.red) return 'problem';
  if (c.full) return 'ready';
  return { [PLAN_PALETTE.gray]: 'new', [PLAN_PALETTE.blue]: 'measured', [PLAN_PALETTE.pulled]: 'pulled' }[c.color] || 'after';
}

// ---------- small parts ----------
export const shownDrawings = (project) => sortedDrawings(project?.drawings).filter((d) => d.fileId && project.managers?.drawings?.[d.id]?.on === true);
export const pageKey = (d, page) => `${d.id}|${page || 0}`;

const filled = (v) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length);
// the fields that hold something: an empty one is not sent
const compact = (fields) => Object.fromEntries(Object.entries(fields).filter(([, v]) => filled(v)));
const tenth = (v) => Math.round((Number(v) || 0) * 10) / 10;
const pieces = (v) => Math.round((Number(v) || 0) * 100) / 100;
const dayOf = (ms) => (ms ? israelNow(ms).day : '');
// the same rounding as numberedInput() of plan.js: points nearer than that share one mark
const markKey = (pos) => `${pos.page || 0}|${Math.round(pos.x)}|${Math.round(pos.y)}`;
// the picture of a type goes into the page as an address of its own: nothing but a picture may stand there
const PICTURE = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;

// Names in [Russian, Hebrew, English], each once; what uses a name holds its number
function nameList() {
  const list = []; const at = new Map();
  return { list, put(names) { const key = JSON.stringify(names); if (!at.has(key)) { at.set(key, list.length); list.push(names); } return at.get(key); } };
}

/**
 * packs — Map pageKey() → { name, size }: the sheets whose pictures are ready; dict — { en, he }, the app's dictionaries (src/i18n).
 * → { extract, names }; names — the files a visitor may ask for: the packs and the photos that are in the extract.
 */
export function liveExtract(ctx, project, { packs = new Map(), dict = {} } = {}) {
  const look = (lang, text) => (Object.hasOwn(dict[lang] || {}, text) ? dict[lang][text] : '');
  // a name of the reference lists: its own Hebrew and English, else the app's, else the Russian one
  const threeNames = (ru, he, en) => { const name = plainText(ru); return [name, plainText(he) || look('he', name) || name, plainText(en) || look('en', name) || name]; };
  const types = nameList(); const works = nameList(); const kinds = nameList(); const roles = nameList();
  const files = new Set();

  const typeOf = (id) => { if (!id) return undefined; const t = ctx.types.get(id); return types.put(threeNames(id, t?.nameHe, t?.nameEn)); };
  const photo = (p) => {
    files.add(p.file);
    return compact({ file: p.file, w: p.w, h: p.h, arrows: photoArrows(p).map((a) => [a.ax, a.ay, a.bx, a.by]), day: dayOf(p.takenAt || p.createdAt) });
  };

  function problem(mark) {
    const kind = ctx.problems.get(mark.problemId); const solver = solverOf(mark, ctx); const person = solver?.kind === 'person' ? solver : null;
    const ready = mark.text || !mark.descId ? null : (kind?.descs || []).find((d) => d.id === mark.descId);
    return compact({
      id: mark.id, kind: kinds.put(threeNames(markName(mark, ctx), kind?.nameHe, kind?.nameEn)),
      text: plainText(mark.text), desc: ready ? threeNames(ready.ru, ready.he) : undefined,
      role: solver?.role ? roles.put(threeNames(solver.role.name, solver.role.nameHe)) : undefined,
      name: plainText(person?.name), nameHe: plainText(person?.nameHe), phone: plainText(person?.phone), call: person ? phoneOf(person.phone).call : '',
      since: dayOf(addedAt(mark)), photos: photosOfMark(mark, ctx).map(photo),
    });
  }

  // [work, done, total]: the pull first, one line over all its cables, then the works as the card of the app has them. A work that failed its check is not done
  function worksOf(point, info) {
    const out = []; const pull = (finished) => { const c = pullCables(info); out.push([works.put(threeNames('Протяжка')), ...(c.total > 0 ? [pieces(c.done), pieces(c.total)] : [finished ? 1 : 0, 1])]); };
    if (!info.composed) {
      const { list } = pointStages(point, ctx, info); const first = list.find((x) => x.stage === 'Протяжка'); if (first) pull(first.done);
      list.filter((x) => x !== first).forEach((x) => out.push([works.put(threeNames(x.stage)), x.done && !(x.stage === 'Проверка' && info.status === 'Неисправна') ? 1 : 0, 1]));
      return out;
    }
    if (info.tasks.some((t) => t.stage === 'Протяжка')) pull();
    const sums = new Map();
    info.tasks.filter((t) => t.stage !== 'Протяжка' && inPlanColour(ctx.catalog.get(t.workId))).forEach((t) => {
      const sum = sums.get(t.workId) || sums.set(t.workId, { done: 0, total: 0 }).get(t.workId);
      sum.total += t.qty; if (t.done && !info.badWorks.has(t.workId)) sum.done += t.qty;
    });
    sums.forEach((sum, id) => { const w = ctx.catalog.get(id); out.push([works.put(threeNames(w?.name || id, w?.nameHe, w?.nameEn)), pieces(sum.done), pieces(sum.total)]); });
    return out;
  }

  const infos = new Map(); const infoOf = (p) => infos.get(p.id) || infos.set(p.id, pointInfo(p, ctx)).get(p.id);
  const sorted = [...ctx.points.values()].sort((a, b) => comparePoints(a, b) || (a.id < b.id ? -1 : 1));
  const numberOf = new Map(sorted.map((p, i) => [p.id, i]));
  const points = sorted.map((p) => {
    const info = infoOf(p); const c = planColor(p, ctx, infoOf);
    return compact({
      id: p.id, label: plainText(p.label), type: typeOf(p.typeId), rack: plainText(p.cabinet), floor: plainText(p.floor),
      status: c.full ? ['ready'] : statusCode(info.status) || ['new'], kind: legendKind(c), color: c.color,
      works: worksOf(p, info), problems: openProblemsOf(p, ctx).map(problem), photos: photosOfPoint(p, ctx).map(photo),
    });
  });

  const typeIcons = project.typeIcons || {}; const icons = new Map();
  const iconOf = (p) => {
    const ic = p.pos.icon && Object.hasOwn(typeIcons, p.typeId) ? typeIcons[p.typeId] : null; if (!ic || !PICTURE.test(ic.png)) return undefined;
    const type = typeOf(p.typeId); icons.set(type, { type, png: ic.png, w: tenth(ic.w || 12), h: tenth(ic.h || 12) });
    return type;
  };
  const marks = []; const places = [];
  const drawings = shownDrawings(project).map((d, drawing) => {
    const groups = new Map(); const sizes = new Map();   // mark → its points; page → its size as the points remember it
    const seen = (pos) => { const page = pos.page || 0; if (!sizes.get(page)?.w) sizes.set(page, { w: pos.pw, h: pos.ph }); return page; };
    sorted.filter((p) => onDrawing(p, d)).forEach((p) => { const key = markKey(p.pos); groups.set(key, [...(groups.get(key) || []), p]); });
    groups.forEach((group) => {
      const { pos } = group[0]; const c = markColor(group, ctx, infoOf);
      marks.push(compact({
        drawing, page: seen(pos), x: tenth(pos.x), y: tenth(pos.y), w: tenth(pos.w), h: tenth(pos.h), kind: legendKind(c), color: c.color, full: c.full || undefined,
        label: needsTag(group) || undefined, icon: group.map(iconOf).filter((i) => i !== undefined).pop(), points: group.map((p) => numberOf.get(p.id)),
      }));
    });
    placesOn(ctx, d).forEach((pl) => places.push({ drawing, page: seen(pl.pos), x: tenth(pl.pos.x), y: tenth(pl.pos.y), photos: pl.photos.map(photo) }));
    if (!sizes.size) sizes.set(0, {});
    return {
      id: d.id, name: plainText(managerName(d, project.managers.drawings[d.id])),
      pages: [...sizes.keys()].sort((a, b) => a - b).map((page) => {
        const own = d.pages?.[page]; const size = own?.w > 0 && own?.h > 0 ? own : sizes.get(page); const pack = packs.get(pageKey(d, page));
        if (pack) files.add(pack.name);
        return { page, w: tenth(size.w), h: tenth(size.h), pack: pack?.name || null, size: pack?.size || 0 };
      }),
    };
  });

  const extract = {
    v: LIVE_V, name: { ru: plainText(project.name), he: plainText(project.nameHe) || plainText(project.name) },
    types: types.list, works: works.list, kinds: kinds.list, roles: roles.list, icons: [...icons.values()], drawings, points, marks, places,
  };
  return { extract, names: [...files].filter(Boolean).sort() };
}

/** The first 16 letters of the SHA-256 of the extract; nothing in the extract depends on the clock, so the same data has the same one on another day */
export async function liveTag(extract) {
  const sum = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(extract)));
  return [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}
