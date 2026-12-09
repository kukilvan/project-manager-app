# No way back into Firebase; prevention instead

Status: accepted

Decided with the owner on 2026-12-08 («Описание 5»), written down in ticket 5.4. It replaces the way-back part of ADR 0019 and R-MOVE-2 of `docs/nas-requirements.md`.

ADR 0019 planned Firebase as the way back after the move: `server-restore.mjs` loads a NAS export into Firebase. Since the move on 2026-12-04 Firebase has been frozen at the export `2026-12-04_0839` (its jobs are disabled). The owner dropped the plan to finish that way back. Instead of preparing a move back, the stage 5 work goes through everything that can go wrong on the NAS and makes each problem either prevented or fixable with a known step (the failure list of `.scratch/05-nas-move/description.md`).

What replaces the way back:
- the copies: PocketBase every night and before every update at home, `polevoy-backups` (30 folders) and the Drive file «Автокопия данных.zip» outside home, the NAS project's weekly copy to the owner's PC;
- the checks: the weekly restore-and-compare in `polevoy-backups` (ticket 5.3), the app's red line after 2 days without a copy, the NAS project's Telegram alerts, the quarterly restore drill of the NAS project;
- the memo `ВОССТАНОВЛЕНИЕ.md`: for each problem how to notice it, what to do, whom to ask; the account steps (two-step sign-in, the domain's renewal).

Considered:
- the way back that writes only the difference since the switch-over, with resume and a rehearsal (the plan of `nas-message-7.md`) — more code and a rehearsal against a Firebase stand-in, for a move nobody plans;
- a spare server on the owner's PC from the nightly copy — one more machine to look after;
- both of them.

## Consequences

- KI-16 (the way back against Firebase's free write limit) is closed as not needed. KI-15 is closed because the move is done.
- `server-restore.mjs` stays as an untested last resort into Firebase. A full run needs the Firebase project on the paid plan for that day (about 17,800 writes, the free plan allows 20,000 a day, no resume). The memo says so.
- The Firebase project, its GitHub secrets and the disabled «Server backup» and «Server tables» workflows stay as they are; the owner may decide on them later. «Export starter pool» reads the NAS export.
- The base folder `2026-12-04_0839` is no longer needed here: the NAS project may keep or delete its copy. The old (Firebase) icon on the phones is deleted.
- A NAS failure is recovered from the NAS's own copies and the off-site ones. The case of a lost NAS (fire, theft) is not planned beyond the off-site copies; a gap found there is KI-24 (users get new ids after a restore onto a new server, so writes waiting on the phones stay unsent).
