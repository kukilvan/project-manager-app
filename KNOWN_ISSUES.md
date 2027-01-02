# Known issues

Bugs decided not to fix now, and rare cases where the app can go wrong (source data, races, network failures, unusual settings) — whoever found them: review, check, tests or the owner.

- Recorded in the same session it was found, never only in chat.
- IDs `KI-<n>` go in order and are never reused.
- Fixed: the entry stays, its status becomes `fixed (test: …)`, and the index row changes too.
- Each stage description pulls in the open entries that fit its stage.
- Before final polishing, every open entry gets a test.
- Sessions read the index; a full entry is found by its `## KI-<n>` heading.

## Index

| ID | Title | Where | Status | Fix in |
|---|---|---|---|---|
| KI-1 | i18n tests import a Windows path without `file://` | `tests/i18n.test.js` | fixed | stage 1, ticket 1.1 |
| KI-2 | open-rules test fails on CRLF checkout | `tests/domain.test.js`, `src/domain/openrules.js` | fixed | stage 1, ticket 1.1 |
| KI-3 | two same-code runs at once break each other | `tools/same-code.mjs`, `checkSite` | open | — |
| KI-4 | an editor's sort of the points sheet scatters section and empty rows | management sheet (Google Sheets), `src/domain/report.js` | open | — |
| KI-5 | a working day and a day off on one date after offline edits on two devices | `src/app/views/doh.js` (day form checks), `src/domain/month.js` | open | later: several crews (owner, 2026-12-24) |
| KI-6 | a conflicting Hebrew name merged into a shared list on two devices at once keeps the last write | `src/app/shared.js` (merge), `src/domain/shared.js` (`mergePlan`) | open | — |
| KI-7 | the translation coverage test sees string literals, not sentences built from parts (the half «catalog names show Russian in English» is fixed) | `tests/i18n-coverage.test.js` | open (catalog names fixed) | stage 7, ticket 7.7 (catalog names) |
| KI-8 | a database with rules older than stage 6 cannot read the shared lists: no merge, no seeding, no «rules out of date» toast, empty lists in a new project | `src/app/shared.js`, `listenPool` in `src/app/repo.js`, `firestore.rules` | fixed | stage 4, ticket 4.10 |
| KI-9 | the «⚠» list is one per phone, not per user: after another sign-in the previous account's refused writes show and «Повторить» sends them as the new user | `pz.rejected` in `src/app/repo.js` | fixed | stage 4, ticket 4.8 |
| KI-10 | on the NAS copy some texts still speak of Firebase: guide lines (connect link, «Где хранятся данные», publishing rules, Drive «only its own files») and the toasts after a refused shared-list write or read | `src/app/views/guide.js`, `rejected` and `unreadable` in `src/app/shared.js` | fixed | stage 4, «Ревью 4» |
| KI-11 | after an abandoned Google redirect on iPhone, a later start runs the waiting Drive action with an expired token and goes to Google unasked | `createShell` in `src/app/shell.js` (`pz_gsync_pending`) | open | — |
| KI-12 | on the NAS copy without a Client ID from the server, the shared client is used, and Google likely refuses the NAS address (`redirect_uri_mismatch`) | `getToken` in `src/app/google.js`, `src/app/pb/drive.js` | open | — |
| KI-13 | on the Firebase and on-device copies the Google token stays after sign-out: another account within the hour uses the previous account's Drive | `logout` in `src/firebase.js`, `pz_gtoken` | open | — |
| KI-14 | in winter the 07:20 UTC retry of the night sheets runs before the Firestore quota resets (08:00 UTC), so a night run that failed on the quota fails again | `.github/workflows/server-tables.yml` (cron `20 7 * * *`) | open | — |
| KI-15 | NAS jobs run before the switch-over write over the live files: management sheets, the Drive zip and the backup repository, with the NAS's test data | `scripts/nas-jobs.mjs`, `docs/nas-requirements.md` (R-JOB-1) | fixed | stage 5, ticket 5.4 |
| KI-16 | the way back into Firebase is close to the free plan's 20,000 writes a day and a cut run starts over | `runFirestoreRestore` in `scripts/server-backup-lib.mjs` | closed: not needed | stage 5, ticket 5.4 |
| KI-17 | on Windows a test of the job runner fails now and then: a rename in the temporary folder is refused (`EPERM`) | `recordState` in `scripts/nas-jobs.mjs`, `tests/nas-jobs.test.js` | open | — |
| KI-18 | on a new device of the NAS copy the lists answer empty until the first read: a door configuration chosen in that moment can overwrite its shared-pool entry | `listenPool` in `src/app/pb/backend.js`, `useDoorCfg` in `src/app/doorpool.js` | open | — |
| KI-19 | on the NAS copy a request whose answer was lost is sent again and can put back an older value over another phone's change made in between | `src/app/pb/sender.js`, `src/domain/pbqueue.js` (resend), `pb/pb_hooks/pm.pb.js` | open | later: several crews (owner, 2026-12-24) |
| KI-20 | the administrator's pool inbox stays empty for the run when the administrator became known after the start (a new device, `/api/pm/admin` slower than 6 s) | `startPool` in `src/app/pool.js`, `listenInbox` in `src/app/pb/backend.js` | open | — |
| KI-21 | without a project the guide does not open: ☰ → «📖 Как пользоваться приложением» shows «У вас пока нет проекта» | `content` in `src/app/shell.js` | fixed | quick fix «Правка: мелочи» (idea 016) |
| KI-22 | on the NAS the backup repository keeps 15 days, not ≈ 30: 15 kept folders, one a night instead of one every 2 days | `KEEP_BACKUPS` in `scripts/server-backup-lib.mjs` | fixed | stage 5, ticket 5.2 |
| KI-23 | the Drive copy's file name and `ВОССТАНОВЛЕНИЕ.md` say «каждые 2 дня»; on the NAS the copy is written every night | `DRIVE_FILE_NAME` in `scripts/drive-backup-lib.mjs`, `ВОССТАНОВЛЕНИЕ.md` | fixed | stage 5, ticket 5.2 |
| KI-24 | after a restore of the JSON export onto a new server the users get new ids, so writes still waiting on the phones stay unsent | `writeRestore` in `scripts/pb-restore.mjs`, the queue's `uid` in `src/app/pb/sender.js` | open | — (owner: the NAS-lost case is not considered) |
| KI-25 | a new work, problem or type in the shared pool without an English name stops the deploy after the Monday pool bot: the NAS gets no builds | `src/data/starter-pool.json`, `tests/catalog-en.test.js` | fixed | quick fix «Правка: выпуск не ждёт перевода» |
| KI-26 | the history test of the NAS backend failed once in CI: a save and a rollback in the same millisecond have equal `at`, so «newest first» is not decided | `tests/pbbackend.test.js` (edge case 21), `mergeHistory` in `src/app/pb/backend.js` | fixed | the same quick fix as KI-25 |
| KI-27 | the row links of a management PDF someone downloaded earlier are a few rows off after points are added, removed or renamed | management drawings, `src/domain/rowlinks.js` | open | — |
| KI-28 | the first scheduled «Проверка копий» (Sunday 2026-12-13 04:17 UTC) had not started 13 hours later | `tools/check-copies.yml` in `polevoy-backups` | closed | GitHub starts the schedule hours late |
| KI-29 | on the iPhone, with the keyboard open, the top of a note (title, «✓ Готово») and of a tall window (its name and ✕) is under the status bar | `src/style.css` (`:root.kb .noteed`, `:root.kb .sheet`), `noteEditor` in `src/app/views/todos.js` | fixed | quick fix «Правка: заголовок заметки» |
| KI-30 | a later «Кивун камер» (a work of the type «Проверка») hides a failed cable check: the point is no longer «Неисправна» | `checkResult` in `src/domain/compose.js` and `src/domain/status.js` | fixed | stage 10, ticket 10.1 |
| KI-31 | two devices that start the same day of a project offline make two days of one date, each with its own report | `dayForm`, `entryForm`, `batchForm`, `markShilutForPoints` in `src/app/views/doh.js` | open | later: several crews (owner, 2026-12-24); the checks window of stage 10 avoids it for its own taps |
| KI-32 | after a point merge a check recorded in «Правка» for one single counts for every cable of the double | `mergeOps` in `src/domain/merge.js` | open | — |
| KI-33 | singles merged into an existing double that has fewer cables than its label says: the check of the missing cable is not seen until the count is fixed | `cableMover` in `src/domain/merge.js` | open | — |
| KI-34 | the English and Hebrew screens may change the owner's own text: «обрыв на 27 м» in a note showed with a Hebrew unit | `src/i18n/index.js`, text nodes without `data-notr` | open | — |
| KI-35 | in the Hebrew pages of a PDF two numbers with no Hebrew word between them come out in a wrong order | `visualOrder` in `src/tohnit/hebrew.js` | fixed | ticket 13.4 |
| KI-36 | the point card shows the word «null» above «➕ Добавить работу на эту точку» when the point has no cable faults | `pointCard` in `src/app/views/points.js` | fixed | ticket 11.5 |
| KI-37 | an entry deleted before a point merge comes back on the removed points, not on the kept one | `returnEntry` in `src/domain/deletedlist.js`, `mergeOps` in `src/domain/merge.js` | open | — |
| KI-38 | the day's time of «Шилют» that went into another day with a return is not seen by «Время за день» there | `dayTimeId` in `src/domain/checkrecord.js`, `returnDay` in `src/domain/deletedlist.js` | open | — |
| KI-39 | a report line of a work deleted from the list reads «undefined 2 undefined» | `workLine` in `src/domain/doh.js`, `buildContext` in `src/domain/context.js` | fixed | ticket 12.1 |
| KI-40 | Israel's summer time is a rule in the code: if the law changes, reminders and deadlines are an hour off until an update | `israelOffset` in `src/domain/urgent.js` (and its copy for the hooks) | open | when the law changes |
| KI-41 | a role renamed and then deleted shows its former name on contacts not saved in between | `roleOf` in `src/domain/contacts.js` | open | — |
| KI-42 | an invisible direction mark (U+200E, U+200F) in a Hebrew text is drawn in a PDF as a gap or a box | `visualOrder`, `drawHe` in `src/tohnit/hebrew.js` | fixed | ticket 13.4 |
| KI-43 | a restore from the JSON export brings back the records of photos, not their files | `scripts/pb-restore.mjs`, the collection `files` | fixed | ticket 13.9 |
| KI-44 | the drawing is squeezed out of shape when something opens over it or its window changes | `createViewer` in `src/app/views/planview.js` | fixed | stage 13, ticket 13.15 |
| KI-45 | when only the archives of photos fail, the whole `backup` counts as failed: after 26 hours the NAS tells the owner there is no copy outside the home, which is not true | `runBackup`, `recordState` in `scripts/nas-jobs.mjs` | open | — (owner, 2027-01-01: left for now) |
| KI-46 | two jobs of the NAS that end in the same moment can put one record of `state.json` back to its old value | `recordState` in `scripts/nas-jobs.mjs` | open | — |
| KI-47 | a deploy run stands still in the tests: one test process does not end, most likely `pb-backend.test.js` (seen twice on 2027-01-02) | `tests/pb-backend.test.js`, `npm test` | open (guarded: time limits) | when it happens again |

## Entries

Entry format:

```text
## KI-<n>. <title>

- Where: file and function.
- What's wrong: one or two sentences.
- How to reproduce: concrete input or state, and what comes out.
- Likelihood / impact:
- Status: open | fixed (test: …)
- Found: date, by what (review, check, owner).
```

## KI-1. i18n tests import a Windows path without `file://`

- Where: `tests/i18n.test.js`, the helper that writes a temp module and calls `import(file)`.
- What's wrong: `import()` gets a plain absolute path; on Windows Node needs a `file://` URL (`pathToFileURL`).
- How to reproduce: `npm test` on Windows → «i18n: английский» and «i18n: иврит» fail with `ERR_UNSUPPORTED_ESM_URL_SCHEME`, protocol `c:`.
- Likelihood / impact: always on Windows; test-only, the app and the Linux deploy are unaffected.
- Status: fixed (test: «i18n: английский», «i18n: иврит» pass on Windows) — 2026-11-10, ticket 1.1: the test imports `pathToFileURL(file).href`.
- Found: 2026-11-10, adoption (first run on the owner's PC).

## KI-2. open-rules test fails on CRLF checkout

- Where: the test «правила открытой версии: без вшитой почты, администратор из meta/admin»; `openRules` in `src/domain/openrules.js`.
- What's wrong: with `core.autocrlf=true` the rules files are checked out with CRLF; git stores them with LF and there is no `.gitattributes`; `openRules` inserts its own lines joined with `\n`, so the generated text mixes CRLF and LF and differs from the CRLF `firestore.open.rules` (cause confirmed 2026-11-10, stage 1 description).
- How to reproduce: `npm test` on Windows with `core.autocrlf=true` → that test fails.
- Likelihood / impact: always on this PC; test-only, the deploy runs on Linux with LF.
- Status: fixed (test: «правила открытой версии: без вшитой почты, администратор из meta/admin» passes on Windows) — 2026-11-10, ticket 1.1: `.gitattributes` keeps both rules files LF on every checkout.
- Found: 2026-11-10, adoption.

## KI-3. Two same-code runs at once break each other

- Where: `tools/same-code.mjs`, `checkSite` and `cleanUp`.
- What's wrong: check 2 always uses the same temp folder (`<OS temp>/pm-same-code`) and first removes what is there, so that a crashed run leaves nothing behind (spec 01-code-docs, section 11). A second run started while the first is building removes the first run's worktree and outputs.
- How to reproduce: two sessions (e.g. two worktrees) run `node tools/same-code.mjs` within the same minute → one of them fails with exit 2 (build or git error) or reports missing files.
- Likelihood / impact: rare (sessions run one step at a time; a quick fix runs the tool only for a comment-only change); the run fails or gives a wrong report — run it again alone. Fix when it happens: a per-run temp folder (`mkdtemp`) plus removal of stale `pm-same-code-*` folders older than an hour.
- Status: open
- Found: 2026-11-15, «Ревью 1» (standards pass).

## KI-4. An editor's sort of the points sheet scatters section and empty rows

- Where: the points sheet of a management file; sections come from `sectionRows` in `src/domain/report.js`.
- What's wrong: when someone with edit access sorts the sheet (Data → Sort range), the section heading rows and the empty rows between sections move with the points and end up scattered, until the next rebuild.
- How to reproduce: open the management sheet with edit rights, select the points, sort by any column → section rows are mixed into the points.
- Likelihood / impact: rare (the sheet is for reading; a viewer's sort or filter is temporary and only theirs, so other people do not see it); cosmetic and temporary. In the same window the row links of the management drawings open other rows (stage 9). Workaround: change anything in the app or wait for a data change, the next refresh writes the sheet again from scratch. Not fixed because rebuilding on every press of «Обновить» would cost a full rewrite even when nothing changed (ADR 0009).
- Status: open
- Found: 2026-11-16, spec 3 (§9).

## KI-5. A working day and a day off on one date after offline edits on two devices

- Where: the day form checks in `src/app/views/doh.js` (`dayConflict` in `src/domain/dayoff.js`), `workdaysReport` in `src/domain/month.js`.
- What's wrong: the clash check between a working day of one project and a day off of another reads the days the device already has. When two devices edit offline (project A: a working day on a date; project B: a day off on the same date) and then sync, both days exist and nothing stops them.
- How to reproduce: device 1 offline — project A, a working day for 05.11; device 2 offline — project B, a day off for 05.11; both go online. «Месяц» shows both blocks; the working day counts, the day off is also listed and counted in «выходных».
- Why not fixed now: the clash is only visible after sync; a fix would need a server rule or a repair pass. The month report stays readable and the working day is counted, so the employer's figures are right. The owner can turn the day off back into a working day or delete it.

## KI-6. A conflicting Hebrew name merged into a shared list on two devices at once keeps the last write

- Where: the one-time merge of the old project lists into `pool_delayReasons` / `pool_culprits` — `src/app/shared.js` (the run) and `mergePlan` in `src/domain/shared.js`.
- What's wrong: each device plans the merge from its own server read. When two devices merge at the same time, both see a pool item with empty Hebrew (or an absent item) and both write their project's Hebrew for the same name; the write that reaches the server last wins. The other Hebrew is not listed as a conflict in either event log.
- How to reproduce: two projects with the same reason and different Hebrew, neither merged; two devices of different members open the app at the same moment, each on a project of its own.
- Why not fixed now: it needs a transaction per item, and it happens only during the one-time merge. Nothing is lost: the old project lists still hold both names, and the Hebrew can be fixed in «Выпадающие списки» by hand.

## KI-7. The translation coverage test sees string literals, not sentences built from parts

- Where: `tests/i18n-coverage.test.js` (through `scripts/i18n-extract.mjs`); the catalogs `src/domain/seed.js`, `src/domain/problems.js`, the colour names in `src/domain/rack.js`.
- What's wrong: the test checks every Russian literal, so a sentence assembled at run time from pieces (`` `${label} ×${n}` ``, `` `${action}: ${name}` ``) passes while the screen can show a mix of Russian and the other language. Found on screen at ticket 6.7: a trailing « ×3» (fixed in `tr()`), the history rows «создал: Точка …» in Hebrew (fixed with `tr()` per part). Names that are data of a catalog (the example problems, the colour names) had a Hebrew name of their own but no English one, so the English UI showed them in Russian («default (зелёный)», the groups «Замок», «Доступ») — fixed, see Status.
- How to reproduce: any new sentence built with `+` or a template of translated parts without `tr()` on each part. (An own catalog item without `nameEn` shows its Russian name in English by design, spec 7 § 5.2.)
- Likelihood / impact: every new UI line built from parts; a few Russian words in a translated screen, nothing breaks.
- Status: open (catalog names fixed — test: «every built-in name reads in English with no Cyrillic letters» in `tests/catalog-en.test.js`; 2026-11-21, stage 7 ticket 7.7: example problems and colour names translated, own English names `nameEn`, review 7). The sentences-built-from-parts half stays open. 2027-01-02 note: the live page's own texts (`src/live/texts.js`) were checked at ticket 14.6 — every sentence there is whole in three languages, and `src/live/` has no other Russian string.
- Found: 2026-11-19, screen check of ticket 6.7.

## KI-8. A database with rules older than stage 6 cannot read the shared lists

- Where: `src/app/shared.js` (merge, seeding, the toast «Общий список не записался: правила базы устарели…»), `listenPool` / `deltaListen` in `src/app/repo.js`; the rules come from `firestore.rules` (`firestore.open.rules` for the open edition).
- What's wrong: the rules have no catch-all read rule, so in a database whose rules were pasted before ticket 6.2 the listeners of `pool_delayReasons`, `pool_culprits` and `pool_problems` fail with `permission-denied`. `startShared` then never sees the three lists loaded, so it neither merges the old project lists nor seeds the defaults, and the «rules out of date» toast of spec § 2.4 never shows (it is tied to a rejected write, and nothing is written). A project created there gets no delay reasons and culprits (`createProject` no longer copies them); old projects keep offering their own lists. What the person sees is the red «⬇ ошибка» badge; tapping it names the three pool collections with `permission-denied`.
- How to reproduce: a colleague's own database with the rules of 2026-11-17 or older; open the app after ticket 6.2; create a project; open «Причины задержки точек».
- Likelihood / impact: only a colleague with their own database who has not pasted the new rules; the owner's database has them since 2026-11-18. Empty pickers in new projects until «Подключение к базе» → «📋 Скопировать правила» is done in that database's Firebase console.
- Why not fixed at once: the fix changes the sync core, `?mem=1` could not show it then, it is rare and has a plain remedy.
- Status: fixed (test: «startShared, memory backend with a denied pool (?memPoolDenied=1): one long toast, no merge, no seeding (KI-8)» in `tests/shared.test.js`; 2026-11-27, stage 4 ticket 4.10: `listenPool` takes `onError`, `startShared` stops the merge and seeding and shows «Общие списки не читаются: правила базы устарели…» once). The empty pickers stay until the fresh rules are published. Test mode `?mem=1&memPoolDenied=1`.
- Found: 2026-11-19, review 6.

## KI-9. The «⚠» list is one per phone, not per user

- Where: `pz.rejected` in `src/app/repo.js` (`addRejected`, `noteRejected`, `retryRejected`), shown by the «⚠» badge; both the Firebase and the NAS copy.
- What's wrong: refused writes are kept per device. After another account signs in on the same phone, the previous account's refused writes still show in «⚠», and «🔁 Повторить» sends them with the new account's sign-in (the documents keep the first person's `updatedBy` stamps).
- How to reproduce: user A has a write in «⚠» (for example after being removed from a project); A signs out, B signs in on the same phone; «⚠» shows A's write; «Повторить» sends it as B.
- Likelihood / impact: only a phone shared by two accounts with a refused write left; a wrong author stamp or a second refusal, nothing is lost.
- Status: fixed (test: «⚠» per account (KI-9) in `tests/pbstate.test.js` and `tests/pbqueue.test.js`) — 2026-11-27, ticket 4.8: each item keeps its `uid`; the badge, the list and «🔁 Повторить» take only the signed-in account's items. Items saved before have no owner and show to everyone.
- Found: 2026-11-27, ticket 4.5 (note), decided in ticket 4.7.

## KI-10. Firebase texts on the NAS copy

- Where: `SECTIONS` in `src/app/views/guide.js` (sections `project`, `base`); `rejected` and `unreadable` in `src/app/shared.js` (since ticket 4.10 a refused read of a shared list — 403 — also says to paste fresh rules into Firebase).
- What's wrong: the NAS copy has the section «Домашний сервер», but other guide lines still describe «Ссылка для подключения», «Своя база» (Firebase) and publishing rules; a refused write of a shared list says the rules must be updated in Firebase; «Где хранятся данные» says Google Drive access covers only the app's own files, while on the NAS copy the app asks for the whole Drive and Sheets (ticket 4.9).
- How to reproduce: NAS build → ☰ → «📖 Как пользоваться приложением» → «Проект: создать, пригласить коллег» → «Подробнее» names the connect link, which this copy does not have.
- Likelihood / impact: always for the guide lines, rare for the toast; a colleague may look for a button that is not there.
- Why not fixed now: spec 4 asks for one new section only; the other lines need new texts the owner has not seen. Ticket 4.15 wrote the switch-over texts (`ПЕРЕЕЗД.md`) and changed only the section «Домашний сервер»; proposed for «Ревью 4».
- Status: fixed (test: `tests/i18n-coverage.test.js` covers the new texts; checked in the browser pane on the NAS build) — «Ревью 4», 2026-11-28: on the NAS copy the guide has no Firebase section «Где хранятся данные», «Проект» names the card «Как подключить коллегу», «Домашний сервер» got «Подробнее» (data, colleagues, Drive access); the two shared-list toasts point at «⚠» and the administrator.
- Found: 2026-11-27, ticket 4.8.

## KI-11. A waiting Drive action runs with an expired Google token

- Where: `createShell` in `src/app/shell.js`, the block that resumes `pz_gsync_pending`.
- What's wrong: it checks that `pz_gtoken` exists, not that it is still valid. If the user left Google's page without finishing, `pz_gsync_pending` stays; the next start with an old token runs the action, `getToken` finds the token expired and sends the page to Google again.
- How to reproduce: iPhone, at least one earlier Drive access; after an hour press a Drive button, leave Google's page without agreeing (close it and open the app from the icon). The app goes to Google by itself once its project is loaded.
- Likelihood / impact: rare; one unexpected Google page, nothing is lost.
- Why not fixed now: found while reading the flow in ticket 4.9, which keeps the Google flows as they are; the likely fix is `storedTokenValid()` in that check.
- Status: open
- Found: 2026-11-27, ticket 4.9 (reading the code, not reproduced).

## KI-12. The shared-client fallback on the NAS address

- Where: `getToken` in `src/app/google.js`, `createNasGoogle` in `src/app/pb/drive.js`.
- What's wrong: without a Client ID from the server the NAS copy uses the app's shared client (spec 4 § 3.8). Its Google settings were not given the NAS address, so Google would show `redirect_uri_mismatch` instead of asking for access.
- How to reproduce: NAS copy on a phone with no `pm.pbGoogleClient` while `auth-methods` does not answer (or has no Google provider), then a Drive button.
- Likelihood / impact: very rare (the ID is read at every start, and signing in needs the server); Drive fails until the app is opened with the server reachable. Not checked against Google.
- Status: open
- Found: 2026-11-27, ticket 4.9.

## KI-13. The Google token stays after sign-out

- Where: `logout` in `src/firebase.js` and the on-device mode; `pz_gtoken` in `localStorage`.
- What's wrong: signing out does not forget the Google Drive token. Another account signing in on the same device within the token's hour uses the previous account's Drive and Sheets. The NAS copy forgets it when another user signs in (ticket 4.9).
- How to reproduce: Firebase copy: user A makes a management sheet, signs out, user B signs in and presses a Drive button within an hour: no Google question, A's Drive is used.
- Likelihood / impact: only a device shared by two accounts; files land in or are read from the other person's Drive.
- Status: open
- Found: 2026-11-27, ticket 4.9 (reading the code, not reproduced).

## KI-14. The winter retry of the night sheets comes before the quota reset

- Where: `.github/workflows/server-tables.yml`, the retry cron `20 7 * * *` and its comment «right after the daily Firebase quota reset (midnight Pacific time)».
- What's wrong: the Spark read quota resets at midnight Pacific time: 07:00 UTC in summer (PDT), 08:00 UTC in winter (PST). In winter the retry at 07:20 UTC runs with the old day's quota, so when the 00:00 UTC run failed because the quota was used up, the retry fails too and the sheets wait a whole day. The server backup at 08:30 UTC is after the reset in both seasons.
- How to reproduce: seen 2026-11-27: a hand-started «Server backup» at 21:14 UTC stopped with `8 RESOURCE_EXHAUSTED: Quota exceeded` after the scheduled backup (18:20 UTC) and a hand-started «Server tables» (21:13 UTC) had used the day's reads; a night run before 08:00 UTC on that quota fails the same way.
- Likelihood / impact: only on days the read quota runs out (heavy use, extra hand runs); the sheets and «PDF с номерами» are a day late. No data is lost. Fix: retry at 08:20 UTC all year (also after the summer reset), or move to the NAS (stage 5) where there is no quota.
- Status: open
- Found: 2026-11-27, ticket 4.11 (owner-approved hand runs of «Server backup» and «Server tables»).

## KI-15. NAS jobs before the switch-over write over the live files

- Where: `scripts/nas-jobs.mjs` (`tables`, `backup`, `catch-up`) run on the NAS while the Firebase copy is still the main one; R-JOB-1 of `docs/nas-requirements.md` does not say from when.
- What's wrong: a NAS loaded with a copy of the owner's data holds the same sheet and drawing file ids and uses the same service account, so `tables` writes the NAS data into the real management sheets, rack tables and «PDF с номерами». `backup` replaces the contents of the owner's Drive zip and adds folders to `polevoy-backups`, where the newest folder feeds the weekly starter pool and the GitHub Drive step, and daily folders push Firebase ones out of the 15 kept. The Firestore delta backup passes NAS copies over (ticket 4.12).
- How to reproduce: restore a backup into the NAS, change a point there, run `nas-jobs.mjs tables`: the management sheet shows the NAS value until the next night run on Firebase.
- Likelihood / impact: only if the jobs are switched on or tried before the switch-over with the real secrets; management sees wrong data, the off-site copies hold test data (Drive keeps earlier versions ≈ 30 days). Until then: do not run the jobs with the real data and Google key; for a trial use a separate `BACKUP_REPO` and a test project.
- Status: fixed (the move is done: the jobs got the real secrets only from the switch-over on, 2026-12-04; ticket 5.4)
- Found: 2026-11-27, ticket 4.12 (reading the job code). 2026-11-28, ticket 4.14: the go / no-go list of `docs/nas-move-rehearsal.md` keeps the jobs off until the switch-over; how the two off-site copies are proven before it is for ticket 4.15. 2026-11-28, ticket 4.15: decided — real secrets only from the switch-over on, the off-site copies are proven that day (R-JOB-1, R-BAK-2 of the NAS document); the app's own Google buttons on a trial NAS copy with real data write over the live files too, the owner is told in `ПЕРЕЕЗД.md` § 7.1. Nothing in code prevents either; closes when the move is done.

## KI-16. The way back into Firebase against the free write limit

- Where: `runFirestoreRestore` in `scripts/server-backup-lib.mjs` (`scripts/server-restore.mjs`), R-MOVE-2 of `docs/nas-requirements.md`.
- What's wrong: the way back writes every document of the NAS export: 17,148 on the data of 2026-11-27, and history grows by thousands of entries a month. The Spark plan allows 20,000 writes a day. A run cut by the quota or the network starts again from the first document with `--force` and spends the same writes.
- How to reproduce: restore an export of more than 20,000 documents into a Spark database: the batch over the limit fails with `RESOURCE_EXHAUSTED`; the next day's run begins at 1 (not reproduced against Firebase).
- Likelihood / impact: only if the move is undone, more and more likely a few weeks after it; the return to Firebase takes more than a day or does not finish. Ways out: continue from a given position, write only what changed since the switch-over, or switch the project to the paid plan for that day.
- 2026-12-05, the NAS project's R-MOVE-3 report (its KI-50): the switch-over was on 2026-12-04 from the Firebase export `2026-12-04_0839` (≈ 17,550 documents), the data grows by hundreds a week, so from about January 2027 one free day is not enough; until a fix the NAS guide puts the Firebase project on the paid plan for the day of the way back. Firebase has not been written since the switch-over (its jobs are disabled), so it still holds exactly that export: the way back can write only the difference between the newest NAS export and `2026-12-04_0839`, computed from the two folders with no Firestore read. That folder leaves the working tree of `polevoy-backups` with `KEEP_BACKUPS` (15 nightly folders: about 2026-12-19; it stays in the repository's history and must be kept findable). Since 2026-12-05 the NAS keeps a copy of it outside the agent's clone, equal to commit `f39adfa` of `polevoy-backups`, until this repo says the way back no longer needs it (`.scratch/05-nas-move/nas-report-6.md`).
- Status: closed: not needed (ADR 0023: the way back into Firebase is no longer developed; `server-restore.mjs` stays an untested last resort that needs the paid plan for the day; ticket 5.4)
- Found: 2026-11-28, ticket 4.14 (the rehearsal's export, counted).

## KI-17. A refused rename of `state.json` on Windows

- Where: `recordState` in `scripts/nas-jobs.mjs` (writes a temporary file and renames it over `state.json`), the test «state.json: …» of `tests/nas-jobs.test.js`.
- What's wrong: `fs.renameSync` over an existing file threw `EPERM` once in a full run of `npm test`; the next run passed. Probably another program (an antivirus) held the file for a moment.
- Seen again: 2026-12-26, ticket 13.4, twice in 10 runs of `tests/nas-jobs.test.js` on that ticket's branch, both while other work kept the PC busy: once in «state.json: …», once in «backup with no clone and GitHub down», where the test itself renames the folder `remote.git`. Six runs in a row passed on the branch and six on `main`.
- Seen again: 2026-12-27, ticket 13.6, twice in 10 runs, both while other tests ran beside it: the same two tests. Six runs one after another passed.
- Seen again: 2027-01-02, ticket 14.1, once in a full run beside a build, in the new test «runner: a failure is exit code 1…» of `tests/live-job.test.js` (the exit code was right, `state.json` still held the last success); six runs at once passed.
- Seen again: 2027-01-02, ticket 14.5, once each in two full runs one after another, in other tests of the same kind (server tests on a busy PC): `tests/pb-live.test.js`, line 137 (the packs of a page came as an empty list), and `tests/pb-files.test.js`, `filesOnDisk` (ENOENT: PocketBase removed a folder while it was being read). The third full run passed whole (1273 of 1273).
- How to reproduce: not at will.
- Likelihood / impact: rare, on the owner's PC only; the jobs run on Linux (the NAS), where a rename over an open file works.
- Status: open
- Found: 2026-11-28, ticket 4.14.

## KI-18. Lists that answer empty before the first read on a new device of the NAS copy

- Where: `listenPool` in `src/app/pb/backend.js` (answers from the local copy at once; Firestore waits for the server while online), `useDoorCfg` in `src/app/doorpool.js`.
- What's wrong: until the first read a shared list looks empty. The starter set no longer trusts that (ticket 4.14), but a door configuration chosen in that moment is written into the shared pool as new: an entry with the same composition gets the project's name, and a deleted one comes back.
- How to reproduce: a new device of the NAS copy on a slow connection: choose a door configuration before the pool arrives (not reproduced).
- Likelihood / impact: very rare (seconds, once per device); one pool entry changed.
- Status: open
- Found: 2026-11-28, ticket 4.14 (reading the code). Ticket 4.15: `ПЕРЕЕЗД.md` and the guide section «Домашний сервер» ask to wait until «⬇» is gone.

## KI-19. A resend after a lost answer can undo another phone's change

- Where: the sender `src/app/pb/sender.js` (no answer in 60 s or a cut connection → back-off and the same request again), `classify`/`settle` in `src/domain/pbqueue.js`, the write route `pb/pb_hooks/pm.pb.js` (no memory of requests already applied).
- What's wrong: spec 4 counts every op as idempotent. That holds for one phone, but a `deep` or `fields` upsert sent again after another phone wrote the same field puts this phone's older value back: the request had reached the server, its answer was lost, and the resend comes after the other phone's write.
- How to reproduce: phone A saves a point; the tunnel drops right after the server's commit, before the answer; within the back-off (2–60 s) phone B changes the same field of that point; A resends — the server holds A's older value again (not reproduced, found by reading the code).
- Likelihood / impact: very rare (a lost answer and a change of the same field by another phone within a minute); one field of one record goes back to the earlier value on every phone. Firestore's write stream does not resend acknowledged writes. Fix: a request id the route remembers for a while (answered 200 without writing on a repeat).
- Status: open
- Found: 2026-11-28, «Ревью 4» (code review, F4).

## KI-20. The administrator's pool inbox empty when the administrator is known late

- Where: `startPool` in `src/app/pool.js` (subscribes to the inbox only when `isPoolAdmin()` at start, as on Firestore), `listenInbox` in `src/app/pb/backend.js` (decides `isAdmin()` once).
- What's wrong: a new device waits at most 6 s for `/api/pm/admin`; if the answer comes later, the session starts without an administrator and the administrator's «Входящие пула» stay empty until the app is opened again.
- How to reproduce: a new device of the owner (no `pm.admin.pb` yet) on a slow connection where `/api/pm/admin` takes over 6 s (not reproduced).
- Likelihood / impact: rare, the administrator only, once per new device; nothing is lost, a restart shows the inbox. Older than stage 4 on Firestore (`resolveAdmin` there has the same 6 s).
- Status: open
- Found: 2026-11-28, «Ревью 4» (code review, F5).

## KI-21. The guide does not open without a project

- Where: `content()` in `src/app/shell.js`: the no-project screen is returned before the `guide` screen is looked at.
- What's wrong: a user with no project yet (a new helper before accepting an invitation, a new database) taps ☰ → «Руководства» → «📖 Как пользоваться приложением» and sees «У вас пока нет проекта» with «Создать проект» instead of the guide; the screen title says «Как пользоваться приложением».
- How to reproduce: `?mem=1` (no project), ☰ → «Руководства» → «📖 Как пользоваться приложением».
- Likelihood / impact: every user without a project; the guide is out of reach exactly when a newcomer needs it (the tour still works). Older than stage 4. Fix: answer the `guide` screen (its general and glossary parts) before the no-project check; the manuals part may need the project's context.
- Status: fixed — quick fix «Правка: мелочи», 2026-12-24 (all three parts of the guide open without a project)
- Found: 2026-11-28, «Ревью 4» (seen while checking the guide in the browser pane).

## KI-22. The backup repository keeps 15 days on the NAS

- Where: `KEEP_BACKUPS = 15` in `scripts/server-backup-lib.mjs` (the cleanup after each `backup`, `pruneOld`).
- What's wrong: the number counts folders, not days. GitHub's «Server backup» wrote a folder about every 2 days, so 15 folders covered about 30 days; the NAS's `backup` writes one every night, so they cover 15. A fault noticed after more than two weeks has no copy from before it in `polevoy-backups` (the NAS's own PocketBase zips keep 14 nights, its snapshots 30 days; git history still holds the dropped folders).
- How to reproduce: the folders of `polevoy-backups` after 15 nights of the NAS job.
- Likelihood / impact: certain from about 2026-12-19; less depth of the off-site copy, nothing lost today. Fix: `KEEP_BACKUPS = 30` (≈ 30 days, 22 MB a folder; git keeps the history either way). The way back's base folder `2026-12-04_0839` (KI-16) must stay findable whatever the number.
- Status: fixed (test: `tests/server-backup.test.js`, «хранятся только последние 30 копий»; ticket 5.2)
- Found: 2026-12-05, the NAS project's R-MOVE-3 report (§ 7.1).

## KI-23. «Каждые 2 дня» in the Drive copy's name and in the restore guide

- Where: `DRIVE_FILE_NAME` in `scripts/drive-backup-lib.mjs` («Автокопия данных (обновляется каждые 2 дня).zip»), `ВОССТАНОВЛЕНИЕ.md` (the table of copies), `.github/workflows/server-backup.yml` (header comment).
- What's wrong: on the NAS the copy is written every night; the name and the guide still say every 2 days. The job finds the file by its name, so renaming it on Drive alone breaks the Drive step: the code and the owner's rename go together.
- How to reproduce: Google Drive → «Менеджер проектов»: the file's date changes every night.
- Likelihood / impact: cosmetic, but the restore guide is read in an emergency. Fix: a name without a period («Автокопия данных.zip», true on the NAS and on the way back) in the code and on Drive the same day, the guide's line corrected.
- Status: fixed (test: `tests/nas-jobs.test.js`, «Drive copy: a file of the old name is renamed by the upload…»; ticket 5.2: the job renames the file itself, so the owner does nothing; the rename on the real Drive is proven by the first night)
- Found: 2026-12-05, the NAS project's R-MOVE-3 report (§ 7.2).

## KI-24. Writes waiting on the phones after a restore onto a new server

- Where: `writeRestore` in `scripts/pb-restore.mjs` (creates every user anew, so PocketBase gives each a new id; the plan maps the old ids to the new ones), the write queue in `src/app/pb/sender.js` (sends only the items whose `uid` is the signed-in user's).
- What's wrong: when the NAS is lost and the newest JSON export is restored onto a new server, every person gets a new user id. A phone signs in again («Вход истёк» → Google), now as the new id; what it recorded while there was no server stays in its queue under the old id and is never sent. Restoring a PocketBase backup zip on the same NAS keeps the ids and is not affected.
- How to reproduce: restore an export with `pb-restore.mjs --write` into an empty PocketBase, let a phone with queued writes sign in to it: «⬆» stays, nothing reaches the server (reasoned from the code, not run).
- Likelihood / impact: only if the NAS is lost (fire, theft, a dead board) and the data comes back from the off-site copies; everything entered on the phones between the loss and the new server would have to be entered again. A fix is small: for a PocketBase export, create the users with their old ids (PocketBase 0.42.3 accepts a given 15-character id, alone and in a batch, and refuses a Firebase-style id with 400 — checked locally on 2026-12-08). Not planned: the owner does not consider the NAS-lost case (2026-12-08).
- Status: open
- Found: 2026-12-08, «Спека 5» (reading the restore tool and the queue).

## KI-25. A new name in the shared pool stops the deploy

- Where: `src/data/starter-pool.json` (rewritten every Monday by the pool bot from the NAS export), `tests/catalog-en.test.js` («every built-in name reads in English»), `.github/workflows/pages.yml`.
- What's wrong: the test counts the starter pool's names as built in. A work, problem or type the owner adds in the app without «Название (English)», and not in the translation dictionaries, fails it after the bot's commit. The deploy then fails for every later push: neither the GitHub site nor the release `nas-build` changes until someone adds the translation.
- How to reproduce: add a problem with a new Russian name, let «Export starter pool» run, look at «Deploy to GitHub Pages».
- Likelihood / impact: likely with every new name; no data is touched, but fixes do not reach the NAS, and a docs-only session does not see the red deploy. Happened 2026-12-07 22:31 UTC with five «Проблемы» texts (translations added in ticket 5.1). Fix to choose: the test holds only the names of the code (`seed.js`, examples) to the rule and reports pool names without failing.
- 2026-12-11, «Ревью 5» (F5): kept as it is. The failing test is what keeps the pool's names English for the owner's colleagues; every session that pushes waits for the deploy and `nas-live`, so it meets the red deploy before its own report, and the translations take minutes (`src/i18n/src/20-filters.json`, as in ticket 5.1). Nothing new reaches the NAS between the Monday bot and the next push anyway. Revisit if it blocks an urgent fix.
- 2026-12-22: again. «Нет таалот» (a description of the problem «Таштит») kept the deploy red from 2026-12-15 to 2026-12-22; translation added in the session of idea 013.
- 2026-12-24, decided with the owner (this overrides «Ревью 5»): names that people add in the app no longer stop a release. In `tests/catalog-en.test.js` the names of the code (`seed.js`, the example problems, label colors, door words) stay strict; names that come only from `starter-pool.json` are reported, not failed: a line per name in the test output and a warning on the run in GitHub Actions. Until such a name is translated the English UI shows it in Russian. The next session that pushes adds the translations to `src/i18n/src/20-filters.json`; `docs/workflow.md` («Self-check», step 5) gets a line about looking for that warning. Quick fix together with KI-26.
- 2026-12-24, done (quick fix «Правка: выпуск не ждёт перевода»): `tests/pool-names.js` reports the pool's names (a line in the test output, a warning annotation from its own step of `pages.yml`), `tests/catalog-en.test.js` holds only the names of the code.
- Status: fixed
- Found: 2026-12-08, ticket 5.1 (self-check).

## KI-26. A flaky history test: two entries in the same millisecond

- Where: `tests/pbbackend.test.js` («history: the server's entries merged with the phone's own …», the line `assert.equal(after[0].action, 'delete')`), `mergeHistory` in `src/app/pb/backend.js`.
- What's wrong: the test saves a point and rolls it back at once; both history entries get the same `at`, so which one is «newest» most likely depends on a tie in the sort (the cause is not proven: the failing run showed 'create' first, 'delete' expected).
- How to reproduce: run the test many times (`node --test tests/pbbackend.test.js`); it failed once on the Linux runner (deploy of 2026-12-09 06:30 UTC, a docs-only push), passed on the PC and on the next run. Again on 2026-12-23 17:31 UTC (the deploy of ticket 10.7, `'create' !== 'delete'`, the other 760 tests passed): no build until `gh run rerun <id> --failed`, which was green.
- Likelihood / impact: rare; a red deploy that a re-run clears. In the app a rollback is never in the same millisecond as the save it undoes, so users are not affected. Fix to choose: the test gives the two entries different times (a fake clock), or `mergeHistory` breaks a tie by the entry's order of creation.
- 2026-12-24: agreed with the owner, one quick fix with KI-25 («Правка: выпуск не ждёт перевода»).
- 2026-12-24, done: the cause is proven (with a frozen clock the test failed in 15 of 30 runs: equal `at`, and the random history ids decide the order). The test now has a clock that always moves on (0 of 30); `mergeHistory` is unchanged.
- Status: fixed
- Found: 2026-12-09, ticket 5.4 (the deploy of the previous commit failed).

## KI-27. Links of a downloaded management PDF are off after points are added

- Where: the drawings of the folder «Для руководства»; the links are written by `src/tohnit/numbered.js` from `src/domain/rowlinks.js`.
- What's wrong: a link names a row number of the main sheet. A copy saved on a computer keeps the rows (and the colors) of its download day; when points are added, removed, renamed or change type, the links of the points below open a row nearby.
- How to reproduce: download a management drawing, add a point that sorts above, press «🔄 Обновить всё сейчас», click a lower point in the old file → the row above its own opens.
- Likelihood / impact: likely for a manager who keeps a file for weeks; nothing is lost, the right row is a few lines away. Recording progress does not move rows (unless the profile filters by status). Workaround: take a fresh copy from the folder (the guide says so). Not fixed: a PDF outside Drive cannot be updated, and a named range per point would fill the managers' name list (ADR 0024).
- Status: open
- Found: 2026-12-12, spec 9 (§ 6).

## KI-28. The scheduled copy check did not start

- Where: the schedule of «Проверка копий» in `kukilvan/polevoy-backups` (caller `tools/check-copies.yml`, cron `17 4 * * 0`).
- What's wrong: by 2026-12-13 17:26 UTC there was no run with the event `schedule`; the workflow is active and both runs by hand of 2026-12-09 worked (the second failed on purpose). The cause is not known; GitHub may delay or drop a scheduled run.
- How to reproduce: `gh run list --repo kukilvan/polevoy-backups --workflow check-copies.yml`.
- Likelihood / impact: the weekly restore-and-compare does not happen, and nothing e-mails the owner about a run that never started. Look again after Sunday 2026-12-20; a run by hand (Actions → «Проверка копий» → Run workflow) does the same check.
- 2026-12-22: both scheduled runs happened and are green, hours late: 2026-12-13 19:14 UTC and 2026-12-20 10:14 UTC (planned 04:17 UTC). GitHub delays the schedule; nothing to fix.
- Status: closed
- Found: 2026-12-13, the quick fix of idea 012 (start of the session).

## KI-29. With the keyboard open, the top of a note and of a tall window is under the status bar

- Where: `src/style.css`, the rules `:root.kb .noteed` and `:root.kb .sheet`; `noteEditor` in `src/app/views/todos.js`.
- What's wrong: two things.
  1. In the icon app the page goes under the iPhone's status bar (`viewport-fit=cover`, `black-translucent`), and `body::before` (z-index 100) paints that strip. With the keyboard closed, `.noteed` and `.sheet` leave room for it (`env(safe-area-inset-top)`); the `:root.kb` rules drop that room: `.noteed` gets `padding-top: 8px`, `.sheet` gets `max-height: 100%`.
  2. While the text of a note is typed, the title is hidden on purpose (class `typing`, commit `3c2536a`, 2026-10-24) and only «✓ Готово» is shown — the button that point 1 hides. So nothing of the header is left.
- How to reproduce: the icon app on the iPhone → «Дела и заметки» → «📌 Заметка»: no title field, though it has the focus; tap the text: no «✓ Готово», the first line touches the clock. Measured in the browser at 402 × 874 with a strip of 59 px and a visible height of 530 px: title 8–56 px, «✓ Готово» 8–40 px, both under the strip; the text box starts at 48 px, as on the owner's screenshot. «Новая точка» in the same conditions: the window's head 1–56 px, under the strip too (simulated, not seen on the phone).
- Likelihood / impact: every note typed on the iPhone in the icon app. Nothing is lost: the note saves itself and takes its first line as the title. Workaround: close the keyboard with its own ✓, then the title is visible.
- Fix agreed with the owner, 2026-12-13:
  - One header row, always visible, also while the text is typed: `←`, the title field, and on the right `✓` in place of `🗑` while the title or the text has the focus (a new note has no `🗑`, the `✓` is shown all the same). `✓` closes the keyboard and saves; then `🗑` is back. The separate row «✓ Готово» goes away; `✓` keeps the name «Готово» for screen readers.
  - The header starts below the status bar, the bottom of the text stays right above the keyboard. The same room on top for every window (`.sheet`) while the keyboard is open, so its name and ✕ stay visible; short windows look as today.
  - Mind: a tap on `✓` first takes the focus from the text; if `🗑` comes back at that moment, the same tap may land on it. Keep the room for the strip also when the page is shifted (`--vvt` above 0). A Safari tab and a computer have no strip (inset 0) and no extra gap.
  - The guide line «Пока вы печатаете текст заметки, заголовок и кнопки прячутся…» (`src/app/views/guide.js`) and its translations change too.
  - Owner's check on the NAS copy: a new note — the title field is visible below the clock; type a title, go to the text, type several lines — the title stays; correct it without closing the keyboard; `✓` closes the keyboard, `🗑` is back; open the note again — title and text are saved. «Точки» → «Новая точка» → tap «Обозначение» — the window's name and ✕ are visible. The real iPhone keyboard can be checked only by the owner.
- Status: fixed (checked in the browser with a simulated strip, no automated test) — 2026-12-13, quick fix «Правка: заголовок заметки»; checked by the owner on the iPhone (build 2026-12-13 18:20).
- Found: 2026-12-13, owner (screenshot of a new note); the windows by reading the styles in the same session.

## KI-30. A camera's aiming hides a failed cable check

- Where: `composedInfo` in `src/domain/compose.js` and `pointInfo` in `src/domain/status.js`: `checkResult` is the result of the latest journal row of any work of the type «Проверка».
- When: a camera has two such works, «Проверка кабеля Fluke» (from its cat7) and «Кивун камер» (from the device). The cable check is «Не работает», then the aiming is recorded with the result «Работает» on a later date (or later on the same day).
- What happens: the latest row wins, the point stops being «Неисправна», is no longer red on the plan and in the management sheet, and «Что осталось» does not ask for the cable check again. The reverse too: a failed aiming is cleared by a later cable check.
- Fix idea: the latest result per work; the point is faulty when any of its check works is. Stage 10 rebuilds the check results per cable (idea 014).
- Status: fixed (test: `tests/cablefaults.test.js`, «KI-30, composite…» and «KI-30, legacy…»; ticket 10.1: `badWorks`, the latest row of every check work; statuses are computed, so old records are covered too).
- Found: 2026-12-22, by reading the code for idea 014; reproduced on `pointInfo` with a made-up camera («Неисправна» becomes «Проверена»), not looked for in the owner's data.

## KI-31. Two days of one date after two devices start it offline

- Where: every place of `src/app/views/doh.js` that creates today's day (`dayForm`, `entryForm`, `batchForm`, `markShilutForPoints`): the day gets a random id (`newId()`).
- What's wrong: the day form refuses a second day of one date, but it sees only the days the device already has. Two devices offline each create their own day, and after the sync the project has two days of one date: two daily reports, the date twice in the month, and a check of one cable made on both counts twice.
- How to reproduce: device 1 offline — record a work into today; device 2 offline — the same; both go online. «Отчёты» shows the date twice.
- Likelihood / impact: low now (the owner is the only user), but a phone and a PC of one person are enough. Nothing is lost: move the entries by hand and delete the second day.
- Fix idea: a day id made from the date (`d<date>`) in every one of these places, as the checks window of stage 10 does (spec 10, D8); a deleted day of that id needs a random one.
- Status: open
- Found: 2026-12-22, by reading the code for spec 10; not looked for in the owner's data beyond the backup of 2026-12-22 (no such pair there).

## KI-32. A check recorded in «Правка» loses its cable when points are merged

- Where: `mergeOps` in `src/domain/merge.js`, the journal rows `edit_<point>_<work>`.
- What's wrong: report entries move by cable (`portIdx`, ticket 10.1), but a row made in «Правка» has no field for the cable. Merged into a double, the row of one single covers both cables: the other one looks checked, and an earlier failed check of it without a cable fault is hidden.
- How to reproduce: singles FC/B05 and FC/B06; a report check «Не работает» on FC/B06, then a check of FC/B05 added on «История» → «Правка» with a later date; merge into FC/B05-06. The double is «Проверена».
- Likelihood / impact: rare: a check added by hand in «Правка», on one of two singles, then a merge. An open cable fault is not hidden (ADR 0025). Workaround: record the check of the double again.
- Fix idea: the journal row gets its own list of cables (`editIdx`), read by `buildContext` as `idx`.
- Status: open
- Found: 2026-12-22, ticket 10.1, by reading the code; not looked for in the owner's data (no groups to merge there).

## KI-33. Merging into a double with too few cables

- Where: `cableMover` in `src/domain/merge.js`.
- What's wrong: a check of the second single becomes cable 1 of the double. When the double has one cable (by its type, against its label), cable 1 does not exist yet, so a failed check of it without a cable fault is not counted.
- How to reproduce: a double FC/C-05-06 of a type with cat7×1 and no own cables, singles FC/C-05 and FC/C-06, a check «Не работает» on FC/C-06; merge, keep the double. The point is not «Неисправна».
- Likelihood / impact: rare; nothing is lost. The app offers «🔌 Кабели не по номеру» for such a double; after it the failed cable shows. An open cable fault is seen at once.
- Fix idea: set the cables by the label in the same merge, as for a double made from singles.
- Status: open
- Found: 2026-12-22, ticket 10.1, by reading the code; no such points in the owner's data.

## KI-34. The screen translation may change the owner's own text

- Where: `src/i18n/index.js`: every text node is translated unless it stands under `data-notr`.
- What's wrong: own text that fits a pattern of the dictionary is rewritten on the English and Hebrew screens. Seen with a cable fault note «обрыв на 27 м»: «м» became «מ׳». The stored text is not changed.
- How to reproduce: in Hebrew, a fault note «обрыв на 27 м» shown in an element without `data-notr`.
- Likelihood / impact: the owner uses the Russian screen; only the look of the text.
- Fix idea: mark the elements that show own text (point note, delay note, to-dos, problem descriptions) with `data-notr`. Done for the fault note in the list and the fault window (ticket 10.6); other places not checked. «Открытые проблемы» (ticket 13.2) marks own descriptions, point names and people; its ready descriptions, problem names and the lines of the filter «Кому решать» are translated as in the point card, so the same can happen there.
- Status: open
- Found: 2026-12-23, ticket 10.6, in the browser.

## KI-35. Two numbers next to each other in a Hebrew line of a PDF change places

- Where: `visualOrder` in `src/tohnit/legendhe.js`, the simplified right-to-left order used for the Hebrew legend of the management drawings.
- What's wrong: signs and spaces between two left-to-right pieces are taken as left-to-right, so two numbers and what stands between them become one piece. In a right-to-left line the second number belongs to the left of the first.
- How to reproduce: the line «נוסף: 19.12.2026 (5 ימים)» is drawn with «5» and its bracket on the wrong side of the date (seen in the sample of idea 024). In today's legend: a point type whose Hebrew name ends with a number, followed by the count of points (reasoned from the code, not seen).
- Likelihood / impact: rare today, cosmetic: the legend has one number per Hebrew line, and the date with the time reads right. More likely in the list of problems of stage 13.
- Fix: `visualOrder` moved to `src/tohnit/hebrew.js` and follows the Unicode rules: a sign between two numbers takes the direction of the line. 33 lines equal the browser's order (`tests/hebrew.test.js`). In the legend only the line «עודכן: …» with the date and the time changes.
- Status: fixed (ticket 13.4, 2026-12-26)
- Found: 2026-12-24, idea 024, on the sample PDF.

## KI-36. The point card shows the word «null»

- Where: `pointCard` in `src/app/views/points.js`, the block «Ошибки кабелей».
- What's wrong: without cable faults the block is `null`, and it is passed straight to the browser's `replaceChildren`, which writes `null` as text (`h()` skips it, `replaceChildren` does not).
- How to reproduce: `?mem=1&memPlan=1` → «Точки» → `FA/B-03-04`: «null» stands under «⚠ Проблема».
- Likelihood / impact: every card of a point without cable faults; cosmetic.
- Fix idea: leave the empty blocks out before the call; look for other calls of `replaceChildren` with a block that may be `null`.
- Status: fixed in ticket 11.5 (also the same word under the racks of «Шкаф» settings and in the color field of a door configuration); `tests/dom-children.test.js` guards it.
- Found: 2026-12-24, «Описание 11», in the test mode.

## KI-37. An entry deleted before a point merge comes back on the removed points

- Where: `returnEntry` in `src/domain/deletedlist.js`; the merge (`mergeOps` in `src/domain/merge.js`) moves only living entries.
- What's wrong: the returned entry still names the singles that the merge removed, so its work is not counted at the kept double point.
- How to reproduce: delete an entry of FC/B05, merge FC/B05 and FC/B06 into FC/B05-06, return the entry: the day has it, the card of FC/B05-06 does not. Reasoned from the code, not run.
- Likelihood / impact: rare: a deletion, a merge and a return in this order. The work is easily added by hand.
- Fix idea: on the return, put the points of `mergedInto` in place of the removed ones, by cable as in `mergeOps`.
- Status: open (deferred by «Ревью 11»: rare)
- Found: 2026-12-25, ticket 11.7.

## KI-38. The day's time of «Шилют» is lost to «Время за день» after a return into another day

- Where: `dayTimeId` in `src/domain/checkrecord.js`: the time entry of the checks window is found by an id made of its day; `returnEntry` and `returnDay` in `src/domain/deletedlist.js` keep the ids.
- What's wrong: when a deleted day's entries go into another day of the same date, the report adds that time up rightly, but the field «Время за день» of the new day is empty, and a time typed there is added to the old one.
- How to reproduce: a day with «Шилют» from the checks window and its time; delete the day, make a new day of the same date, return the deleted one into it. Run in «Ревью 11»: the entry is in the new day under the id of the old one.
- Likelihood / impact: very rare; a wrong time in one day's report.
- Fix idea: find the time entry by its work and the empty list of points, not by the id.
- Status: open (deferred by «Ревью 11»: rare)
- Found: 2026-12-25, ticket 11.7.

## KI-39. A report line of a work deleted from the list reads «undefined 2 undefined»

- Where: `workLine` in `src/domain/doh.js` takes the name and the unit from `ctx.catalog`; `buildContext` in `src/domain/context.js` leaves deleted works out.
- What's wrong: when a work is deleted from the project's «Работы», every older entry with it loses its name in the report, in all three languages.
- How to reproduce: record a work on a day, delete the work from the list, open the day: «undefined 2 undefined». The deleted record is still in the data for a year.
- Likelihood / impact: one entry of the owner's 408 (2026-11-08); an old report sent again would carry it.
- Fix idea: keep deleted works for lookups, as the shared lists do, out of the pickers; the day still warns that something changed (owner, 2026-12-25).
- Status: fixed (ticket 12.1, 2026-12-25): `workOf` in `src/domain/context.js` reads deleted works for every text about the past; a work erased for good reads as its type of work; the day says «работа удалена из каталога» until accepted.
- Found: 2026-12-25, «Описание 12», on the owner's backup.

## KI-40. Israel's summer time is a rule in the code

- Where: `israelOffset` in `src/domain/urgent.js` and its generated copy `pb/pb_hooks/pm/urgent.js`.
- What's wrong: PocketBase's engine and the NAS image have no time zone data, so the dates of summer time are written as today's law has them. If Israel changes the law, reminders, deadlines and «сегодня» are an hour off between the old and the new dates.
- How to reproduce: a changed law; the test «the clock equals Node's time zone data» fails after the Node.js that knows it is installed.
- Likelihood / impact: rare; an hour, for some weeks a year.
- Status: open (accepted with spec 12, D3)
- Found: 2026-12-25, «Спека 12».

## KI-41. A role renamed and then deleted shows its former name on contacts

- Where: `roleOf` in `src/domain/contacts.js`; the copy is written by `contactForm` in `src/app/views/contacts.js`.
- What's wrong: a contact keeps the role's name as of its own last save, and a deleted role is shown by that copy (spec 12 § 4.3). A role renamed after that save and then deleted goes back to the former name on the contact.
- How to reproduce: a contact with «Электрик»; rename the role to «Главный электрик», then delete it: the contact says «Электрик».
- Likelihood / impact: rare; only a name, corrected by choosing another role.
- Fix idea: read the name of a deleted role from the pool while it is there, and the copy only after it is erased. «Открытые проблемы» (ticket 13.2) names a solver's role the same way, so it shows the same.
- Status: open
- Found: 2026-12-25, «Тикет 12.4», in the browser check.

## KI-42. An invisible direction mark is drawn in a Hebrew PDF

- Where: `visualOrder` and `legendPdfHe` in `src/tohnit/legendhe.js`.
- What's wrong: the iPhone keyboard puts U+200F before a Hebrew text. The mark counts as a sign, goes to Helvetica, which has no such glyph, and the "missing" glyph is drawn: a gap or an empty box.
- How to reproduce: a text that begins with U+200F in a Hebrew line of a PDF; `encodeCharacter(0x200f)` of the Latin font gives glyph 0 with a width of 0.28 (tried 2026-12-26; the drawn look was not checked).
- Likelihood / impact: cosmetic. The Hebrew names of 4 of the 23 point types in the shared pool have the mark, so today's Hebrew legend can show it; in the list of problems 9 of the owner's 29 open marks have it, and 4 names of problems.
- Fix: `src/tohnit/hebrew.js` drops the marks before the order is counted and leaves out a character neither font has.
- Status: fixed (ticket 13.4, 2026-12-26)
- Found: 2026-12-26, «Описание 13», on the backup.

## KI-43. A restore from the JSON export loses the photos

- Where: `scripts/pb-restore.mjs`; the collection `files` (`files.project` deletes with its project).
- What's wrong: the export to GitHub and Drive holds the records `photos`, not the files. A restore into an emptied PocketBase first deletes the projects, and their files with them, so every photo says «Ещё не пришло с телефона …» and later «Файл так и не пришёл».
- How to reproduce: restore any folder of `polevoy-backups` that has `photos` into an emptied server.
- Likelihood / impact: rare; all photos. Until the fix the NAS project restores from PocketBase's zips, which hold the files, and uses the export only when no zip is left (`.scratch/13-problems-pdf-photos/nas-report-9.md` § 4). When the whole NAS is lost, the photos are left only in the weekly copy on the owner's PC.
- Fix idea: ticket 13.9 — monthly archives on Drive, `pb-restore.mjs --photos`; every file goes back under the key its records name. Tell the NAS project so in `nas-message-12.md`.
- Status: fixed (ticket 13.9, 2027-01-01): monthly archives on the Drive (`scripts/photo-copy.mjs`) and `pb-restore.mjs --photos` (`scripts/photo-restore.mjs`); the export itself still has only the records. `tests/photocopy.test.js` restores both into an empty PocketBase.
- Found: 2026-12-27, the NAS project's report 9.

## KI-44. The drawing is squeezed out of shape

- Where: `createViewer` in `src/app/views/planview.js`, the one viewer of every window with a drawing.
- What's wrong: the letters and marks of the drawing become narrow and tall. The canvas is stretched to its box by CSS, while its own size in pixels is measured only by `start()`, by `resize` of the window and by `setHeight()`; when the box changes otherwise, the old picture is stretched into the new shape.
- How to reproduce: not reproduced yet. The owner's screenshot is «Проверки/Шилют» on the iPhone with a point chosen; they also see it on «План» after opening the card of a point. Suspects, by reading: the box changes while no `resize` comes (the keyboard, the window under another one); the `resize` listener removes itself for good when it fires while the viewer is out of the page (`wrap.isConnected`; «Протяжки» take the viewer out on steps 2 and 4); `fitHeight` of `planmodal.js` does nothing while the keyboard is open.
- Likelihood / impact: seen often in the field; the drawing is hard to read until the window is opened again. No data is touched.
- Fix idea: the viewer watches its own size with a `ResizeObserver`.
- Status: fixed (ticket 13.15, 2027-01-01): `createViewer` watches its own box and measures again; a box with no size is skipped. Reproduced first: a narrower box with no `resize` squeezed the letters to 0.65 of their width, and in «Протяжки» step 2 followed by a `resize` dropped the listener for good (0.79 after turning the window). Which of these the owner's iPhone met is not known.
- Found: 2027-01-01, by the owner.

## KI-45. A failed photo copy makes the whole `backup` look failed

- Where: `runBackup` and `recordState` in `scripts/nas-jobs.mjs`; `state.json` has only `backup` and `tables`.
- What's wrong: when the copies on GitHub and the data zip are made and only an archive of photos is not sent, `backup` is recorded as failed and its `okAt` stays old. After 26 hours the NAS project's watcher tells the owner that there is no copy outside the home, which is not true. `catch-up` also repeats the whole `backup` at every start of the agent once `okAt` is over 24 hours old.
- How to reproduce: one night in which Google takes the data zip and refuses the archive of photos; the alarm comes two hours later and stays until a night passes whole.
- Likelihood / impact: rare; a false alarm, no data is touched. Until the fix the NAS project's guide for the owner explains it, and `ВОССТАНОВЛЕНИЕ.md` § 3.2 says how to tell.
- Fix idea (the NAS project's proposal; the owner left it for now, 2027-01-01): a third key `photos` with the same `{ok, at, error, okAt}`; `backup` speaks only of the data. To settle with it: the exit code of a run where only the photos failed (1 today). Changes R-JOB-1 and needs a message to the NAS project, whose watcher must read the new key before a failed photo copy stops failing `backup`, or nobody hears of it between the weekly checks.
- Status: open
- Found: 2027-01-01, the NAS project's report 10.

## KI-46. Two jobs writing `state.json` at once

- Where: `recordState` in `scripts/nas-jobs.mjs`; the NAS project's agent writes the same file when it records a failure.
- What's wrong: the whole file is read, one record changed and a new file renamed over it, without a lock. Since ticket 14.1 `live` writes every five minutes beside `tables` and `backup`; when two end within about a millisecond, the later rename brings back the other one's old record.
- How to reproduce: not seen; found by reading the code.
- Likelihood / impact: very rare; at worst one false alert about an old copy and one `backup` more at a start of the agent. No data is touched.
- Fix idea: a short lock around the read and the write; the NAS project takes the same one into its agent, so it must be told the name.
- Status: open
- Found: 2027-01-02, the NAS project's report 11.

## KI-47. A deploy run can stand still in the tests

- Where: `npm test` in `.github/workflows/pages.yml` (Node 22 on Linux); the test file that hung is taken to be `tests/pb-backend.test.js` (the first in order after the last one the log reported).
- What's wrong: one test process did not end, so the run stayed «in progress» and neither the GitHub site nor the NAS got the build. The cause is not proven: a sender of a test phone whose write is still waiting when its server stops tries again for ever, so a failed check would show as a hang.
- How to reproduce: not on the owner's PC (Node 24: the file passed 8 times in 8). Runs 53332041124 (commit 317a44e) and 53336137328 (e6d8010), 2027-01-02: 583 tests reported in 26 s, then nothing; the first one passed when run again.
- Likelihood / impact: two of three runs on 2027-01-02. Since then the senders of the tests do not hold the process (`quietTimers` of `tests/pb-helper.js`), `node --test` has `--test-timeout=180000`, which names what hangs, and the job has `timeout-minutes: 15`. If a run stands or fails there again, its log names the test.
- Status: open (guarded)
- Found: 2027-01-02, deploys of ticket 14.6.
