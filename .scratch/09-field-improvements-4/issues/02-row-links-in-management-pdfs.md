Status: in review
Complexity: complex
Blocked by: 01

# 02. Row links and marks drawn into the page in the management PDFs (idea 010)

In the drawings of the folder «Для руководства» a click on a point's frame, circle or tag opens the main management sheet on the row of that point. For that the marks of these copies are drawn into the page instead of being annotations. The owner's own «PDF с номерами» stays as it is.

Goes live only after the owner has checked ticket 01: a link is right only once the sheets have their fixed tab ids.

## Spec sections

§ 0 (D1, D3–D9, D11), § 2 (all), § 3, § 4, § 5, § 6 (all edge cases), § 7, § 8, § 9, § 10 (`KNOWN_ISSUES.md`, `CONTEXT.md`).

## What to do

1. `src/domain/report.js`: `sheetOf` records `pointRows: [[pointId, row]]` (`row` 1-based, taken from the same `rows` array the sheet is written from); the rack sheet has `[]`; not in the hash (§ 2.1). Move `nightlyOn(table)` here; `autoTables` in `scripts/server-tables-lib.mjs` uses it.
2. New pure module `src/domain/rowlinks.js` (§ 2.2–2.4): `rowLinks(project, ctx)` (the conditions of D7, the URL of D1, `null` when there is nothing to link to or `buildReport` throws), `withRowLinks(input, links)`, `managerExtra(input, lang)` with `MANAGER_V = 1`. Export from `src/domain/index.js`; header comment.
3. `src/domain/plan.js`: `numberedInput` adds `id: p.id`. No fingerprint changes from that; `NUMBERED_V` stays 5.
4. `src/tohnit/numbered.js` (§ 3): new option `flat` (default `false`). With it: flatten only our marks (the drawing's own annotations parked and restored, `OC` copied to the appearance stream, copy the saved buffer before opening anything from it), then the links (all mark links first, then all tag links; a shared mark opens the first point in label order that has a `url`), then the Hebrew legend line when any point has a `url`. Without `flat` the output is as today.
5. `src/tohnit/worker.js`: command `numbered` passes `flat: !!a.flat`.
6. Callers (§ 4), links computed once per run: `updateManagersFolder` (`src/app/views/managersfolder.js`) computes `rowLinks` after the sheets loop from the fresh project and passes `links` to `build`; `build` (`src/app/views/plannumbers.js`) with `manager` uses `withRowLinks`, `flat: true` and `managerExtra`, without it behaves as today; `updateProjectNumbered` (`scripts/server-tables-lib.mjs`) does the same for the jobs of management copies only, with no Sheets call.
7. In-app guide (`src/app/views/guide.js`), section «Копии и выгрузка данных»: the line of § 8 in Russian, English and Hebrew (folder and sheet names from the existing translations); `node scripts/i18n-build.mjs`. No other new UI string.
8. Docs (§ 10): `KNOWN_ISSUES.md` — KI-4 gets the line that the links of the management PDFs are off in the same window; a new entry «links of a downloaded management PDF are off after points are added». `CONTEXT.md` — **Management folder** (marks drawn into the page), **row link**. Header comments; `node tools/code-map.mjs`.
9. Self-check (below) and the push to `main` as the workflow says.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- A management copy built from the test drawing (`src/domain/testplan.js`) by a scratchpad script, with links to a public sheet, opens the right row in Chrome and in Edge, on a frame, a circle and a tag, on a plain and a rotated page; «Back» returns to the drawing; with a layer turned off its marks are hidden.
- The owner's copy of the same drawing has the same fingerprint and the same annotations as before the stage, and no links.
- The night job on the test data: the management copy gets links, the owner's copy does not; a second run with nothing changed uploads nothing; a point added above → uploaded again.
- Unverified by the session: `updateManagersFolder` against real Google (`?mem=1` cannot drive it); it is the owner check below.

## Tests to add

From § 9:
- `buildReport`: `pointRows` point to the rows that hold the point's label in `rows`, for a profile with sections, without sections, with «по шкафам», with and without the summary; points left out by the profile have no entry; `pointRows` do not change the hash.
- `tests/rowlinks.test.js` (new): the URL; `null` for each failed condition of D7 and for a profile with no columns; two points with one label in two racks; `managerExtra` changes when a row, a tab or the file id changes and is the same for the same data.
- `numberedHash` of the owner's copy equals a fixed value taken before the change.
- `numberedPdf` with `flat` (`tests/tohnit.test.js`): no annotations of ours left; link count, URLs and rectangles for a circle with a tag, a text frame, a shared mark (first point without a row, second with one) and a mark without rows; layers off hides the marks; the drawing's own annotation and link survive; the legend line only with links. Without `flat`: annotations as today, no links.
- Night job (`tests/tohnit.test.js`): links in the management copy only; no upload on a second run; upload after a row moved.

## Owner check

On the NAS copy, after the new build shows in «Проекты дом»; the drawings are opened on the computer in Chrome or Edge:
1. ☰ «Ещё» → «Для руководства», on the card «📁 Папка для руководства» press «🔄 Обновить всё сейчас» and wait for «Папка для руководства обновлена».
2. Open the folder link and download a ticked drawing, open it in Chrome or Edge. The legend page has the new Hebrew line «לחצו על נקודה כדי לראות את הנקודה בטבלה», and there are no comment icons over the marks.
3. Click a point's frame or circle: the main sheet opens in the same tab on that point's row, the row selected. «Back» returns to the drawing. Click a point's tag (the label beside it) too. Check two or three points of different types.
4. Add a point in the app (or change a status that moves rows), press «🔄 Обновить всё сейчас» again, download the PDF again: a point below the change still opens its own row.
5. The owner's own «PDF с номерами» (outside the folder) is as before: a click does not open the sheet.

Wrong: nothing opens on a click, the sheet opens at the top or on another point's row, or a mark is missing from the drawing.
