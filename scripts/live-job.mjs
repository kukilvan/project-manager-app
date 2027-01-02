// The job `live` of the NAS: makes what the live pages show, the extract and the drawing packs, for every project whose link is on, and only when something changed (spec 14 § 5, ADR 0026, 0035).
// The extract is src/domain/liveextract.js.
// Run every five minutes by scripts/nas-jobs.mjs over the PocketBase source; reads the project as the night sheets do and writes `live_pages` and `live_files`. It never touches or reads the key of a link.
// The extract goes out first, so the points are seen at once, and again after every pack; a pack is made from the PDF on Google Drive by src/tohnit/livepack.js, one at a time.
// A failure of one project, or of one drawing, does not stop the others. Checked by tests/live-job.test.js (fakes) and tests/pb-live.test.js (a real PocketBase).
//
// Contents:
// - LIVE_NEED, LIVE_SHARED — what the extract reads
// - readDict() — the app's dictionaries, for names without Hebrew or English of their own
// - runLive(source, { now, log, openDrive, loadMupdf }) → { made, errors }
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { buildContext } from '../src/domain/index.js';
import { liveExtract, liveTag, pageKey, shownDrawings, LIVE_V } from '../src/domain/liveextract.js';
import { makePack, packName } from '../src/tohnit/livepack.js';
import { NEED, isDeleted } from './server-tables-lib.mjs';

// The collections of the night sheets without the lists no extract shows, and the photos. `cabinetSettings` stays: on an old point it says how many cables are to be pulled
const UNUSED = ['culprits', 'delayReasons', 'units'];
export const LIVE_NEED = [...NEED.filter((c) => !UNUSED.includes(c)), 'photos'];
export const LIVE_SHARED = ['problems', 'roles'];
// Changes are looked for from a little before the last look: a write may have been on its way
const OVERLAP = 10 * 60e3;
// Whatever the questions about changes say, a page is made anew once a day
const FULL_AGE = 24 * 3600e3;

export const readDict = () => Object.fromEntries(['en', 'he'].map((l) => [l, JSON.parse(fs.readFileSync(new URL(`../src/i18n/${l}.json`, import.meta.url), 'utf8'))]));

// A drawing that could not be opened is tried again after an hour, or at once when its entry changed
const RETRY_AGE = 3600e3;
// A pack no extract names any more is kept for a day: a tick put back, or a version taken back, needs no new one
const UNUSED_AGE = 24 * 3600e3;

// What a new try of a drawing may depend on: «🔄 Обновить всё сейчас» opens the file to the server and writes that into the entry
const entryOf = (project, d) => createHash('sha256').update(JSON.stringify([d, project.managers?.drawings?.[d.id] || null])).digest('hex').slice(0, 16);
const waits = (d, at) => !!d.error && Math.abs(at - d.triedAt) < RETRY_AGE;

/**
 * now() — the time in ms; openDrive() → { download(fileId) → bytes } and loadMupdf() are called only when a pack is to be made.
 * made — how many pages got new content; errors — one line per project or drawing that failed.
 */
export async function runLive(source, { now = Date.now, log = console.log, dictOf = readDict, openDrive, loadMupdf = () => import('mupdf'), pack = makePack } = {}) {
  const errors = []; let made = 0; let common = null; let drive = null;
  const fail = (line) => { errors.push(line); log(`::error::${line}`); };
  // the lists of the pool and the dictionaries are read once, and only when a page is made
  const shared = async () => {
    if (!common) { common = { lists: {}, dict: dictOf() }; for (const kind of LIVE_SHARED) common.lists[kind] = await source.readPool(kind); }
    return common;
  };
  const due = async (id, page, at) => {
    if (!page || page.v !== LIVE_V || !(Math.abs(at - page.fullAt) < FULL_AGE)) return true;
    if ((page.report?.drawings || []).some((d) => !d.ready && !waits(d, at))) return true;   // a pack is missing
    const since = Math.min(page.checkedAt, at) - OVERLAP;   // the clock may have been set back meanwhile
    return await source.projectChanged(id, since) || source.changedSince(id, LIVE_NEED, LIVE_SHARED, since);
  };

  async function makePage(id, head, before, at) {
    const { lists, dict } = await shared(); const { project, data } = await source.readProject(id, LIVE_NEED);
    const ctx = buildContext({ ...data, projects: [project], shared: lists }); const build = (packs) => liveExtract(ctx, project, { packs, dict });
    const entries = new Map(shownDrawings(project).map((d) => [d.id, d])); const old = before?.report || {};
    // the sheets come from the extract: a page is shown when something stands on it
    const sheets = build(new Map()).extract.drawings.flatMap((d) => d.pages.map((p) => ({ d: entries.get(d.id), name: d.name, page: p.page, file: packName(entries.get(d.id), p.page) })));
    const rows = await source.livePacks(id); const there = new Map(rows.map((r) => [r.name, r]));
    const packs = new Map(); sheets.forEach((s) => { const r = there.get(s.file); if (r) packs.set(pageKey(s.d, s.page), r); });
    const failed = new Map();   // drawing → what went wrong: { error, triedAt, entry }
    entries.forEach((d) => { const was = (old.drawings || []).find((x) => x.id === d.id); if (was?.error && was.entry === entryOf(project, d)) failed.set(d.id, { error: was.error, triedAt: was.triedAt, entry: was.entry }); });
    const wanted = new Set(sheets.map((s) => s.file)); const unused = {};
    for (const r of rows.filter((x) => !wanted.has(x.name))) {
      const since = Math.min(old.unused?.[r.name] ?? at, at);
      if (at - since >= UNUSED_AGE) await source.removeLivePack(r.ref); else unused[r.name] = since;
    }

    let page = before; let tag = page?.v === LIVE_V ? page.tag : ''; let size = 0; let points = 0; let fresh = false;
    const put = async () => {
      const { extract, names } = build(packs); const next = await liveTag(extract);
      // what the card «Живая страница» says about each drawing
      const report = { drawings: extract.drawings.map((d) => { const ready = d.pages.every((p) => p.pack); return { id: d.id, name: d.name, ready, error: '', ...(ready ? {} : failed.get(d.id)) }; }), unused };
      const changed = next !== tag;
      await source.saveLivePage(id, page, { ...(changed ? { extract, names, tag: next, v: LIVE_V, madeAt: at } : {}), checkedAt: at, fullAt: at, report });
      if (!page) page = await source.livePage(id);
      tag = next; points = extract.points.length; fresh ||= changed; if (changed) size = Buffer.byteLength(JSON.stringify(extract));
      return changed;
    };
    if (await put()) log(`Живая страница «${head.name || id}»: точек ${points}, чертежей ${entries.size}, ${Math.round(size / 1024)} КБ`);

    let pdf = null;   // the file of the last drawing: its pages come one after another
    for (const s of sheets) {
      const was = failed.get(s.d.id); if (packs.has(pageKey(s.d, s.page)) || (was && waits(was, at))) continue;
      const t0 = Date.now();
      try {
        drive ||= await openDrive(); if (pdf?.id !== s.d.id) pdf = { id: s.d.id, bytes: await drive.download(s.d.fileId) };
        const bytes = await pack(await loadMupdf(), pdf.bytes, { page: s.page, hidden: s.d.hidden || [] });
        await source.addLivePack(id, s.file, bytes);
        packs.set(pageKey(s.d, s.page), { name: s.file, size: bytes.length }); if (was && was.triedAt !== at) failed.delete(s.d.id);
        log(`Живая страница «${head.name || id}»: чертёж «${s.name}»${s.page ? `, лист ${s.page + 1}` : ''} готов, ${(bytes.length / 1e6).toFixed(1)} МБ, ${Math.round((Date.now() - t0) / 1000)} с`);
      } catch (e) {
        failed.set(s.d.id, { error: String(e.message || e).slice(0, 200), triedAt: at, entry: entryOf(project, s.d) });
        fail(`живая страница «${head.name || id}», чертёж «${s.name}»: ${e.message}`);
      }
      await put();
    }
    if (fresh) made += 1;
  }

  for (const id of await source.livePageProjects()) {
    let name = '';
    try {
      // the time before anything is read: what is written meanwhile belongs to the next look
      const at = now(); const page = await source.livePage(id);
      if (!(await due(id, page, at))) { await source.saveLivePage(id, page, { checkedAt: at }); continue; }
      const head = await source.head(id); name = head?.name || '';
      if (!head || isDeleted(head)) continue;   // its link answers as a dead one already
      await makePage(id, head, page, at);
    } catch (e) { fail(`живая страница «${name || id}»: ${e.message}`); }
  }
  return { made, errors };
}
