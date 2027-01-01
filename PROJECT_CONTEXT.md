# Project context

Current state only; budget 20,000 bytes (`wc -c`). Details of finished work live in `docs/history.md`. Updated: 2027-01-01.

## Next step

«Тикет 13.14» — `.scratch/13-problems-pdf-photos/issues/14-*.md`: photos in the PDF of the drawings, management and own (idea 033, ADR 0032); its first step is a sample PDF the owner tries in Google Drive. Model: Opus 5.6, effort high (complex). Then «Ревью 13».

First look at the photo copy of ticket 13.9, a minute of work: the owner made the Drive files on 2027-01-01 after that night's run, so the first real upload is the night of 2027-01-02. The `photos` of «ИТОГ.json» in the newest folder of `polevoy-backups` tell about the night before its own: from the folder of 2027-01-03 on `at` must be set and `copied` equal `files`; the «Проверка копий» of 2027-01-03 must have check 7 green. Not so — tell the owner and fix it first.

The NAS project's report 10 is taken in (`.scratch/13-problems-pdf-photos/nas-report-10.md`, the answer to message 12): the nightly zips hold the photos; `--photos` put 8 of 8 back in a trial on the NAS; its `load --replace` no longer deletes photos without a word. Still to come from it: the first night with the archives (lines, time, memory) and the counts of the real archives in the drill of about 2027-03-04. Owed to it in the next message: 60 minutes for `backup` are enough (a month is about 40 MB), and the answer to its proposal of a result of its own for the photos in `state.json`: left for now (KI-45, the owner, 2027-01-01).

Stages 13 … 16 go one after another, each from its own description to its review (the plan of 2026-12-24, ideas 016–029). Descriptions run on Opus 5.6 with effort high (the owner's choice).

The NAS project's report 8 is taken in (`.scratch/05-nas-move/nas-report-8.md`): the first Drive rename is in its log, memo § 3.11 corrected as it asked; nothing more is owed to it — the next message to it may say the § 3.11 wording was taken. Its Telegram watcher of «Проверка копий» comes in its own stage 5 (🟡 for any red run and for no run in 8 days; the owner gives its token «Actions: read-only» on `polevoy-backups` there); when it reports the watcher built, add that 🟡 to memo § 3.4. The weekly «Проверка копий» runs on its schedule, hours late (2026-12-13 and 2026-12-20 green; KI-28 closed). Waiting with the owner, not with a session: the account steps (memo § 5; not written into the repo). The helper step of the phone check (spec 5 § 6.5) is run by the first session after a helper joins.

Now: the NAS copy is the main one since 2026-12-04 10:58 Israel time (release 1.2.0; `schema` 6 since 2027-01-01, without a migration; 5 added the collection `files`). Firebase is frozen at that export and is no longer a way back (owner, 2026-12-08; ADR 0023): «Server backup» and «Server tables» are disabled in GitHub Actions and stay so; «Export starter pool» reads the NAS export. A change with new migrations runs first on a copy of the real data on the PC (`docs/workflow.md`, NAS tickets). The NAS runs with `--automigrate=false` since 2026-12-05 15:32 UTC (`nas-report-6.md`). The agent's memory: peak 501 MiB of 1 GiB after drawing nights (`nas-report-7.md`), at most 359 MiB with the problem list (`nas-report-9.md`). The base folder `2026-12-04_0839` is deleted from the NAS (it stays in the history of `polevoy-backups`).

Quick fixes «Правка: …» may come at any time; they do not change this step.

## State

- Version 1.2.0 live on the NAS copy and at https://kukilvan.github.io/project-manager-app/. Rollback points: `rollback-2026-11-09b` (checked by the owner on the phone), `rollback-2026-11-10` (before stage 1, the same code), `rollback-2026-12-27` (before the photos); `docs/rollback.md`.
- Stages 1–12 are done, each closed by its review with no fix round. What each one made, with the files: `docs/history.md` (the entries of the stage; a summary of stages 1–9 and of the quick fixes of ideas 011–013 in its entry of 2026-12-24 «State lines moved»).
- What new work leans on: users write to PocketBase only through `POST /api/pm/save` (stage 4, ADR 0019–0021, rules 14–15); after a push `node tools/nas-live.mjs` waits until the NAS serves the build (stage 5, ADR 0022, the address in `.nas-host`); filters are `multiFilter` buttons (stage 7, rule 13); problems on points are `problemMarks` (stage 6, ADR 0017); the management drawings and sheets are linked by row (stage 9, ADR 0024).
- Not checked by the owner: the fixes of «Ревью 9» on the real Drive, the fixes of «Ревью 10» and «Ревью 11» on the phone, the fix of «Ревью 12» (a later hour of reminders set the same day).
- Stage 10 done 2026-12-23: «Ревью 10» accepted (5 findings, all fixed now; no fix round; the fixes not checked on the phone). Checks and labels, ideas 014 and 015 in eight tickets, each checked by the owner on the NAS copy 2026-12-22…23 (ADR 0025): the state and the faults of every cat7 cable (`cablefaults.js`, `cableFaults`), the checks window (`checkround.js`, `checkrecord.js`, `views/checkswindow.js`), the fault window and the list «Проверки с ошибками», reports that count checks by cable without results, the time keypad (`timepad.js`), the fault lines of the management sheet, the guide. Details: `docs/history.md`.
- Stage 11 done 2026-12-25: «Ревью 11» accepted (5 findings: three fixed, KI-37 and KI-38 deferred; no fix round). Plan, search and rollback, ideas 017–020 in seven tickets, each checked by the owner 2026-12-24…25: two fingers on a drawing (`src/domain/gesture.js`), the plan screen in rows (`views/planmodal.js`, `planlayout.js`), one point search for every field (`pointsearch.js`, `views/searchfield.js`; coding standard 17), the funnel with the filters shared by «План» and «Точки» (`views/funnel.js`, `sharedfilters.js`; standard 13), works from «Точки» and the point card, «Откат записей» with the search (`historysearch.js`, `src/app/historyfind.js`) and «Удалённое» with «↩ Вернуть» (`deletedlist.js`, `mergedInto`). The time of a history search on the NAS is not known yet («Журнал событий»: «Поиск в истории (PocketBase): …»). Details: `docs/history.md`.
- Stage 12 done 2026-12-26: «Ревью 12» accepted (one finding, fixed now; no fix round). Report, to-dos and contacts, ideas 021–023, 030 and 031 in eight tickets, each checked by the owner on the NAS copy 2026-12-25…26: «➡️ Отправить» through the phone's share window with the report check (`src/app/share.js`, `reportcheck.js`), names of deleted works (`workOf`), urgent to-dos (`src/domain/urgent.js`, `src/app/urgent.js`), reminders sent by PocketBase's hooks (ADR 0028; `pb/pb_hooks/pm/push.js`, `webpush.js`, `src/app/pb/push.js`; migration `pm_schema_3`), contacts, the shared list «Роли» (schema 4 without a migration) and the site address (`contacts.js`, `siteaddress.js`, `contactcopy.js`), «➕ Добавить точки» (`menuwindow.js`), the search with the funnel «▽» on every screen with point filters (`funnel.js`, `stepLine`; standards 13 and 17). The morning window and the first real 07:30 reminder came 2026-12-26. Details: `docs/history.md`.
- Stage 13 so far (what each ticket made, with the files: its entry in `docs/history.md`), each accepted by the owner on the NAS copy 2026-12-26…2027-01-01: 13.1–13.5 and 13.10 — «Кому решать», «Открытые проблемы», several problems on a point, pieces of the plan, the Hebrew PDF, the problem list in «Для руководства»; 13.6–13.9 — the file store (schema 5), arrows, «Фото проекта», the photo copy on the Drive; 13.15–13.17 — small fixes and favourite contacts (ideas 034, 036), «− 1 +» for quantities and capital letters (`src/domain/quantity.js`, coding standard 18); 13.18–13.19 — the window «Работа», sections, the order and the icons of works for all projects (idea 035, `src/domain/worklook.js`, `iconset.js`, `src/app/views/worklist.js`, `workicon.js`); 13.11 — a photo on any place of the plan and the cameras (idea 033, `src/domain/photoplaces.js`); 13.12 — «💾 В галерею», the untouched shot kept 7 days in `pm-originals` (`src/app/pb/files.js`); 13.13 — a camera of a free place moved by a held finger, with a magnifier (`onHold` of `views/planview.js`, `gesture.js`). Not seen yet on the NAS: a night run with photos in the file of the folder (13.7, due from 2026-12-28), the erasing of deleted photo files (13.8: no file can go before 2027-01-26).
- Tests: 1171 (90 of them against a real PocketBase), all pass on the owner's Windows PC and on the Linux deploy.
- The owner's NAS is set up by the NAS project, which builds from `docs/nas-requirements.md` (the owner gives it the file and says when the version line changes) and reports back after the move (R-MOVE-3).

## Stages

| # | Stage | Status | Sessions (est.) | Ideas |
|---|---|---|---|---|
| 1 | Code documentation | done | 14 | — |
| 2 | What the app needs from the NAS | done | 6 | — |
| 3 | Management sheets | done | 8 | — |
| 4 | PocketBase storage (code here; the move by the NAS project, ADR 0019) | done | 21 | — |
| 5 | After the move to the NAS (moved by the NAS project 2026-12-04; here: checks on the NAS, prevention instead of a way back) | done | 8 | — |
| 6 | Field improvements (now, before stage 4) | done | 15 | 001, 002, 003, 004, 005, 006 |
| 7 | Field improvements 2 (now, before stage 4) | done | 11 | 007 |
| 8 | Field improvements 3 (now, before stage 4) | done | 6 | 008, 009 |
| 9 | Field improvements 4 | done | 6 | 010 |
| 10 | Checks and labels | done | 12 | 014, 015 |
| 11 | Plan, search and rollback | done | 11 | 017, 018, 019, 020 |
| 12 | Report, to-dos and contacts | done | 12 | 021, 022, 023, 030, 031 |
| 13 | Problems: PDF and photos | tickets 18/19 | 23 | 024, 025, 032, 033, 034, 035, 036 |
| 14 | Live page for management (after stage 13) | not started | 10 | 026 |
| 15 | Statement of devices and cable (its description begins with the check of the estimate) | not started | 9 | 027, 028 |
| 16 | Uzbek (last; ask the owner first) | not started | 7 | 029 |

Status values: not started · description · spec · tickets k/n · review · fix round k · done. Ideas: numbers of `docs/ideas/` files filed for the stage.

## Environment

- Owner's PC: Windows 11, PowerShell, Git 2.55, Node.js 24 (`C:\Program Files\nodejs`; not on the Git Bash PATH — use PowerShell or add it), Python 3.12, `gh` signed in as `kukilvan`. `core.autocrlf=true`. Project folder `E:\LocalAI\Bionic\project-manager-app`. CI uses Node 22.
- Repo `kukilvan/project-manager-app` (public). Deploy: push to `main` → `pages.yml` → GitHub Pages, and its job `nas-build` refreshes the pre-release `nas-build` (tag of the same name) with `nas-site.zip`, `nas-pb.zip`, `nas-jobs.zip` and `nas-site.json`, the manifest last; the NAS project's updater reads it (`docs/nas-requirements.md` R-SITE-2).
- Firebase (owner): project `polevoy-zhurnal`, Firestore `(default)`, Authentication → Google, Spark plan (ADR 0002). Web config is not in code: it lives on each device (`pm.connection`) and in the connect link.
- Google OAuth: per-database Client ID in `pm.connection.clientId`; shared public client `DEFAULT_CLIENT_ID` in `src/edition.js`; allowed origins in Google Cloud Console and Firebase → Authorized domains.
- GitHub Actions secrets (names only): `FIREBASE_SERVICE_ACCOUNT` (service account JSON for server jobs), `BACKUP_REPO_TOKEN` (private `kukilvan/polevoy-backups`). `GH_TOKEN` in jobs is the built-in `github.token`.
- Device `localStorage` keys: `pm.connection`, `pm.mode` (`local`), `pm.localUser`, `pm.authCached`, `pm.admin.<projectId>`, `pm.lang`; `pz.sync.*` sync marks; `pz.reads`, `pz.writes` daily counters; `pz.layers.<id>`, `pz.planView.<projectId>` (plan view memory, from stage 8), `pz.planCameras` (`off` — «Значки фото» are hidden), `pz.theme`, `pz.currentProject.*`, `pz.urgentShown.<uid>` (the day of the last morning window), `pz_gtoken` (Google token); `pz.log.v1` event log. NAS copy (ticket 4.4): `pocketbase_auth` (the PocketBase SDK's saved sign-in), `pz.pbOauth` (the manual Google code flow until the return), `pm.admin.pb` (the administrator). NAS copy (ticket 4.5): IndexedDB `pm-pb` (local copy and write queue: stores `docs`, `queue`, `meta`, `history`). NAS copy (ticket 4.9): `pm.pbGoogleClient` (the owner's Google Client ID from `auth-methods`). NAS copy (ticket 13.6): IndexedDB `pm-files` (photos: stores `rows`, `pics`). NAS copy (ticket 13.12): IndexedDB `pm-originals` (the untouched shots, 7 days: stores `rows`, `pics`). NAS copy (ticket 12.3): `pz.push` (this phone asked for reminders; its subscription).
- Known test failures on the owner's PC: none (KI-1 and KI-2 fixed in ticket 1.1). The PocketBase server tests are skipped there until `node tools/pb-dev.mjs fetch` has been run once.
- Users (2026-11-28): the owner is the only user; no helpers yet. The owner's second, test Google address is a member but not needed — nobody signs in with it, no check covers it.
- Owner's documents outside GitHub, in the claude.ai project «Менеджер проектов»: old plans, the AppSheet functional description, the old Apps Script, reference point files by drawings.

## Gotchas

- Reminders in a browser check: headless Chrome subscribes but shows no notification; a window with `--disable-features=NativeNotifications,SystemNotifications` does, and `getNotifications()` then lists them. PocketBase started from the system temp folder runs in dev mode (prints every SQL) and is too slow for a restore.
- The pool bot may commit to `main` on Mondays 09:00 UTC («Стартовый набор: обновлён из общего пула»): `git pull --rebase` before pushing.
- In `?mem=1` «🔄 Обновить всё сейчас» of «Для руководства» is not stubbed: it leaves the page for the real Google sign-in; check the sheet's content by tests.
- In `?mem=1` listeners are synchronous: real Firestore races (e.g. an old project snapshot dropping a new drawing) do not reproduce — reason them out in the code.
- `?mem=1&memPlan=1` opens the project «Test drawing»: a generated one-page PDF (`src/domain/testplan.js`) with 20 points at every plan look (five of them ready for checking, one with a cable fault), one unlinked and one hidden caption, a problem mark and an «ЭМ» door; «Test drawing 2» with 3 points (`FC/D-04`, `FC/C-30`, `FC/B-09-10`) and 4 points on no drawing (`FC/C-01`, `-02`, `-31`, `-32`), 27 in all; `?mem=1` alone has no drawing. The first drawing has the layers `A-WALL`, `A-DOOR`, `A-AREA-IDEN` (rooms FA-01, FA-02, FB-01 with FB-02, a corridor, a hall), the second none. The button «🔀 Одинаковые точки в разном виде: 1 — объединить» (FB/C-10 and FB/C-11 on one mark) is expected.
- Links inside a PDF on the iPhone (the owner's WhatsApp): the viewer keeps the zoom of the screen and puts the named place into the top left corner; a zoom asked for by the link is not carried out. So `problempdf.js` enlarges the sheet of the plan and aims a third of a screen before the point.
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
