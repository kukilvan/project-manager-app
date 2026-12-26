Status: in review
Complexity: complex
Blocked by: 03

# 04. The Hebrew PDF: cards, the full plan, links, sending; KI-35, KI-42

The preview makes a Hebrew PDF: a card per place, the full plan with the same numbers, links there and back, telephone numbers that call. It goes into a chat by «➡️ Отправить». The same PDF can be made of selected points. Photos come with ticket 07.

## Spec sections

§ 0 (D6, D7), § 2 (`problemButtons`), § 4 without the photos, § 5 (the file, «Отправить», «Открыть», the name, errors), § 11 (no place, no drawing), § 13. Tried code: `trial/hebrew-order.mjs`. Mockup `mockups/problem-cards-beside.pdf`.

## What to do

1. New `src/tohnit/hebrew.js`: `visualOrder` and the drawing of a line move from `legendhe.js`, which uses them; the rules of § 4.1 and `wrapHe`.
2. New `src/tohnit/problempdf.js`: `problemPdf(mupdf, input)` (§ 4.2): the head, the cards, «המשך», the full plan by the graft map with `OCProperties`, links both ways, the icons and names of points the drawing does not name on the pictures and on the plan (§ 3.3; `frames[].tag`, `frames[].icon`, `tagSpots` of `problemcards.js`), `tel:` links, the page «אין תקלות פתוחות»; the worker's command `problems`.
3. The preview: the file made in the background half a second after the last change, «Готовлю PDF…», «➡️ Отправить», «👁 Открыть PDF», the error line.
4. `shareFile` in `src/app/share.js`, called inside the tap with nothing awaited before it.
5. «📄 PDF» as the third button of `problemButtons` («Точки», «План», the rack screen): all open problems of the selected points.
6. `KNOWN_ISSUES.md`: KI-35 and KI-42 fixed. `CONTEXT.md`: **Problem list** loses «planned». Guide, translations, header comments, `node tools/code-map.mjs`. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- A file made from `?mem=1&memPlan=1` is opened and looked at page by page; on the owner's drawing (scratchpad) its size is near § 12 (7 pages, 2 MB).
- The legend of the management drawings changes only where KI-35 and KI-42 say.

## Tests to add

New `tests/hebrew.test.js`: the 33 lines with the browser's order as the expected one, wrapping. New `tests/problempdf.test.js`, read back from the made file: every card leads to its frame and back, the `tel:` links, the number of pages, a card that continues, a point without a place, switched-off layers stay off, no problems.

## Owner check

On the NAS copy, on the iPhone from the icon:
1. «Открытые проблемы» → «📄 PDF» → wait for «➡️ Отправить» → tap it: the share window opens; send the file to yourself in WhatsApp.
2. In WhatsApp open it: Hebrew reads right to left, dates and numbers are in order.
3. Tap a picture: the full plan at its frame. Tap the frame: back to the card. Tap a telephone number: it offers to call.
4. On «План» select three points → «📄 PDF»: only their problems.
5. «👁 Открыть PDF» shows the pages inside the app.

Wrong: the share window does not open, a link leads elsewhere, or the plan shows layers the drawing does not show.

## Changed at the owner's check (2026-12-26)

The owner's remark: a link sometimes left the point at the edge of the screen or outside it. The viewer of the iPhone keeps its zoom instead of the 200 % the link asked for. Two trial files were tried on the phone: the enlarged plan (taken) and a sheet of its own per point (refused: too much). A strong zoom before the tap still leaves the point just past the edge; a PDF has no command to zoom out first that this viewer carries out.

## Not verified before the owner

The share window with a PDF from the icon; links of this file in WhatsApp's reader (tried only with a sample).
