Status: in review

# Stage 5. After the move — review

## What was reviewed

- Commits `445f355..57003d3` (from «Accepted by owner: Tickets 5» to «Next step: Review 5 …»), 14 commits: tickets 01–04 of `.scratch/05-nas-move/issues/`, the quick fix inside the range (the Drive upload repeats a request on 5xx, 429 or a network error, `60afa1f`), the NAS message 8 and report 7. 47 files, about 1,900 lines added.
- Code: `build.json` (`vite.config.js`, `tools/same-code.mjs`), the NAS live check (`tools/nas-live.mjs`), the Drive copy and its rename (`scripts/drive-backup-lib.mjs`, its callers in `scripts/nas-jobs.mjs` and `scripts/server-drive-backup.mjs`), `KEEP_BACKUPS` (`scripts/server-backup-lib.mjs`), the stale-copy line (`backupAge` in `src/domain/sync.js`, `autoBackupLine` in `src/app/views/project.js`), the copy check (`src/domain/backupcheck.js`, `scripts/backup-check.mjs`, `.github/workflows/backup-check.yml`, `tools/check-copies.yml`), the tests. Docs: ADR 0022 and 0023 with the status lines of 0011 and 0019, `CLAUDE.md`, `docs/workflow.md`, `CONTEXT.md`, `KNOWN_ISSUES.md`, `docs/nas-requirements.md` (version 2026-12-09), `ВОССТАНОВЛЕНИЕ.md`, `ПЕРЕЕЗД.md`.
- Against `spec.md` (§ 1–11 item by item, the edge cases of § 10, the texts of § 2.3 and § 4.2), the tickets, `docs/coding-standards.md` (rules 1–15), `CONTEXT.md` and the NAS project's report 7. Two passes: standards (the code-review skill at effort xhigh on the whole range: F1–F3), then spec (F4, F5).

## Tests

- Start: 636/636 pass (Windows, Node 24, the server tests against PocketBase 0.42.3 included). `npm run build` and `npm run build:nas` pass; `node tools/code-map.mjs --check` (171 modules), `node tools/ru-comments.mjs`, `node scripts/pb-hooks-build.mjs --check` clean; no file of `dist/` contains `PB_CONNECT`; no address, e-mail or key in the range (the fixtures use `example.test` and `pm.home.example`).
- End: 636/636 (no test added; four extended: the Drive test for F1, the judge and loop tests for F2, the scrub test for F3); both builds and the same checks pass.

## Verified by running

- **Build info:** both builds write `build.json` with the five fields, `backend` `firebase` and `pocketbase`; neither `sw.js` names it.
- **NAS live check** against the real NAS (`node tools/nas-live.mjs --wait 0`, 2026-12-11): «NAS serves the build: version 1.2.0, build 2026-12-09 07:34, commit 57003d3, schema 2.», exit 0, the address nowhere in the output.
- **The copy check on the real copies:** `polevoy-backups` cloned into the scratchpad (work data, not in this repo); the NAS made the nightly folders `2026-12-10_0130` and `2026-12-11_0130`, the first nights with the stage's jobs. `node scripts/backup-check.mjs` on it: «✅ Копии в порядке», six green lines (newest 2026-12-11 01:30 UTC, made by the NAS, 6 files of 2 projects, 18 277 documents restored and equal, compared with 2026-12-05 01:30, largest file 12 MB, repository 32 MB), exit 0. With `PM_CHECK_SIMULATE=broken`: the trial line, «❌ С копиями проблема», check 4 red with one difference (a collection and a key, no value), exit 1. `.github/workflows/check-copies.yml` of `polevoy-backups` is byte for byte `tools/check-copies.yml`; the two manual runs of ticket 5.3 (green, then `broken` red) are its only runs so far.
- **The stale-copy line**, Pages build in `?mem=1` at 420 px: a project backed up 3.9 days ago shows «🛡 …» (plain), 4.5 days ago the red «⚠️ … 4 …». The NAS build's 2-day limit was checked by ticket 5.2 on the local PocketBase and is covered by `backupAge`'s tests.
- **Not verifiable here:** the Drive rename on the real Drive (the key lives only on the NAS), the phones, two devices at once, the night sheets. These are the phone check below.

## Findings

- **F1** — When Google's network fails on the Drive file's second request (the description and the rename, after the zip was uploaded), the night `backup` run failed although the copy was on the Drive; spec § 4.2 says a refused rename or description is only a warning. Ticket 5.2 had kept «network errors fail the run, as before» without a reason in the spec. `scripts/drive-backup-lib.mjs`. **Fix now:** a network failure of that request is the same warning as a refused answer («… (нет связи) …»), the returned name is the file's real name; a failed upload still fails the run. Test: `tests/nas-jobs.test.js`, «Drive copy: … refused or cut off by the network is a warning». Rare (the request is repeated three times first); it would have been a false alarm of the NAS project's job watch.
- **F2** — `nas-live` could end with «NAS did not install <commit>» while the NAS already served that build: a pair where `build.json` carried the new commit but `/api/pm/info` failed (5xx while PocketBase restarts) was judged «does not answer» and dropped, so the line fell back to an earlier answer with the old build. `tools/nas-live.mjs`. **Fix now:** that pair is «serves the new site but /api/pm/info does not answer as the app's server (<error>)», kept as the last answer. Test: `tests/nas-live.test.js`.
- **F3** — The scrubber of `nas-live` hid only the last two labels as the parent domain, so under a two-label suffix (`pm.example.co.il`) a certificate error naming a sibling would print the domain's own label. The current address is not affected (three labels, a plain suffix; checked without printing it). `scrub` in `tools/nas-live.mjs`. **Fix now:** every parent domain of two or more labels is hidden, longest first. Test: `tests/nas-live.test.js`.
- **F4** — The memo did not yet hold the NAS project's answers (report 7) and said two wrong things: § 3.9 said the app keeps working when the SSD fails and that the secrets must be made again, but PocketBase runs from that SSD (the app is down, about half a day) and the secrets come back from the daily SSD copy while the disk mirror lives; § 3.11 told the owner never to update the NAS, but automatic updates are off and the owner installs UGOS updates by hand together with the NAS project. Also § 3.1 (a dead NAS is reported by Healthchecks.io after about 15 minutes), § 3.12 (Telegram at 85 % / 95 % / back under 80 %), § 5.4 (UGREENlink stays off, Tailscale is the NAS project's access), § 1 (the next restore drill ≈ 2027-02-22, not 2027-03-04). `ВОССТАНОВЛЕНИЕ.md`. **Fix now**; the changes are listed for the NAS project in `nas-message-9.md` § 3 so they can correct us.
- **F5** — KI-25 (a new name in the shared pool without English stops the deploy) waited for «a quick fix or stage 5 review». **Defer KI-25, kept as it is:** the failing test is what keeps the pool's names English for the owner's colleagues; every session that pushes waits for the deploy and `nas-live`, so it meets a red deploy before its own report, and the translations take minutes (ticket 5.1). The reason is in the entry; revisit if it ever blocks an urgent fix.

No fix-round finding.

Checked and left as they are:
- `build.json` is not precached and comes from the server; `tools/same-code.mjs` fixes stamp and commit for both builds and restores the environment after them.
- `nas-live`: the host from `--host`, `PM_NAS_HOST` or `.nas-host` of the main checkout (a worktree finds it); `http://` refused without repeating the address; a later push that contains the expected commit is green; the schema rule; «does not answer» only when nothing ever answered.
- The Drive name: both names searched, the new one preferred, the old one left alone with a note (nothing on the owner's Drive is deleted), a refused rename keeps the copy in the old file; the NAS job's log strips GitHub's annotation marks; `server-drive-backup.mjs` (the disabled GitHub step) logs the notes too.
- `KEEP_BACKUPS` 30 also for `backups-local`; every reader of `polevoy-backups` lists only date folders, so its `.github/` folder changes nothing.
- The copy check: the six checks and their texts as spec § 2.2–2.3; check 4 skipped when check 3 is red; exit 2 only when it could not run, a red check wins; no document value in the summary (e-mails inside keys become «<почта>»); the restore tool's own lines only in the private log; the steps workflow has only `workflow_call` and no secret, the caller reads only and runs on Sundays from `main`.
- `backupAge`: no copy → «ещё не запускалась»; a time in the future is not stale; Firebase 4 days, NAS 2; no new UI string.
- The memo has no address, e-mail, key, domain or account status; § 3.4 is the failed copy check the summary points to.
- Commit messages, comments and docs are English; `CLAUDE.md` 39 lines and 3,711 bytes, `PROJECT_CONTEXT.md` 17,101 bytes, within budget.

## The phone check (spec § 6)

On the iPhone in «Проекты дом», real data; the NAS project's report 7 says the stage's jobs were installed on 2026-12-09 08:27 UTC, so the nights of 2026-12-10 and 2026-12-11 already ran them.

Done by the owner on 2026-12-11, all as expected (steps 1–6 of the session's list):
1. The build line showed `2026-12-09 07:34`, the build `nas-live` saw.
2. § 6.1: the project «Тест NAS» with two points, still there after closing and opening the icon.
3. § 6.1: three points in airplane mode («⬆ 3»), sent within a minute after it; «🔌 Подключение к базе» → «Ждут отправки» 0.
4. § 6.2: the phone and the PC browser at the NAS address with the same Google account: a point added on either shows on the other within seconds.
5. § 6.3: ☰ → «Данные» → «🔄 Обновить таблицу для руководства»: the sheet fills.
6. § 6.4: Google Drive → «Менеджер проектов»: only «Автокопия данных.zip», dated 2026-12-11, no file of the old name left — the job's rename (ticket 5.2) worked on the real Drive; «Проект» shows «🛡 Автокопия на сервере: 11.12.2026 …»; the folder `2026-12-11_0130` is in `polevoy-backups` (seen by the session).

The night steps (the phone in airplane mode overnight gets the PC's point; the sheet's «Обновлено» shows the night and the evening's work; «Тест NAS» archived) are the owner's on 2026-12-12; the owner comes back only if something is wrong.

- The helper step (§ 6.5: invite, the helper signs in, a delay reason on one phone shows on the other, the administrator's pool inbox) **waits until a helper joins**: run by the first session after that.
- The first scheduled «Проверка копий» is Sunday 2026-12-13, 04:17 UTC: the owner looks at it by memo § 4 (GitHub → `polevoy-backups` → «Actions»); a red one sends the e-mail of memo § 3.4.

## Wishes for later stages

- The NAS project will read the weekly check's result for its Telegram alert in a later session of its own (report 7 § 3, our answer in `nas-message-9.md` § 1); the owner then gives its token «Actions: read» on `polevoy-backups`.
- No stage is planned after this one: the next work comes from the field as quick fixes «Правка: …» or ideas (`/add-idea`), which open a new stage.
- KI-25: if the deploy stops on pool names more than now and then, a stage with UI could remind about «Название (English)» when the owner adds a problem, a work or a type.
