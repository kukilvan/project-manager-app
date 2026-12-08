Status: in review

# Stage 5. After the move — description

## Goal

The NAS project moved the app to the owner's NAS on 2026-12-04 (ADR 0019; report `nas-report-5.md`, our answer `nas-message-7.md`, its answer `nas-report-6.md`). The NAS copy is the main one; Firebase is frozen at the export `2026-12-04_0839`.

The plan before this description was to finish the way back into Firebase (write only the difference, resume a cut run, a rehearsal). The owner changed it on 2026-12-08: **instead of preparing a move back, think through what can go wrong on the NAS — with the app and with the data's safety — and make sure each problem is either prevented or has a known fix.** If that is done well, the move back is not needed.

So this stage:

1. makes the NAS the place where the owner checks every change (the rules still say «the GitHub site»);
2. goes through the failure list below and closes the gaps that are this repo's to close;
3. fixes the small faults the move showed (KI-22, KI-23, the stale-copy warning);
4. finishes what the move left open: the owner's phone check after the switch-over, KI-15.

## The failure list (discussed with the owner 2026-12-08)

What already covers each problem, and the gap if any. «NAS project» marks what only the NAS project can answer or change (ADR 0019); those go into one message (below).

| # | Problem | Already covered | Gap → this stage |
|---|---|---|---|
| 1 | one disk fails | `pb_data` and the backups on a Btrfs mirror (R-PB-3) | — |
| 2 | the SSD with the agent fails (secrets, `state`, the clone; no mirror) | the data is not there; jobs catch up (R-JOB-2) | NAS project: how the agent is rebuilt, where its secrets can be re-made; the memo says it |
| 3 | power cut during a write | UPS with NUT, clean shutdown and power-on tested 2026-11-18 (R-POW-1, R-POW-2, A12); the owner confirms the UPS | — |
| 4 | the NAS is lost (fire, theft, dead board) | two off-site copies every night (`polevoy-backups`, the Drive zip, R-BAK-2); `pb-restore.mjs` proven on the real data; the NAS project's quarterly drill restores a JSON export | the memo: how to bring the data up on a new machine. **Not rehearsed** (owner's choice: prevention only) |
| 5 | home internet or Cloudflare down | phones work offline and send later (ADR 0021); down-alert on `/api/health` (R-NET-6) | — |
| 6 | the domain expires; the Cloudflare account is lost | — | owner: auto-renewal on, the renewal date known; 2-step sign-in on Cloudflare (item 12) |
| 7 | a faulty release of the app | self-check; the NAS can serve and hold the previous site build | the new check rule (item A below) |
| 8 | a migration spoils data | migrations tested on a copy of the real data first (`docs/workflow.md`); a before-update copy (3 kept) | — |
| 9 | UGOS, Docker or an image updates itself and breaks something | `cloudflared --no-autoupdate`, pinned versions; the NAS project's monthly update sessions | NAS project: are UGOS and app-centre auto-updates off? |
| 10 | the disk fills (backup zips, before-update copies, logs, history) | 20 GB budget, ten times the estimate (R-DATA-1) | NAS project: an alert on free space? |
| 11 | an attack from the internet | the dashboard blocked outside (R-NET-4), Google sign-in only, members only, writes through one checked route (ADR 0020), rate limits | NAS project: why TCP 443 is forwarded on the router (§ 11 «not used by the app») and whether it can be closed |
| 12 | someone takes over one of the owner's accounts (Google, GitHub, Cloudflare, UGREEN) | — | owner, step by step: 2-step sign-in on all four; UGREEN remote access off if Tailscale is enough |
| 13 | ransomware or a mass deletion | NAS snapshots every 6 h for 30 days; git history of `polevoy-backups`; Drive versions ≈ 30 days; history and rollback in the app | `polevoy-backups` keeps only 15 days of folders (KI-22) |
| 14 | copies are made but broken | the quarterly drill (next ≈ 2027-03-04) | **a weekly automatic check**: restore the newest export into a throwaway PocketBase and compare every document; red = alert |
| 15 | an alert does not reach the owner | Telegram alerts of the NAS project | the app's red line «Автокопия не делалась» after 2 days instead of 4 (nightly copies now) |
| 16 | nobody but the owner and the NAS session knows how it all works | `ВОССТАНОВЛЕНИЕ.md` (still the Firebase world) | **the memo «что делать, если…»**: `ВОССТАНОВЛЕНИЕ.md` rewritten for the NAS |

## What the owner will see at the end

- **A. Checks on the NAS.** After a ticket or a quick fix the closing message sends the owner to their NAS address, not to the GitHub site, once the NAS has installed the build (about a minute after the push). `CLAUDE.md`, `docs/workflow.md` and a new ADR replacing the check part of ADR 0011 say so.
- **B. The memo.** `ВОССТАНОВЛЕНИЕ.md` in Russian, for the NAS world: what is where now (the NAS, the two off-site copies, the GitHub site for others, frozen Firebase); then «что делать, если…» for every problem of the list: how you notice it, what to do, whom to ask (the NAS project or this project). The old icon: delete it (Firebase is no longer the way back).
- **C. Accounts.** A Russian step-by-step section (in the memo or its own file, spec decides): 2-step sign-in on Google, GitHub, Cloudflare and the UGREEN account; the domain's auto-renewal and date; UGREEN remote access. The owner does it and ticks it off.
- **D. A weekly check of the copies.** Once a week the newest folder of `polevoy-backups` is restored into a throwaway PocketBase and every document compared; a failure sends the owner an alert (GitHub's e-mail of a failed run, or the NAS project's Telegram — spec decides). No data in any public log.
- **E. Small fixes**, with a release that needs nothing from the NAS project:
  - `polevoy-backups` keeps 30 folders, ≈ 30 days (KI-22);
  - the Drive copy is named «Автокопия данных.zip»; the night job renames the old file itself, so the owner does nothing on a given day (KI-23); `ВОССТАНОВЛЕНИЕ.md` says «каждую ночь»;
  - on the NAS copy the line «⚠️ Автокопия не делалась …» turns red after 2 days without a copy, not 4 (no new screen: the same line in «Проект»).
- **F. The phone check after the switch-over** (part 2 of the list in `.scratch/04-pocketbase-storage/review.md`) with the owner: a test project and offline points, two devices at once, a management sheet and the next morning's run, both off-site copies. The helper step waits until a helper joins.
- **G. A message to the NAS project** (`nas-message-8.md`), carried by the owner: the questions of rows 2, 9, 10, 11; the weekly check if it touches the NAS; the Drive rename day (none needed if the job renames); the way back into Firebase dropped (below), so the base folder `2026-12-04_0839` is no longer needed by us.

## In scope · out of scope

In scope: items A–G; KI-15, KI-16, KI-22, KI-23; `docs/project-spec.md` stage 5 rewritten to this plan; `docs/nas-requirements.md` gets a version line only if the weekly check or the way back's change needs one.

Out of scope:

- The way back into Firebase: no difference-only restore, no resume, no rehearsal, no spare server on the PC (owner, 2026-12-08). What exists stays documented as an untested last resort (a full `server-restore.mjs` run, which now needs the Firebase project on the paid plan for that day).
- Deleting the Firebase project, its GitHub secrets or the disabled «Server backup» and «Server tables» workflows: they stay as they are; the owner may decide later.
- Anything on the NAS itself: the NAS project changes it after our message (ADR 0019).
- New app features.

## Pulled-in known issues and review wishes

- **KI-15** (NAS jobs before the switch-over write over the live files) — closes: the move is done, the jobs got the real secrets only from the switch-over on.
- **KI-16** (the way back against Firebase's free write limit) — closes as not needed: the way back into Firebase is no longer developed (owner, 2026-12-08); the last-resort note says the paid day is needed.
- **KI-22** (`KEEP_BACKUPS` 15 nightly folders = 15 days) — fixed by 30.
- **KI-23** («каждые 2 дня» in the Drive name and the guide) — fixed by the new name and the job's own rename.
- «Ревью 4» wishes: the move day by `ПЕРЕЕЗД.md` § 7.2 from step 1 again — done on 2026-12-04 (a fresh export `2026-12-04_0839`, the trial data cleared); part 2 of the phone check — item F; KI-15 — above; KI-16 — above; «a ticket that touches the NAS build or the hooks keeps the NAS self-check» — already in `docs/workflow.md`, now with the migration test on real data.
- Not this stage (no NAS-safety link): KI-3 … KI-14, KI-17 … KI-21 stay open as they are.

## Decisions taken with the owner (2026-12-08)

- **Prevention instead of a way back.** The owner: think through the possible problems on the NAS and how to prevent or fix each, rather than plan a move back. Offered and declined: a spare server on the owner's PC from the nightly copy at the same address (one rehearsal), and that plus the Firebase way back. Chosen: only prevention — copies, checks and the memo.
- **In the stage:** the memo «что делать, если…», the weekly automatic check of the copies, the account protection steps, the questions to the NAS project (all four offered, all four chosen).
- **UPS:** the owner confirms the NAS runs on a UPS (the NAS document records NUT and a power-cut test of 2026-11-18).
- **The Drive file renamed by the job** (proposed in chat, no objection): no owner step on a fixed day.
- Not answered: what to do with the old (Firebase) icon. With the way back dropped, the memo recommends deleting it.

## Open questions for the spec

1. **Where the weekly check runs.** Options: GitHub Actions in the private `polevoy-backups` (its logs are private; the public repo's are not; a failed run e-mails the owner; minutes of a private repo are counted), or a fifth job of the NAS agent (needs a PocketBase binary in the agent's image — the NAS project). Which PocketBase version, and how a failure is told apart from a GitHub hiccup.
2. **How a session knows the NAS installed the build** before it sends the owner to check: the release `nas-build`'s manifest plus something the NAS serves (`/api/pm/info`, the site's asset names). `<host>` is not in the public repo: where the session gets it (a git-ignored local file, or the owner).
3. **What the owner checks for a change that only Firebase or on-device users see** (the GitHub site, ADR 0012): self-check only, said in the message?
4. **The Drive rename:** the service account renames a file shared with it as editor (Drive API `files.update`) — check against the real API; what happens when both names exist; the disabled GitHub Drive step gets the same name.
5. **The stale-copy threshold** on the Firebase copy stays 4 days (its backups ran every 2 days); only the NAS copy gets 2.
6. **The new ADRs:** one replacing the check part of ADR 0011; one for «no way back into Firebase, prevention instead», replacing that part of ADR 0019 and R-MOVE-2 — and whether `docs/nas-requirements.md` needs a version line for it.
7. **The memo's form:** one `ВОССТАНОВЛЕНИЕ.md`, or the account steps in their own file; what of `ПЕРЕЕЗД.md` stays (a record of the move, § 7.3 replaced by a pointer).
8. **How many tickets:** about four (the check rule and docs; the small fixes; the weekly check; the memo, accounts and the NAS message), then the review with the phone check — ≈ 7 sessions in all.
