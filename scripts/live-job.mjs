// The job `live` of the NAS: makes what the live pages show, the extract of src/domain/liveextract.js, for every project whose link is on, and only when something changed (spec 14 § 5, ADR 0026).
// Run every five minutes by scripts/nas-jobs.mjs over the PocketBase source; reads the project as the night sheets do and writes `live_pages`. It never touches or reads the key of a link.
// A failure of one project does not stop the others. Checked by tests/live-job.test.js (fakes) and tests/pb-live.test.js (a real PocketBase).
//
// Contents:
// - LIVE_NEED, LIVE_SHARED — what the extract reads
// - readDict() — the app's dictionaries, for names without Hebrew or English of their own
// - runLive(source, { now, log }) → { made, errors }
import fs from 'node:fs';
import { buildContext } from '../src/domain/index.js';
import { liveExtract, liveTag, LIVE_V } from '../src/domain/liveextract.js';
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

/** now() — the time in ms. made — how many pages got new content; errors — one line per project that failed */
export async function runLive(source, { now = Date.now, log = console.log, dictOf = readDict } = {}) {
  const errors = []; let made = 0; let common = null;
  // the lists of the pool and the dictionaries are read once, and only when a page is made
  const shared = async () => {
    if (!common) { common = { lists: {}, dict: dictOf() }; for (const kind of LIVE_SHARED) common.lists[kind] = await source.readPool(kind); }
    return common;
  };
  const due = async (id, page, at) => {
    if (!page || page.v !== LIVE_V || !(Math.abs(at - page.fullAt) < FULL_AGE)) return true;
    const since = Math.min(page.checkedAt, at) - OVERLAP;   // the clock may have been set back meanwhile
    return await source.projectChanged(id, since) || source.changedSince(id, LIVE_NEED, LIVE_SHARED, since);
  };

  for (const id of await source.livePageProjects()) {
    let name = '';
    try {
      // the time before anything is read: what is written meanwhile belongs to the next look
      const at = now(); const page = await source.livePage(id);
      if (!(await due(id, page, at))) { await source.saveLivePage(id, page, { checkedAt: at }); continue; }
      const head = await source.head(id); name = head?.name || '';
      if (!head || isDeleted(head)) continue;   // its link answers as a dead one already
      const { lists, dict } = await shared(); const { project, data } = await source.readProject(id, LIVE_NEED);
      const { extract, names } = liveExtract(buildContext({ ...data, projects: [project], shared: lists }), project, { dict });
      const tag = await liveTag(extract);
      if (page && page.tag === tag && page.v === LIVE_V) { await source.saveLivePage(id, page, { checkedAt: at, fullAt: at }); continue; }
      // what the card «Живая страница» says about each drawing
      const report = { drawings: extract.drawings.map((d) => ({ id: d.id, name: d.name, ready: d.pages.every((p) => p.pack), error: '' })) };
      await source.saveLivePage(id, page, { extract, names, tag, v: LIVE_V, checkedAt: at, madeAt: at, fullAt: at, report });
      made += 1;
      log(`Живая страница «${name}»: точек ${extract.points.length}, чертежей ${extract.drawings.length}, ${Math.round(Buffer.byteLength(JSON.stringify(extract)) / 1024)} КБ`);
    } catch (e) {
      const line = `живая страница «${name || id}»: ${e.message}`;
      errors.push(line); log(`::error::${line}`);
    }
  }
  return { made, errors };
}
