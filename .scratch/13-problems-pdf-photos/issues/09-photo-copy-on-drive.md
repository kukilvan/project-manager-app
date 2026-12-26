Status: in review
Complexity: complex
Blocked by: 08

# 09. The copy of photos on Drive, «Проверка копий», restoring

Every night the photos go to the owner's Drive as one archive per month; the weekly check watches that copy, and the restore tool loads it back.

## Spec sections

§ 0 (D12), § 9 (the line of the state), § 10 (all), § 13, § 14 (documents). ADR 0027.

## What to do

1. **First:** the resumable upload by the service account into a file the app made is not checked (§ 12). Read Drive's current documentation, build on `scripts/drive-backup-lib.mjs`, and test a cut upload with a fake; the first real night is the live check.
2. «Фото проекта»: «Завести файлы для копии на Диске» (the administrator): this month and the next eleven in «Копия фото», shared with the server; missing months added later when the permission is there; the lines of the state.
3. The job `backup`, after the zip of the data: per month the fingerprint of its keys, the archive written to a file in `PM_STATE` one photo at a time, sent in parts of 8 MB; `photoCopy = { at, files, missing, error }` in every project with photos.
4. `ИТОГ.json` gets `photos: { files, copied, at }`; check 7 «Фото на Диске» in `src/domain/backupcheck.js`.
5. `scripts/pb-restore.mjs … --photos <folder>`, small pictures made anew by MuPDF.
6. Documents: `docs/nas-requirements.md` (the archives in R-BAK-2 and R-JOB-1, a version line); `ВОССТАНОВЛЕНИЕ.md` § 1, § 3.4 (check 7), § 6, § 7; ADR 0027 accepted without «planned»; `CONTEXT.md`: **Photo copy**. Guide, translations, header comments, `node tools/code-map.mjs`.
7. Self-check, push to `main`.

## Done when

- `npm test` (with the server tests), `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- On a local PocketBase with fake Drive: two months of photos give two archives, an unchanged month is not sent, the archive opens, and `--photos` restores it.

## Tests to add

New `tests/photocopy.test.js`: months, an unchanged month, a missing file, a cut upload, the archive opens with `unzip`. `backup-check.test.js`: check 7, green, red and «пропущено». The restore with `--photos` against a real PocketBase.

## Owner check

On the NAS copy:
1. «Фото проекта» → «Завести файлы для копии на Диске», allow Google.
2. The next morning the line reads «Копия на Диске: …, все N».
3. On the computer, Drive → «Менеджер проектов» → «Копия фото»: download this month's «Фото ….zip», it opens and holds the pictures.
4. On Monday: the week's «Проверка копий» is green, check 7 included.

Wrong: «⚠ Копии на Диске нет» or «не обновилась» in the morning, or an empty archive.

## Not verified before the owner

The real upload from the NAS to Drive and the weekly check on real data.
