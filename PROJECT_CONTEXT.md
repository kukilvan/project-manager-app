# Project context

Current state only; budget 20,000 bytes (`wc -c`). Details of finished work live in `docs/history.md`. Updated: 2026-12-08.

## Next step

«Тикет 5.1» — `.scratch/05-nas-move/issues/01-checks-on-the-nas.md`: checks on the NAS copy (`build.json`, `tools/nas-live.mjs`, ADR 0022); the session asks the owner for the NAS address once. Sonnet 5.5, effort high. After it, in order: 5.2 small fixes, 5.3 the weekly copy check (complex), 5.4 the memo and `nas-message-8.md`; then «Ревью 5» with the phone check of spec § 6.

Now: the NAS copy is the main one since 2026-12-04 10:58 Israel time (release 1.2.0, `schema` 2); the first night ran `catch-up`, `backup` and `tables` green. Firebase is frozen at that export and is no longer a way back (owner, 2026-12-08; ADR 0023 comes with ticket 5.4): «Server backup» and «Server tables» are disabled in GitHub Actions and stay so; «Export starter pool» reads the NAS export. A change with new migrations runs first on a copy of the real data on the PC (`docs/workflow.md`, NAS tickets). The NAS runs with `--automigrate=false` since 2026-12-05 15:32 UTC and keeps the way back's base folder `2026-12-04_0839` outside its clone (`nas-report-6.md`). Waiting from the NAS project: the agent's memory after the first night that rebuilds a drawing.

Quick fixes «Правка: …» may come at any time; they do not change this step.

## State

- Version 1.2.0 live on the NAS copy and at https://kukilvan.github.io/project-manager-app/; everything up to commit `2966523` checked by the owner on the phone (branch `rollback-2026-11-09b`; rollback point before stage 1: `rollback-2026-11-10`, same code). Stage 1 tickets 1.1–1.9 live 2026-11-10…15 (commits in `docs/history.md`), the built site byte-identical each time.
- Stage 2 done 2026-11-15: «Ревью 2» accepted (15 findings, all fixed; no fix round). Output: `docs/nas-requirements.md` (the NAS document, version `11f01e9`: requirements R-…, checks A1–A14), ADR 0013 and 0014, `tools/nas-check.mjs` (checks A1–A9) with `tests/nas-check.test.js`. Checked on a local PocketBase 0.40.6 and the document's Dockerfile in Docker; through the real Cloudflare Tunnel by the NAS project on 2026-11-27 (8 pass, 3 skip). The site did not change. Details: `docs/history.md`.
- Stage 1 done 2026-11-15: «Ревью 1» accepted (16 findings: 15 fixed, KI-3 deferred; no fix round), the owner checked the stage on the phone (spec 12).
- Stage 1: description, spec and slicing accepted 2026-11-10 — all Russian comments translated in this stage; 9 tickets in `.scratch/01-code-docs/issues/` (01 tools, 02 domain, 03 app core, 04–06 views, 07 drawings/scripts/config, 08 tests and Python, 09 architecture and strict checks); every ticket proves «only comments changed, built site byte-identical» with `tools/same-code.mjs` (ticket 01) and goes live without waiting for «Работает»; the owner checks once after the stage review.
- 2026-11-10: project moved onto this workflow (`docs/history.md`); `HANDOFF.md` split into these docs and removed (original at commit `44ac16d`).
- Stage 7 done 2026-11-21: «Ревью 7» accepted (2 findings, both fixed now; no fix round). Field improvements 2, idea 007 in 7 tickets, each checked by the owner on the phone: the test drawing `?mem=1&memPlan=1` (`src/domain/testplan.js`); several-value point filters with «✖ Сбросить фильтры» on every screen (`src/domain/filters.js`, `src/app/views/multifilter.js`, coding-standards rule 13); rack, type and door-configuration filters shared by «Точки» and «План» (`src/app/sharedfilters.js`), plan stages, modes, missing values and focus point (`src/domain/planfilters.js`); «Что осталось» recording several works through «Несколько работ» in one save, a pull only for the ticked cables (`remainingPreset`); English names of catalog items (`nameEn`, own names first, KI-7 catalog half fixed, KI-7 stays open for sentences built from parts). Details: `docs/history.md`.
- Stage 4 done 2026-11-28: «Ревью 4» accepted (7 findings: 4 fixed now — a refused change undone on the phone, the NAS backup's Drive copy without a clone, an accepted project's name, KI-10; KI-19…KI-21 deferred; no fix round). PocketBase storage in 15 tickets (`.scratch/04-pocketbase-storage/`, ADR 0019–0021): users write only through the route `POST /api/pm/save` (`src/domain/pbwrite.js` and its generated hook copy, rules 14–15); the NAS build (`npm run build:nas`, release `nas-build`: `nas-site.zip`, `nas-pb.zip`, `nas-jobs.zip`, `nas-site.json`, installed by the NAS within ≈ 2 min of a push); sign-in, local copy and write queue in IndexedDB `pm-pb`, reader with realtime (`src/app/pb/`); Google Drive and Sheets with the owner's client; job sources and the runner `scripts/nas-jobs.mjs`; the restore tool `scripts/pb-restore.mjs` and the way back; the rehearsal `docs/nas-move-rehearsal.md`; the phone instructions `ПЕРЕЕЗД.md`; NAS document version 2026-11-28 (2). The owner's phone works on the NAS copy (sign-in from the icon, Drive, the sheet); the move itself is stage 5. Details per ticket: `docs/history.md`.
- Stage 8 done 2026-11-24: «Ревью 8» accepted (4 findings, all fixed now; no fix round). Field improvements 3, two tickets, each checked by the owner on the phone: works not in the plan colour (idea 008: `planColour: false` on a project catalog work, dropped in `colourInfo` inside `planColor`, kept out of the pool by `PROJECT_ONLY` in `bare()`, ADR 0018, FA/C-06 in the test drawing); the plan remembers the drawing, place and zoom (idea 009: `src/domain/planmemory.js`, `pz.planView.<projectId>`, the viewer keeps the centre on resize, «Test drawing 2»). Details: `docs/history.md`.
- Tests: 603 (59 of them against a real PocketBase), all pass on the owner's Windows PC and on the Linux deploy.
- Stage 1: baseline 1,751 Russian comments in 144 files, 0 left; every one of the 127 modules in `docs/code-map.md` has an English header; the map has its architecture section; `PENDING` is gone, so `tools/code-map.mjs` and `tools/ru-comments.mjs` (and `tests/code-docs.test.js`) are strict; `tools/tohnit/__pycache__` is no longer tracked.
- The owner's NAS is set up by the NAS project, which builds from `docs/nas-requirements.md` (the owner gives it the file and says when the version line changes) and reports back after the move (R-MOVE-3).
- Stage 3 done 2026-11-16: «Ревью 3» accepted (6 findings, all fixed; no fix round). Management sheets: legend, update stamp «Обновлено» in E2 written on every refresh (date-only write when the data is unchanged), no pink, thin borders, sections by point type in the profile's `typeOrder`, the last tab «Итоги по шкафам» (percents rounded down, progress colours), profile ticks for sections and the rack sheet, KI-4; `STYLE_V` 7. Checked by the owner on the phone and the PC ticket by ticket; the Sheets requests were accepted by Google on the owner's file. Not checked against a real response: a profile with no points (review F1, guarded). Details: `docs/history.md`.
- Stage 6 done 2026-11-19: «Ревью 6» accepted (5 findings: 4 fixed, KI-8 deferred; no fix round). Field improvements, ideas 001–006 in 8 tickets, each checked by the owner on the phone: day off with a reason (KI-5); shared delay reasons, culprits and problems in the pool (ADR 0016, KI-6; the owner published the rules 2026-11-18); problems on points in the subcollection `problemMarks` (ADR 0017), red on the plan and in the management sheet (column «Проблема», `STYLE_V` 8); plan colours by works after the pull (idea 006: pink, OKLab gradient, pull circles; `NUMBERED_V` 4 after the review); the English and Hebrew UI translated with a coverage test (rule 12, KI-7). Details: `docs/history.md`.

## Stages

| # | Stage | Status | Sessions (est.) | Ideas |
|---|---|---|---|---|
| 1 | Code documentation | done | 14 | — |
| 2 | What the app needs from the NAS | done | 6 | — |
| 3 | Management sheets | done | 8 | — |
| 4 | PocketBase storage (code here; the move by the NAS project, ADR 0019) | done | 21 | — |
| 5 | After the move to the NAS (moved by the NAS project 2026-12-04; here: checks on the NAS, prevention instead of a way back) | tickets 0/4 | 8 | — |
| 6 | Field improvements (now, before stage 4) | done | 15 | 001, 002, 003, 004, 005, 006 |
| 7 | Field improvements 2 (now, before stage 4) | done | 11 | 007 |
| 8 | Field improvements 3 (now, before stage 4) | done | 6 | 008, 009 |

Status values: not started · description · spec · tickets k/n · review · fix round k · done. Ideas: numbers of `docs/ideas/` files filed for the stage.

## Environment

- Owner's PC: Windows 11, PowerShell, Git 2.55, Node.js 24 (`C:\Program Files\nodejs`; not on the Git Bash PATH — use PowerShell or add it), Python 3.12, `gh` signed in as `kukilvan`. `core.autocrlf=true`. Project folder `E:\LocalAI\Bionic\project-manager-app`. CI uses Node 22.
- Repo `kukilvan/project-manager-app` (public). Deploy: push to `main` → `pages.yml` → GitHub Pages, and its job `nas-build` refreshes the pre-release `nas-build` (tag of the same name) with `nas-site.zip`, `nas-pb.zip`, `nas-jobs.zip` and `nas-site.json`, the manifest last; the NAS project's updater reads it (`docs/nas-requirements.md` R-SITE-2).
- Firebase (owner): project `polevoy-zhurnal`, Firestore `(default)`, Authentication → Google, Spark plan (ADR 0002). Web config is not in code: it lives on each device (`pm.connection`) and in the connect link.
- Google OAuth: per-database Client ID in `pm.connection.clientId`; shared public client `DEFAULT_CLIENT_ID` in `src/edition.js`; allowed origins in Google Cloud Console and Firebase → Authorized domains.
- GitHub Actions secrets (names only): `FIREBASE_SERVICE_ACCOUNT` (service account JSON for server jobs), `BACKUP_REPO_TOKEN` (private `kukilvan/polevoy-backups`). `GH_TOKEN` in jobs is the built-in `github.token`.
- Device `localStorage` keys: `pm.connection`, `pm.mode` (`local`), `pm.localUser`, `pm.authCached`, `pm.admin.<projectId>`, `pm.lang`; `pz.sync.*` sync marks; `pz.reads`, `pz.writes` daily counters; `pz.layers.<id>`, `pz.planView.<projectId>` (plan view memory, from stage 8), `pz.theme`, `pz.currentProject.*`, `pz_gtoken` (Google token); `pz.log.v1` event log. NAS copy (ticket 4.4): `pocketbase_auth` (the PocketBase SDK's saved sign-in), `pz.pbOauth` (the manual Google code flow until the return), `pm.admin.pb` (the administrator). NAS copy (ticket 4.5): IndexedDB `pm-pb` (local copy and write queue: stores `docs`, `queue`, `meta`, `history`). NAS copy (ticket 4.9): `pm.pbGoogleClient` (the owner's Google Client ID from `auth-methods`).
- Known test failures on the owner's PC: none (KI-1 and KI-2 fixed in ticket 1.1). The PocketBase server tests are skipped there until `node tools/pb-dev.mjs fetch` has been run once.
- Users (2026-11-28): the owner is the only user; no helpers yet. The owner's second, test Google address is a member but not needed — nobody signs in with it, no check covers it.
- Owner's documents outside GitHub, in the claude.ai project «Менеджер проектов»: old plans, the AppSheet functional description, the old Apps Script, reference point files by drawings.

## Gotchas

- The pool bot may commit to `main` on Mondays 09:00 UTC («Стартовый набор: обновлён из общего пула»): `git pull --rebase` before pushing.
- In `?mem=1` listeners are synchronous: real Firestore races (e.g. an old project snapshot dropping a new drawing) do not reproduce — reason them out in the code.
- `?mem=1&memPlan=1` opens the project «Test drawing»: a generated one-page PDF (`src/domain/testplan.js`) with 16 points at every plan look, one unlinked and one hidden caption, a problem mark and an «ЭМ» door; `?mem=1` alone has no drawing. The button «🔀 Одинаковые точки в разном виде: 1 — объединить» (FB/C-10 and FB/C-11 on one mark) is expected.
- PDF captions: two labels may be one text run (`FC/B09-10 FC/B11-12`); `splitLabelRuns` in `src/tohnit/engine.js` splits them.
- `RANGE` in `src/domain/merge.js` counts by the last digits (`B05-06` → 2), limits 1–8, else cables-by-label is not applied.
- On the NAS copy a listener answers from the local copy at once, empty before the first read (Firestore waits for the server while online): before writing anything because a list is empty, ask the server (`readPool`; KI-18).
- Double-tap zoom on iPhone is stopped by three measures: `touch-action: manipulation`, `src/app/nodoubletap.js`, no text selection on touch screens; plus `maximum-scale=1`.
- iPhone keyboard covers inputs: modals follow `visualViewport` (`src/app/keyboard.js`).
- In Playwright the tour pops up first: press «Не напоминать».
- Browser pane after a rebuild: the service worker may still serve the previous build (check the `index-*.js` name against `dist/assets/`); unregister it and clear caches (`navigator.serviceWorker.getRegistrations()`, `caches.keys()`), then reload.
- Browser pane and the local PocketBase: a tab opened by plain URL cannot register the service worker («unknown error when fetching the script»); open `http://localhost:8090/` through a `.claude/launch.json` entry `{ "name": "pb-dev", "url": "http://localhost:8090", "port": 8090 }` and `preview_start {name: "pb-dev"}`. Not a PocketBase problem: `curl` gets `sw.js` normally. When the pane cannot open `localhost:8090` at all (ticket 4.8), `http://127.0.0.1:8090/` works, without the service worker.
- PocketBase left GitHub on 2026-10-26 (the repo is archived, last release there 0.40.6): releases, the changelog and the JS SDK's home are at `ganigeorgiev.com` (downloads `https://ganigeorgiev.com/meta/pocketbase/pocketbase/download/<tag>/<file>`; the changelog is inside each release zip); the SDK is still on npm (`pocketbase`).
- Owner's PDF edits (replacing captions in the same font and color) are one-off, outside the app, with pymupdf: strings replaced in the content stream (Type0 Identity-H fonts, codes from ToUnicode, Tm adjusted when length changes); results go to the owner as files.
