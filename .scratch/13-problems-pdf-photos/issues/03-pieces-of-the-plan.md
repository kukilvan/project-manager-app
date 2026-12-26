Status: in review
Complexity: complex
Blocked by: 02

# 03. Pieces of the plan: rooms, cards, the preview and the frame

«📄 PDF» opens a preview of the cards: for every place a piece of the drawing (its room, or a fixed piece) with numbered red frames, and a window to choose the piece by a finger. No file yet: sending comes with ticket 04.

The owner's drawings are needed: ask for the two PDFs at the start; keep them in the scratchpad only, never in the repo.

## Spec sections

§ 0 (D1, D2, D6), § 3 (all), § 5 (the window, the lines on top, the cards, «Какое место показать»; not the file), § 11 (no wall layers, two rooms with no wall, a door caption outside, no drawing), § 12 (the numbers to compare with), § 13. ADR 0029. Tried code: `trial/rooms.mjs`.

## What to do

1. New `src/tohnit/rooms.js` (MuPDF, runs in the worker and later in the night job): `prepareRooms`, `roomOf` (§ 3.2), the constants together at the top; the event log «Комнаты: … мс, областей …».
2. New `src/domain/problemcards.js` (pure): the height (§ 3.1), the four kinds of card, the clip, the groups inside a card and the numbers (§ 3.3).
3. `point.piece` (§ 3.4): written through the repo to every point of the card, `null` for «Как было»; `src/domain/sheetfit.js` moves it with its point to a new drawing version.
4. New `src/app/views/problempreview.js`: the window «PDF: проблем N», the lines on top with «Вписать» and «Загрузить», the cards, following the data; over 100 problems their pictures are drawn as they come into view.
5. «Какое место показать»: one finger moves the frame, a corner resizes it, two fingers move the drawing (`gesture.js`); the least size; the warning for a point outside.
6. «📄 PDF: все показанные (N)» and «📄 PDF (N)» in the bar of «Открытые проблемы» open the preview.
7. `src/domain/testplan.js`: the layers `A-WALL`, `A-DOOR`, `A-AREA-IDEN` with the cases of § 14.
8. Run the rooms on the owner's two drawings and compare with § 12; no wrong room is accepted.
9. ADR 0029 loses «planned»; `CONTEXT.md`: **Piece** too. Guide, translations, header comments, `node tools/code-map.mjs`. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- On the owner's drawing the 29 points give no wrong room (§ 12: 25 rooms, 4 fixed pieces).
- In `?mem=1&memPlan=1` at 375 and 420 px: the preview, the frame moved and resized, «Как было», «Готово»; the checks of the plan look as before.

## Tests to add

New `tests/rooms.test.js`: each case of the test drawing, a drawing without layers, a layer switched off, a turned page, a caption on a wall. New `tests/problemcards.test.js`: grouping, the clip at the edge of the page, pieces by hand, shared marks, numbers. `sheetfit.test.js`: a piece moves with its point, one without a place loses it.

## Owner check

On the NAS copy, on the iPhone from the icon:
1. «Открытые проблемы» → «📄 PDF: все показанные»: the cards with pictures. Count the seconds until they are all drawn.
2. Look through the pictures: is each point's room or place right?
3. Tap a picture → move the frame with one finger, pull a corner, zoom the drawing with two fingers → «Готово». The card shows the new piece, also after a restart.
4. «Как было» brings the automatic piece back.
5. ☰ → «Журнал событий»: send the line «Комнаты: … мс».

Wrong: a picture of another room, the page scrolls instead of the frame, or the app restarts while drawing.

## Not verified before the owner

The time and the memory of the rooms on the iPhone (§ 12).
