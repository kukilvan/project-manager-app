Status: in review

# Stage 9. Field improvements 4 — spec

Built from `.scratch/09-field-improvements-4/description.md` (accepted 2026-12-11), which takes in idea 010 (`docs/ideas/010-drawing-links-to-sheet-rows.md`). Where this spec, the description and the idea differ, this spec wins; the differences are in § 0.

## 0. Decisions of this spec

| # | Decision | Why |
|---|---|---|
| D1 | The URL: `https://docs.google.com/spreadsheets/d/<fileId>/edit?gid=<tab id>#gid=<tab id>&range=<row>:<row>`. | Checked (§ 7). The idea's form without `?gid=` also opens the row, but Google then adds `?gid=` itself with an extra history entry, and «Back» in the browser stays on the sheet instead of returning to the drawing. |
| D2 | Fixed tab ids: tab `i` of a management sheet has id `1000 + i`; the temporary tab has id `999`. Deleting the old tabs and adding new ones with the same ids goes in one `batchUpdate`. | Checked on a real sheet (§ 7). One batch is atomic: if Google refuses it, the sheet stays as it was. |
| D3 | The row map is keyed by **point id**, not by label (changes the idea). | The same label may exist in two racks; those are two points with two rows. |
| D4 | A point carries its link as a field: `numberedInput` adds `id`, `withRowLinks` adds `url`. `numberedPdf` and the worker need no link map. | The worker already passes `points` through; one field less to keep in step between the app and the night job. |
| D5 | The click area is the mark (frame or circle) **and** the tag box beside it. | A person clicks the text they read. On a dense drawing a circle is about 14 pt wide. |
| D6 | The marks of every management copy are **drawn into the page** (flattened) instead of being annotations (owner, 2026-12-12: «Впечатать»). The layers «Номера: <тип>», «Добавлено на объекте», «Скрытое» stay. The drawing's own annotations are not touched. | In Edge (Adobe engine) an annotation tag swallows the click, so the link under it does not open, and a comment icon hangs over every mark. Flattened, the tag opens the row in every reader checked and the icons are gone. The price: no pop-up «FC/B09 — Камера» on hover. |
| D7 | Links only when the main sheet is really in the folder and follows the night run: `inFolder`, `placedKind === 'managers'`, `fileId`, and nightly refresh on. | `inFolder` alone is a wish until the next «🔄 Обновить всё сейчас» moves the file; before that managers have no access. With the nightly refresh off, the night job would rebuild the PDF with new rows while the sheet keeps the old ones. |
| D8 | The legend line appears when at least one point of this drawing has a link. | No separate flag; a drawing whose points are all filtered out of the sheet does not promise links it lacks. |
| D9 | The fingerprint of every management copy changes once (flattening), with or without links. `NUMBERED_V` stays 5; the owner's own «PDF с номерами» keep their fingerprints. | Description decision 4, extended by D6. |
| D10 | **Two tickets**, not three. | The row map alone shows the owner nothing to check; a ticket must be checkable on its own (`docs/workflow.md`, Slicing). |
| D11 | No entry in `src/i18n/` for the legend line. | Management copies always use the Hebrew legend, whose lines are constants in `src/tohnit/numbered.js`, as all its other lines. The line never appears in the app or in the Russian legend. |

## 1. Fixed tab ids

`src/domain/report.js`, `buildReport`: every sheet of the result gets `sheetId: SHEET_ID0 + i` (`SHEET_ID0 = 1000`, `i` its index, the rack sheet «Итоги по шкафам» last). `sheetId` is not in the hash. `STYLE_V` 8 → 9.

`src/app/managers.js`, `rebuildSheets(api, fileId, sheets)` — one batch, in this order:

1. `addSheet` `{ sheetId: 999, title: '__pz' }`;
2. `deleteSheet` for every tab `api.sheetsOf` returned;
3. `addSheet` for every sheet: `sheetId` from the sheet, the **final** title, `index: i`, `rightToLeft`, the same `gridProperties` as today;
4. `deleteSheet` `{ sheetId: 999 }`;
5. the formatting requests of `sheetRequests`, as today.

The random base and the rename step (`updateSheetProperties` with the title) go away: the old titles are free by step 3. Then the values write, as today.

- An empty file just made by `api.create` (one tab, id 0) goes through the same batch.
- The date-only write of an unchanged sheet does not change.
- The rack and labels table «תכנון ארונות ושילוט» (`src/app/racksheet.js`) does not change.
- `STYLE_V` 9 makes every management sheet rebuild once: at «🔄 Обновить всё сейчас» / «🔄 Обновить», or at the night run. The night run skips a project with no changes for up to 3 days, so the owner's button is the sure way.

## 2. Row links

### 2.1 Rows

`sheetOf` in `report.js` records `pointRows: [[pointId, row]]`, `row` 1-based as Google shows it (`rows.length` after the row is pushed). It covers the title, project, summary, legend and header rows, the section rows and the two empty rows between sections, because it is taken from the same `rows` array the sheet is written from. The rack sheet has `pointRows: []`. Not in the hash.

### 2.2 `src/domain/rowlinks.js` (new, pure)

- `rowLinks(project, ctx)` → `Map(pointId → url)`, or `null` when there is nothing to link to.
  - `t = mainTable(project)`; `null` unless `t.fileId && t.inFolder && t.placedKind === 'managers' && nightlyOn(t)` (D7).
  - `buildReport(project, ctx, t)`; an exception (no columns chosen) → `null`: the PDF is still built, without links.
  - For every sheet and every `[id, row]` the URL of D1. An empty map → `null`.
- `withRowLinks(input, links)` → the `numberedInput` list, each point with a row gets `url`; the others are unchanged. `links` null → the list as is.
- `managerExtra(input, lang)` → the `extra` argument of `numberedHash` for a management copy: `` `${lang}|m${MANAGER_V}|${urls}` ``, `MANAGER_V = 1`, `urls` = the points' URLs in list order joined by `,` (empty when none has one). `MANAGER_V` goes up when the look of the management copies alone changes.

`nightlyOn(table)` = `table.auto === undefined ? !!table.main : !!table.auto` moves to `report.js`; `autoTables` in `scripts/server-tables-lib.mjs` uses it.

`numberedInput` (`src/domain/plan.js`) adds `id: p.id` to each entry. `numberedHash` lists its fields explicitly, so no fingerprint changes from that.

### 2.3 Which point a mark opens

Points on one mark are in label order (the order of `numberedInput`). The mark opens the row of the first of them that has a `url`. None has → the mark gets no link.

### 2.4 Layout «Каждый шкаф на отдельном листе»

The link goes to the point's rack tab: `1000 +` the index of that tab. A new rack may shift the tabs after it; the fingerprint sees it and the PDF is rebuilt.

## 3. The PDF (`numberedPdf`, `src/tohnit/numbered.js`)

New option `flat` (default `false`). The callers pass `flat: true` for management copies only. Without it the output is as today: the owner's «PDF с номерами» and «📄 PDF с номерами» on the device.

With `flat: true`, after all marks and tags are made and before the legend:

1. **Flatten.** The number of each page's own annotations is taken before the first mark is added. For every page the drawing's own annotations are parked under a private key of the page object, `Annots` holds only ours; for each of ours with a layer, `OC` is copied to its appearance stream (`AP/N`), otherwise the layer is lost; `doc.bake(true, false)`; the drawing's own annotations go back into `Annots`, the key is deleted. Page objects loaded earlier are dropped (`pages` is cleared).
   - Baking everything is wrong: it redraws the drawing's own notes (seen in the check, § 7).
   - `saveToBuffer().asUint8Array()` is a view into MuPDF's memory and dies when that memory grows: copy it (`.slice()`) before opening anything else from it.
2. **Links.** For every mark with a URL (§ 2.3): `page.createLink(rect, url)` over the frame or circle rectangle; for its tag, one more over the tag box. All mark links first, then all tag links, so a tag lying over a neighbour's mark wins, as it does to the eye. `OC` of the mark's layer is put on each link. MuPDF writes `BS /W 0`, so no reader draws a border.
3. **Legend line**, Hebrew legend only, when any point has a `url` (D8): after «עודכן: …», before «צבע המסגרת = …»: «לחצו על נקודה כדי לראות את הנקודה בטבלה», size 12, blue `[0.04, 0.33, 0.7]`.

`flat` with no URLs: flattened, no links, no line. With `lang: 'ru'`: links, no line (not used today, `HE_LEGEND = true`).

`worker.js`, command `numbered`: passes `flat: !!a.flat`.

## 4. Callers

Both compute the links once per run, not per drawing.

- **App**, `updateManagersFolder` (`src/app/views/managersfolder.js`): after the sheets loop, `const links = rowLinks(currentProject(), state.ctx)` — the fresh project, because the loop may have just made the file or moved it into the folder. `build(d, buf, { …, manager: true, links })`.
- `build` (`src/app/views/plannumbers.js`): with `manager` — `input = withRowLinks(input, links)`, `flat: true`, hash extra `managerExtra(input, lang)`; without it, as today.
- **Night job**, `updateProjectNumbered` (`scripts/server-tables-lib.mjs`): `rowLinks(project, ctx)` once, only when some management copy is in the jobs; the jobs of management copies take `withRowLinks`, `flat: true`, `managerExtra`; the jobs of the owner's files stay as today. No Sheets call is needed: `fileId`, `inFolder`, `placedKind` are in the project.
- The order of PDFs and sheets stays different in the two places. It does not matter: ids are fixed and rows come from the same `buildReport`.

## 5. Behaviour for the manager

- A click on the frame, the circle or the tag opens the main sheet on the right tab, scrolled to the point's row, the whole row selected. No Google sign-in is needed: the folder is open by link.
- In the browser's own reader (Chrome, Edge, Firefox) the sheet opens **in the same tab**; «Back» returns to the drawing; Ctrl+click opens a new tab. A PDF cannot choose this. This changes the description's «a browser tab opens».
- A layer turned off in the reader: Firefox turns its links off too; Chrome and Edge still react to a click on the empty place. Harmless, left as is.
- A desktop reader may ask before opening a site; that is the reader's own question.

## 6. Edge cases

| Case | Behaviour |
|---|---|
| The main sheet is unticked «📁 В папке для руководства» | No links, no legend line; the copies are rebuilt once (the fingerprint changes). |
| Ticked, but «🔄 Обновить всё сейчас» not pressed yet | No links until the press moves the file (D7). |
| Another sheet becomes the main one | Links go to it if it meets D7, otherwise none; the copies are rebuilt. |
| Nightly refresh of the main sheet is off | No links (D7). |
| The main sheet's file was deleted on Drive | The app makes a new file at the next press, and the PDFs get the new id in the same run. Until then old links open Google's «file not found» page. |
| The sheet update failed, the PDF's succeeded (or the reverse) | Links may be a few rows off until the next good run. Accepted in the idea. |
| Only the sheet was refreshed (its own «🔄 Обновить») after points were added | The PDFs catch up at the next «🔄 Обновить всё сейчас» or at night; until then links may be a few rows off. |
| **A manager keeps a downloaded PDF** | Its links and colours are of the download day. When points are added, removed, renamed or change type, links below them are a few rows off. Progress does not move rows. A fresh copy from the folder is right. New `KNOWN_ISSUES.md` entry. |
| An editor sorted the sheet | KI-4: links are off until the next rebuild. |
| A viewer's own sort or filter | The link selects the row by position; a hidden row is selected but not seen. Temporary and only theirs. |
| A point left out by the profile's racks, types or statuses | No link on its mark, unless another point of the mark has a row. |
| A status filter in the profile | Rows move with progress; the fingerprint follows, the PDF is rebuilt more often. |
| Two points with one label in different racks | Each opens its own row (D3). |
| A rotated page | Links sit on the marks (checked). |
| The drawing has its own links or annotations | They stay as they were, above our marks. |
| The PDF has no layers support (`ocgs` is null) | Flattened and linked without layers. |
| An open tab id saved in a bookmark before this stage | Dead after the first rebuild, as after every rebuild today; from then on ids stay. |

## 7. Checked for this spec (2026-12-12)

| What | Where | Result |
|---|---|---|
| URL opens and selects the whole row | a public sheet, not signed in, view only; the owner's test sheet, signed in, also right-to-left with a filter | yes |
| «Back» after the click | Chrome 158, Edge 158, `file://` PDF | returns to the PDF only with `?gid=` (D1) |
| Delete and add a tab with the same id in one batch, twice in a row | a real sheet, Sheets API v4 through Google's API Explorer, three requests | 200 each; the links open tabs 1000 and 1001 |
| Link over a frame and a circle, plain and rotated page | Chrome 158, Edge 158 (its reader is «Powered by Adobe Acrobat»), pdf.js 6.5 (Firefox's reader) | opens everywhere |
| Link over a tag | the same, tag as annotation | Chrome and pdf.js yes; Edge no, also with read-only and locked flags |
| Link over a flattened tag | Chrome, Edge | opens |
| Flattened page against today's | MuPDF, pixels, layers on and off, 350 marks | no difference; 604 → 701 KB with 350 links |

**Not checked:** Adobe Acrobat Reader as a separate program and Firefox itself (neither is on the owner's PC; their engines were checked through Edge and pdf.js), the Mac's Preview. If management reports that a click does nothing in one of them, it is a quick fix or a known issue, not a stop.

## 8. Texts

In-app guide (`src/app/views/guide.js`), section «Копии и выгрузка данных», after the line «В таблице для руководства точки идут разделами…»:

- RU: «• В чертежах из «📁 Папки для руководства» точка открывает свою строку в основной таблице: скачайте PDF, откройте его на компьютере и нажмите на рамку, кружок или подпись точки. Основная таблица должна быть в папке, с включённым ночным обновлением. В старой скачанной копии строка может немного не совпасть — возьмите свежую из папки.»
- EN: «In the drawings from the “📁 Management folder” a point opens its row in the main sheet: download the PDF, open it on a computer and click the point's frame, circle or label. The main sheet must be in the folder, with the nightly update on. In an old downloaded copy the row may be slightly off — take a fresh one from the folder.»
- HE: «בשרטוטים מ„📁 תיקייה להנהלה” נקודה פותחת את השורה שלה בטבלה הראשית: הורידו את ה-PDF, פתחו אותו במחשב ולחצו על המסגרת, העיגול או הכיתוב של הנקודה. הטבלה הראשית צריכה להיות בתיקייה, עם עדכון לילי פעיל. בעותק ישן שהורדתם השורה עשויה להיות קצת לא מדויקת — קחו עותק חדש מהתיקייה.»

The ticket takes the folder's and the sheet's names in English and Hebrew from the existing translations. Legend line: § 3. No other new text.

## 9. Tests

Automated:

- `rebuildSheets`: the request order of § 1; ids 1000, 1001, … unique in the batch; the temporary tab added first and deleted before the formatting; titles final in `addSheet`; two rebuilds give the same ids; an existing test that reads `calls[0][0].addSheet` follows the new order.
- `buildReport`: `sheetId` by index; `pointRows` point to the rows that hold the point's label in `rows`, for a profile with sections, without sections, with «по шкафам», with and without the summary; points left out by the profile have no entry; `sheetId` and `pointRows` do not change the hash.
- `rowLinks`: the URL; `null` for each failed condition of D7 and for a profile with no columns; two points with one label in two racks.
- `managerExtra`: changes when a row, a tab or the file id changes; same data → same value. `numberedHash` of the owner's copy is the same as before the stage (a fixed value in the test).
- `numberedPdf` with `flat`: no annotations of ours left; links count, URLs and rectangles for a circle with a tag, a text frame, a shared mark (first point without a row, second with one), a mark without rows; layers off hides the marks; the drawing's own annotation and link survive; the legend line only with links. Without `flat`: annotations as today and no links.
- Night job: the management copy gets links, the owner's copy of the same drawing does not; a second run with nothing changed uploads nothing; a point added above → uploaded again.

Self-check of ticket 2: `updateManagersFolder` needs real Google, so `?mem=1` cannot drive it. A scratchpad script builds a management copy of the test drawing (`src/domain/testplan.js`) with links to a public sheet; it is opened and clicked in Chrome and Edge.

The owner checks live: ticket 1 — «🔄 Обновить» twice, the sheet looks the same, the address ends with `gid=1000` both times; ticket 2 — the idea's owner check in Chrome or Edge on the PC, with a click on a tag too, plus the owner's own «PDF с номерами» as before.

## 10. Documents

- **ADR 0024** «Tabs of management sheets have fixed ids» (ticket 1): saved PDFs point at them, so `1000 + i` must not change; lost options: stored random ids (an order between PDF and sheet), named ranges per point (hundreds of names in the managers' name list).
- `KNOWN_ISSUES.md` (ticket 2): KI-4 gets the line that the links of the management PDFs are off in the same window; a new entry «links of a downloaded management PDF are off after points are added».
- `CONTEXT.md` (ticket 2): **Management folder** — the marks of management drawings are drawn into the page; **row link** — the main sheet only, by point id.
- Header comments of the changed modules and the code map (each ticket).

## 11. Proposed tickets

| # | Ticket | Sections | Complexity | Blocked by |
|---|---|---|---|---|
| 01 | Fixed tab ids of the management sheets, `STYLE_V` 9, ADR 0024 | 1 | medium | — |
| 02 | Row links and flattened marks in the management PDFs | 2–6, 8 | complex | 01 |

Ticket 2 goes live after the owner checked ticket 1: a link is right only once the sheets have their fixed ids. No migration, no new stored field, no new Google permission. Way back: revert the commit; the next refresh rebuilds the files.
