Status: in review

# Stage 9. Field improvements 4 — review

## What was reviewed

- Commits `3463a23..e14694d` (from «Accepted by owner: Slicing 9» to «✅ Checked by owner: ticket 9.2»): tickets 01 (fixed tab ids of the management sheets) and 02 (row links and marks drawn into the page) of `.scratch/09-field-improvements-4/issues/`.
- Code: `src/domain/` (`report.js`, `rowlinks.js` new, `plan.js`), `src/app/managers.js`, `src/app/views/` (`managersfolder.js`, `plannumbers.js`, `guide.js`), `src/tohnit/` (`numbered.js`, `worker.js`, and `legendhe.js`, which they call), `scripts/server-tables-lib.mjs`, `src/i18n/`, the tests; docs: ADR 0024, `CONTEXT.md`, KI-4, KI-27, the code map.
- Against `spec.md` (§§ 0–10), the tickets and `docs/coding-standards.md` (rules 1–15). Two passes: standards, then spec; plus the code-review skill at effort high.

## Tests

- Start: 646/646 (Windows, Node 24).
- End: 648/648 (two tests added: F1, F3). `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` and `node tools/ru-comments.mjs` pass.

## Verified by running

- **Every link followed to its row.** A scratchpad script with a simulated Drive and Sheets (tabs by id, atomic batch): 24 random projects (both layouts, with and without sections, summary and rack sheet, filters, shared marks, one label in several racks), the app's order and the night job's order. 5,280 links, every one names an existing tab and row, and every mark's link opens a row of a point of that mark. The fingerprint saved by the app holds at night (nothing uploaded again); after points are added and removed the copy is rebuilt and right; the next night uploads nothing.
- **The owner's own «PDF с номерами».** On the same 24 projects: the same fingerprint as the code before the stage, and the same file byte for byte (apart from the PDF's id and dates).
- **Unusual PDFs.** 11 pages where drawing into the page could go wrong (resources inherited from the parent or shared by pages, a page without marks, an unbalanced graphics state or clip, an open text object, CropBox with an offset, rotation, UserUnit, no contents): the flattened page equals the annotated one pixel for pixel in all of them.
- **Weight.** 600 marks: 2.1 s against 2.0 s, 1,472 KB against 1,038 KB, memory of the process about the same.
- **The app**, the fresh build at 420 px, `?mem=1&memPlan=1`, Google's network calls stubbed: «🔄 Обновить всё сейчас» with the sheet write refused, with the move refused, and a good one; then «📁 Разложить файлы на Диске по папкам» (F2–F5). Tabs 1000 and 1001, the links lead to the right points. The guide line is in place. No console errors.
- **Not verifiable here:** real Google Drive (the owner checked tickets 01 and 02 live before these fixes); Adobe Acrobat Reader, Firefox and the Mac's Preview (spec § 7); the first night run on the stage's code, in the night to 2026-12-13.

## Findings

- **F1** — Some management drawings could not be built: «Cannot perform Construct on a detached ArrayBuffer». `legendPdfHe` returned a view into MuPDF's memory, and the view dies if that memory grows while `numberedPdf` opens the legend. Spec § 3 warns about exactly this; ticket 02 copied the final file but not the legend. Older than the stage, but drawing the marks into the page uses more memory: in fresh processes 1 of 36 drawings failed with `flat`, 0 of 36 without. For one drawing the failure repeats until its data changes. `src/tohnit/legendhe.js`. **Fix now:** the legend is returned as a copy; a test that fails on the old code.
- **F2** — «📁 Разложить файлы на Диске по папкам» moved every sheet into the project folder, the management sheets too. Managers lost access to them, the row links would open a sign-in page, and no later refresh moved the sheet back, because the app still recorded it as placed. Older than the stage; the links make it matter more. `organizeDrive` in `src/app/views/project.js`. **Fix now:** a sheet ticked «В папке» goes to the management folder. A sheet already moved out returns with the next press of the same button.
- **F3** — A move refused by Drive (no network, another member's file) was recorded as done, so it was never tried again, and the links would lead to a sheet outside the shared folder (against D7). `moveInto` in `src/app/drivefolders.js`, `syncTable`, `syncRackTable`. **Fix now:** `moveInto` answers `null` for a failure, and the place is recorded only when the file is there; a test.
- **F4** — When «🔄 Обновить всё сейчас» created a sheet and then failed to fill it, the new file was forgotten, and the next press made a second one: two sheets of one name in the managers' folder, one empty. Older than the stage. `updateManagersFolder`. **Fix now:** the file is remembered, as the sheet's own «🔄 Обновить» already does.
- **F5** — Found in the first version of the F4 fix: the drawings of that same failed run would link to the still empty sheet. **Fix now:** no links in that run; the next good one adds them.

No fix-round finding and no deferral.

Checked and left as they are:
- `updateManagersFolder` gives `rowLinks` the sheets' fresh patches by hand, where spec § 4 says `currentProject()`: right, the saved project may arrive a moment later.
- The drawing's own annotations now lie above our marks (spec § 6).
- If the sheet was deleted on Drive and the move of its replacement fails too, the old «placed» record stays. Two rare failures at once; «📁 Разложить файлы на Диске по папкам» puts it right.
- Two refreshes of one sheet at the same moment: the batch is atomic, so the later one either replaces the tabs or is refused, and the sheet stays whole.

## Wishes for later stages

- The order of steps in `updateManagersFolder` is checked only in the browser with a stubbed Google. If it grows again, move it out of the view and test it with a fake `api`, like the night job.
