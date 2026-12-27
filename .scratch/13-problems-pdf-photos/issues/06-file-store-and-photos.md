Status: in review
Complexity: complex
Blocked by: 01

# 06. The file store on the NAS and «📷 Фото»

Photos of a problem and of a point, taken or picked on the phone, seen on the other devices; without a network they wait and go out by themselves. NAS copy only. A migration: schema 5.

This is the largest ticket of the stage. Order of work: the server (migration, routes, tests on a real PocketBase), the phone's store and queue (tests with fakes), making the picture, then the screens.

## Spec sections

§ 0 (D8–D11, D13, D16), § 7 (all; the space warning of § 7.5 comes with 08), § 8 without arrows and «Поделиться», § 11 (the photo rows), § 13 (the photo texts), § 14 (the push of this ticket). ADR 0030, ADR 0027. Tried code: `trial/files.pb.js`. Mockup `mockups/photos.html`.

## What to do

1. **Backup and rollback first** (CLAUDE.md, `docs/rollback.md`): tell the owner how to back up, make a rollback branch.
2. Migration `pb/pb_migrations/1764000003_pm_schema_5.js` (the collection `files`, every API rule `null`); `PB_SCHEMA` and `PM_SCHEMA` 5, `MIN_CLIENT_SCHEMA` stays 1.
3. `pb/pb_hooks/pm/files.js`: `POST /api/pm/file`, `GET /api/pm/file/{key}` (§ 7.2); the release carries it (`nas-pack`).
4. The record `photos` (§ 7.1): history, delta reads, the JSON backup; not in `IMPORTABLE` nor «Удалённое»; the point merge.
5. New `src/app/pb/files.js`: IndexedDB `pm-files`, `repo.files`, the queue after the write queue, the answers of § 7.3, room on the phone, «⬆ N», the sign-out question; in memory in `?mem=1` with `&memFiles=wait`.
6. New `src/app/photo.js` (§ 7.4).
7. The form «⚠ Проблема»: «📷 Фото», small pictures with «✕», «Фото будет у каждой из N точек»; the point card: photos under each open problem with «📷 Фото», solved ones without the button, the block «Фото точки»; the grey tiles and messages of § 7.3.
8. New `src/app/views/photoview.js`: full screen, left and right, two fingers zoom, «Удалить» (with the line about a shared photo).
9. Documents: `docs/nas-requirements.md` (a version line, schema 5, R-DATA-1 60 GB, `pb_data/storage`; in R-JOB-1 the `tables` job also makes the problem list of the folder, ticket 05), `nas-message-11.md` in this folder; `docs/workflow.md` `&memFiles=wait`; `PROJECT_CONTEXT.md` IndexedDB `pm-files`; ADR 0030 and 0027 as far as built; `CONTEXT.md`: **Problem photo** and **File store** lose «planned». Guide, translations, header comments, `node tools/code-map.mjs`.
10. The migration runs on a copy of the real data first (`docs/workflow.md`, "A change with new migrations"), then self-check and push to `main`. The owner's message names the migration and the `before-update` copy.

## Done when

- `npm test` (with the server tests after `node tools/pb-dev.mjs fetch`), `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- The migration ran on a copy of the real data and the data is unchanged.
- On the local PocketBase at 420 px, two people: a photo of one is seen by the other; added with the server down, it goes out after `up`, once.
- No photo button on the Firebase and on-device copies.
- After the push `node tools/nas-live.mjs` confirms the build and the schema.

## Tests to add

New `tests/pb-files.test.js` (a real PocketBase): every row of § 7.2, schema 5 on a server with data, the record API closed (rule 14). New `tests/files-queue.test.js` (fakes): every answer of § 7.3, a cut in the middle, a restart, another person, the write queue first, room on the phone, five photos of one problem added at once offline. `merge.test.js`: the photos of § 7.1.

## Owner check

On the NAS copy, on the iPhone from the icon:
1. «⚠ Проблема» on a point → «📷 Фото»: take two photos with the camera → «Сохранить».
2. Later, in the point card, «📷 Фото» under the same problem: pick one more from the gallery. Three small pictures.
3. Aeroplane mode: add a photo; «⬆ 1» is shown. Network back: the number goes away by itself.
4. The same point on the computer: all photos are there; a tap opens one on the full screen.
5. «Удалить» one of them: it goes on both devices.

Wrong: a photo turned on its side, twice the same photo, or «⚠ не принято сервером».

## Not verified before the owner

The iPhone camera, a 48-megapixel photo and the memory of the phone.
