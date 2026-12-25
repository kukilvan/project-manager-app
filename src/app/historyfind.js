// The search of «Откат записей»: turns the text of the field into questions to the storage (repo.findHistory) and its answers into the events to show.
// The rules are pure in src/domain/historysearch.js; the screen is src/app/views/history.js. Three questions: the changed names and the events for words once per screen
// (kept in `kept`), the events of the found points at every search. When one of them gets no answer, the whole answer comes from the phone (spec 11 § 7.3, § 7.4).
import { HISTORY_MAX, MAX_POINTS, historyIndex, readHistoryText, searchEvents } from '../domain/historysearch.js';
import { mergeHistory } from '../domain/pbread.js';

/** What one opening of the screen keeps between searches: the answers that do not depend on the text, and on Firestore the loaded events */
export const newKept = () => ({ names: null, words: null, recent: null, stale: false });
/** After an undo: the kept answers are asked for again; of the loaded events only the newer ones are read */
export function dropKept(kept) { kept.names = null; kept.words = null; kept.stale = !!kept.recent; }

/**
 * The events of a text → { rows, missed, from, cut, points } — from and cut as in repo.findHistory, points — how many were found; { many } — more than MAX_POINTS points, nothing was asked for them;
 * { empty } — nothing to look for; null — alive() says that a newer search has replaced this one.
 * points — every point record of the project, deleted ones too; textOf(event) — the text of its row.
 */
export async function findInHistory({ repo, pid, text, points, textOf, kept, alive = () => true }) {
  if (kept.stale) {
    const recent = kept.recent; kept.stale = false;
    kept.recent = mergeHistory(await repo.loadHistory(pid, Number(recent[0]?.at) || 0, HISTORY_MAX), recent, HISTORY_MAX);
  }

  // phone — nothing more is asked from the server; null — the server gave no answer to one of the questions
  async function attempt(phone) {
    const ask = async (query) => {
      const r = await repo.findHistory(pid, { ...query, phone, recent: kept.recent });
      if (r.recent) kept.recent = r.recent;
      return r;
    };
    // the answer is shared by the searches of the screen, so it does not end with the search that asked for it
    const once = async (key) => {
      // names and events the server has already given stay good when it stops answering
      if (phone) { const had = await kept[key]?.catch(() => null); return had || ask({ [key]: true }); }
      const asked = kept[key] ||= ask({ [key]: true });
      let r = null;
      try { r = await asked; } finally { if (r?.from !== 'server' && kept[key] === asked) kept[key] = null; }
      return r;
    };
    const lost = (r) => !phone && r.from === 'phone';

    const names = await once('names'); if (!alive() || lost(names)) return null;
    const read = readHistoryText(historyIndex(points, names.rows), text); if (!read) return { empty: true };
    if (read.ids.size > MAX_POINTS) return { many: read.ids.size };
    const answers = [names];
    if (read.ids.size) { const r = await ask({ points: [...read.ids], alive }); if (!alive() || lost(r)) return null; answers.push(r); }
    if (read.parts.some((p) => !p.ids)) { const r = await once('words'); if (!alive() || lost(r)) return null; answers.push(r); }
    const events = answers.slice(1).reduce((all, r) => mergeHistory(all, r.rows), []);
    const { rows, missed } = searchEvents(events, read.parts, textOf);
    const cut = answers.some((r) => r.cut) || rows.length > HISTORY_MAX;
    return { rows: rows.slice(0, HISTORY_MAX), missed, from: phone ? 'phone' : names.from, cut, points: read.ids.size };
  }

  const first = await attempt(false); if (!alive()) return null;
  if (first) return first;
  const second = await attempt(true); return alive() ? second : null;
}
