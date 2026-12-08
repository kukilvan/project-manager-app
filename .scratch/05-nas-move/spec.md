Status: accepted

# Stage 5. After the move — spec

Built from `.scratch/05-nas-move/description.md` (accepted 2026-12-08). The stage has no ideas filed. Sections 1–5 are the items A–E of the description, § 6 the phone check (F), § 7 the message to the NAS project (G), § 8 the memo and the account steps (B, C). § 9–12: docs, edge cases, tests, tickets.

Decided in this session with the owner (2026-12-08): **the NAS-lost case (fire, theft and the like) is not considered** beyond the off-site copies that already exist. A gap found there (after a restore onto a new server the users get new ids, so writes still waiting on the phones stay unsent) is recorded as KI-24 and not planned.

Checked against real responses in this session: PocketBase 0.42.3 (local, `tools/pb-dev.mjs`) creates a `users` record with a given 15-character id, alone and in a batch, and refuses a Firebase-style id with 400 (the KI-24 note). Not checkable here: the Drive rename (needs the service account's key, which stays on the NAS and in GitHub secrets) and anything at `https://<host>` (the session has no host yet); both are proven by the tickets' checks, and the code is safe either way (§ 4.2, § 1.3).

## 1. Checks on the NAS (item A)

### 1.1 What changes for the owner

From ticket 01 on, after a ticket or a quick fix the owner checks on the NAS copy (the icon «Проекты дом», real data), not on the GitHub site. The closing message says so only after the session has seen the NAS serve the pushed build.

Which change is checked where:

| The change touches | Owner's check | Session before the message |
|---|---|---|
| the app (screens, `src/domain`, `src/app`, styles, translations) — almost every change | on the NAS: open «Проекты дом», see the new build, then the steps | deploy green, then `node tools/nas-live.mjs` says the NAS serves the build |
| only the job scripts (`scripts/nas-jobs.mjs` and what it imports) | the next morning: what the night run made (Drive file, sheet, `polevoy-backups`); the session names exactly what | deploy green, `nas-live` green (the jobs switch with the site, R-SITE-2) |
| new migrations or hooks | on the NAS as the first row; the message names the migration and says the NAS keeps a `before-update` copy | the migration test on a copy of the real data first (`docs/workflow.md`, unchanged), then as the first row; `nas-live` also checks the schema |
| only the GitHub site, Firebase or on-device mode (`src/firebase.js`, `setup.js`, `start.js`, `migrate.js`, `firestore*.rules`, Firebase workflows) | nothing on the phone; the message says «на телефоне проверять нечего: это изменение только для сайта на GitHub, им пользуются другие» and what the session checked | self-check in `?mem=1` on the Pages build, deploy green |
| only docs | none (stage docs still wait for «Коммит») | — |

The owner's check always begins with the build line (the update is automatic; the line proves it):

> 1. Откройте значок «Проекты дом». Если он был открыт — закройте его полностью и откройте снова.
> 2. ☰ → «Настройки» → строка «🔄 Обновить приложение (версия 1.2.0, сборка 2026-12-10 14:05)». Сборка должна быть **2026-12-10 14:05**. Если там другое время — нажмите эту строку и подождите, пока приложение перезапустится.

(`<build>` is the value `nas-live` printed, the same string the menu shows: `__BUILD__`, UTC.)

### 1.2 Build info: `build.json`

Both builds (`npm run build`, `npm run build:nas`) write `build.json` next to `index.html`:

```json
{"app":"pm","version":"1.2.0","build":"2026-12-10 14:05","commit":"<40-char sha>","backend":"pocketbase"}
```

- `build` is the same string as `__BUILD__` (computed once in `vite.config.js` and used for both).
- `commit`: `GITHUB_SHA` in CI, else `git rev-parse HEAD`, else `""` (no git).
- `backend`: `"pocketbase"` for the NAS build, `"firebase"` for the Pages build.
- Not precached: the service worker's `globPatterns` has no `json`, and it must stay so (a test reads the built `sw.js` and finds no `build.json`).
- The NAS serves it at `https://<host>/build.json` from `pb_public` (R-SITE-1), Pages at `/project-manager-app/build.json`.
- `tools/same-code.mjs` builds both trees with fixed values: the plugin takes `PM_BUILD_STAMP` and `PM_BUILD_COMMIT` from the environment when set; same-code sets both (as it now fixes `__BUILD__`). A base older than ticket 01 shows `build.json` as «extra in the new build» — expected only for comparisons across that ticket.

### 1.3 The live check: `tools/nas-live.mjs`

```
node tools/nas-live.mjs [--commit <sha>] [--wait <minutes>] [--host <https://…>]
```

- **Host.** `--host`, else the environment variable `PM_NAS_HOST`, else the file `.nas-host` in the **main checkout** (the folder above `git rev-parse --path-format=absolute --git-common-dir`, so a session in a worktree finds it too). The file holds one line, `https://<host>` (a bare host gets `https://`; `http://` is refused). `.nas-host` goes into `.gitignore`. No host → exit 2 with «No NAS address: put https://<host> into .nas-host in the main checkout (git-ignored)»; the session then asks the owner once, in Russian: «Пришлите адрес домашнего сервера — тот, что открывается в Safari, начинается с https://. Я сохраню его только на этом компьютере, в файле, который не попадает на GitHub.» and writes the file.
- **Never prints the host**: every line goes through a scrubber that replaces it with `<host>` (also inside error messages of `fetch`).
- **Expected:** `--commit`, else `git rev-parse HEAD` (the session runs it right after `git push origin HEAD:main`); the expected schema is `PB_SCHEMA` of `src/domain/pbwrite.js` in the working tree.
- **Loop**, every 15 s, up to `--wait` minutes (default 10): `GET <host>/build.json?t=<ms>` and `GET <host>/api/pm/info`, both `cache: 'no-store'`, 10 s timeout, user agent `pm-nas-live`. Read only; no sign-in.
- **Results** (English, for the session):

| Seen | Output | Exit |
|---|---|---|
| `build.json` commit = expected, `/api/pm/info` schema = expected | `NAS serves the build: version 1.2.0, build 2026-12-10 14:05, commit abc1234, schema 2.` | 0 |
| another commit that contains the expected one (`git fetch -q origin main` once, then `git merge-base --is-ancestor <expected> <served>`: a later push, such as the pool bot's Monday commit) and the schema expected | `NAS serves a newer build that contains abc1234: version …, build …, commit def5678, schema 2.` | 0 |
| commit = expected, schema lower | `NAS serves the new site but the database is at schema N, the build needs M: the NAS holds the migration — tell the owner to ask the NAS project.` | 1 |
| still the old commit at the end | `NAS did not install abc1234 in 10 min: it serves build <b> (commit def5678).` | 1 |
| `build.json` answers HTML or 404 (a build from before ticket 01: PocketBase falls back to `index.html`) | keeps waiting; at the end `NAS serves a build without build.json (older than ticket 5.1).` | 1 |
| network error, timeout, HTTP 5xx or Cloudflare 52x the whole time | keeps waiting; at the end `NAS does not answer (<last error>): the owner checks later.` | 1 |
| no host | as above | 2 |

- The pure parts (`hostFrom(argv, env, readFile)`, `normalizeHost`, `judge(buildJson, info, expected)`, `scrub`) are exported for tests.
- What the session does with exit 1: like a failed deploy — find out why before reporting. «NAS does not answer» is not the session's to fix: the message tells the owner the build is pushed, the NAS did not confirm, and the check waits until the NAS answers (the owner then writes «дальше»/the check result in the same session).

### 1.4 ADR 0022 (new) and ADR 0011

**ADR 0022 «The owner checks every change on the NAS copy»**, status accepted, replaces the *where the owner checks* part of ADR 0011. Text, in short:

- Since 2026-12-04 the owner works only on the NAS copy; the GitHub site serves everyone else (ADR 0012). Every push to `main` reaches the NAS within about a minute (R-SITE-2), so the owner's «live» is the NAS.
- After the deploy the session runs `tools/nas-live.mjs`: `/build.json` of the NAS must carry the pushed commit and `/api/pm/info` the build's schema; only then the owner is sent to check, on the NAS. `<host>` stays out of the public repo: a git-ignored `.nas-host` on the PC.
- Changes only for the GitHub site or Firebase: self-check only. Job changes: checked the next morning. Migrations: run on a copy of the real data first (`docs/workflow.md`).
- Considered: checking on the GitHub site (the owner no longer uses it, and it is another storage); reading only the release manifest `nas-site.json` (says what was published, not what the NAS serves); asking the owner which build they see (slow, and the tool can see it).
- Consequences: a broken change reaches the owner's real data within a minute, as before with Firebase: the self-check stays the gate; the NAS's `before-update` copy and its «serve the previous build» are extra nets; the session needs the host once per PC.

ADR 0011: the status line becomes `accepted; where the owner checks: replaced by ADR 0022 (2026-12-…)`. Its text is not rewritten.

### 1.5 Docs of item A

- `CLAUDE.md`, the golden rule: «every push to `main` deploys the GitHub site and, about a minute later, the owner's NAS copy; the owner checks on the NAS copy (ADR 0022)». "Run": `NAS live check (after a push): node tools/nas-live.mjs` and `.nas-host` in one line.
- `docs/workflow.md`:
  - Self-check: a new last step «after the push: deploy green, then `node tools/nas-live.mjs`; a build the NAS does not serve is found out before the report, like a failed deploy» and the table of § 1.1 (which change, where it is checked).
  - End of a session, step 2: «wait for the deploy, then `nas-live`»; step 3: «it is on the NAS, build `<build>`» instead of «it is on the site».
  - Quick fix: «(ADR 0011, 0022)».
  - Instructions for the owner: checks are on the iPhone in the icon «Проекты дом»; the build line first (§ 1.1).
- `PROJECT_CONTEXT.md` State: «Version 1.2.0 live on the NAS copy and at https://kukilvan.github.io/…».
- `CONTEXT.md`: **Build info** (`build.json`), **NAS live check** (`tools/nas-live.mjs`).
- `docs/code-map.md` (built) and its "Not code" list (`tools/nas-live.mjs`, `.nas-host`).

## 2. The weekly check of the copies (item D)

### 2.1 Where and when

**GitHub Actions of the private repo `kukilvan/polevoy-backups`**, every Sunday at 04:17 UTC (06:17 Israel time in winter), plus a manual run. Reasons: its logs are private (the public repo's are not); it needs nothing from the NAS project and no secret (the run's own `GITHUB_TOKEN` reads the repo; the app repo is public); a failed scheduled run e-mails the owner (GitHub sends it to whoever last changed the schedule line: the owner's account, which the session pushes with). About 3–5 minutes a week of the private repo's free 2,000 minutes a month. Rejected: a fifth job of the NAS agent (needs a PocketBase binary in the agent's image and work by the NAS project; it would also not run when the NAS is down); the public repo (data in public logs); the owner's PC (not always on).

**All code stays in this repo** (ADR 0019): `polevoy-backups` gets one short caller file; the steps are a reusable workflow here.

- `.github/workflows/backup-check.yml` in this repo: `on: workflow_call` only (it never runs here by itself), input `simulate` (`none` | `broken`), one job «Восстановить и сравнить» on `ubuntu-latest`:
  1. check out the caller repo (`polevoy-backups`), depth 1, into `backups/`;
  2. check out `kukilvan/project-manager-app` at `main`, depth 1, into `app/`;
  3. Node 22 (`actions/setup-node`);
  4. cache `app/.cache/pocketbase` keyed by `PB_VERSION`; `node tools/pb-dev.mjs fetch` in `app/`, up to 3 tries 30 s apart;
  5. `node scripts/backup-check.mjs ../backups` in `app/`, with `PM_CHECK_SIMULATE`, `PM_REPO_SIZE_KB` (from `gh api repos/${{ github.repository }} --jq .size`, empty if that fails) and `GITHUB_STEP_SUMMARY`.
  No npm install: the restore tool and `pb-dev` need only Node.
- The caller, kept in this repo as `tools/check-copies.yml` (header comment: copied verbatim to `polevoy-backups/.github/workflows/check-copies.yml`):

```yaml
name: Проверка копий
on:
  schedule:
    - cron: '17 4 * * 0'
  workflow_dispatch:
    inputs:
      simulate:
        description: 'broken — нарочно показать поломку (проверка письма)'
        type: choice
        options: [none, broken]
        default: none
permissions:
  contents: read
jobs:
  check:
    uses: kukilvan/project-manager-app/.github/workflows/backup-check.yml@main
    with:
      simulate: ${{ inputs.simulate || 'none' }}
```

- Ticket 03 puts the caller into `polevoy-backups`: `gh repo clone kukilvan/polevoy-backups <scratchpad>/bk -- --depth 1` (work data: scratchpad only, never this repo), add the file, commit «Проверка копий: еженедельная проверка восстановления (project-manager-app, этап 5)», push; on a non-fast-forward (the NAS pushed meanwhile) `git pull --rebase` and push again. Nothing else in that repo is touched.
- Effect on the NAS agent: its clone gets `.github/` at the next `backup` (`syncClone` resets to the remote); its commits never touch that folder, so its contents-only token is enough. Every reader of `polevoy-backups` lists only date folders (`/^\d{4}-\d{2}-\d{2}_\d{4}$/`: `newestBackup`, `pruneOld`, `previousBackups`, `starter-from-backup.mjs` — checked), so the new folder changes nothing for them.

### 2.2 What `scripts/backup-check.mjs` checks

`node scripts/backup-check.mjs <backups folder>`; the rules are pure in `src/domain/backupcheck.js`, the runner does files, the throwaway PocketBase and the summary. Six checks, always all six (one failing does not stop the next, except that 4 needs 3):

| # | Check | Red when |
|---|---|---|
| 1 | **Свежая копия** — the newest date folder | its time (from the name, UTC) is more than 30 h before the run |
| 2 | **С домашнего сервера** | a «(полная).json» of the newest folder lacks `"source": "pocketbase"` (a Firebase job was switched back on, or the folder was made by hand) |
| 3 | **Читается** | a JSON file of the newest folder does not parse, or `ИТОГ.json` names other projects or other counts than the files hold |
| 4 | **Восстанавливается** | the restore into a throwaway PocketBase fails: a plan conflict, a write error, the count check or the full compare (`runRestore` of `scripts/pb-restore.mjs` with `--write --verify`, on `tools/pb-dev.mjs` `startPocketBase` with an empty temp data folder, a free port, the migrations and hooks of `main`; stopped and its folder removed in every case) |
| 5 | **Не стала меньше** — against the newest folder at least 6 days older than the newest (none: «— пропущено: нет копии недельной давности») | a project of that folder is missing from the newest; or in any project a collection other than `history` has lost more than 10 % **and** more than 20 live documents (live: not `deleted: true`). History is left out: the cleanup removes year-old entries on purpose |
| 6 | **Помещается в GitHub** | a file of the newest folder is over 50 MB (GitHub refuses files over 100 MB, so the night push would start failing), or the repo is over 4 GB (`PM_REPO_SIZE_KB`; unknown: «— пропущено») |

Exit codes: 0 — all green; 1 — any red; 2 — the check could not run (no PocketBase binary after the tries, the backups folder missing or empty, an exception outside the checks). The run fails on 1 and on 2; the summary's first line tells them apart.

`PM_CHECK_SIMULATE=broken`: check 4 runs for real, then one record on the throwaway server is changed before the compare, so check 4 is red with one difference; the summary starts with the trial line. For the ticket's check of the e-mail path.

### 2.3 The summary (Russian, `GITHUB_STEP_SUMMARY` and the log)

First line, one of:
- «✅ Копии в порядке»
- «❌ С копиями проблема»
- «⚠️ Проверка не запустилась»

With `broken` a line before it: «🧪 Пробный запуск: поломка показана нарочно, копии не трогались.»

Then the six lines, each «✓ <Название>: <коротко>», «✗ <Название>: <что не так>» or «— <Название>: пропущено, <почему>». Texts:

| # | ✓ | ✗ |
|---|---|---|
| 1 | «Свежая копия: 2026-12-13 01:30 UTC (3 ч назад)» | «Свежая копия: последняя — 2026-12-10 01:30 UTC, 75 ч назад. Ночные копии не делаются» |
| 2 | «С домашнего сервера: да» | «С домашнего сервера: нет — файл «<имя>» сделан не домашним сервером. Не включена ли задача «Server backup» на GitHub?» |
| 3 | «Читается: 5 файлов, 2 проекта» | «Читается: файл «<имя>» повреждён» / «Читается: ИТОГ.json не совпадает с файлами (<проект>)» |
| 4 | «Восстанавливается: 17 912 документов записаны и совпали» | «Восстанавливается: нет — <первая причина>; различий: N» and up to 20 lines «<где> <ключ>: нет на сервере / лишний / отличается» (keys only, never values) |
| 5 | «Не стала меньше: сравнено с копией 2026-12-06 01:30» | «Не стала меньше: проект «<имя>» пропал из копии» / «Не стала меньше: «<имя>», <коллекция>: было 608, стало 412. Если вы удаляли это сами — всё в порядке» |
| 6 | «Помещается в GitHub: самый большой файл 14 МБ, репозиторий 0,7 ГБ» | «Помещается в GitHub: файл «<имя>» — 57 МБ, GitHub не примет больше 100 МБ» / «… репозиторий 4,2 ГБ» |

Last line:
- red: «Что делать: откройте сессию проекта «Менеджер проектов» и пришлите снимок этой страницы (ВОССТАНОВЛЕНИЕ.md, § 3.4).»
- could not run: «Копии не проверены из-за сбоя GitHub или сети. Проверка повторится в следующее воскресенье; если так два раза подряд — сообщите в сессию проекта.»

No document values anywhere; project names, collection names, keys and counts only (the repo and its logs are private). The restore tool's own lines (the people list with e-mails) go to the private log only, not to the summary.

### 2.4 Alerts

- A red or could-not-run Sunday run → GitHub's e-mail «Run failed: Проверка копий» to the owner. The account steps (§ 8.3) include checking that GitHub sends e-mail for failed workflows.
- Offered to the NAS project (§ 7), optional: their monitor may turn a failed «Проверка копий» run into a Telegram alert (needs read access to Actions of `polevoy-backups` for their token, which the owner would add).

## 3. Retention: 30 folders (item E, KI-22)

- `KEEP_BACKUPS = 30` in `scripts/server-backup-lib.mjs`; the comments that say «15» follow (`runServerBackup`'s header, `config().local` in `scripts/nas-jobs.mjs`: «kept like the clone's last 30»).
- Applies to the NAS's clone and `backups-local`, and to the disabled GitHub «Server backup» (unchanged behaviour there, no run expected).
- Growth: about 22 MB a folder, so about 660 MB in the working tree of `polevoy-backups` and in the agent's depth-1 clone on the SSD; git history keeps dropped folders either way. The NAS project is told (§ 7). From about 2026-12-19 the repo stops dropping folders until it holds 30 (about 2027-01-03).
- KI-22 → `fixed (test: …)`.

## 4. The Drive copy renamed by the job (item E, KI-23)

### 4.1 Names

- `DRIVE_FILE_NAME = 'Автокопия данных.zip'`; `OLD_DRIVE_FILE_NAMES = ['Автокопия данных (обновляется каждые 2 дня).zip']`.
- The header comment of `scripts/drive-backup-lib.mjs` and its «spec 4 § 8» comment are rewritten (the name changed, the job renames).
- `.github/workflows/server-backup.yml` header comment: the new name and the folder «Менеджер проектов».

### 4.2 `uploadDriveBackup` (shared by the NAS job and the disabled GitHub step)

1. List: `q = (name = '<new>' or name = '<old>') and trashed = false`, `fields=files(id,name,modifiedTime)`, `orderBy=modifiedTime desc`, all drives as now.
2. Pick: the newest file with the new name; else the newest file with the old name; none → throw «на Диске нет файла «Автокопия данных.zip», открытого сервисному аккаунту на запись. Создайте его в папке «Менеджер проектов» и дайте доступ «Редактор» сервисному аккаунту».
3. Upload the bytes into the picked file (as now; a failure throws as now).
4. One metadata `PATCH files/<id>`: `description` (as now) and, when the picked file has the old name, `name: DRIVE_FILE_NAME`. Its answer is now checked:
   - ok and renamed → a note «Файл на Диске переименован: «Автокопия данных (обновляется каждые 2 дня).zip» → «Автокопия данных.zip»»;
   - refused → a warning «Файл на Диске не переименован (HTTP <код>): копия записана в «Автокопия данных (обновляется каждые 2 дня).zip», следующей ночью попробую снова» — the job does **not** fail (the copy is made; the name is cosmetic);
   - only the description refused (file already new-named) → a warning «Описание файла на Диске не обновлено (HTTP <код>)», not a failure (as today, now visible).
5. When both names exist: the new one is used, the old one is left alone (nothing on the owner's Drive is ever deleted by the app), and a note «На Диске есть и старый файл «Автокопия данных (обновляется каждые 2 дня).zip»: копия пишется в «Автокопия данных.zip». Старый можно удалить вручную».
6. Returns `{ name, notes: [] }`; `runBackup` in `nas-jobs.mjs` (and `server-drive-backup.mjs`) logs the notes and the success line with the real name: «Копия <папка> (<N> КБ) сохранена на Google Диск: «<name>»».

API ground: Drive v3 `files.update` takes `name` in the metadata body; a writer of a file has `capabilities.canRename` (documented; not checkable in this session, see the top of this spec). The first night after ticket 02 is the real check; if the rename were refused, the copy still lands in the old file and the warning names it.

So the owner does nothing on a given day: the first night after the release renames the file. `ПЕРЕЕЗД.md` and `ВОССТАНОВЛЕНИЕ.md` get the new name in ticket 02 (one line each); the full memo comes in ticket 04. KI-23 → `fixed (test: …)`.

## 5. The stale-copy line: red after 2 days on the NAS copy (item E)

- A pure rule in `src/domain/sync.js`: `BACKUP_STALE_DAYS = { firebase: 4, nas: 2 }` and `backupAge(at, now, { nas })` → `null` without `at`, else `{ days, stale }` with `stale = days > limit`.
- `autoBackupLine` in `src/app/views/project.js` uses it with `nas: isPocketBase()`; its comment: «nightly on the NAS copy (red after 2 days), every 2 days on Firebase (red after 4)».
- Texts unchanged (no new UI string, no translation): «🛡 Автокопия на сервере: <когда>», «⚠️ Автокопия не делалась <N> дн. (последняя: <когда>)», «Автокопия на сервере ещё не запускалась».
- So on the NAS copy the line turns red when two nights in a row made no copy (one missed night is the NAS project's Telegram alert after 26 h).

## 6. The phone check after the switch-over (item F)

Done in «Ревью 5» with the owner (part 2 of `.scratch/04-pocketbase-storage/review.md`, updated). Steps that need a night are answered the next morning in the same session.

1. Create a project «Тест NAS» with two points; close and open the icon: they are there. Airplane mode, add three points: «⬆ 3»; airplane mode off: «⬆» goes within a minute; «Подключение к базе» → «Ждут отправки» 0. Then archive the test project.
2. Two devices at once (the phone and the PC browser at the NAS address, signed in with the same Google account): a point added on one shows on the other within seconds; the phone left in airplane mode overnight gets the other's changes after the network is back.
3. A management sheet from the NAS («Таблицы для руководства» → «🔄 Обновить»): the file fills. In the evening record a work on a point of that project; the next morning the sheet's «Обновлено» shows the night (about 02:00 Israel time) and the point's new status. That night rendered drawings: the owner tells the NAS project the date (their `memory.peak` question).
4. Both off-site copies the next morning: a new folder of today in `polevoy-backups`; the Drive file «Автокопия данных.zip» with today's date (after ticket 02); «Проект» shows «🛡 Автокопия на сервере: <сегодня>».
5. The helper step (invite, the helper signs in, a delay reason on one phone shows on the other, the administrator's pool inbox) **waits until a helper joins**: recorded in `review.md` and the State of `PROJECT_CONTEXT.md` as pending, run by the first session after a helper joins.
6. Wrong in any step: «⚠», a red «⬇ ошибка», a project or points missing, «Вход истёк» right after signing in — a screenshot to the session.

## 7. The message to the NAS project: `nas-message-8.md` (item G)

Written by ticket 04, carried by the owner, in the style of `nas-message-7.md` (English, placeholders only). Contents:

1. **The way back into Firebase is dropped** (ADR 0023). Your copy of `2026-12-04_0839` is no longer needed by us: keep it or delete it as you see fit (it is work data). Your way-back guide can be retired. «Server backup» and «Server tables» stay disabled for good; if one were switched on, the weekly check (below) would show a copy not made by the NAS.
2. **Our release** (no action, nothing to install by hand): `polevoy-backups` keeps 30 folders (≈ 660 MB in your depth-1 clone on the SSD: is there room?); the Drive file is renamed to «Автокопия данных.zip» by the job itself on the first night after the release (your log shows the rename line; nothing to do); no migration, `schema` stays 2.
3. **The weekly check**: a workflow in `polevoy-backups` (`.github/workflows/check-copies.yml`) restores the newest export into a throwaway PocketBase on GitHub every Sunday 04:17 UTC and compares everything; your clone gets the `.github/` folder, your token needs nothing new. Offer: if your monitor can read that run's result, it could alert in Telegram too (needs read access to Actions of `polevoy-backups`).
4. **Questions** (from the failure list):
   - the SSD with the agent fails: how is the agent rebuilt, which secrets must be made again and by whom (the GitHub token, the service account's key, the `jobs` password), how long it takes;
   - are UGOS and app-centre automatic updates off; how are UGOS security updates applied;
   - is there an alert on free space of both volumes, at what level;
   - § 11 of our document says TCP 443 is forwarded on the router and not used by the app: what uses it, can it be closed (the tunnel needs no inbound port);
   - UGREEN's own remote access: is it on, and can it be turned off if Tailscale covers your access;
   - where your down-alert and the 26-hour check run: if on the NAS itself, a dead NAS sends nothing — is there a check from outside (for example a dead-man's switch the agent pings after each backup)?
5. Still open from you: the agent's `memory.peak` after a night that renders drawings (the owner names a night, § 6.3).
6. The answers come back as `nas-report-7.md`; «Ревью 5» takes them in if they arrive by then, else the next stage's description. Anything that needs code becomes a `KNOWN_ISSUES.md` entry or an idea.

`docs/nas-requirements.md` gets a version line (the NAS project keeps a copy and its way-back guide refers to it): «Version: 2026-12-…: the way back into Firebase is dropped (ADR 0023): R-MOVE-2 and § 12; `polevoy-backups` keeps 30 folders; the Drive file is «Автокопия данных.zip», renamed by the job; a weekly restore check runs in GitHub Actions of `polevoy-backups` (nothing on the NAS)». R-MOVE-2's «Firebase stays readable as the way back (…)» becomes «Firebase was frozen at the switch-over (export `2026-12-04_0839`); the way back was dropped on 2026-12-08 (ADR 0023)». No requirement is added now; the answers may add some later.

## 8. The memo «что делать, если…» and the account steps (items B, C)

### 8.1 Form

One file, `ВОССТАНОВЛЕНИЕ.md`, rewritten in Russian for the NAS world (it is the one file to find in an emergency); the account steps are its § 5. Public repo, so it holds **no** address, e-mail, key, domain name or any status of the owner's accounts (which ones have 2-step sign-in is not written anywhere in the repo: the owner keeps the ticks in a note on the phone). The NAS address is written as «адрес домашнего сервера (в заметках на телефоне; в приложении: ☰ → «👥 Участники» → «Как подключить коллегу»)».

### 8.2 Contents

Title: «Менеджер проектов: что где хранится и что делать, если…». Plain words, each term explained the first time (`docs/workflow.md`, instructions for the owner).

1. **Что где сейчас** (since 2026-12-04), a table: data — the home server (NAS), PocketBase; copies at home — PocketBase every night (14 kept), before every update with migrations (3), NAS snapshots every 6 h (30 days); copies outside home — `polevoy-backups` every night (30 days), Drive «Менеджер проектов» → «Автокопия данных.zip» every night (Drive keeps versions ≈ 30 days); checks — every Sunday automatically (e-mail on a failure), the full restore drill by the NAS project every 3 months (next ≈ 2027-03-04); code and builds — GitHub `project-manager-app` and its release `nas-build`; the GitHub site — for other users; Firebase — frozen on 2026-12-04, **not** a way back, not deleted (the owner may decide later); keys (names only) — the NAS project's on the NAS, GitHub secrets for the old Firebase jobs and the starter pool. One line: «Старый значок (Firebase) удалите: возврата на старую базу больше нет, записи в нём никуда не попадут».
2. **Кого спрашивать**: the session of this project (the app, the copies, the weekly check, a release) or the NAS project's session (the NAS itself, disks, updates, Telegram alerts, the tunnel); if unsure — this project's session, it says whom.
3. **Что делать, если…** — for each: «Как заметить», «Что делать», «Кого спросить». The writes waiting on a phone are never lost while the icon stays: every section that stops work says «значок не удаляйте».
   1. у всех «нет связи» (NAS off, home internet, Cloudflare) — rows 3, 5;
   2. пришло оповещение в Telegram от проекта NAS — rows 1, 2, 10, 15;
   3. в «Проекте» красная строка «⚠️ Автокопия не делалась N дн.» — row 15;
   4. письмо GitHub «Run failed: Проверка копий» — row 14: open it, read the first line of the page; «❌» → this project with a screenshot; «Не стала меньше» after own deletions → all right; «⚠️ Проверка не запустилась» → wait a week, twice in a row → this project;
   5. после обновления приложения что-то не работает — row 7: «Есть замечания» in the session; urgent and no quick fix → ask the NAS project to serve the previous build;
   6. после обновления данные выглядят неправильно — row 8: everyone stops writing; this project's session, which decides with the NAS project about the `before-update` copy;
   7. пропали или испорчены данные (удалили, ошибка, вирус) — row 13: a few records → «🕘 Откат записей»; many or a whole project → stop writing, this project's session picks the copy (which night), the NAS project restores; what was recorded after that copy is entered again;
   8. отказал диск NAS — row 1;
   9. отказал SSD с агентом — row 2 (after `nas-report-7`: how the agent is rebuilt; which keys the owner makes again and how);
   10. домен или Cloudflare — row 6: the site shows a Cloudflare or registrar page for everyone; e-mail from the registrar; renewal;
   11. обновление NAS что-то сломало — row 9;
   12. кончается место на NAS — row 10;
   13. кто-то вошёл в ваш аккаунт — row 12: change the password, sign out other sessions, check 2-step sign-in, then tell both sessions (keys and tokens are replaced);
   14. NAS пропал совсем — row 4, three lines only (owner: not considered further): the data is outside home (`polevoy-backups`, Drive); a new server is set up by the NAS project from `docs/nas-requirements.md` and loaded with the restore tool; what was waiting on the phones would have to be entered again (KI-24).
4. **Раз в месяц, 2 минуты**: «Проект» → «🛡 Автокопия на сервере: сегодня»; Drive → «Автокопия данных.zip» dated today; GitHub → `polevoy-backups` → «Actions» → the last «Проверка копий» green.
5. **Защита аккаунтов** (once; § 8.3).
6. **Для разработчика**: the restore tool (today's § 7.1, unchanged commands); `server-restore.mjs` as an untested last resort into Firebase (needs the paid plan for that day; ADR 0023); building the site elsewhere (today's § 4, shortened). The old Firebase-world sections (§ 3–6 today) shrink to these pointers; their full text stays in git history (the commit is named).
7. **Что не входит** (as today).

`ПЕРЕЕЗД.md` stays as the record of the move and the how-to for a new helper: a line on top «Переезд сделан 2026-12-04. Новому помощнику — разделы 2–4 (или карточка «Как подключить коллегу» в приложении)»; § 6 items 4–5 and § 7.3 are replaced by «Возврата на старую базу больше нет (ADR 0023); если что-то не так — `ВОССТАНОВЛЕНИЕ.md`, § 3»; § 7.2 item 7 gets the new Drive name (ticket 02).

### 8.3 The account steps (memo § 5)

Step by step, each with where (phone or PC, which site, which account) and what you see when it is on. The owner does them and ticks them off in their own note; the ticket's report asks which are done, without writing it into the repo.

1. **Google** (myaccount.google.com → «Безопасность»): 2-step verification on (Google prompt on the phone plus a second way: a passkey or backup codes); backup codes printed or saved outside the phone; recovery phone and e-mail current; «Проверка безопасности» shows no warnings.
2. **GitHub** (github.com → Settings → «Password and authentication»): two-factor on (GitHub requires it anyway); recovery codes saved outside the phone; Settings → «Notifications» → «Actions»: e-mail for failed workflows on (that is the weekly check's alert).
3. **Cloudflare** (dash.cloudflare.com → «My Profile» → «Authentication»): two-factor on, backup codes saved; the domain: auto-renew on, the expiry date known, a phone reminder a month before it; the card on file current.
4. **UGREEN account** (the UGREEN app or the NAS's page, as the NAS project says): two-factor on; the UGREEN remote access off if the NAS project's answer says Tailscale covers it (§ 7).

## 9. Docs, terms, ADRs, known issues

- New ADRs: **0022** (§ 1.4, ticket 01); **0023 «No way back into Firebase; prevention instead»** (ticket 04): decided by the owner 2026-12-08; replaces the way-back part of ADR 0019 and R-MOVE-2; considered: the difference-only way back with resume and a rehearsal (the plan of `nas-message-7.md`), a spare server on the PC, both; consequences: KI-16 closed as not needed, `server-restore.mjs` an untested last resort (paid plan for the day), the Firebase project, its secrets and the disabled workflows untouched, a NAS failure recovered from the NAS's own copies and the off-site ones, the NAS-lost case not planned beyond the off-site copies (KI-24). ADR 0019's status gets «the way back: replaced by ADR 0023»; ADR 0011's as § 1.4.
- `CONTEXT.md`: **Build info**, **NAS live check** (ticket 01); **Copy check** (`scripts/backup-check.mjs`, UI «Проверка копий»: the weekly restore-and-compare in `polevoy-backups`; ticket 03); **Memo** (`ВОССТАНОВЛЕНИЕ.md`, «что делать, если…»; ticket 04); «Restore tool»: the way back becomes «an untested last resort into Firebase (ADR 0023)» (ticket 04).
- `docs/project-spec.md` stage 5 and the `PROJECT_CONTEXT.md` stage table: this spec and ≈ 8 sessions (description, spec, slicing, 4 tickets, review) — updated when the owner accepted this spec.
- `docs/code-map.md`: the new modules' header comments (`tools/nas-live.mjs`, `scripts/backup-check.mjs`, `src/domain/backupcheck.js`), "Not code" (`tools/check-copies.yml`, `.github/workflows/backup-check.yml`, `.nas-host`), `node tools/code-map.mjs`.
- `KNOWN_ISSUES.md`: KI-22, KI-23 fixed (ticket 02); KI-15 → `fixed (the move is done: the jobs got the real secrets only from the switch-over on)`, KI-16 → `closed: not needed (ADR 0023)` (ticket 04); **KI-24** added in this session (the restore onto a new server gives users new ids; not planned).
- `docs/workflow.md`, `CLAUDE.md`: § 1.5.

## 10. Edge cases

| Case | Expected |
|---|---|
| `nas-live` before ticket 01 is on the NAS (its own first run) | `build.json` answers `index.html` (fallback) until the NAS installs the build, then JSON with the commit: waits, then green |
| the NAS installs a site but holds its migrations (schema lower) | `nas-live` exit 1 with the schema message; the session tells the owner to ask the NAS project |
| two pushes in a row (the pool bot's Monday commit after the session's) | the NAS serves the newer commit, which contains the session's: green, the output names both commits; the owner is given the served build |
| the NAS is off or the internet at home is down | «NAS does not answer»; the owner checks later; not a failed self-check |
| the session runs on another PC or in a fresh clone | no `.nas-host` → ask the owner once |
| a change only for the GitHub site | no `nas-live` wait needed beyond the deploy; the message says nothing to check on the phone |
| Drive: only the old name | renamed by the first night's run, copy inside |
| Drive: both names (the owner renamed by hand and Drive has an old copy too, or a second file) | the new one gets the copy; the old one stays; a note |
| Drive: rename refused | copy in the old file; a warning; the next night tries again |
| Drive: several files with the new name | the newest by `modifiedTime` |
| Drive: neither name | the job fails with the new-name message, as today |
| the weekly check while the NAS's 01:30 backup is late | the newest folder may be yesterday's: still within 30 h at 04:17 |
| two nights without a copy | check 1 red on Sunday (the Telegram alert and the app's red line came earlier) |
| the newest folder made by Firebase (a Firebase workflow switched on) | check 2 red |
| a project deleted on purpose in the week | check 5 red once, the text says «если вы удаляли это сами — всё в порядке» |
| fewer than 7 days of folders (a new repo) | check 5 skipped with the reason |
| PocketBase download fails 3 times and no cache | «⚠️ Проверка не запустилась», exit 2, e-mail; next Sunday again |
| GitHub's own outage at 04:17 | the run is late or skipped by GitHub; no e-mail if it never started — the monthly look (memo § 4) shows the last green run |
| a migration added later | the check restores with the migrations of `main`, the same as the NAS a minute after the push |
| `simulate: broken` | check 4 red with one difference and the trial line; the copies are untouched |
| the stale line on the Firebase copy | red after 4 days, as before |
| the stale line with no `serverBackupAt` (a new project before its first night) | «Автокопия на сервере ещё не запускалась», as before |

## 11. Tests

Automated (`npm test`):

- `tests/nas-live.test.js`: the host from flag, environment and file (`.nas-host` in the main checkout of a temporary repo with a worktree); `normalizeHost` (bare host → https, `http://` refused); `judge` for every row of § 1.3; the loop against a local HTTP server with short intervals (old → new build, HTML fallback, 5xx); the host never in the output.
- Build info: the plugin's output for both builds (fields, `backend`), `PM_BUILD_STAMP`/`PM_BUILD_COMMIT` honoured; the built `sw.js` does not list `build.json` (in the existing build tests or a new one).
- `tests/server-backup.test.js`: `pruneOld` keeps 30 of 31; `KEEP_BACKUPS` is 30.
- Drive (`tests/nas-jobs.test.js` or a new `tests/drive-backup.test.js`, fake `fetch`): only new → upload, description, no rename; only old → upload, one PATCH with `name`, the rename note; both → new used, old untouched, the note; rename refused → upload done, warning, no throw; several new → newest; none → the new-name error; the success line names the real file.
- `src/domain/sync.js` `backupAge`: no `at`; NAS 2.0 days not stale, 2.01 stale; Firebase 3.9 not, 4.01 stale; a future `at` (wrong clock) not stale.
- `tests/backup-check.test.js`: the rules on synthetic folders (newest folder, age, `source`, `ИТОГ.json` consistency, the week-earlier folder, drops at the thresholds both sides, history ignored, deleted not live, file sizes, repo size unknown); a live run against a local PocketBase with a small export (green; `simulate: broken` red with exit 1; a missing binary → exit 2), skipped on the PC without `pb-dev fetch` like the other server tests, always in CI; the summary has no document values (a test value planted in a record never appears).
- Workflows: `.github/workflows/backup-check.yml` has only `workflow_call`, no `secrets.` use; `tools/check-copies.yml` has `permissions: contents: read`, the Sunday cron and calls `backup-check.yml@main`.
- The code-map and Russian-comment tests as always.

Live, by the owner (each ticket's check; § 6 in the review):

- 01: after the push the session reports the NAS build; on the phone the build line matches.
- 02: «Проект» shows the normal line; the next morning the Drive file is «Автокопия данных.zip» with today's date and the old name is gone; the agent's log line comes with the NAS project's next report.
- 03: the manual run of «Проверка копий» in `polevoy-backups` is green with the Russian summary; a manual run with `broken` sends the owner the «Run failed» e-mail; the next Sunday's scheduled run is green.
- 04: the owner reads the memo on GitHub, deletes the old Firebase icon, does or plans the account steps, carries `nas-message-8.md` to the NAS project.

## 12. Proposed tickets

| # | Ticket | Complexity | Blocked by |
|---|---|---|---|
| 01 | **Checks on the NAS**: `build.json` (both builds, same-code), `tools/nas-live.mjs` with tests, `.nas-host` in `.gitignore`, ADR 0022, ADR 0011 status, `CLAUDE.md`, `docs/workflow.md`, `CONTEXT.md`, code map. The session asks the owner for the address and is the first to use the new route | medium | — |
| 02 | **Small fixes**: `KEEP_BACKUPS` 30, the Drive name with the job's rename, the stale line after 2 days on the NAS copy (`backupAge`), the name in `ПЕРЕЕЗД.md`, `ВОССТАНОВЛЕНИЕ.md` (one line each) and `server-backup.yml`; KI-22, KI-23 fixed | medium | 01 |
| 03 | **The weekly check of the copies**: `src/domain/backupcheck.js`, `scripts/backup-check.mjs`, `.github/workflows/backup-check.yml`, `tools/check-copies.yml` pushed into `polevoy-backups`, the manual and the `broken` run, `CONTEXT.md` | complex | 02 (30 folders, the new Drive name in its texts) |
| 04 | **The memo, the accounts, the NAS message**: `ВОССТАНОВЛЕНИЕ.md` rewritten (§ 8), `ПЕРЕЕЗД.md`, ADR 0023 and ADR 0019's status, `docs/nas-requirements.md` version line and R-MOVE-2, `nas-message-8.md`, KI-15 and KI-16 closed, `CONTEXT.md`, `docs/project-spec.md` | medium | 02, 03 (the memo describes them) |

Then «Ревью 5»: the stage against this spec, the phone check of § 6, `nas-report-7.md` if it has arrived. The stage: description, spec, slicing, 4 tickets, review — about 8 sessions (the estimate was 7).
