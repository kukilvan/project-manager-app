Status: in review
Complexity: medium
Blocked by: —

# 01. Fixed tab ids of the management sheets (idea 010)

Every tab of a management sheet keeps the same id through every rebuild (`1000 + i`), so that a link saved in a PDF (ticket 02) still opens the right tab after the next refresh. Nothing visible changes in the sheet.

## Spec sections

§ 0 (D2), § 1, § 7 (the delete-and-add check on a real sheet), § 9 (`rebuildSheets`, `sheetId` of `buildReport`), § 10 (ADR 0024), § 11.

## What to do

1. `src/domain/report.js`: `buildReport` gives every sheet of its result `sheetId: 1000 + i` (a named constant `SHEET_ID0 = 1000`; `i` is the sheet's index, the rack sheet «Итоги по шкафам» last). `sheetId` is not part of the hash. `STYLE_V` 8 → 9, so every management sheet rebuilds once.
2. `src/app/managers.js`, `rebuildSheets(api, fileId, sheets)`: one `batchUpdate`, in this order:
   1. `addSheet` `{ sheetId: 999, title: '__pz' }`;
   2. `deleteSheet` for every tab `api.sheetsOf` returned;
   3. `addSheet` for every sheet: `sheetId` from the sheet, the final title, `index: i`, `rightToLeft`, the same `gridProperties` as today;
   4. `deleteSheet` `{ sheetId: 999 }`;
   5. the formatting requests of `sheetRequests`, as today.

   The random base and the rename step (`updateSheetProperties`) go away. The values write, the date-only write of an unchanged sheet and `src/app/racksheet.js` stay as they are.
3. `docs/adr/0024-management-sheet-tabs-have-fixed-ids.md`: saved PDFs point at the ids, so `1000 + i` must not change; lost options: stored random ids (needs an order between the PDF and the sheet updates), a named range per point (hundreds of names in the managers' name list).
4. Header comments of the changed modules where they describe this; `node tools/code-map.mjs`.
5. Self-check and the push to `main` as the workflow says.

## Done when

- Tests show the request order above, ids 1000, 1001, … unique within the batch, final titles in `addSheet`, no `updateSheetProperties`, and the same ids after two rebuilds.
- A file just made by `api.create` (one tab, id 0) goes through the same batch.
- `buildReport`'s hash does not depend on `sheetId`; it differs from the previous build only through `STYLE_V`.
- `npm test`, `npm run build`, `node tools/code-map.mjs --check` pass; the app starts in `?mem=1&memPlan=1` without console errors.
- Unverified by the session: the real Google rebuild (needs the owner's sign-in); it is the owner check below.

## Tests to add

- `rebuildSheets` (next to the existing ones in `tests/domain.test.js`, or a new file): the order of the batch, the ids, the titles, two rebuilds give the same ids.
- The existing tests that read `reqs[0].addSheet` or `calls[0][0].addSheet` as the first real tab (`tests/domain.test.js`) follow the new order.
- `buildReport`: `sheetId` by index, for one sheet with the rack sheet and for the layout «по шкафам»; the hash ignores it.

## Owner check

On the NAS copy, after the new build shows in «Проекты дом»; the sheet itself is looked at on the computer (the phone app of Google Sheets does not show the address):
1. ☰ «Ещё» → «Для руководства», on the card of the main table press «🔄 Обновить» and wait for the message.
2. On the computer open that table. It looks as before: the same tabs, the same data and colours, no tab named `__pz`.
3. Look at the address bar: it ends with `gid=1000` on the first tab.
4. Press «🔄 Обновить» once more, then open the table again: still `gid=1000` on the first tab, and the second tab (if there is one) is `gid=1001`.

Wrong: the message shows an error, a tab is missing or doubled, or the number after `gid=` is a long random one.
