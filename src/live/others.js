// The links the live page keeps beside the open one: which are listed, those not opened for 60 days and those the server calls dead are erased with their files (spec 14 § 6.2, § 7.2, D16).
// The store (keep.js) and the question (server.js) are given, so tests/live-page.test.js runs it whole. Called by main.js at every opening.
//
// Contents:
// - KEEP_MS — how long a link that nobody opens stays
// - keptLinks(keep, { except, now }) → the links to choose from, the last opened first
// - askOthers(keep, ask, { except, stopped }) → how many were erased

export const KEEP_MS = 60 * 24 * 60 * 60000;

/** except — the key being opened now: it stays however long ago it was opened last */
export async function keptLinks(keep, { except = '', now = Date.now() } = {}) {
  const left = [];
  for (const row of await keep.links()) {
    if (row.key !== except && now - (row.opened || 0) > KEEP_MS) await keep.dropLink(row.key);
    else left.push(row);
  }
  return left.sort((a, b) => b.opened - a.opened);
}

/** Only «no such page» of our own server erases: a link that cannot be asked about now stays. The fingerprint goes along, so an unchanged page is not sent again */
export async function askOthers(keep, ask, { except = '', stopped = () => false } = {}) {
  let erased = 0;
  for (const row of await keep.links()) {
    if (row.key === except) continue;
    if (stopped()) break;
    if ((await ask(row.key, { have: row.tag || '' })).kind === 'dead') { await keep.dropLink(row.key); erased += 1; }
  }
  return erased;
}
