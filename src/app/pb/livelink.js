// The link of the live page on the NAS copy: asks the members' routes for its state, switches it on and off and changes its key (spec 14 § 4.2, ADR 0036).
// The link is not among the project's data, so it is there only with a network. Created by src/app/pbstart.js, reached by the card (src/app/views/livecard.js) as `repo.live`; the server side is pb/pb_hooks/pm/live.js.
// The key goes into no log line: a failure is noted with its status only.
import { warn } from '../../log.js';

/** call(method, path, body) — a request as the signed-in user; it throws an error with `status` (0 — no network). Both answers: { kind: 'ok', answer } | { kind: 'offline' } | { kind: 'older' } — the server has no such route, or does not know the project yet */
export function createLiveLink({ call }) {
  const ask = async (method, pid, body) => {
    try { return { kind: 'ok', answer: await call(method, `/api/pm/live-link/${encodeURIComponent(pid)}`, body) }; } catch (e) {
      if (e?.status) warn(`Живая страница: сервер ответил ${e.status}`);
      return { kind: e?.status === 404 ? 'older' : 'offline' };
    }
  };
  return {
    get: (pid) => ask('GET', pid),
    /** what: 'on' | 'off' | 'new' */
    change: (pid, what) => ask('POST', pid, { do: what }),
  };
}
