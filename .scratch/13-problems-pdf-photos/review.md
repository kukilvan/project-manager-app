Status: in review

# Stage 13. Problems: PDF and photos — review

## What was reviewed

- Commits `5c26bc5..4c4ab82` (from «Accepted by owner: Slicing 13» to «✅ Checked by owner: ticket 13.14»): all 19 tickets of `.scratch/13-problems-pdf-photos/issues/`.
- Code: what the stage changed in `src/`, `pb/`, `scripts/`, `tools/`, the rules of Firestore, the translations and the tests; docs: the spec, ideas 032–036, `docs/nas-requirements.md`, `ВОССТАНОВЛЕНИЕ.md`, the guide.
- Against `spec.md`, the tickets and `docs/coding-standards.md` (rules 1–18). The code-review skill at effort high, two looks.

## Tests

- Start: 1180/1180 (Windows, Node 24; the server tests against a real PocketBase included).
- End: 1181/1181 (one test added, one extended: F1, F2). `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check`, `node tools/ru-comments.mjs` and `node scripts/pb-hooks-build.mjs --check` pass; no file of `dist/` holds `PB_CONNECT`.

## Verified by running

- **The app**, `?mem=1&memPlan=1`, a headless Chrome. Russian, dark, 420 px, and Hebrew, light, 375 px: «Открытые проблемы» with several problems of one kind on a point, the point card with photos, a photo with a new arrow, the preview of the cards, «Какое место показать», the first page of the made PDF on the screen (the room, photos with the arrow, numbers, the telephone), the plan with cameras, favourite contacts, «Для руководства». No Russian text on the Hebrew screens but the typed names, no errors in the console.
- Russian only: a camera of a free place held and dragged with the magnifier, a tap on it after that; the window «Работа» with a section, a quantity by «+» written as 3; 30 photos in «Фото проекта», one deleted; F2 after its fix.
- **The NAS build on the local PocketBase**: sign-in, a project, 30 photos sent, one deleted with the network off.
- **The copies**: the folder `2027-01-01_0130` of `polevoy-backups`: the night of 2027-01-01 made the problem list of the folder anew with no error, in a project that has 8 photos (ticket 13.7 was waiting for such a night).
- **Not verified here:** the iPhone (the camera, the share window, the gallery), the real Google Drive, the light theme in Russian, the Firebase copy (read only). The first night with photos in the drawings (13.14) and with the archives of photos (13.9) is 2027-01-02, after this review: what to look at stays in the Next step of `PROJECT_CONTEXT.md`.

## Findings

- **F1** — A box changed while «🔄 Обновить всё сейчас» was working came back: the last write took «Список проблем (PDF)», the ticks and the names of the drawings from the project as it was at the start, so a list taken off went on being made every night. `updateManagersFolder` in `src/app/views/managersfolder.js`. **Fix now:** `withPresentChoices` (`src/domain/managers.js`) keeps the boxes and the names as they are at the moment of the write. Test. The run against the real Drive is not checked.
- **F2** — A photo deleted before a point merge and returned after it stayed on the removed point and was not in the card of the kept one. `mergeModal` in `src/app/views/pointmerge.js`. **Fix now:** the merge moves the deleted photos too; they stay deleted. Test, and tried in the app.

No fix-round finding.

## Wishes for later stages

- None.
