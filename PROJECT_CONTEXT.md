# Project context

Current state only; budget 20,000 bytes (`wc -c`). Details of finished work live in `docs/history.md`. Updated: 2026-12-26.

## Next step

«Ревью 12» — stage 12 against `.scratch/12-report-todos-contacts/spec.md`, its eight tickets and `docs/coding-standards.md`. Model: Opus 5.6, effort xhigh (eight tickets, three complex).

With the owner: `.scratch/12-report-todos-contacts/nas-message-10.md` goes to the NAS project (schema 3, R-PB-10: outgoing HTTPS to the push services); its answer is one line in its next report.

Then stages 13 … 16 one after another, each from its own description to its review (the plan of 2026-12-24, ideas 016–029). Descriptions run on Opus 5.6 with effort high (the owner's choice).

The NAS project's report 8 is taken in (`.scratch/05-nas-move/nas-report-8.md`): the first Drive rename is in its log, memo § 3.11 corrected as it asked; nothing more is owed to it — the next message to it may say the § 3.11 wording was taken. Its Telegram watcher of «Проверка копий» comes in its own stage 5 (🟡 for any red run and for no run in 8 days; the owner gives its token «Actions: read-only» on `polevoy-backups` there); when it reports the watcher built, add that 🟡 to memo § 3.4. The weekly «Проверка копий» runs on its schedule, hours late (2026-12-13 and 2026-12-20 green; KI-28 closed). Waiting with the owner, not with a session: the account steps (memo § 5; not written into the repo). The helper step of the phone check (spec 5 § 6.5) is run by the first session after a helper joins.

Now: the NAS copy is the main one since 2026-12-04 10:58 Israel time (release 1.2.0; `schema` 4 since 2026-12-25, no migration after 3). Firebase is frozen at that export and is no longer a way back (owner, 2026-12-08; ADR 0023): «Server backup» and «Server tables» are disabled in GitHub Actions and stay so; «Export starter pool» reads the NAS export. A change with new migrations runs first on a copy of the real data on the PC (`docs/workflow.md`, NAS tickets). The NAS runs with `--automigrate=false` since 2026-12-05 15:32 UTC (`nas-report-6.md`). The agent's memory after drawing nights: peak 501 MiB of 1 GiB, the limit stays (`nas-report-7.md`). The base folder `2026-12-04_0839` is deleted from the NAS (it stays in the history of `polevoy-backups`).

Quick fixes «Правка: …» may come at any time; they do not change this step.

## State

- Version 1.2.0 live on the NAS copy and at https://kukilvan.github.io/project-manager-app/. Rollback points: `rollback-2026-11-09b` (checked by the owner on the phone), `rollback-2026-11-10` (before stage 1, the same code); `docs/rollback.md`.
- Stages 1–11 are done, each closed by its review with no fix round. What each one made, with the files: `docs/history.md` (the entries of the stage; a summary of stages 1–9 and of the quick fixes of ideas 011–013 in its entry of 2026-12-24 «State lines moved»).
- What new work leans on: users write to PocketBase only through `POST /api/pm/save` (stage 4, ADR 0019–0021, rules 14–15); after a push `node tools/nas-live.mjs` waits until the NAS serves the build (stage 5, ADR 0022, the address in `.nas-host`); filters are `multiFilter` buttons (stage 7, rule 13); problems on points are `problemMarks` (stage 6, ADR 0017); the management drawings and sheets are linked by row (stage 9, ADR 0024).
- Not checked by the owner: the fixes of «Ревью 9» on the real Drive, the fixes of «Ревью 10» and «Ревью 11» on the phone.
- Stage 10 done 2026-12-23: «Ревью 10» accepted (5 findings, all fixed now; no fix round; the fixes not checked on the phone). Checks and labels, ideas 014 and 015 in eight tickets, each checked by the owner on the NAS copy 2026-12-22…23 (ADR 0025): the state and the faults of every cat7 cable (`cablefaults.js`, `cableFaults`), the checks window (`checkround.js`, `checkrecord.js`, `views/checkswindow.js`), the fault window and the list «Проверки с ошибками», reports that count checks by cable without results, the time keypad (`timepad.js`), the fault lines of the management sheet, the guide. Details: `docs/history.md`.
- Stage 11 done 2026-12-25: «Ревью 11» accepted (5 findings: three fixed, KI-37 and KI-38 deferred; no fix round). Plan, search and rollback, ideas 017–020 in seven tickets, each checked by the owner 2026-12-24…25: two fingers on a drawing (`src/domain/gesture.js`), the plan screen in rows (`views/planmodal.js`, `planlayout.js`), one point search for every field (`pointsearch.js`, `views/searchfield.js`; coding standard 17), the funnel with the filters shared by «План» and «Точки» (`views/funnel.js`, `sharedfilters.js`; standard 13), works from «Точки» and the point card, «Откат записей» with the search (`historysearch.js`, `src/app/historyfind.js`) and «Удалённое» with «↩ Вернуть» (`deletedlist.js`, `mergedInto`). The time of a history search on the NAS is not known yet («Журнал событий»: «Поиск в истории (PocketBase): …»). Details: `docs/history.md`.
- Stage 12, ticket 12.1 checked by the owner on the NAS copy 2026-12-25: «➡️ Отправить» opens the phone's share window (`src/app/share.js`), a report with a gap is checked first (`src/domain/reportcheck.js`, `views/reportcheck.js`), a deleted work keeps its name (KI-39, `workOf` in `context.js`).
- Ticket 12.2 accepted by the owner on the NAS copy 2026-12-25 (build 2026-12-25 15:23): urgent to-dos (`src/domain/urgent.js`, `src/app/urgent.js`, `views/urgenttodos.js`), the circle on the tab, the end of the working day (`prefs.dayEnd`). The morning window came at the first opening on 2026-12-26 (the owner).
- Ticket 12.3 accepted by the owner on the NAS copy 2026-12-25 (build 2026-12-25 16:58): reminders by PocketBase's hooks (`pb/pb_hooks/pm/push.js`, `webpush.js`; ADR 0028), this phone's subscription (`src/app/pb/push.js`, `src/push-sw.js`), «Время напоминаний», the number on the icon; migration `pm_schema_3`. The first real morning reminder came 2026-12-26 07:30 (the owner).
- Quick fix checked by the owner on the iPhone 2026-12-25 (build 2026-12-25 17:25): «Время напоминаний» opens by «🔧» beside «➕ Добавить»; windows with a time or date field no longer scroll sideways.
- Ticket 12.4 accepted by the owner on the NAS copy 2026-12-25 (build 2026-12-25 20:03): «Ещё» → «👤 Контакты» (`src/domain/contacts.js`, `views/contacts.js`, the subcollection `contacts`) and the shared list «Роли» (`pool_roles`, `views/roles.js`; schema 4 without a migration; never in the starter pool).
- Ticket 12.5 accepted by the owner on the NAS copy 2026-12-25 (build 2026-12-25 20:48): on «Контакты» the address of the site, «🚗 Waze», a link to the point (project fields `address`, `place`, `mapLink`; `views/siteaddress.js`) and «Взять из другого проекта» (`views/contactcopy.js`).
- Ticket 12.6 accepted by the owner on the NAS copy 2026-12-25 (build 2026-12-25 21:13): on «Точки» one button «➕ Добавить точки» (`views/points.js`, the window of `views/menuwindow.js`: a group, one point, from a drawing); the number of points with a length is under the table of «Проект» (`lengthTotals` in `src/domain/points.js`).
- Ticket 12.7 accepted by the owner on the NAS copy 2026-12-25 (build 2026-12-25 21:29): the search with the funnel «▽» on «Что осталось», in the report's point picker, in «Какая это точка?» and on step 1 of a pull (`views/funnel.js`: `boxes` — ticks set from the start, never counted; rules `funnelState` in `src/domain/filters.js`); these lists follow the data while open; step 1 of a pull is built once.
- Ticket 12.8 accepted by the owner on the NAS copy 2026-12-26 (build 2026-12-26 05:37): the search with «▽» on «Проверки/Шилют», «Метраж» and «Поставить точки в панель» (`stepLine` in `views/searchfield.js`); a found point is chosen or framed only while typing (D18).
- Tests: 956 (76 of them against a real PocketBase), all pass on the owner's Windows PC and on the Linux deploy.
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
| 12 | Report, to-dos and contacts | review | 12 | 021, 022, 023, 030, 031 |
| 13 | Problems: PDF and photos | not started | 11 | 024, 025 |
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
- Device `localStorage` keys: `pm.connection`, `pm.mode` (`local`), `pm.localUser`, `pm.authCached`, `pm.admin.<projectId>`, `pm.lang`; `pz.sync.*` sync marks; `pz.reads`, `pz.writes` daily counters; `pz.layers.<id>`, `pz.planView.<projectId>` (plan view memory, from stage 8), `pz.theme`, `pz.currentProject.*`, `pz.urgentShown.<uid>` (the day of the last morning window), `pz_gtoken` (Google token); `pz.log.v1` event log. NAS copy (ticket 4.4): `pocketbase_auth` (the PocketBase SDK's saved sign-in), `pz.pbOauth` (the manual Google code flow until the return), `pm.admin.pb` (the administrator). NAS copy (ticket 4.5): IndexedDB `pm-pb` (local copy and write queue: stores `docs`, `queue`, `meta`, `history`). NAS copy (ticket 4.9): `pm.pbGoogleClient` (the owner's Google Client ID from `auth-methods`). NAS copy (ticket 12.3): `pz.push` (this phone asked for reminders; its subscription).
- Known test failures on the owner's PC: none (KI-1 and KI-2 fixed in ticket 1.1). The PocketBase server tests are skipped there until `node tools/pb-dev.mjs fetch` has been run once.
- Users (2026-11-28): the owner is the only user; no helpers yet. The owner's second, test Google address is a member but not needed — nobody signs in with it, no check covers it.
- Owner's documents outside GitHub, in the claude.ai project «Менеджер проектов»: old plans, the AppSheet functional description, the old Apps Script, reference point files by drawings.

## Gotchas

- Reminders in a browser check: headless Chrome subscribes but shows no notification; a window with `--disable-features=NativeNotifications,SystemNotifications` does, and `getNotifications()` then lists them. PocketBase started from the system temp folder runs in dev mode (prints every SQL) and is too slow for a restore.
- The pool bot may commit to `main` on Mondays 09:00 UTC («Стартовый набор: обновлён из общего пула»): `git pull --rebase` before pushing.
- In `?mem=1` listeners are synchronous: real Firestore races (e.g. an old project snapshot dropping a new drawing) do not reproduce — reason them out in the code.
- `?mem=1&memPlan=1` opens the project «Test drawing»: a generated one-page PDF (`src/domain/testplan.js`) with 20 points at every plan look (five of them ready for checking, one with a cable fault), one unlinked and one hidden caption, a problem mark and an «ЭМ» door; «Test drawing 2» with 3 points (`FC/D-04`, `FC/C-30`, `FC/B-09-10`) and 4 points on no drawing (`FC/C-01`, `-02`, `-31`, `-32`), 27 in all; `?mem=1` alone has no drawing. The button «🔀 Одинаковые точки в разном виде: 1 — объединить» (FB/C-10 and FB/C-11 on one mark) is expected.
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
