# Idea 010: Management drawings link each point to its row of the management sheet

Status: taken in — `.scratch/09-field-improvements-4/description.md`
Added: 2026-12-11

## Why

Management gets two things in the management folder «Для руководства»: the drawings with numbers (a copy of «PDF с номерами» per ticked drawing, Hebrew legend) and the main management sheet. To learn the status of a point they see on the drawing, they have to switch to the sheet and look for the label by hand. The owner wants a small convenience: a click on the point in the PDF opens its row in the sheet. The owner's condition: do it only if it does not break often. The agent's assessment, accepted by the owner: medium work, one small stage; it holds if the sheet's tabs keep stable ids and the PDF is rebuilt whenever rows move.

## Scenario

1. The owner works as today. The main sheet «Для руководства» is in the management folder (the default), and some drawings are ticked in «Папка для руководства».
2. The PDFs are rebuilt as today: by «🔄 Обновить всё сейчас» and by the night job when something changed. Nothing new to switch on.
3. A manager opens the folder link on the computer and opens a drawing PDF (Google Drive's viewer or a downloaded copy).
4. The legend page has a new line in Hebrew: clicking a point opens its row in the table.
5. The manager clicks the frame or circle of point `FC/B09`: a browser tab opens the main sheet on the tab with that point, scrolled to its row, the row selected.

## Behaviour

- Only the management copies of the drawings (`project.managers.drawings`) get links. The owner's own «Чертежи с номерами» (`numberedFileId`) do not change.
- The target is the project's main management sheet (`main: true`, «Для руководства»), and only when it has a file and is in the management folder (`inFolder`). Otherwise the PDF has no links and no legend line, exactly as today.
- Each mark (frame or circle; one mark may carry several points) gets one link annotation over the mark's rectangle, on the same layer «Номера: <тип>». The URL: `https://docs.google.com/spreadsheets/d/<fileId>/edit#gid=<tab id>&range=<row>:<row>` (the whole row selected). The exact form is checked on a real sheet in the spec.
- A mark with several points links to the row of the first point in label order that has a row.
- A point the main sheet leaves out (its profile filters out the type, rack or status) has no row: its mark gets no link.
- Legend line, Hebrew, on the management copies only (they always use the Hebrew legend): «לחיצה על נקודה פותחת את השורה שלה בטבלה» (wording checked in the description; Russian source for the translation file: «Нажмите на точку — откроется её строка в таблице»).
- Rows are counted by the same pure `buildReport` the sheet is written from, so the PDF and the sheet agree when both are built from the same data.

## What changes in existing behaviour

- The tabs of every management sheet get stable ids instead of the random ids `rebuildSheets` (`src/app/managers.js`) gives them on each rebuild (for example: tab `i` gets id `1000 + i`; the old tabs are deleted first through a temporary tab, all in one batch). Without this every rebuild would break the links. Nothing visible changes in the sheet.
- The fingerprint of a management drawing (`numberedHash`, `src/domain/plan.js`) also covers the sheet's file id, the tab id and the row of each linked point, so the PDF is rebuilt when rows move (a point added above, a status filtered out). Bump `NUMBERED_V`, so every management drawing is rebuilt once with links.
- `numberedPdf` (`src/tohnit/numbered.js`) takes an optional link map; without it the output is the same as today (the owner's own «PDF с номерами»).
- The night job (`scripts/server-tables-lib.mjs`, `updateProjectNumbered`) and the app (`updateManagersFolder` in `src/app/views/managersfolder.js`) both pass the link map for the management copies.

## Data and external services

- No new stored fields are needed: the file id is in the table profile (`fileId`); tab ids become fixed by rule; rows come from `buildReport`. (The description may decide to store the tab id map if a rule is not enough.)
- Google Sheets: one batch per rebuild as today, with one temporary tab more. No new scopes, no new cost.
- PDF: link annotations (`/Link` with a `/URI` action) through MuPDF in the worker and in the night job — the same MuPDF both already use.

## Edge cases

- The main sheet is not in the folder, has no file yet, or is deleted: no links, no legend line.
- The sheet update failed while the PDF update succeeded (or the other way round): until the next successful run some links may point a few rows off. Rare; accepted by the owner.
- A manager sorted or filtered the sheet in their view: the row number still opens the row by position; the viewers have view-only access, so they cannot change the sheet for others.
- A phone with the Google Sheets app may open the sheet at the top instead of the row. Accepted: management looks mainly on the computer, where the browser opens the row.
- Layout «по шкафам» (`perCabinet`): the link goes to the point's own rack tab.
- An editor renamed a tab by hand: the id stays, so the link still works until the next rebuild recreates the tab.
- The first rebuild after the change: every management sheet's tabs get new (now stable) ids once; old links do not exist yet, so nothing breaks.

## Out of scope

- Links in the owner's own «Чертежи с номерами».
- Links to other management sheets or to the rack and labels table «תכנון ארונות ושילוט».
- A choice of the target sheet per drawing.
- Links from the sheet back to the drawing.
- Making the Google Sheets phone app open the exact row.

## Decisions

- Do it, knowing the risks (a rare row off after a failed update; the Sheets phone app may open at the top) — owner.
- Links go to the main sheet «Для руководства» only — owner.
- Management looks mainly on the computer; the phone app is not a goal — owner.
- A legend line in Hebrew tells that points are clickable — owner.
- Stable tab ids instead of storing random ones — agent: the links survive every rebuild without an order between the PDF and sheet updates (the night job builds the PDFs first).
- Rows from the pure `buildReport` and covered by the PDF fingerprint — agent: the PDF follows every row move with the existing «rebuild on change» rule.
- A mark with several points links to the first point with a row, in label order — agent: one click area per mark; the rows of such points are usually next to each other.
- Before any code, the spec checks on a real sheet that the URL form opens and selects the row (Drive's PDF viewer in the browser, Chrome's PDF viewer) — agent: if it does not, the stage stops and the owner is told.

## Owner check

On the computer, after the stage's ticket is on the NAS:
1. In the app, on the card «📁 Папка для руководства»: «🔄 Обновить всё сейчас». Wait for «Папка для руководства обновлена».
2. Open the folder link, open a ticked drawing. The legend page has the new Hebrew line.
3. Click a point's frame on the drawing: a new tab opens the management sheet on that point's row, the row selected. Check two or three points on different types.
4. Add a point in the app (or change a status that moves rows), press «🔄 Обновить всё сейчас» again, reopen the PDF: a point below the change still opens its own row.
5. The owner's own «PDF с номерами» (outside the folder) is as before: no links.

## Tests

- The row map: for a profile with sections, without sections and with «по шкафам», each point maps to the right tab id and row (1-based) of `buildReport`'s sheets; points left out by the profile have no entry.
- Stable tab ids: `rebuildSheets` builds the batch with a temporary tab, deletes the old tabs and adds tab `i` with the fixed id; ids are unique within the batch.
- `numberedHash` changes when a point's row changes and stays the same when nothing moves.
- `numberedPdf` with a link map: one link annotation per mark, with the expected URL and rectangle; without a map: no link annotations (the owner's PDF unchanged).
- The night job: a management copy gets links, the owner's copy of the same drawing does not.

## Open questions for the stage

- The exact URL form that opens and selects the row in today's Google Sheets (`#gid=…&range=12:12` or `range=A12`), checked on a real sheet in the spec.
- Whether Google Drive's web PDF viewer opens link annotations in a new tab or asks first; whether an annotation on a layer that is turned off still reacts to a click.
- The Hebrew wording of the legend line (the description asks the owner).
- Whether to store the tab id map in the profile instead of the fixed-id rule.
