Status: in review

# Stage 9. Field improvements 4 — description

## Goal

One wish, filed 2026-12-11 as idea 010. Management gets two things in the management folder «Для руководства»: the drawings with numbers and the main management sheet. To learn the status of a point they see on a drawing, they switch to the sheet and look for the label by hand. The owner wants a click on the point in the PDF to open its row in the sheet. The condition is that it must not break often.

The owner has no other wishes for this stage (asked 2026-12-11).

## What the owner will see at the end

No new screen in the app, so there is no mockup. The change is in the PDF files of the management folder and, invisibly, in the management sheets.

The idea file holds the full behaviour, edge cases, owner check and tests: `docs/ideas/010-drawing-links-to-sheet-rows.md`. This description takes it in as written, **except where the decisions below change it** (marked «changed»).

1. The owner works as today: the main sheet «Для руководства» is in the management folder (the default), and some drawings are ticked in «📁 Папка для руководства». The PDFs are rebuilt as today, by «🔄 Обновить всё сейчас» and by the night job when something changed. There is nothing new to switch on.
2. A manager downloads a drawing PDF from the folder and opens it in a PDF reader on the computer: the browser's built-in reader (Chrome, Edge, Firefox), Adobe Acrobat Reader, or the Mac's Preview.
3. **Changed (owner's decision 1):** the legend page has a new Hebrew line «לחצו על נקודה כדי לראות את הנקודה בטבלה» (Russian source for the translation file: «Нажмите на точку, чтобы увидеть её в таблице»).
4. The manager clicks the frame or circle of point `FC/B09`. A browser tab opens the main sheet on the tab with that point, scrolled to its row, with the row selected.
5. **Changed (owner's decision 2):** Google Drive's own PDF viewer (the preview opened by a click on the file in the folder) is not a goal. It already leaves out part of the marks: for example it does not draw the coloured frames around the point labels. The links must work in ordinary PDF readers.
6. The owner's own «Чертежи с номерами» («PDF с номерами» outside the folder) do not change and are not rebuilt.

## In scope

- Idea 010 as written, with the changes below: the legend wording, ordinary PDF readers as the target instead of Drive's viewer, a one-time full rebuild of the management sheets, and no `NUMBERED_V` bump.
- Stable tab ids for every management sheet `rebuildSheets` writes (`src/app/managers.js`). The rack and labels table «תכנון ארונות ושילוט» is written by its own `rebuildRackSheets` (`src/app/racktablecore.js`) and stays as it is.
- The row map from the pure `buildReport`, the link map passed to `numberedPdf`, the fingerprint of the management copies, both callers (`updateManagersFolder` in the app, `updateProjectNumbered` in the night job).
- Translations of the legend line (Russian source, English, Hebrew) and a line in the in-app guide on «Папка для руководства»: points in the management PDFs open their row in the main sheet when the file is opened in a PDF reader.

## Out of scope

- Links in the owner's own «Чертежи с номерами».
- Links to the other management sheets or to the rack and labels table.
- A choice of the target sheet per drawing, and links from the sheet back to the drawing.
- Google Drive's own PDF viewer (owner's decision 2).
- Making the Google Sheets phone app open the exact row.
- The Russian legend of the management copies: they always use the Hebrew one (`HE_LEGEND = true` in `src/app/views/managersfolder.js`). If the Russian branch is ever used for a management copy, it gets the links without the legend line.

## Pulled-in known issues and review wishes

- **KI-4** (an editor's sort of the points sheet scatters section and empty rows) fits this stage: after such a sort, the links also point to the wrong rows until the next rebuild of the sheet. It stays open (owner's decision 4). Its entry gets one more line in the stage: the links of the management PDFs are off in the same window. The managers have view-only access, and a viewer's own sort or filter is seen only by that viewer, so it does not move anyone else's rows.
- No other open entry fits. KI-3 is tooling. KI-5, KI-6, KI-18, KI-19 and KI-20 are offline races in other areas. KI-11, KI-12 and KI-13 are about Google sign-in. KI-17 and KI-26 are rare test failures. KI-21 is the guide without a project. KI-24 is restore. KI-25 is the pool names. KI-7 stays a rule for every ticket: `tr()` on each part of a sentence built from parts.
- Review 5's wishes: the NAS project's Telegram watcher is its own work, and the KI-25 reminder in the UI is not asked for now. Neither fits.

## Decisions taken with the owner

1. **The legend line is «לחצו על נקודה כדי לראות את הנקודה בטבלה»** (owner, 2026-12-11). It replaces the idea's draft «לחיצה על נקודה פותחת את השורה שלה בטבלה». The Russian source follows its meaning: «Нажмите на точку, чтобы увидеть её в таблице».
2. **The target is ordinary PDF readers, not Google Drive's viewer** (owner, 2026-12-11): «скорее всего просмотрщик таблиц от гугл диска ничего не сможет нормально открыть … поэтому цель чтобы это работало в всяких pdf ридерах (я не знаю какие использует начальство)». This changes the idea's agent decision that the stage stops when the link does not open in Drive's viewer. The stage stops only if the links fail in the common desktop readers: Chrome, Edge, Firefox and Adobe Acrobat Reader. The owner does not know which reader management uses, so the spec checks all of these and, where possible, the Mac's Preview.
3. **The management sheets are rebuilt in full once after the change** (agent; owner agreed 2026-12-11). Today a sheet is rebuilt only when its data hash changes, so without a push its tabs would keep their old random ids, and the new links would point to tabs that do not exist. `STYLE_V` in `src/domain/report.js` goes up by one, so every management sheet is rebuilt once, by the night job or by «🔄 Обновить всё сейчас», with the new stable ids. Nothing in them changes visibly.
4. **The owner's own «PDF с номерами» are not rebuilt** (agent; owner agreed 2026-12-11). This changes the idea, which bumps `NUMBERED_V` and so rebuilds every «PDF с номерами» once. Instead, the link data (the sheet's file id, and the tab id and row of each linked point) goes into the fingerprint of the management copies only, through `numberedHash`'s `extra`. The management copies are rebuilt once with links, and the owner's own files stay as they are.
5. **The risk of an editor's sort stays as accepted** (agent; owner agreed 2026-12-11): see KI-4 above.
6. **Before any code, the spec checks the URL and the readers on a real sheet** (agent; owner agreed 2026-12-11), as in the idea, but in the readers of decision 2 instead of Drive's viewer.
7. **The phone is not a goal** (owner, in the idea; repeated 2026-12-11).
8. **No other wishes for stage 9** (owner, 2026-12-11).

## Open questions for the spec

- **The URL form.** `https://docs.google.com/spreadsheets/d/<fileId>/edit#gid=<tab id>&range=<row>:<row>`, or `range=A<row>` if the whole-row form does not select or scroll. Check it on a real sheet, as a viewer as well as the owner. Check also that the link does not ask for anything a view-only manager cannot do.
- **The readers.** A test PDF with one link annotation (`/Link`, `/URI`) made by the project's MuPDF, opened in Chrome, Edge, Firefox and Adobe Acrobat Reader, and in Preview where possible. Check that the click opens the sheet, and whether a reader asks first: Acrobat Reader shows a security prompt «allow this site?», which is fine. Check whether a link on a layer that is turned off («Номера: <тип>») still reacts to a click. If it does, decide whether the link goes on the layer or stays outside it.
- **The link rectangle.** The mark's frame or circle only, or also the tag box beside it, which is easier to hit on a dense drawing. A mark with several points links to the first point in label order that has a row (idea).
- **Stable tab ids.** The exact batch: add a temporary tab, delete the old tabs, add tab `i` with id `1000 + i`, delete the temporary tab, all in one `batchUpdate`. Check on a real sheet that an id freed by a delete can be reused in the same batch. Check also that an id from an earlier rebuild cannot collide (`1000 + i` is the same on every rebuild, which is the point: the old tab is deleted first).
- **The row map.** One pure function beside `buildReport` (or returned by it): label → `{ gid, row }` over the sheets `buildReport` makes, for a profile with sections, without sections and with «по шкафам». The row is 1-based and counts the stamp and header rows exactly as the sheet is written. Points the profile leaves out have no entry.
- **Which sheet is «main».** How the main management sheet is found (`main: true`, `inFolder`, `fileId`), and what happens when the owner unticks «в папке» for it: no links, no legend line, and the management copies rebuilt once without links (the fingerprint changes).
- **Order in the night job.** The night job builds the PDFs before the sheets, the app the other way round. With stable ids and rows from the same `buildReport`, the order does not matter. The spec confirms that the night job's PDF step can read the main sheet's profile (`fileId`) without calling Sheets.
- **Ticket split:** about 3 tickets. (1) Stable tab ids and the `STYLE_V` bump, checked on a real sheet after the push: the tabs keep their ids after two rebuilds. (2) The row map and the fingerprint (domain and tests). (3) The links in `numberedPdf`, the legend line, both callers, translations and the guide line.
