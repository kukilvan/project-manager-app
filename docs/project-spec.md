# Project Manager (Менеджер проектов) — project spec

The product as it stands at adoption (2026-11-10) and its remaining stages. Once a stage's description is approved, it overrides that stage's section here; a session that changes the plan of later stages updates this file. The original Russian hand-off is in git: `HANDOFF.md` at commit `44ac16d`.

## Vision

The owner is a field technician installing low-voltage systems in Israel (access control, alarms, cameras, controllers, Wi-Fi, cabling). They work for an employer who finds the sites and pays the salary, and plan to open their own business. The app replaced notes on the iPhone and later AppSheet over the Google Sheet «Полевой журнал» (AppSheet is left alone; the owner decides its fate).

Goal: keep everything about a site in one place on the phone, fully offline, and produce the daily report and the management sheets automatically. **Everything must work offline end to end**: sites often have no signal; the network is only for syncing a copy of the data.

## Users and access

- **The owner** — main user, iPhone (home-screen icon) and a Windows PC.
- **The owner's helper and colleagues**, some Uzbek-speaking, who know neither Hebrew nor the trade terms: hence the in-app guide, the tour and the glossary screen. They sign in with their own Google accounts into a shared project. All members are equal; every change shows who and when, and everything can be rolled back (ADR 0003).
- **Management and the customer** never open the app: they see only Hebrew Google Sheets the app builds (ADR 0009). From stage 14 also a view-only live page by a link (ADR 0026).
- Since 1.1 the site is shared: any installer can connect their own Firebase or work in on-device mode (ADR 0004). In practice the owner is almost the only user.
- Current working project: «Мегасон Бэйт Шемеш» (~750 points, racks FA, FC and others); before it Mega Or (Modiin).

## Core scenarios

1. **Points of a site.** Create a project; add points by batch generator, from a parsed drawing or by import; each point has type, rack, floor, cables, length, panel ports, serial and MAC (scanner). Statuses come from the point's composition and the work journal.
2. **Daily report (дох).** Record the day's works on points; the app builds the report in Russian with Hebrew text; the owner sends it to the employer on WhatsApp every day. Equal works of a day are summed; time in hours and minutes.
3. **Cable pulls and meters.** Pick points on the plan → «до шкафа» → meters per point → checklist; pairs on one mark get one meter.
4. **Racks and labels.** Panel layout per rack, port labels (шилют), a Google Sheet «תכנון ארונות ושילוט».
5. **Plan.** The customer's drawing (тохнит) with points colored by status: filters, layers, works on selected points, «➕ Точка на плане», «📄 PDF с номерами», a new drawing version moves points over.
6. **Management sheets.** Hebrew Google Sheets without cable lengths, by profile, refreshed nightly by the server.
7. **Month report.** Sum of the month's daily reports; the employer bills the customer by it.

## Features

Done (versions as `release-*` branches, `docs/rollback.md`):
- **1.0** (until 2026-10-23, named «Полевой журнал»): Firebase sync (Google sign-in, Firestore with offline cache), AppSheet import; history, soft delete, rollback of a record and of a user's changes over a period; members. Points, point card, bulk actions, «Что осталось», readiness bars per rack. Serial/MAC scanner (Code128, QR, DataMatrix), Excel export, delays by culprit, light theme, glossary. Pending-writes indicator, backup to Drive, server auto-backup every 2 days, project archive and permanent delete after a year, Firestore read economy. Management sheets with profiles. «Point from devices» model (ADR 0006). Drawing parsing in the app without AI (ADR 0007). Plan, door configurations, shared pool of reference lists, pulls with meters, racks and labels.
- **1.1** (2026-10-23) «one site for all» (ADR 0004): no Firebase config in code, setup wizard or on-device mode, connect link `?connect=…`, first signed-in user is admin (`meta/admin`), starter pool refreshed weekly from the auto-backup, Google Drive without Firebase via the shared OAuth client, renamed to «Менеджер проектов».
- **1.2** (2026-10-24): UI in Russian, English and Hebrew (ADR 0008).
- **After 1.2** (version stays `1.2.0`; the build is shown in «Журнал событий»): pull «Предыдущая» and select-all; points without cable need no meters; new icon (`*-v2.png`), no double-tap zoom; equal works summed in the daily report; fast start without waiting for the network; offline changes visible at once (ADR 0010); «🔄 Новая версия чертежа»; «🔀 Одинаковые точки в разном виде»; cables by point label; own set of works on points (`ownWorks`).

Done as a quick fix (2026-12-12): several works at once from the plan, the rack and the point card, grouped by work type (idea 011, `docs/ideas/011-several-works-from-plan.md`).

Done as a quick fix (2026-12-13): extra hours of a day, in the daily and month reports (idea 012, `docs/ideas/012-extra-hours.md`).

Done as a quick fix (2026-12-22): the readiness bars per rack on «Проект» count a point as done by the plan's rule, without the works left out of the plan colour (idea 013, `docs/ideas/013-readiness-as-on-plan.md`).

Done as stage 10 (2026-12-23): checking cat7 cables and port labels point by point on the plan, with an RJ45 fault window and a list of failed checks (idea 014, `docs/ideas/014-checks-and-labels.md`).

Planned as stages 11–16 (2026-12-24, ideas 016–029, from a review of the app with the owner): see "Stages".

Later (no stage yet): growing the drawing caption catalog as new drawings come (quick fixes). Maybe later, the owner decides when (2026-12-24): several crews on one project — separate records that do not overwrite each other (KI-5, KI-19, KI-31) and tasks for helpers (points given to a person, who sees only theirs); points from a customer's Excel list; prices, a month's sum and an offer for the owner's own business.

Never (owner's decisions): copy yesterday's day, favourite work sets, «report not filled» reminder; routes and lengths on the plan, racks on the plan; Firebase Blaze, Firebase Hosting, a native app and an Apple developer account; own LiDAR apartment scanning (OpenPlan3D Capture exists); the manual «cat7×1» field; password sign-in. Technically failed: reading MAC from a photo (Hikvision labels print MAC as small text only) — MAC is typed.

Offered on 2026-12-24 and not wanted now (do not offer again unless the owner asks): a list of helpers with Hebrew names and a Hebrew field for own text in the report; another day than today in «Несколько работ» and moving an entry to another day; «Отменить» right after an action; serial numbers one point after another, search by MAC; progress over time and a forecast; a checks window for doors; notes on the plan; switches, NVR, IP addresses and ports; a hand-over package; project files on the NAS (Google Drive is steadier); a history button in the point card; a piece of the plan as a picture (a screenshot does it); a plan for tomorrow; marks of ordered and received material; small parts in the statement; a QR code on a rack door; everything left in a room by a tap on it; a photo before and after; a to-do made from a problem; the hours a problem cost; answers of management on the live page; a rack or an area summed up in words; two versions of a drawing laid over each other; door configurations suggested from a mirrored part; whether a reel is enough for a pull.

## Interface

PWA, phone first (420 px), also the browser on Windows. UI in Russian (source), English and Hebrew (RTL); dark theme by default, light and system. In-app guide (`src/app/views/guide.js`), tour, glossary screen. The daily report, management sheets and reference names (`nameHe`) carry Hebrew.

## Running and data

- Site: GitHub Pages `https://kukilvan.github.io/project-manager-app/`, built from `main` by `.github/workflows/pages.yml` (tests → build → deploy). Service worker with `autoUpdate`.
- Data: each user's own Firebase project (owner: `polevoy-zhurnal`, Spark plan, ADR 0002) or IndexedDB on the device. Customer drawings on Google Drive with a copy on the device.
- Server jobs (GitHub Actions): auto-backup every 2 days to the private repo `kukilvan/polevoy-backups` and a zip on Google Drive, then permanent delete of year-old soft-deleted data; management sheets nightly; starter pool weekly. Secrets: GitHub Actions secrets (names in `PROJECT_CONTEXT.md`).
- Restore everything elsewhere: `ВОССТАНОВЛЕНИЕ.md`.

## Quality

- Automated: `npm test` (node:test) — pure logic of `src/domain` and server scripts; the deploy runs them and stops on failure.
- Session self-check: build and the browser at phone width in test mode `?mem=1` (`docs/workflow.md`).
- The owner checks on their iPhone and PC with real data: offline and weak network, start speed, daily report sums and Hebrew, plan and drawings, Drive and Sheets, nothing lost after point operations. Firestore, Google sign-in, Drive and the iPhone count as unverified until the owner checks.
- Privacy: the repo is public — no work data, drawings or keys in it (ADR 0005); each user's data stays in their own Firebase.

## Stages

Adoption (2026-11-10) moved the project onto this workflow; numbering starts here. Quick fixes («Правка: …») run between any steps. Stage numbers are names, not the order of work: stages 6, 7 and 8 run before stage 4 (the NAS document already names stages 4 and 5, so they keep their numbers).

### Stage 1. Code documentation

Description approved: `.scratch/01-code-docs/description.md` (it overrides this section).

- Goal: every part of the code is described so a session finds what it needs without reading the code through; the owner asked to document how everything works and what connects to what.
- The owner sees at the end: the site works exactly as before; every module starts with an English header comment — what it holds, what it talks to; no Russian comments left in the code and config files (Russian strings stay); `docs/code-map.md` has the architecture (storage, sync, offline, data paths, server jobs) and the module list built by a script; all tests green on Windows too. The owner checks once, after the stage review.
- Contains: `tools/code-map.mjs` and its test (behaviour: `docs/formats.md`, "Code map"); English header comments for all modules in `src/` and `scripts/` and for test modules; translation of all Russian comments (`src/`, `scripts/`, `tests/`, `tools/tohnit/`, `firestore.rules`, `vite.config.js`, workflows); a check that comment-only changes leave the built site unchanged; architecture section; fix KI-1 and KI-2; the Run line of `CLAUDE.md` for the code map.
- Sessions (est.): ≈ 15.

### Stage 2. What the app needs from the NAS

Description: `.scratch/02-nas-requirements/description.md` approved (it overrides this section). Site and PocketBase both on the NAS, reached through a Cloudflare Tunnel to the owner's own domain (ADR 0013).

- Goal: the owner sets up a home NAS (UGREEN DXP2800, 2×3 TB HDD mirror, 500 GB NVMe) in a separate project; that project needs to know what this app requires to move there.
- The owner sees at the end: a document for the NAS project (`docs/nas-requirements.md`): PocketBase (container, storage, ports), hosting the site on the NAS, HTTPS access from the phone outside home (Cloudflare Tunnel, own domain), backups, the server jobs now in GitHub Actions, Google sign-in and OAuth origins for the new address, the data volume.
- Contains: research of what PocketBase needs for this app's data and auth; the list of external dependencies; open questions for the NAS project.
- Output: `docs/nas-requirements.md` (the NAS document: requirements R-…, acceptance checks A1–A14) and `tools/nas-check.mjs` (the NAS check: the automated part of the acceptance checks, no credentials). Decisions: ADR 0014.
- Sessions (est.): ≈ 6.

### Stage 3. Management sheets

Description approved: `.scratch/03-management-sheets/description.md` (it overrides this section).

- Goal: the owner's remarks on the look of the management sheets (collected in the stage description), and a list of old files on Google Drive to delete — AppSheet-era template sheets and empty debug sheets. The owner deletes them; sessions never delete from Drive.
- The owner sees at the end: the sheets as asked; the list of old files.
- Sessions (est.): ≈ 8.

### Stage 4. PocketBase storage

Description approved: `.scratch/04-pocketbase-storage/description.md` (it overrides this section). The NAS project does the move; all code stays here (ADR 0019). Spec: `.scratch/04-pocketbase-storage/spec.md` — writes through one server route into general collections (ADR 0020), a full local copy and write queue on the phone (ADR 0021), PocketBase **0.42.3** (PocketBase left GitHub on 2026-10-26; releases are on `ganigeorgiev.com`), 15 tickets (the first proposed ticket was split in two while slicing).

- Goal: the app can work with PocketBase on the owner's NAS as a fourth storage implementation behind the same repo interface; Firebase and on-device mode keep working for everyone else (ADR 0012).
- The owner sees at the end: the app connected to a PocketBase instance works like with Firebase, including fully offline with later sync, history and rollback, members.
- Contains: storage implementation, sign-in, an offline cache and write queue (PocketBase has no Firestore-like offline persistence — the main risk), management sheets still in Google; migrations and hooks with a version number; the NAS build and the release `nas-build` (moved here from stage 5); the server-job scripts for PocketBase and the restore tool (full backup → PocketBase), run by the NAS project; a rehearsal of the move on the PC with a copy of the owner's backup; the phone instructions and the app check for the switch-over; KI-8.
- PocketBase facts checked in stage 2 (PocketBase 0.40.6, `.scratch/02-nas-requirements/spec.md` § 1): the app's ids live in their own field, not as PocketBase ids where they can be names (a catalog id is a name; PocketBase ids reject `/`, space and `.`); batch writes stay ≤ 500 requests and one batch is one transaction; list reads page by 1,000; a JSON value is limited to 1 MB per field (raise per field if needed); the server-set `updated` field is the delta-read mark; an idle realtime stream is cut (through the tunnel, NAS document R-NET-5), so the app reconnects and runs a delta read after every reconnect (a keep-alive hook is optional); the auth token is refreshed at every online start (lifetime: R-AUTH-2); of the two Google OAuth flows only the manual code flow with redirect works behind the NAS document's WAF rule (R-NET-4: the popup flow ends its window on the blocked dashboard page `/_/`; the NAS project, 2026-11-27), so the app uses only it, returning to `https://<host>/` (R-GOOG-2); the `users` create rule lets only Google sign-in create users — with password sign-in off the records API still creates users under the default rule (checked in «Ревью 2»).
- Data added by stage 6 that the storage must carry (`.scratch/06-field-improvements/spec.md`): `days.off`, `offReason`, `offText`; top-level shared lists `pool_delayReasons`, `pool_culprits`, `pool_problems` (problems with nested `descs`, soft delete by a `deleted` mark, any member writes, only the administrator deletes — ADR 0016); the project subcollection `problemMarks` (ADR 0017); `projects.sharedLists`. The old per-project `delayReasons` and `culprits` stay read-only.
- Data added by stage 7 (`.scratch/07-field-improvements-2/spec.md` § 9): the optional English name `nameEn` on works, point types, devices and cables (project items and shared pool items) and on shared problems (`pool_problems`); no migration.
- Data added by stage 8 (`.scratch/08-field-improvements-3/description.md`): the optional `planColour: false` on **project** catalog works only (a project setting, never in the shared pool; absent = counted); no migration. The device key `pz.planView.<projectId>` is not synced.
- Rate limits (NAS document R-PB-6) count every request inside a batch and limit batch calls per second: today `commit` sends all chunks at once, so a mass edit of ≈ 2,500 points would get 429 for some chunks. Chunks go one after another, with a retry on 429. (Spec 4: the app writes through its own route, one request per chunk of ≤ 300 changes, so batch limits do not apply to it.)
- Started 2026-11-24 (owner's decision): code is self-checked on a local PocketBase; the owner's phone checks need A1–A7, A13 and the NAS site updater (`docs/nas-requirements.md`, § 10).
- Sessions (est.): ≈ 20–22 (spec and slicing: 15 tickets, 19 sessions without fix rounds).

### Stage 5. Move to the NAS

- The move is done by the NAS project (ADR 0019, `docs/nas-requirements.md` § 12): the data move with this repo's restore tool, the agent running the job scripts, the off-site copies (R-BAK-2), the parallel test, the switch-over and the way back to Firebase.
- Done by the NAS project on 2026-12-04; its report taken in on 2026-12-05 (`.scratch/05-nas-move/`).
- Description: `.scratch/05-nas-move/description.md` (it overrides this section). The owner chose prevention instead of a way back (2026-12-08): the way back into Firebase is no longer developed; instead the failure list of the description — the owner checks every change on the NAS (a new ADR replacing the check part of ADR 0011), the memo «что делать, если…» (`ВОССТАНОВЛЕНИЕ.md` for the NAS), a weekly automatic check of the copies, account protection, questions to the NAS project, `KEEP_BACKUPS` 30, the Drive copy renamed by the job, the stale-copy warning after 2 days, part 2 of the phone check; KI-15, KI-16, KI-22, KI-23.
- Spec: `.scratch/05-nas-move/spec.md` (accepted 2026-12-08): 4 tickets — checks on the NAS, small fixes, the weekly copy check in `polevoy-backups`, the memo with the account steps and `nas-message-8.md`; the NAS-lost case (fire, theft) is not considered (owner; KI-24).
- Ticket 5.4 (2026-12-09): `ВОССТАНОВЛЕНИЕ.md` rewritten for the NAS (what is where, «что делать, если…» for 14 problems, the account steps, developer commands), `ПЕРЕЕЗД.md` as a record, ADR 0023 (no way back into Firebase), `docs/nas-requirements.md` version 2026-12-09, `nas-message-8.md` for the NAS project; KI-15 fixed, KI-16 closed.
- Review 5 (2026-12-11): 5 findings, 4 fixed now (a network failure after the Drive upload is a warning, two `nas-live` corrections, the memo with the NAS project's report 7), KI-25 kept; no fix round, the stage is done; `.scratch/05-nas-move/review.md`, `nas-message-9.md`.
- Sessions (est.): ≈ 8.

### Stage 6. Field improvements

Runs now, before stage 4, while the NAS is being checked; the owner finishes the whole stage, then «Описание 4» follows (when the NAS checks pass).

- Goal: the owner's wishes from field work, filed 2026-11-17 as ideas 001–005, in this order; description: `.scratch/06-field-improvements/description.md`.
- The owner sees at the end: a day off with a reason, blocked on a date with a working day in another project (idea 001); one shared list of delay reasons and one of culprits for all projects (idea 002 plus the owner's addition; ADR 0016, which replaced ADR 0015); problems on points — reference list «Проблемы» with point types per problem, marking one by one and in bulk, red on the plan and in the management sheet, «Решено» with history, an open-problems counter on «Проект» (idea 003); plan colours by progress and the stage filter with shilut, works and problems on the plan (idea 004; the stage dots were dropped at the owner's check of ticket 6.5, and idea 006 replaced the colour rule); everything in the English and Hebrew UI translated, and a check that stops untranslated strings (idea 005).
- Idea 006 (added 2026-11-19, after slicing; ticket 08 `.scratch/06-field-improvements/issues/08-plan-colours-works.md`): plan colour by works after the pull instead of stages — pink `#E0609F` for a pulled point, an even yellow → green gradient for the works after it, circles per cable for an unfinished pull; phone plan frames ×0.75; the focus frame goes away after an action on the point.
- New data (day-off fields, shared pool collections, problem marks) must be carried by stage 4's PocketBase storage.
- Sessions (est.): ≈ 15.

### Stage 7. Field improvements 2

Runs now, before stage 4, while the NAS is being checked; the owner finishes the whole stage, then «Описание 4» follows (when the NAS checks pass).

- Goal: the owner's next wishes from field work, starting with idea 007 (filed 2026-11-20); the description takes it in and asks the owner for more.
- The owner sees at the end: several values in every point filter (for example two racks and three point types), a window with checkboxes behind each filter button, «✖ Сбросить фильтры» under the filters, the rack, type and door-configuration filters shared by «Точки» and «План» while the app is open, and «Что осталось» recording several ticked works at once through «Несколько работ» (idea 007); the English UI showing English names of catalog items (KI-7, catalog part); a test drawing in test mode (`?mem=1&memPlan=1`) for checking the plan (review-6 wish). Description: `.scratch/07-field-improvements-2/description.md`.
- Data: filters live in memory. One new optional field, `nameEn`, on works, point types, devices, cables (project and shared pool) and on shared problems.
- Sessions (est.): ≈ 8.

### Stage 8. Field improvements 3

Runs now, before stage 4, while the NAS is being checked; the owner finishes the whole stage, then «Описание 4» follows (when the NAS checks pass).

- Goal: the owner's next wishes from field work, starting with ideas 008 and 009 (filed 2026-11-24); the description takes them in and asks the owner for more.
- The owner sees at the end: a box «Учитывать в цвете точки на плане» on each work of «Каталог работ», ticked on every work by default and unticked by the owner per project (for example on the rack termination), so a point with everything but the rack termination done is dark green on the plan and in «PDF с номерами» (idea 008); «🗺 План» opening on the last drawing at the same place and zoom, each drawing keeping its own place, also after the app was closed (idea 009).
- Data: one new optional field `planColour` on project catalog works only (a project setting, not carried by the shared pool) — stage 4's storage must carry it; one new device key `pz.planView.<projectId>` (not synced).
- Sessions (est.): ≈ 7.

### Stage 9. Field improvements 4

Runs after stage 5 (the NAS copy is the main one); every change is checked on the NAS copy (ADR 0022).

- Goal: the owner's next wishes, starting with idea 010 (filed 2026-12-11); the description takes it in and asks the owner for more.
- The owner sees at the end: in the drawings of the management folder «Для руководства», opened in an ordinary PDF reader (not Google Drive's own viewer), a click on a point opens the main management sheet on that point's row, and the Hebrew legend says so (idea 010); the marks of these copies are drawn into the page (owner, 2026-12-12). The owner's own «PDF с номерами» do not change and are not rebuilt.
- Data: no new stored data; the tabs of the management sheets get stable ids (invisible in the sheet; every management sheet is rebuilt once).
- Sessions (est.): ≈ 6.
- Review 9 (2026-12-12): 5 findings, all fixed now; no fix round, the stage is done; `.scratch/09-field-improvements-4/review.md`.

### Stage 10. Checks and labels

Description and spec approved: `.scratch/10-checks-and-labels/description.md`, with mockups of the three screens, and `spec.md` (they override this section).

Every change is checked on the NAS copy (ADR 0022).

- Goal: the owner checks cat7 cables and sticks port labels point after point on the plan, and marks what is wrong with a failed cable (idea 014, filed 2026-12-22, `docs/ideas/014-checks-and-labels.md`); the description takes it in and asks the owner for more.
- The owner sees at the end: the window «Проверки/Шилют» on «Точки» — the drawing with only the points ready for checking, «ОК», «Ошибка», «Шилют», «Дальше» and an automatic move to the next point by names or by distance; the fault window with an RJ45 connector (cut, swapped, shorted wires, the shield, standard A or B); «Проверки с ошибками» in «Что осталось» with «Решено»; the project setting «Текен хивута»; the daily report with the count of checks and no results; the fault details in Hebrew in the management sheets.
- Data: the check result and the fault per cat7 cable of a point (a check is a day entry of its own per cable, faults are the new project subcollection `cableFaults`; ADR 0025); one new optional project field for the wiring standard; no migration expected.
- Pulled in: KI-30.
- Also in this stage: time is entered in hours and minutes on the app's own keypad, in the entry form and in the time of «Шилют» (idea 015, filed 2026-12-22, `docs/ideas/015-time-in-hours-and-minutes.md`); ticket 08, done before the checks window (04).
- Sessions (est.): ≈ 12.
- Review 10 (2026-12-23): 5 findings, all fixed now; no fix round, the stage is done; `.scratch/10-checks-and-labels/review.md`.

### Stage 11. Plan, search and rollback

Every change of stages 11–16 is checked on the NAS copy (ADR 0022). The owner agreed the content on 2026-12-24; each stage has its own description, spec and tickets.

Description approved: `.scratch/11-plan-search-rollback/description.md`, with mockups of the three screens (it overrides this section). Spec approved: `spec.md` next to it, seven tickets.

- Goal: the screens used every day — the plan and the list of points — in order, and any point found at once.
- The owner sees at the end: the drawing starting in the upper half of the screen, its rare tools under a wrench, a gear and a cloud with explanations (idea 017), two fingers on the drawing scrolling the page; one search for points by a part of the name, several names, words, on other drawings too, with every filter behind a funnel on «План» and «Точки», and the same search wherever a point is looked for (idea 018); works recorded from «Точки» and from the point card (idea 019); «Откат записей» with a search by point and a list of what was deleted (idea 020).
- Pulled in: KI-36.
- Data: one mark, `mergedInto`, on the points a merge removes; no migration.
- Sessions (est.): ≈ 11.

### Stage 12. Report, to-dos and contacts

Description approved: `.scratch/12-report-todos-contacts/description.md`, with mockups of the three screens; the spec is `spec.md` next to it (they override this section).

- Goal: what the owner sends, must not forget and whom they call.
- The owner sees at the end: the daily report sent through the phone's own share window without the «Doh» command, with a check for missing data before it (idea 021); urgent to-dos with a deadline, a color by urgency, a morning window, a circle on the tab and phone reminders at a set hour (idea 022); «Контакты» with calls, WhatsApp and the way to the site (idea 023).
- Also in this stage: the search and the funnel «▽» on every screen with point filters — «Что осталось», the point pickers, «Протяжки», the checks window, points into a panel (idea 030, filed 2026-12-25, `docs/ideas/030-funnel-everywhere.md`); taken in by the spec of the stage: the description closed without it.
- Also here, apart from the goal (owner, 2026-12-25): one button «➕ Добавить точки» on «Точки» with a group, one point and «Из чертежа»; the number of points with a length moves to «Проект» (idea 031, `docs/ideas/031-add-points-button.md`, taken in by the spec of the stage).
- Pulled in: KI-39.
- Data: optional fields of to-dos, a project subcollection for contacts, the address of the site, a shared list of roles (stage 13 uses it for «Кому решать»); on the NAS copy two PocketBase collections for reminders, with the first migration since the move (ADR 0028).
- For the NAS project: no schedule is needed, PocketBase sends the reminders itself; a message with the ticket says what is new.
- Sessions (est.): ≈ 12.

### Stage 13. Problems: PDF and photos

Spec approved: `.scratch/13-problems-pdf-photos/spec.md`, after the description with mockups of the screens and two samples of the PDF (they override this section).

- Goal: a problem that explains itself to whoever must solve it.
- The owner sees at the end: the screen «Открытые проблемы» with «Кому решать» (a contact or a role); a Hebrew PDF of problems — all, by person or picked on the plan — with a card per room, numbered red frames and the full plan with links inside, sent from the phone and kept fresh in the management folder (idea 024); photos of problems and points with arrows, and one place to delete them (idea 025, ADR 0027).
- Added 2026-12-27, after ticket 13.9: a photo on any place of the plan with a camera there, «💾 В галерею» for the original, moving the camera, photos inside the PDF of the drawings (idea 033, `docs/ideas/033-photo-on-plan.md`, ADR 0032; tickets 13.11–13.14).
- Added 2027-01-01, before the photos on the plan: favourite contacts with an order of their own (idea 034, ticket 13.16); the list of works with icons, sections and the owner's order, one for all projects (idea 035, ADR 0033; tickets 13.18, 13.19); small fixes — the squeezed drawing (KI-44), the choice on the plan, points of other pulls, the button of problems, «− 1 +», capital letters (idea 036; tickets 13.15, 13.17).
- Pulled in: KI-35, KI-42, KI-44.
- Data: a field of problem marks, a Hebrew name of a contact, a file store on the NAS with a migration.
- For the NAS project: the space for files and backups, the Drive archive of photos.
- Rooms were tried on the owner's drawings (2026-12-26): by the wall layers 25 of 29 points got the right room and 4 a fixed piece, none a wrong room (ADR 0029); the frame is also moved by a finger.
- Sessions (est.): ≈ 23.

### Stage 14. Live page for management

Description: `.scratch/14-live-page/description.md` with mockups (it overrides this section).

- Goal: management sees the plan itself, view only, by a link (idea 026, ADR 0026, ADR 0034).
- The owner sees at the end: a link they can switch off or change; on the page a choice of the language, the plan in colors, cards of points, problems with photos, everything loaded at once and usable without a network.
- After stage 13: it needs the same file store.
- The page shows all photos and the phone of who solves an open problem (ADR 0034).
- Spec: `.scratch/14-live-page/spec.md`. Drawings are ready pictures made on the NAS (ADR 0035), the link lives on the server only (ADR 0036); schema 7.
- For the NAS project: a public address with limits, a schedule for the extract.
- Sessions (est.): ≈ 10.

### Stage 15. Statement of devices and cable

- Goal: tell the manager how much to order for the next part of the building.
- The owner sees at the end: «Ведомость» — devices still needed for all points, for the pulled ones or for an area marked on the plan, with a stock that goes down by itself (idea 027); meters of cable by kind and rack, the sum of a pull, and an estimate for points not measured yet (idea 028).
- The description begins with the check of the estimate on the owner's data: whole areas hidden and compared, the sum wrong by less than 20 %; otherwise only the exact sums are built.
- Data: one small record per device in stock.
- Sessions (est.): ≈ 9.

### Stage 16. Uzbek

- Goal: the app and «Словарик» for helpers who speak Uzbek (idea 029). The last one: before its description ask the owner whether it is still wanted.
- Sessions (est.): ≈ 7.
