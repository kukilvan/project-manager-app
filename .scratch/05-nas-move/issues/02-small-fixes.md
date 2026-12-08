Status: in review
Complexity: medium
Blocked by: 01

# 02. Small fixes: 30 folders, the Drive file's name, the stale-copy line

The off-site copy keeps 30 days again, the Drive file loses the untrue «каждые 2 дня» (the night job renames it, the owner does nothing), and the app's red line comes after 2 days on the NAS copy.

## Spec sections

§ 3, § 4 (all), § 5, § 10 (the Drive and stale-line cases), § 11 (server backup, Drive, `backupAge`).

## What to do

1. `KEEP_BACKUPS = 30` (`scripts/server-backup-lib.mjs`); the comments that say 15 follow, also in `scripts/nas-jobs.mjs` (§ 3).
2. `scripts/drive-backup-lib.mjs`: the new name and `OLD_DRIVE_FILE_NAMES`; `uploadDriveBackup` as in § 4.2, steps 1–6, returning `{ name, notes }`; the header and the comment above the constant rewritten.
3. Its two callers log the notes and name the real file: `DEPS.uploadDrive` and `runBackup` in `scripts/nas-jobs.mjs` (today `DEPS.uploadDrive` returns nothing, and tests replace it), and `scripts/server-drive-backup.mjs`.
4. `BACKUP_STALE_DAYS` and `backupAge` in `src/domain/sync.js`; `autoBackupLine` in `src/app/views/project.js` uses them. No new UI string.
5. The new name in `.github/workflows/server-backup.yml` (header comment, with the folder «Менеджер проектов»), `ПЕРЕЕЗД.md` (§ 7.2 item 7) and `ВОССТАНОВЛЕНИЕ.md` (its table of copies, one line; the rewrite is ticket 04).
6. In-app guide (`src/app/views/guide.js`): correct its line only if it names the file or the number of days.
7. KI-22 and KI-23 → `fixed (test: …)`; header comments; `node tools/code-map.mjs`.

## Done when

- With a fake `fetch`, every Drive row of § 10 behaves as written: only old → one rename; both → the new one used, the old untouched; rename refused → the copy is made and the job does not fail; neither → the new-name error.
- `pruneOld` keeps 30 of 31.
- In `?mem=1` and on the local PocketBase the «Проект» line is red after 2 days on the NAS build and after 4 on the Pages build.
- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass; `tools/nas-live.mjs` is green after the push.

## Tests to add

The server-backup, Drive and `backupAge` tests of § 11. The existing Drive test of `tests/nas-jobs.test.js` changes with the query.

## Owner check

- Now, on the iPhone («Проекты дом», the build line first): «Проект» shows «🛡 Автокопия на сервере: …» as before.
- The next morning, on Google Drive, folder «Менеджер проектов»: the file is «Автокопия данных.zip» with today's date, and no file with the old name is left. This is the first real test of the rename, which could not be tried before; if the old name is still there with today's date, the copy is safe in it: write to the session.
