Status: in review
Complexity: complex
Blocked by: —

# 01. The drawing: two fingers, no zoom buttons on the plan and in «Протяжки»

Two fingers up and down scroll the page, apart and together zoom the drawing. «＋», «－» and «⤢ Весь лист» leave the plan and «Протяжки», so the drawing gets their room.

## Spec sections

§ 1 (all), § 8 (the rows on nothing to scroll and on a finger outside the drawing), § 10 (`gesture.test.js`). § 9: the gesture has not been tried on a real iPhone, so this ticket begins with it.

## What to do

1. New `src/domain/gesture.js` (pure): `twoFingerMode(start, now)` by the table of § 1.1 and the glide of § 1.2 (speed of the last 100 ms, time constant 325 ms, stop below 0.02 px/ms). Thresholds, glide and speed are constants at the top.
2. `createViewer` in `src/app/views/planview.js` (§ 1.1–1.3): the mode is decided once and held until every finger is lifted, the start values taken anew at the decision, a third finger ignored, a second finger during «▭ Рамкой» drops the unfinished frame, `pointercancel` ends without a tap, only fingers that came down on the drawing count.
3. `scroll` moves the nearest scrollable ancestor (in the app `.sheet-body`); a finger on the drawing, the wheel or the end of the page stops the glide; no bounce, the page behind the window stays.
4. Remove «＋», «－», «⤢ Весь лист» from the plan (`planmodal.js`) and from both steps of «Протяжки» (`selectScreen`, `measureScreen` in `pullview.js`). `zoomBtns()` stays for `planpick.js`, `planassign.js`, `planversion.js`.
5. Guide: the line about «⤢ Весь лист» and any line about these buttons; say what two fingers do. Tour steps that point at a removed button. Translations (rule 12), header comments, `node tools/code-map.mjs`.
6. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 420 px, with two simulated pointers: up and down scrolls the window, apart zooms, sideways moves the drawing; a tap, a one-finger drag and «▭ Рамкой» work as before; the mouse drag and the wheel on a computer are unchanged.
- The plan and both steps of «Протяжки» have no zoom buttons; the windows for parsing, assigning and a new version still have them.

## Tests to add

`tests/gesture.test.js`: each line of § 1.1, both sides of every threshold, the mode kept with one finger left, the glide and its stop.

## Owner check

On the iPhone, in «Проекты дом», the plan of a drawing:
1. One finger moves the drawing, as before. A tap on a point opens its card.
2. Two fingers apart and together zoom the drawing.
3. Two fingers up and down scroll the page; after a quick move it glides on.
4. Answer four questions: does scrolling ever zoom; does zooming ever scroll; is the glide right; do the ends of the page feel right.

Changed numbers from these answers belong to this ticket.
