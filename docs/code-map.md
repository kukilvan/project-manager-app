# Code map

What lives where. The architecture and "Not code" parts are written by hand (at most 10,000 bytes together); the module list at the bottom is built from the first sentence of each module's header comment by `tools/code-map.mjs`, and nobody edits it by hand. When you add, rename or change what a module holds, write its header comment, then run `node tools/code-map.mjs`; `tests/code-docs.test.js` fails when the list is stale or a module has no English header. Tests are found by name; each test module starts with a comment that says what it checks.

## Architecture

Vanilla JS PWA, no framework, built by Vite; screens are built with `h()` of `src/app/ui.js`. Pure logic lives in `src/domain/` (no DOM, no network, tested with `node:test`); everything that touches storage, Google or the screen lives in `src/app/`; screens in `src/app/views/`. ADRs in `docs/adr/` hold the reasons.

**Start.** `src/main.js` reads the connection and mode from `src/edition.js` (`pm.connection`, `pm.mode`; no Firebase config in the code, ADR 0004), then builds the repo on one of three backends: Firestore (`src/firebase.js`, Google sign-in), on-device (`src/app/localdb.js`) or memory (`?mem=1`). A first launch goes through `start.js` and the database wizard `setup.js`; `migrate.js` moves on-device projects into Firebase later. `src/app/shell.js` draws the bars, the menu and the badges and switches screens; `src/i18n/index.js` lays English or Hebrew over the Russian texts on the screen (ADR 0008). The NAS build (`isPocketBase()`, stage 4) starts through `pbstart.js` instead: sign-in, token refresh and the administrator in `pb/auth.js` (rules in `src/domain/pbauth.js`), screens in `pb/signin.js`, the one SDK client in `pb/client.js`. What the screens say about the server (the banner under the top bar, «Подключение к базе», «⬇») is `pb/screens.js` (rules in `src/domain/pbstate.js`), handed to the shell as `server`. After the sign-in it runs the same `createRepo`, store and shell on `pb/backend.js`: screens read the local copy (`pb/localcopy.js`, IndexedDB `pm-pb`), every write lands there at once and goes into the write queue, which `pb/sender.js` sends in chunks to the write route (rules in `src/domain/pbqueue.js`, ADR 0021); `pb/reader.js` keeps one realtime connection and, after every (re)connect, reads the server's changes into the local copy — full, delta from the mark, Saturday, rollback check (rules in `src/domain/pbread.js`). The Pages build never reaches them (`tests/pb-import.test.js`).

**Storage and the repo.** `src/app/repo.js` is the one door to data. `createRepo(backend, user)` wraps a backend: every write goes through `save(pid, ops)`, which fixes Latin labels, stamps author and time, adds a `history` entry per record and commits the batch; delete is soft (`deleted`, `deletedAt`), and a rollback is itself a history entry. Backends: `createFirestoreBackend` and `createMemoryBackend` (`localdb.js` gives it a `persist` hook into IndexedDB `pm-local`). `src/app/store.js` subscribes to the current project's collections and rebuilds `state.ctx` with `buildContext` (`src/domain/context.js`); screens read `state` and write through `getRepo().save`. Statuses are never stored: `src/domain/status.js` and `compose.js` compute them from points, devices, cables and journal rows, per cat7 cable by `src/domain/cablefaults.js` (journal rows and the faults of `cableFaults`, ADR 0025).

**Sync and delta reads.** Firestore runs with a persistent multi-tab cache (`src/firebase.js`). The UI listens to the cache; a second query (`updatedAtServer` newer than the last mark minus 10 minutes) only fills the cache with changes, so offline writes show at once (ADR 0010). `deltaListen` in `repo.js` keeps the marks in `pz.sync.*` and the daily counters `pz.reads`, `pz.writes` (limits: 50,000 reads in `repo.js`, 20,000 writes in `sync.js`); `src/domain/sync.js` decides delta or full read (full once a week from Saturday, or when the cache looks incomplete) and what a rejected write means (`pz.rejected`, the «⚠» badge). Unsent writes carry `_pending` and feed the shell's waiting badge. Spark plan, so quotas matter (ADR 0002).

**Offline.** The service worker (`vite-plugin-pwa`, `autoUpdate`, `vite.config.js`) precaches the app; MuPDF wasm is cached on first use. Data comes from the Firestore cache (or IndexedDB in on-device mode); a cached sign-in (`pm.authCached`) starts without the network. Drawings keep a device copy in IndexedDB `pz-drawings` (`src/app/drawings.js`), so the plan opens offline. Google actions need the network; an action cut off by the iPhone sign-in redirect resumes from `pz_gsync_pending` (`shell.js`).

**Data paths.** Firestore: `projects/{pid}` (`memberUids`, `invitedEmails`, `drawings`, `rackTable`…) with subcollections from `COLLECTIONS` in `repo.js` plus `history`; the shared pool `pool_types`, `pool_devices`, `pool_cables`, `pool_catalog`, `pool_manuals`, `pool_doorcfg` and the administrator's inbox `pool_inbox` (`src/app/pool.js`, `src/domain/pool.js`); `allowed/{email}`, `users/{uid}/prefs/main` (personal settings: glossary, `tohnitLearned`, patch-panel models), `meta/admin`, `meta/probe` (wizard check). Rules: `firestore.rules`; `firestore.open.rules` is generated from it by `src/domain/openrules.js`, and a test compares them. Journal: a row is point × work (its ids: `CONTEXT.md`, «Journal row»); one row closes a point task (`done`), quantities reach the report through `taskQty`, `entry.portQty: [{id, v}]` is the own quantity per point. Device keys: `PROJECT_CONTEXT.md`, Environment.

**The live page.** `src/live/` is a second, small site on the NAS copy, at `/live/`: its own build, service worker (`sw.js`) and store (`keep.js`); `main.js` opens the link of the address, `session.js` decides what each answer of `/api/pm/live` means, `view.js` draws. Its data is the extract the NAS job `live` makes; the app only switches the link (`views/livecard.js`, `pb/livelink.js`).

**Google Drive and Sheets.** User OAuth on a button press (`src/app/google.js`): a database with its own Client ID gets full Drive and Sheets scopes through Firebase re-auth; the rest get `drive.file` with the shared client. The NAS copy gets the full scopes without Firebase: the owner's Client ID comes from PocketBase's `auth-methods` (`pb/drive.js`). Client, scopes, addresses and the return are rules in `src/domain/googleauth.js`. Token in `pz_gtoken`; `realApi` is the Drive/Sheets object the rest uses. `drivefolders.js` finds the app's folders by `appProperties` («Менеджер проектов» → project → «Чертежи», «Резервные копии»). On top: drawings (`drawings.js`), manuals (`manuals.js`), the daily JSON backup (`backup.js`, format `polevoy-import-1`), management sheets (`managers.js` with `src/domain/report.js`, ADR 0009), the rack table (`racktablecore.js`, `racksheet.js`, `src/domain/shilutsheet.js`), the «Для руководства» folder (`views/managersfolder.js`). Sheets get values only, no formulas.

**Server jobs.** GitHub Actions run Node scripts with the `FIREBASE_SERVICE_ACCOUNT` secret (firebase-admin; Drive and Sheets by REST as the service account). `server-tables.yml` → `scripts/server-tables.mjs`: every night refreshes the management sheets, rack tables and «PDF с номерами» with auto-update on, reusing `managers.js`, `racktablecore.js` and `src/tohnit/numbered.js` through `server-tables-lib.mjs`. `server-backup.yml` → `server-backup.mjs` (all projects into the private repo `polevoy-backups`), then `server-cleanup.mjs` (hard-deletes what was soft-deleted over a year ago, by `src/domain/sync.js`), then `server-drive-backup.mjs` (a zip to the owner's Drive). `export-pool.yml` → `starter-from-backup.mjs`: the starter pool `src/data/starter-pool.json` from the latest backup, committed to `main`. `server-restore.mjs` is run by hand. `*-lib.mjs` hold the testable parts. On the NAS the same work runs on PocketBase through one program, `scripts/nas-jobs.mjs` (`backup`, `tables`, `catch-up`, and every five minutes `live`, the extract of the live page: `live-job.mjs` with `src/domain/liveextract.js`; git in `nas-git.mjs`; the photos to the Drive in `photo-copy.mjs`), shipped in `nas-jobs.zip`.

**Drawings.** A drawing is a PDF on Drive plus its device copy; the project lists them in `project.drawings`, and a point sits on one by `pos.sheet` and coordinates. All PDF work runs in a Web Worker (`src/tohnit/worker.js`, MuPDF, ADR 0007): `extract.js` reads the text layer, icons and layers; `engine.js` turns captions into points by the caption catalog (`pattern.js`, `views/catalogview.js`), a port of `tools/tohnit/tohnit.py`; `icons.js` finds unnumbered icons; `linking.js` matches points to captions; `numbered.js` and `legendhe.js` build «PDF с номерами», `problempdf.js` the Hebrew problem list (its words: `src/domain/problemfile.js`), both with the Hebrew lines of `hebrew.js`. Screens: `views/planmodal.js` (the plan), `planview.js` (canvas, tiles from the worker's `crop`; the fingers by `src/domain/gesture.js`), `plandraw.js` (opening a sheet, frames, tags and taps, shared with «Протяжки» and the checks window), `tohnitview.js`, `planlink.js`, `planpick.js`, `planversion.js` with `src/domain/sheetfit.js`, `plannumbers.js`. `src/domain/plan.js` is the part shared with the server. The checks window (stage 10) `views/checkswindow.js`: its round in `src/domain/checkround.js`, what a tap writes and its undo in `checkrecord.js`, its rows in the day in `checkday.js` and `views/checkdaylist.js`, the list «Проверки с ошибками» in `views/faultlist.js`.

## Not code (written by hand)

- `firestore.rules` — rules of the owner's database; `firestore.open.rules` — generated rules for everyone (the wizard shows them).
- `vite.config.js` — base path (`VITE_BASE`), PWA manifest in three languages, build stamp and `build.json`. `package.json`, `package-lock.json` — dependencies and npm scripts.
- `vite.live.config.js` — the build of the live page into `dist-nas/live/`, run by `scripts/build-nas.mjs`; `src/live/index.html`, `style.css`, `public/live-180.png` — its page, styles and icon.
- `index.html` — entry page; icons linked with `%BASE_URL%`. `public/` — icons (`*-v2.png`), `privacy.html`.
- `src/data/starter-pool.json` — starter reference lists for a new database, refreshed weekly by the pool bot.
- `src/i18n/src/*.json` — translation sources; `src/i18n/en.json`, `he.json` — built from them, in git.
- `src/style.css` — all styles. `src/tohnit/NotoSansHebrew-OFL.txt` — font license.
- `.github/workflows/` — `pages.yml` (deploy on push to `main`), `server-backup.yml` (every 2 days 08:30 UTC), `server-tables.yml` (00:00 UTC, retry 07:20 UTC), `export-pool.yml` (Mondays 09:00 UTC). All run by hand too; `server-backup.yml` and `server-tables.yml` re-enable their own schedule (GitHub disables schedules after 60 idle days). `backup-check.yml` — the copy check's steps, only `workflow_call`: called from `polevoy-backups` by `tools/check-copies.yml` (kept here, copied there verbatim; Sundays 04:17 UTC).
- `tools/tohnit/` — Claude's drawing-parsing tool (`tohnit.py`, `catalog.json`; `SKILL.md` built by `build_skill.py` from `skill_head.md` and `library.md`; `PROMPT.md` — the starting prompt of a parsing chat; `ОПИСАНИЕ_ДЛЯ_ИИ.md` — the tool described for another AI, Russian).
- `tools/code-map.mjs` — builds the module list below (`--check` only checks). `tools/ru-comments.mjs` — lists Russian comments in the code; exit 1 if there is one. `tools/same-code.mjs` — same-code check: only comments changed since a base commit and the built site is byte-identical (`--no-build`, `--expect <path>`). `tools/nas-check.mjs` — NAS check: probes a NAS address and reports PASS, FAIL or SKIP for the acceptance checks A1–A9, A15 and A16 of `docs/nas-requirements.md`; no credentials, changes nothing (`--quick`, `--hold <s>`). `tools/nas-live.mjs` — NAS live check: waits until the NAS serves the pushed build (ADR 0022); the address from `.nas-host` of the main checkout (git-ignored).
- `pb/` — the NAS copy's PocketBase side: `pb_migrations/` (the collections and their rules, migration 1 = schema 1, the second one = schema 3, the third = schema 5, the fourth = schema 7), `pb_hooks/pm.pb.js` (the write route `POST /api/pm/save`, `GET /api/pm/info`, `POST /api/pm/admin`, the phones of the reminders `/api/pm/push`, the photos' files `/api/pm/file`, the live page `/api/pm/live` and its link `/api/pm/live-link`, the keep-alive and the reminder crons), `pb_hooks/pm/pbstore.js` (the route's store over PocketBase records), `pb_hooks/pm/pbwrite.js` and `pm/urgent.js` (generated from `src/domain/`, never edited), `pm/files.js` (the file store), `pm/live.js` (the live page: the public routes and the link), `pm/push.js` (subscriptions, the test message, the daily reminder) with `pm/webpush.js` (signature and encryption of Web Push).
- `tools/pb-dev.mjs` — local PocketBase: `fetch` (0.42.3 with its SHA-256 into `.cache/pocketbase/`), `up` (migrations, hooks, password sign-in, test users; `--empty`, `--port`, `--serve dist-nas`), `down`; `startPocketBase` for the server tests (`tests/pb-helper.js`). `tools/live-dev.mjs` — the NAS job `live` run once against it.
- `tests/` — `node:test` suites. `.gitattributes` — keeps both rules files LF on every checkout (KI-2). `.gitignore`.
- `README.md`, `ВОССТАНОВЛЕНИЕ.md`, `ПЕРЕЕЗД.md` (the switch-over to the NAS copy: what each phone and the owner do) — for people, Russian. Docs for sessions: `docs/workflow.md`, "Documents".

## Modules (built)

<!-- code-map:start (built by tools/code-map.mjs from the header comments; do not edit by hand) -->
- `scripts/backup-check.mjs` — The copy check: restores the newest folder of the off-site copies into a throwaway PocketBase, compares every document and writes the Russian summary.
- `scripts/build-nas.mjs` — NAS build: runs Vite for the NAS copy with base `/` and `VITE_BACKEND=pocketbase` into dist-nas/, then the live page into dist-nas/live/ (`npm run build:nas`).
- `scripts/drive-backup-lib.mjs` — The Drive copy of the server backup: which folder is the newest, its zip without a `zip` program, and the upload into the owner's Drive file.
- `scripts/drive-resumable.mjs` — A large file sent to Google Drive in parts: the resumable upload of the Drive API into a file that is already there, going on after a cut from the byte Google has (spec 13 § 10).
- `scripts/export-pool.mjs` — Starter set for the open edition: a copy of the shared pool (types, devices, cables, works, door configurations, shared lists) without service fields.
- `scripts/fs-source.mjs` — The Firestore job source: today's reads and writes of the server jobs (backup, cleanup, night sheets) behind the source interface that scripts/pb-source.mjs also implements (spec 4 § 5.2).
- `scripts/google-api.mjs` — Google Drive and Sheets for the night sheets: the `api` object runTables needs, over REST with a service account's sign-in.
- `scripts/i18n-build.mjs` — Builds the translation dictionaries: src/i18n/src/*.json ({ "<Russian text>": ["English", "Hebrew"] }) → src/i18n/en.json and he.json.
- `scripts/i18n-extract.mjs` — Collects every Russian UI string (strings and `…${x}…` templates in src) for the translation dictionaries and the coverage test.
- `scripts/job-source.mjs` — Picks the data source of the server jobs (spec 4 § 5.2): PM_SOURCE=pocketbase → scripts/pb-source.mjs (the NAS), anything else → scripts/fs-source.mjs (Firestore, GitHub Actions, as before).
- `scripts/live-job.mjs` — The job `live` of the NAS: makes what the live pages show, the extract and the drawing packs, for every project whose link is on, and only when something changed (spec 14 § 5, ADR 0026, 0035).
- `scripts/nas-git.mjs` — Git for the NAS job runner: keeps a clone of the private backup repository up to date, commits a new backup folder and pushes it.
- `scripts/nas-jobs.mjs` — The job runner of the NAS copy: `backup` (export, git push, cleanup, the copies on the owner's Drive), `tables` (the night sheets), `live` (the live page) and `catch-up`.
- `scripts/nas-pack.mjs` — NAS release packer: makes the four files of the GitHub release `nas-build` — nas-site.zip, nas-pb.zip, nas-jobs.zip and the manifest nas-site.json.
- `scripts/pb-hooks-build.mjs` — Generates PocketBase's copies of domain modules: src/domain/pbwrite.js and src/domain/urgent.js → pb/pb_hooks/pm/ (ESM `export` turned into `module.exports`).
- `scripts/pb-restore.mjs` — The restore tool: loads a full server backup folder (from Firebase or a PocketBase export) into an empty PocketBase with the same ids, then checks counts and contents.
- `scripts/pb-source.mjs` — The PocketBase job source: the server jobs' reads and writes on the NAS over HTTP as the `jobs` superuser.
- `scripts/photo-copy.mjs` — The night copy of photos on the owner's Google Drive (spec 13 § 10, ADR 0027): one archive per month, made and sent only when the month's photos changed, and `photoCopy` in every project with photos.
- `scripts/photo-restore.mjs` — Puts the photos' files back from the unpacked archives of the owner's Google Drive into a PocketBase whose records are already there (spec 13 § 10; the option --photos of scripts/pb-restore.mjs).
- `scripts/server-backup-lib.mjs` — Server backup logic: the backup run and the cleanup run over a job source, reading projects from Firestore, writing the backup folders and planning a restore.
- `scripts/server-backup.mjs` — Server backup: copies all projects into a new folder that the caller then commits to the private backup repo.
- `scripts/server-cleanup.mjs` — Server cleanup: permanently deletes what has been marked deleted for over a year (records, whole projects) and change-history entries older than a year.
- `scripts/server-drive-backup.mjs` — Backup copy outside GitHub: zips the newest auto-backup folder and uploads it to the owner's Google Drive.
- `scripts/server-restore.mjs` — Restores a database from a server backup (a folder like 2026-10-23_0830 from the polevoy-backups repo) into an EMPTY Firebase project.
- `scripts/server-tables-lib.mjs` — Server-side logic of the nightly auto-update of the management sheets, the rack table, the «PDF с номерами» drawings and the problem list of the management folder.
- `scripts/server-tables.mjs` — Nightly server run that refreshes the management sheets, the rack table, the «PDF с номерами» drawings and the problem lists of every active project.
- `scripts/starter-from-backup.mjs` — Starter set built from the latest server backup (the database is not read, so no Firestore daily quota is spent).
- `scripts/tohnit-eval.mjs` — Checks the app's drawing parsing (JS) against reference data.
- `scripts/zip-lib.mjs` — Zip writer and reader over Node's zlib: deterministic archives (entries sorted by name, fixed timestamps), no `zip` program needed.
- `src/app/arrowdraw.js` — Draws the arrows of a photo from the points of src/domain/arrows.js: as SVG over a picture on the screen (phototiles.js, photoview.js) and on a canvas for the shared photo (photo.js).
- `src/app/backup.js` — Backs a project up to Google Drive: one JSON file per project and day, in the format the «Импорт данных» screen reads (`polevoy-import-1`).
- `src/app/cfgfilter.js` — Filter of points by door configuration for lists and the plan: «Без запирания», «Без конфигурации» and each configuration with its point count.
- `src/app/doorpool.js` — The shared pool of door configurations (pool_doorcfg): a new kind of door gets there by itself (any member writes it), only the pool administrator deletes.
- `src/app/drawings.js` — Project drawings (PDF plans) for the plan in the app: a file on Google Drive plus a copy on the device, so the plan opens offline.
- `src/app/drivefolders.js` — The app's folders on Google Drive: «Менеджер проектов» → the project folder → «Чертежи», «Резервные копии»; sheets go into the project folder.
- `src/app/excel.js` — Exports a project to .xlsx and saves it on the phone (on iPhone through the «Поделиться» → «Сохранить в Файлы» menu).
- `src/app/google.js` — Access to Google Drive and Sheets on the user's behalf (on a button press, a separate consent is needed): tokens, sign-in flows and the Drive/Sheets api object.
- `src/app/historyfind.js` — The search of «Откат записей»: turns the text of the field into questions to the storage (repo.findHistory) and its answers into the events to show.
- `src/app/keyboard.js` — Keeps input windows visible above the iPhone on-screen keyboard, which covers the page instead of shrinking it.
- `src/app/localdb.js` — On-device storage for the «на этом телефоне» mode: every document lives in IndexedDB (`pm-local`), a working copy in memory.
- `src/app/managers.js` — Management sheets: the app itself creates a Google Sheet (no template) and writes the ready values and the update stamp into it.
- `src/app/manuals.js` — Manuals for the guide (diagrams, wiring photos, tables, PDFs), shared by all projects.
- `src/app/memfiles.js` — The file store of the test mode `?mem=1`: photos live in memory and are «sent» at once; with `&memFiles=wait` they stay waiting, so «⬆ N» and the marks on the photos can be looked at.
- `src/app/migrate.js` — Moves projects from the «на устройстве» mode into the Firebase database (after setting up one's own database or joining by invitation).
- `src/app/nodoubletap.js` — Stops a double tap from zooming the screen on iPhone (app opened from the home-screen icon).
- `src/app/pb/auth.js` — Sign-in on the NAS copy: the three-way start, the Google sign-in (the manual code flow), the password sign-in for local tests, the token refresh, the administrator and sign-out.
- `src/app/pb/backend.js` — The PocketBase backend of the repo on the NAS copy: every method of createFirestoreBackend (src/app/repo.js) over the local copy, the write queue and the server.
- `src/app/pb/client.js` — The PocketBase clients of the NAS copy: the one signed-in client for the page's own origin (sign-in kept under the SDK's own key `pocketbase_auth`) and a guest client for sign-in requests.
- `src/app/pb/drive.js` — Google Drive and Sheets on the NAS copy: the owner's Client ID from PocketBase's `auth-methods`, kept on the device, with the user's e-mail.
- `src/app/pb/files.js` — The phone's side of the file store on the NAS copy: photos kept in IndexedDB `pm-files`, sent one by one after the write queue, fetched from the server when not here (spec 13 § 7.3, ADR 0030).
- `src/app/pb/livelink.js` — The link of the live page on the NAS copy: asks the members' routes for its state, switches it on and off and changes its key (spec 14 § 4.2, ADR 0036).
- `src/app/pb/localcopy.js` — The local copy of the NAS copy: IndexedDB `pm-pb` with the stores docs, queue, meta and history, held in memory with listeners per scope.
- `src/app/pb/push.js` — This phone's subscription to the reminders on the NAS copy: the permission, subscribing, the repair at every start, «Проверить уведомление», sign-out (spec 12 § 3.2).
- `src/app/pb/reader.js` — The reader of the NAS copy: one realtime connection with the keep-alive, the reads after every (re)connect (full, delta, Saturday, rollback check), new and removed projects, history and one-off reads.
- `src/app/pb/screens.js` — Screens of the NAS copy that depend on the server: the one banner under the top bar, «Подключение к базе» with «Связь с сервером», and the «⬇» state for the shell.
- `src/app/pb/sender.js` — The sender of the NAS copy's write queue: one request at a time to `POST /api/pm/save`, every answer of spec 4 § 3.4, back-off and the state behind the banners.
- `src/app/pb/signin.js` — Sign-in screens of the NAS copy: the sign-in screen with «База: домашний сервер · <host>», the sign-in panel (one Google button, the password form for local tests) and the «Вход истёк» banner card.
- `src/app/pbstart.js` — NAS build start: the sign-in (src/app/pb/auth.js, src/app/pb/signin.js), then the real app on the PocketBase backend with the local copy, the write queue and the reader.
- `src/app/photo.js` — Makes the pictures of a photo on the phone: from the camera or the gallery into the full and the small JPEG of the file store, and the picture with its arrows for «Поделиться» (spec 13 § 7.4, § 8).
- `src/app/photocopy.js` — Makes the empty files for the copy of photos on Google Drive: «Фото 2027-01.zip» and so on in «Менеджер проектов → Копия фото», shared with the server for writing (spec 13 § 10, ADR 0027).
- `src/app/pool.js` — The shared pool inside the app: listens to the pool (all users) and to the inbox (pool administrator only), and sends the administrator what is new or changed in the current project.
- `src/app/racksheet.js` — Formats and writes the rack sheets into a Google Sheet (values go straight into cells, no links between sheets).
- `src/app/racktablecore.js` — The «תכנון ארונות ושילוט» management sheet (rack plans + labels): the part shared by the app and the night server job.
- `src/app/repo.js` — Project data repository: one interface over a Firestore backend and an in-memory backend, plus the shared layer that stamps author and time, writes history and soft-deletes.
- `src/app/scan.js` — Barcode and QR scanner for a serial number / MAC: the live camera or a photo from the gallery.
- `src/app/setup.js` — The «своя база Firebase» wizard: one step at a time, with «Открыть страницу» and «Проверить» buttons; the draft is kept on the device.
- `src/app/share.js` — Sending a text or a file out of the app: the phone's own share window, or the clipboard and a download on a computer (spec 12 § 1.1, spec 13 § 5).
- `src/app/shared.js` — The shared lists inside the app (ADR 0016): listens to them in the pool (`SHARED_KINDS`), merges the projects' old lists into it once and seeds empty lists with their defaults.
- `src/app/sharedfilters.js` — Shared filters of «Точки» and «План»: the rack, type, door-configuration, stage and problem sets kept in memory per project while the app is open (spec 7 § 3, spec 11 § 5.2).
- `src/app/shell.js` — The shell: top bar, bottom bar of 5 tabs, the menu, screen switching, and the status badges (waiting to send, waiting to read, rejected by the server).
- `src/app/start.js` — First launch of a clean app: welcome → home-screen icon (on a phone) → «Как будете работать»: on this device (no setup) or one's own Firebase database (the wizard), or joining by an invitation link.
- `src/app/starter.js` — Seeds a new database (open edition) with the starter set of the shared pool on the administrator's first sign-in.
- `src/app/store.js` — Application state: the user's projects, the data of the current project and the calculation context.
- `src/app/testplan.js` — Creates the test drawing project in test mode: «Test drawing» with the generated PDF, points at every progress stage, journal rows, a problem mark, a cable fault and an unlinked and a hidden caption.
- `src/app/theme.js` — Color theme: dark (default), light or follow the phone; applies it to the page and remembers the choice.
- `src/app/tour/demo.js` — Demo project for the tour, kept in a separate in-memory store: real data is not touched and nothing goes to the server.
- `src/app/tour/engine.js` — Tour engine: a dimmed screen with a «window» around the target element, a caption and a «Далее» button.
- `src/app/tour/index.js` — App tour: starting it (whole or by topics), the offer at the first project, and the short guide for those who create a project.
- `src/app/tour/topics.js` — Tour topics: the step lists (title, text, target element) for each topic, built for the current UI by `buildTopics`.
- `src/app/typegroups.js` — Shared groups of point types (e.g. «Дверь» holds every door type with its own devices and cables) for type filters.
- `src/app/ui.js` — Small interface helpers: element creation (`h`), popup windows and forms, the «− 1 +» control, the arrows of an order, confirmation and message windows, toast notifications.
- `src/app/urgent.js` — Urgent to-dos over the projects: the list every screen shows, the circle on the tab «Дела и заметки», the number on the app's icon and when the morning window opens (spec 12 § 2.5).
- `src/app/views/cablespick.js` — Cables picker for a point, shown next to the type chooser: the type's default cables appear at once and their kind and count can be changed.
- `src/app/views/catalogview.js` — «🧩 Каталог подписей» screen: the caption rules the drawing parser uses to recognise points, with an editor for the user's own rules.
- `src/app/views/checkdaylist.js` — The list behind a row of the checks window in the day: its records by rack, each with ✕, and the time of the day for «Шилют» (spec 10 § 6.4).
- `src/app/views/checkswindow.js` — «Проверки/Шилют», the checks window: the drawing with only the points ready for checking, and «ОК», «Ошибка», «Шилют», «Дальше» that lead from point to point (spec 10 § 3).
- `src/app/views/contactcopy.js` — «Взять из другого проекта» (spec 12 § 5.2): the other project, its people with ticks and «Добавить отмеченных» into the open one.
- `src/app/views/contacts.js` — «Контакты» (spec 12 § 4.3): the people of the open project with «📞», «💬» and a star, the favourites on top, the order by «↕ Порядок», and the form of one contact with its role.
- `src/app/views/deletedview.js` — «Удалённое» of «Откат записей»: the deleted records of the project with the filters «Что» and «Кто удалил», the search and «↩ Вернуть» (spec 11 § 7.5, § 7.6).
- `src/app/views/doh.js` — «Отчёты» tab: working days, the entries of a day, the daily report text in Russian and Hebrew, copying and sending it.
- `src/app/views/doorcfgview.js` — Doors: the door configuration chooser (pinned / build / shared pool), a form field and the «Конфигурации дверей» tab.
- `src/app/views/doorchips.js` — Door configuration name as chips (locking filled, other parts in a colored outline, count «×2» on top, cables in grey at the end) and the device color picker.
- `src/app/views/faultlist.js` — «Проверки с ошибками»: the list of cable faults and failed checks of the whole project, live while open, and the rows of one point's faults for its card (spec 10 § 5).
- `src/app/views/faultwindow.js` — The fault window «Ошибка»: what is wrong with one cat7 cable — the side, the standard, the wires cut, swapped or shorted on a drawn RJ45 connector, a note (spec 10 § 4).
- `src/app/views/funnel.js` — The funnel «▽»: one button beside a search that holds every filter of its screen and shows how many are on (spec 11 § 5.1, spec 12 § 7).
- `src/app/views/guide.js` — The in-app guide «Как пользоваться приложением»: sections from the design and the project to serial numbers and MAC, plus the separate «Шпаргалка» and «Словарик» parts.
- `src/app/views/history.js` — Change history screen «Откат записей»: who changed what and when, with undo of one record and undo of all a member's edits in a period, and the search by point or word.
- `src/app/views/hourspad.js` — The «Дополнительные часы» field of the day form (idea 012): «−», the number, «+» — the control of ui.js with half-hour steps and the word «часа» by the number.
- `src/app/views/import.js` — One-off import of a project's data from a polevoy-import-1 file (prepared from the AppSheet table) and its screen (opened by shell.js).
- `src/app/views/journal.js` — «История» tab: journal rows (point × work, from which statuses are computed) and the «Правка» form that adds or removes rows without a daily report entry.
- `src/app/views/latinfix.js` — Quick input in Latin letters: the shortcut list («тв = TV») kept in user preferences, and the settings dialog that edits it.
- `src/app/views/livecard.js` — The card «🌐 Живая страница» on «Ещё → Для руководства»: the switch of the live page, its link and the buttons for it, the time of its data and of the last visit (spec 14 § 1).
- `src/app/views/log.js` — Event log screen: build and device diagnostics plus the lines of the on-device event log, with copy and clear.
- `src/app/views/managersfolder.js` — Management folder «Для руководства»: a view-only shared Google Drive folder of a project with its management sheets, numbered drawings and problem list.
- `src/app/views/manualsview.js` — «Инструкции» card in the guide: a list by section, adding (title, section, file) and viewing photos and PDFs inside the app.
- `src/app/views/markdraw.js` — Drawing marks over a sheet: frames and circles, tags that do not cover each other, type icons, circles of an unfinished pull, the cameras of photos, and which mark a tap hits.
- `src/app/views/members.js` — Project members: names, invitations and removal (offering to undo the removed member's edits), plus the connect-link card (on the NAS copy «Как подключить коллегу» with the address).
- `src/app/views/menuwindow.js` — A window of actions: a button with an explanation per action, shared by the plan's tools and «➕ Добавить точки» on «Точки».
- `src/app/views/month.js` — «Месяц» screen: workdays of one month across all projects (date and place as in the daily report), with copy and send.
- `src/app/views/multifilter.js` — The several-value point filter control: a button that opens a window with checkboxes, and the «✖ Сбросить фильтры» button (spec 7 § 1.7).
- `src/app/views/ownworks.js` — Form field «Работы на точках» of the «Изменить» dialog (one point or a group, from «Точки», the plan or a rack): the works required now (from type, devices, cables) and an own set on top of them.
- `src/app/views/pdfpick.js` — Modal picker for a drawing PDF: from this project, from Google Drive (the «Чертежи» folders of the app's projects) or from the device.
- `src/app/views/pdfview.js` — The window that shows pages inside the app: a picture or a PDF page by page, with «➖» and «➕»; for the manuals (manualsview.js) and for the problem list (problempreview.js).
- `src/app/views/photos.js` — «Фото проекта» (spec 13 § 9): every photo of the project and the space they take, ticks to delete the ones not needed, and «↩ Вернуть» for 30 days.
- `src/app/views/phototiles.js` — Small pictures of photos: the row of a problem or a point with «📷 Фото» after it, and the tile that says where a photo is — waits, refused, on its way, no network (spec 13 § 7.3, § 8).
- `src/app/views/photoview.js` — A photo on the full screen: the point, date and author; left and right through the photos of a problem or point, zoom, red arrows, «📷 Ещё фото», «💾 В галерею», «Поделиться», «Удалить» (spec 13 § 8).
- `src/app/views/plananswer.js` — The answer of the point search on «🗺 План», the lines under the field: how many are found here, on the other drawings, without a place, hidden by filters, missed (spec 11 § 4.2).
- `src/app/views/planassign.js` — «🗺 Распределить на плане»: a modal where the marks of a drawing whose rack is unclear (one number exists in several racks) are assigned to racks.
- `src/app/views/plandraw.js` — Drawing a project sheet with its points, shared by «План», «Протяжки» and the checks window: opening the PDF, the frames, tags and pull circles of the points, and which point a tap hits.
- `src/app/views/planlink.js` — «🔗 Связать точки с чертежом»: parses a drawing by the caption catalog so that project points with the same labels get a place on the drawing.
- `src/app/views/planmodal.js` — «🗺 План»: the project's drawing with points colored by progress (brown — pulled, then yellow → green); tapping a point opens its card, and «📍 На чертеже» on a card opens the plan there.
- `src/app/views/plannumbers.js` — Builds the «📄 PDF с номерами» file of a drawing: the plan as the app shows it, with frames in the plan's progress colors, non-overlapping captions, hidden marks in white and a legend.
- `src/app/views/planpick.js` — «🔎 Значки без номеров»: a modal where icons on the drawing plan are found, numbered and turned into points.
- `src/app/views/planversion.js` — «🔄 Новая версия чертежа»: moves the points of a drawing onto its updated version, with recalculated coordinates.
- `src/app/views/planview.js` — Viewer of one drawing sheet on a canvas: one finger drags, two fingers zoom or scroll the page around it, the wheel zooms; a sharp tile is re-rendered when zoomed in.
- `src/app/views/pointchooser.js` — Dialog to choose a point of the project: the point search and the funnel «▽» with the type and rack filters and «only without a place on the drawing»; on choice it calls onPick(point, { rename }).
- `src/app/views/pointmerge.js` — Dialogs «🔀 Одинаковые точки» (point merge) and «🔌 Кабели не по номеру»: merge a point recorded two ways, and fix cable counts that do not follow the label.
- `src/app/views/points.js` — Points screens: the point form, the batch generator, the length input, the point card with history, the «Что осталось» list, mass actions and the «Точки» tab.
- `src/app/views/pointsfile.js` — Preview and adding of points from drawing parsing (JSON format polevoy-points-1).
- `src/app/views/poolview.js` — «🗂 Общий пул» browser inside every reference list (point types, devices, cables, works).
- `src/app/views/problemlist.js` — «Открытые проблемы» (spec 13 § 2): every open problem of the project, newest on top, with a search, the funnel «▽», the photos, ticks for «Кому решать» and «Решено», and «📄 PDF»; live while open.
- `src/app/views/problempreview.js` — The preview of the problem list (spec 13 § 5): a card per place with a piece of the drawing and its problems, the Hebrew PDF made of them with their photos, and the window «Какое место показать».
- `src/app/views/problems.js` — Problems on points (ADR 0017, 0031): the «Проблемы» reference screen and its form, the window «⚠ Проблема» (marking and editing), «✔ Решено» for selected points, the block of the point card.
- `src/app/views/project.js` — «Проект» tab: the card of the current project, the readiness bars per rack and the Google Drive and Sheets actions of the project.
- `src/app/views/projects.js` — All projects list plus the create and edit project forms.
- `src/app/views/pullview.js` — Pulls «🧵 Протяжки»: pick points on the plan → «До шкафа» → meters per point (own numeric keypad) → checklist → «Завершить» (the report form).
- `src/app/views/racks.js` — Racks and shilut screen «🗄 Шкафы и шилют»: the rack plan — which cat7 points sit in which panels (U) and ports (1–24).
- `src/app/views/racktable.js` — Rack table «📊 Таблица для шилюта»: card, dialog and generator of one Google Sheets file «תכנון ארונות ושילוט» per project — a plan sheet per rack plus a common shilut (port labels) sheet.
- `src/app/views/reportcheck.js` — «Проверьте отчёт»: the gaps of a daily report shown before it is sent, each line filled on the spot (spec 12 § 1.3, § 1.4).
- `src/app/views/roles.js` — The shared list «Роли» (spec 12 § 4.1): the list itself for «Выпадающие списки» and for the window opened from the contact form, and the form of one role.
- `src/app/views/searchfield.js` — The search field of points: one field and one index of the current context for every screen that looks for points.
- `src/app/views/settings.js` — «Настройки» tab: the project's reference lists (dropdown lists) with their item forms, and the entries to the management, rack and sheets screens.
- `src/app/views/sheetslist.js` — «Таблицы»: the user's own Google Sheets from Drive under their own names — a list in the app, tapping opens the sheet.
- `src/app/views/shilutsettings.js` — Shilut settings: patch-panel models (shared by all the user's projects), colors per point type, rack names and label templates.
- `src/app/views/siteaddress.js` — The address of the site (spec 12 § 5.1): the card on top of «Контакты» with «🚗 Waze» and the window «Адрес объекта» with «Ссылка на точку» and «📍 Я сейчас здесь».
- `src/app/views/solverwindow.js` — The window «Кому решать» (spec 13 § 1.3): the people of the open project, the roles without a person, «Не указано» and «➕ Новый контакт»; and how a solver reads on the screen.
- `src/app/views/tables.js` — «Таблицы для руководства» screen: the profiles of management sheets (which racks, types, statuses and columns go into a Google Sheet) and their edit form.
- `src/app/views/timepad.js` — The time field (idea 015): a button with the time and its own window with the boxes «часы» and «минуты», so the system keyboard does not pop up.
- `src/app/views/todos.js` — «Дела» tab: the urgent to-dos, the project's to-do checklist and reference notes with a full-screen note editor.
- `src/app/views/tohnitview.js` — «📐 Из чертежа»: parses a drawing (PDF) right in the app, without AI, by the caption catalog, and turns the captions into points.
- `src/app/views/urgenttodos.js` — Urgent to-dos on the screen: the block of «Дела и заметки», the form with the deadline, «🔔 Напомнить», the window «Срочные дела» of all projects and «Время напоминаний» (spec 12 § 2.3–2.5, § 3).
- `src/app/views/wizard.js` — New project wizard: the required steps from the project data to the «Создать проект» summary, then optional steps after the project is created.
- `src/app/views/workicon.js` — The icon of a work on the screen (idea 035): the square beside its name, the window «Иконка» with the whole set by groups, the field «Иконка» of a work's form.
- `src/app/views/worklist.js` — The list of works on the screen (idea 035): the window «Работа» of the report form, «Каталог работ» with its sections and order, the field «Раздел» of a work's form, the form of a section.
- `src/domain/arrows.js` — Arrows on a photo: a new one, which part of an arrow is under the finger, pulling an end or the whole arrow, and the points it is drawn from (spec 13 § 8).
- `src/domain/backupcheck.js` — Rules of the copy check: the seven weekly checks of the off-site copies in `polevoy-backups` and their Russian summary (stage 5 spec § 2.2, § 2.3; photos: spec 13 § 10).
- `src/domain/batchworks.js` — Several works at once: the works the chosen points wait for, grouped by work type, the «all» box of a group and the entries to write.
- `src/domain/cablefaults.js` — Cables of a point as separate things: the state of every cat7 cable (checked, faulty, unknown), its faults, and which works check and label it (ADR 0025).
- `src/domain/checkday.js` — The entries of the checks window in a day: one row per work and result, the records behind a row by rack, and what the row says about its time (spec 10 § 6.4).
- `src/domain/checkrecord.js` — What one tap of the checks window writes and how it is taken back: a check of one cable, the port labels of a point, a cable fault (spec 10 § 2.6, § 3.5, ADR 0025).
- `src/domain/checkround.js` — The round of the checks window: which points it shows, the colour of each one, which point comes next and what is left (spec 10 § 3).
- `src/domain/compose.js` — Composition of points from devices (the composite model): tasks, stages and statuses of a point computed from cables, devices and its type.
- `src/domain/contacts.js` — Contacts of a project: what a typed phone number calls and writes to, the order of the people, roles, the road to the site and copying people between projects (spec 12 § 4, § 5).
- `src/domain/context.js` — Builds the calculation context: lookup indexes over a project's data.
- `src/domain/dayoff.js` — Day off: the ready reasons, the text of a day off in Russian, Hebrew and English, and the check against a day of another project on the same date.
- `src/domain/deletedlist.js` — The deleted list: what was deleted in a project within the year, and what a return of one record writes, asks or refuses (spec 11 § 7.5, § 7.6).
- `src/domain/deviceid.js` — Serial number and MAC address of a device: parses scanned barcodes and QR codes, normalises the values and finds duplicates.
- `src/domain/doh.js` — Text of the daily report («дох») in Russian, Hebrew and English (section 3.5, Appendix A).
- `src/domain/doorcfg.js` — Door configurations (new scheme): there is one point type, «Дверь», and the kind of door is set by its configuration.
- `src/domain/drawingphotos.js` — Photos in the PDF of a drawing (idea 033, ADR 0032): the cameras of its places, points and open problems with the pictures behind them, and what they add to the fingerprint of the file.
- `src/domain/export.js` — Export of a whole project to Excel: sheets with values only (no formulas).
- `src/domain/extrahours.js` — Extra hours of a working day «шаот носафот» (idea 012): the day's value, the word by the number, the report addition and the input rules.
- `src/domain/fbcheck.js` — Checks of the own-database setup wizard: no sign-in, only public Google endpoints with the key from the settings (apiKey).
- `src/domain/filestore.js` — Rules of the phone's file store on the NAS copy: what an answer to a sent file means, and which pictures and originals leave the phone when they are old or take too much room (spec 13 § 7.3).
- `src/domain/filters.js` — Pure rules of the several-value point filter: ticking, group lines, special lines, «all ticked = off», button text; options and matching of each filter (spec 7 § 1.6, spec 11 § 5).
- `src/domain/generator.js` — Batch point generator (section 2.4): prefix + number (+ «-» and the next number for a pair) (+ suffix).
- `src/domain/gesture.js` — Fingers on a drawing: two zoom it or scroll the page, decided once per gesture; the glide of that page; and one held finger that takes a thing along, with the place of its magnifier.
- `src/domain/googleauth.js` — Rules of the Google Drive and Sheets sign-in: which OAuth client and scopes, the authorization address, the return address and telling this flow's return from any other.
- `src/domain/historysearch.js` — The search in the change history: which events belong to a point, the old names of points, the words of an event, and what a change changed (spec 11 § 7.2, § 7.3).
- `src/domain/iconset.js` — The pictures of works (idea 035): 192 line icons of the trade by groups, each with an id that never changes, a Russian name and a path in a 24 × 24 box.
- `src/domain/index.js` — Re-exports the pure domain modules as one import point for the app.
- `src/domain/latin.js` — Cyrillic ↔ Latin in point names: look-alike letters, layout-independent search and quick-input shortcuts.
- `src/domain/livecard.js` — What the card «Живая страница» says (spec 14 § 1): the address of the live page for a key, and the state of the page from the server's answer and the clock.
- `src/domain/liveextract.js` — The extract: the only data the live page of a project gets, built field by field from its records, and the fingerprint that says whether it changed (spec 14 § 2, ADR 0026).
- `src/domain/managers.js` — Small shared helpers of the management sheets: file names, dates for Google Sheets, the update stamp text, the data hash and the choices kept through an update of the folder.
- `src/domain/manuals.js` — Manuals of the guide: photos of diagrams, PDFs, tables.
- `src/domain/merge.js` — Point merge: the same point recorded in two ways — a double «FC/B05-06» and singles «FC/B05» + «FC/B06» (the old drawing parsing split doubles into singles, the new one keeps them double).
- `src/domain/month.js` — Month report: the sum of all daily reports of a month (RU) and «דוח חודשי» in Hebrew (section 5.2 of the technical specification).
- `src/domain/openrules.js` — Derives the open-version Firestore rules from firestore.rules, so the two files never diverge.
- `src/domain/ownnames.js` — Own English names of catalog items (`nameEn`, stage 7): what a form writes and the name → English map the translation layer lays over the English screen.
- `src/domain/ownworks.js` — The own set of works on selected points (the point's or a group's «Изменить» window): what is required now and what to write into the point.
- `src/domain/pbauth.js` — Sign-in rules of the NAS copy (PocketBase): the three-way start, the outcome of a token refresh, the manual code flow's address and state check, error texts and the sign-out question.
- `src/domain/pbqueue.js` — Write-queue rules of the NAS copy: where an op lands in the local copy, replaying queued ops, the chunking of queue items into requests and what each answer of the write route means.
- `src/domain/pbread.js` — Reading rules of the NAS copy: record → document, read marks, delta and page filters, the rollback check, full-read replacement, event-apply, and the export to the backup format.
- `src/domain/pbrestore.js` — Restore rules of the NAS copy: a full server backup (Firebase or a PocketBase export) → the users, records and checks of a restore into PocketBase.
- `src/domain/pbstate.js` — What the NAS copy's screens show about the server: which one banner is under the top bar, the «Сейчас» line of «Подключение к базе», the last update and the «⬇» parts.
- `src/domain/pbwrite.js` — Write semantics and rules of the NAS copy's write route: app writes → ops, Firestore-like merges, a copy of the Firestore rules, and the whole route logic over a small store.
- `src/domain/photocleanup.js` — Which photo files the night job erases: those whose every record was deleted over 30 days ago, and those that no record ever named for 60 days (spec 13 § 9, ticket 13.8).
- `src/domain/photocopy.js` — The copy of photos on Google Drive (spec 13 § 10): the months and names of the archives, what the night writes about the copy, its line on «Фото проекта», the numbers for «Проверка копий».
- `src/domain/photolist.js` — «Фото проекта» (spec 13 § 9): one row per photo file with its points and problem, the three reasons a photo can go, the space taken, the deleted ones of 30 days and what both buttons write.
- `src/domain/photoplaces.js` — Photos on the plan (idea 033): the places of a drawing and their photos, the photos a camera by a point stands for, where the cameras are drawn and what a tap hits.
- `src/domain/photos.js` — Photos of problems and points (spec 13 § 7.1, § 8; ADR 0030): which photos a problem and a point show, the records of new photos, the points sharing a file, what a missing photo says.
- `src/domain/photozoom.js` — A photo on the full screen: its size on the screen, zooming around the fingers, how far it may be moved, and what a swipe means (spec 13 § 8).
- `src/domain/plan.js` — Drawing plan, shared by the app and the server: the color of a point (planColor), readiness by rack, the legend, the drawing's points for the «PDF с номерами» and its fingerprint.
- `src/domain/planfilters.js` — Pure rules of the stage filter of «План» and «Точки», of a ticked stage no point of the drawing has, and of the focus point on the plan (spec 7 § 2.3, spec 11 § 5.2).
- `src/domain/planlayout.js` — The height of the drawing on «🗺 План»: what the window shows of its scrolling part, minus the rows that stay on the screen with the drawing.
- `src/domain/planmemory.js` — The plan's view memory: the record kept on this device (last drawing, and per drawing the page, centre and zoom), its validation, the choice of the drawing to open and centre ↔ corner of a view.
- `src/domain/points.js` — Points: natural sorting, cables and metrage (sections 3.4, 3.8, Appendix A).
- `src/domain/pointsearch.js` — The point search: one rule by which every search field finds points — names, lists and ranges, a single of a double point, racks, panel ports and words (spec 11 § 3).
- `src/domain/pointsimport.js` — Adds points from a file (for example after a drawing is parsed): parses it, plans the import and builds the write operations.
- `src/domain/pool.js` — Shared pool (one database for everyone): point types, devices, cables and works; fingerprints, dependencies, inbox candidates and change lists.
- `src/domain/problemcards.js` — The place cards of the problem list: which problems share a piece of the plan (a room, a fixed one, one set by hand), its clip, the numbers of the marks and the frame moved by a finger (spec 13 § 3).
- `src/domain/problemfile.js` — The words of the Hebrew problem list: from the place cards to the plain data the PDF is drawn from — the head, the lines and the photos of every card, dates and solvers in Hebrew (spec 13 § 4.2).
- `src/domain/problemfolder.js` — The problem list of the management folder: every open problem of a project made into the input of the Hebrew PDF, and the fingerprint that says whether the file must be made anew (spec 13 § 6).
- `src/domain/problemlist.js` — «Открытые проблемы»: one row per open problem of one point, their order and age, what the funnel and the search leave, which ticks stay and what «Кому решать» and «Решено» write (spec 13 § 2).
- `src/domain/problems.js` — Problems on points (ADR 0017, 0031): which shared problems fit a point, its open and solved marks, the write operations for marking, editing and solving, labels and counts.
- `src/domain/pull.js` — Cable pulls («Протяжки»): choose points on the plan → «до шкафа» (to the rack) → meters per point → checklist → finish (written into the daily report).
- `src/domain/quantity.js` — The rules of the quantity control «− 1 +» (idea 036): which units are pieces, the steps and their lower edge, the typed text and what a form saves.
- `src/domain/rack.js` — Racks and port labels: panel ports of cat7 points, the rack plan, automatic port assignment, label colors and caption texts.
- `src/domain/remaining.js` — «What is left»: the stages and works a point still lacks (taking the point type's stages into account), and what the record button records.
- `src/domain/report.js` — Management sheets: profiles (what to show) and building the sheets (colour legend, update stamp, point rows, the last rack sheet «Итоги по шкафам») with values only, no formulas.
- `src/domain/reportcheck.js` — The check of a day before its report is sent: the lengths, meters and times that are missing, and a day without entries (spec 12 § 1.2).
- `src/domain/rowlinks.js` — Row links of the management drawings: for every point the address of its row in the main management sheet, put on the points of a drawing, and the fingerprint of such a copy.
- `src/domain/seed.js` — Starting reference lists for a new project: work catalog, point types, cables, devices, units, culprits and delay reasons (section 4 of the functional description).
- `src/domain/shared.js` — Shared lists (delay reasons, culprits, problems, roles, looks of works — one per database, in the pool): the lookup view over the pool and a project's old list, what pickers offer, the merge plan.
- `src/domain/sheetfit.js` — New drawing version («тохнит»): moving points from the old sheet to the new one when the new sheet has another size, a different crop or another scale.
- `src/domain/shilutsheet.js` — Rack table for Google Drive: a «rack plan» sheet for each rack (section) and a common sheet of port labels.
- `src/domain/solver.js` — «Кому решать»: who has to solve an open problem — a contact of the project or only a role — what a problem mark keeps of it, how it reads and the day a problem was added (spec 13 § 1).
- `src/domain/status.js` — Point statuses, installation and completeness (sections 3.1–3.3, Appendix A): pointInfo and the cable helpers around it.
- `src/domain/sync.js` — Pure decisions about stored data, made without touching the network: delta or full read, retention of deleted records, rejected writes, the daily write limit, an old server backup.
- `src/domain/testplan.js` — The test drawings: two generated one-page PDFs and the points, journal rows, problem marks, a cable fault and door configuration that show every progress look of the plan.
- `src/domain/timepad.js` — Time typed in hours and minutes (idea 015): the stored minutes split into the two boxes, one key applied to them and the boxes back to minutes.
- `src/domain/typelib.js` — Shared pool of point types: the standard types + «my pool» (types saved from any project; kept in the personal settings).
- `src/domain/urgent.js` — Urgent to-dos: Israel's clock, the deadline of a to-do, its color, order and words, the days of a reminder and the day of the morning window (spec 12 § 2.2).
- `src/domain/worklook.js` — The look of works: the icon and color of a work, sections of a work type and the place of a work in the lists, one shared list for all projects (idea 035, ADR 0033).
- `src/edition.js` — Connection to the database, the work mode (Firebase or on this device) and the pool administrator.
- `src/firebase.js` — Firebase connection: Google sign-in and a Firestore database with a persistent offline cache.
- `src/i18n/index.js` — Interface languages: Russian (the source), English, Hebrew (right to left), and the translation layer over the screen.
- `src/live/card.js` — The card of a point on the live page, a sheet over the lower part of the screen, and the list «Точки на этой отметке» (spec 14 § 6.4).
- `src/live/find.js` — The search of points on the live page: the app's rule over a point's label, rack, type, floor and open problems, in all three languages.
- `src/live/hint.js` — Which hint stands under the top of the live page: how to put it on the home screen, or to open the link in a real browser when this one cannot keep it (spec 14 § 7.4).
- `src/live/keep.js` — What the live page keeps on the phone: IndexedDB `pm-live` with the links that were opened and what they showed, the files of their pages, and the settings of the page (spec 14 § 7.1).
- `src/live/loading.js` — Loads the files of an open live page to the phone, so that it works without a network: the drawing packs, the small photos, the full photos of open problems (spec 14 § 7.2).
- `src/live/main.js` — The live page at /live/: takes the key from the address, opens its link, loads its files and puts the screen together (spec 14 § 6, ADR 0026, 0036).
- `src/live/others.js` — The links the live page keeps beside the open one: which are listed, those not opened for 60 days and those the server calls dead are erased with their files (spec 14 § 6.2, § 7.2, D16).
- `src/live/pack.js` — Reads a drawing pack on the live page: finds the ready pictures of a piece of the sheet and puts them together on a canvas (spec 14 § 5.1, § 6.3, ADR 0035).
- `src/live/photos.js` — Photos on the live page: the small pictures of a card and of «Проблемы», and the full screen with left and right, zoom and the red arrows (spec 14 § 6.4).
- `src/live/plan.js` — «План» of the live page: the search of a point, a tab per sheet, the sheet under the fingers with the marks of its points and the cameras of its photos, and the legend as a filter (spec 14 § 6.3).
- `src/live/points.js` — What the live page says about a point, a problem and a photo, as plain data: a card, the rows of «Проблемы», the photos behind a camera, the files worth loading (spec 14 § 6.4, § 7.2).
- `src/live/problems.js` — The tab «Проблемы» of the live page: a row per open problem of a point, the newest on top (spec 14 § 6.5).
- `src/live/progress.js` — The numbers of «Готовность» on the live page: how many points are ready in all, by rack and by type (spec 14 § 6.5).
- `src/live/searchbox.js` — The field «Найти точку» on «План» of the live page and the list of its answers under it (spec 14 § 6.3).
- `src/live/server.js` — What the live page asks the server and how an answer is understood: the extract and the files it names, with the key of the link in a header (spec 14 § 4.1, § 6.2, ADR 0036).
- `src/live/session.js` — One link that is open on the live page: shows what is kept, asks the server, and decides what each answer means for the screen and for what is kept (spec 14 § 6.2).
- `src/live/sw.js` — The service worker of the live page: keeps the page's own files, so that it opens without a network, and nothing else (spec 14 § 7.3, D6).
- `src/live/texts.js` — Every text of the live page in Russian, Hebrew and English, and the two small functions that put them together (spec 14 § 11.2, § 11.3, D8).
- `src/live/view.js` — The screen of the live page: the language, the list of kept links, the texts of a page that cannot be shown, the time of the data, the hint, the loading, the tabs, «Готовность» (spec 14 § 6, § 7).
- `src/log.js` — Event log for debugging: kept in memory and in localStorage (`pz.log.v1`, the last 300 lines).
- `src/main.js` — App entry point: starts the language, theme and device helpers, decides what to show (the first-launch screens, the on-device mode or the Firebase sign-in) and starts the shell.
- `src/push-sw.js` — The push part of the service worker on the NAS copy: shows a reminder, sets the number on the icon, opens «Дела и заметки» at a tap.
- `src/tohnit/engine.js` — Drawing parsing without AI, step 2: the logic that turns the extracted PDF text into points (a port of tools/tohnit/tohnit.py: scan → catalog rules → points + questions for a person).
- `src/tohnit/extract.js` — Drawing parsing, step 1: extracts text, icons and layers from a PDF through MuPDF (the same engine as tools/tohnit/tohnit.py).
- `src/tohnit/hebrew.js` — Hebrew lines of the PDFs the app makes: the order of the characters in a right-to-left line, their widths, wrapping by words and drawing (spec 13 § 4.1).
- `src/tohnit/hefont.js` — Noto Sans Hebrew (Hebrew letters only) as a base64 string, for the Hebrew lines of the PDFs.
- `src/tohnit/icons.js` — Icons without numbers: tap an icon, find the same ones (by the text inside or by shape), then number them in a chain by neighbours.
- `src/tohnit/legendhe.js` — The Hebrew legend of «PDF с номерами»: the page is drawn separately (MuPDF DocumentWriter + the embedded Hebrew font) and inserted into the document.
- `src/tohnit/linking.js` — Matching project points to the captions on a drawing: exact pairs, similar ones (other separators, an extra beginning) and those without a pair.
- `src/tohnit/livepack.js` — A drawing pack: one sheet of a drawing cut into ready pictures of three sizes, all in one file, which the live page shows without a PDF reader (spec 14 § 5.1, ADR 0035).
- `src/tohnit/numbered.js` — Builds «PDF с номерами»: the drawing PDF marked like the plan in the app, with a legend page at the end (in Russian or in Hebrew through legendhe.js).
- `src/tohnit/pattern.js` — Caption pattern builder from examples: a caption is cut into parts (letters / digits / signs) and a person says what each part means.
- `src/tohnit/photojpeg.js` — A photo made ready for the problem list: shrunk, with its arrows drawn in, as a JPEG (spec 13 § 4.2, § 8).
- `src/tohnit/photopages.js` — The photos in «PDF с номерами» (idea 033, ADR 0032): the cameras on the drawing and a page per photo at the end of the file, linked there and back.
- `src/tohnit/problempdf.js` — The Hebrew PDF of open problems (spec 13 § 4): a card per place with a piece of the drawing and the photos, then the customer's own pages with the same numbered frames, linked there and back.
- `src/tohnit/rooms.js` — Rooms of a drawing page: the wall and door layers of the PDF are drawn into a grid, its empty regions are the rooms, and a point gets the one its caption stands in (ADR 0029, spec 13 § 3.2).
- `src/tohnit/worker.js` — Background drawing parsing (a Web Worker): heavy PDF reading does not slow the screen down.
<!-- code-map:end -->
