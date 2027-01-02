// What the card «Живая страница» says (spec 14 § 1): the address of the live page for a key, and the state of the page from the server's answer and the clock. Pure.
// The answer is that of GET /api/pm/live-link (pb/pb_hooks/pm/live.js), asked by src/app/pb/livelink.js; the card itself is src/app/views/livecard.js.

export const LIVE_LATE_MS = 30 * 60000;   // the job of the server looks every five minutes

/** own — the address of «🔗 Открыть»: the page then knows a device of the owner and does not report its openings (D14) */
export const liveAddress = (origin, key, { own = false } = {}) => `${origin}/live/#${key}${own ? '.me' : ''}`;

/**
 * answer — { on, key, onAt, opened, checkedAt, drawings } → { state, since, drawings, opened }:
 * 'off'; 'waiting' — switched on, the job has not looked yet; 'late' — it has not looked for half an hour, `since` — the last time it did, or when the page was switched on; 'data' — `since` is the time of the data.
 */
export function liveState(answer, now) {
  if (!answer?.on) return { state: 'off' };
  const { onAt = 0, opened = 0, checkedAt = 0, drawings = [] } = answer;
  // after a pause the job first has to look again: the time of the old data is no failure yet
  const state = now - checkedAt <= LIVE_LATE_MS ? 'data' : now - onAt <= LIVE_LATE_MS ? 'waiting' : 'late';
  return { state, since: checkedAt || onAt, drawings: drawings.length, opened };
}
