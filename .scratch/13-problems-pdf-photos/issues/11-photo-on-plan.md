Status: in review
Complexity: complex
Blocked by: 06, 08

# 11. A photo on any place of the plan

A small «📷» under the drawing, a tap on the plan, a photo; a camera stays there. Added to the stage by idea 033, done after ticket 09.

## Spec sections

Idea `docs/ideas/033-photo-on-plan.md` (all but the gallery, the moving and the PDF). Spec § 7.1, § 7.3, § 8, § 9. ADR 0030.

## What to do

1. **The record.** `photos` gets an optional `place: { id, pos, movedAt }` with `pointId` and `markId` null; `pos` in the shape of `point.pos` (`page, x, y, pw, ph, sheet`). Photos of one camera share `place.id`; the camera stands at the `pos` with the latest `movedAt`. Rules in a pure module of `src/domain/`: the places of a drawing, the photos of a place, the photos a camera by a point stands for (its own and of open problems), what a tap hits.
2. **Everything that expects a point** in a photo: `context.js` (photos without a point are dropped today), `photolist.js` (a place is not «Точка удалена»; the row says «Место на плане» and the drawing's title), `views/photos.js`, `photoview.js` (the title), `history.js`, `historysearch.js`, `deletedlist.js`, `merge.js`, `photocleanup.js`, and the night's archives of ticket 09.
3. **The plan** (`views/planmodal.js`, `plandraw.js`): the button between «⚙️ Инструменты» and «☁️ PDF и Диск», drawn only with a file store; it is a tool like the others (`toggleTool`), scrolls to the drawing and shows the strip «Нажмите место на плане». `pickPhotos()` must be called right inside the tap: no `await`, no `snap` before it, also after `chooseOnMark`.
4. A tap: a camera → its place; a point, pale ones too → `{ pointId }`; else a new place. Nothing is written until the pictures are made; the mode ends after one choice.
5. The cameras: drawn over the points, smaller and at the side by a point. Compare two or three looks on `?mem=1&memPlan=1` in light and dark, at the whole sheet and zoomed in; the colour must not be one of the plan's (`PLAN_LEGEND`, the filters, the focus). Outside the photo mode a tap on a camera opens its photos, a tap on the point its card.
6. The full screen: «📷 Ещё фото» for a place (and for a point, when opened from its camera).
7. «⚙️ Инструменты»: «📷 Значки фото: скрыть / показать», remembered per device.
8. `planversion.js`: places move with the points; one that falls off the new sheet gets no camera.
9. Guide, translations, header comments, `CONTEXT.md` (**Place photo** loses «planned»), `PROJECT_CONTEXT.md` (the new `localStorage` key), `node tools/code-map.mjs`. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 375 and 420 px: a photo on a free place, on a point, on a mark with several points, on an existing camera; the menu given up leaves nothing.
- On the local PocketBase, two people: the camera of one is seen by the other; added with the server down it goes out once.
- No button on the Firebase and on-device copies.

## Tests to add

A new test file for the rules of step 1: places of a drawing, two positions of one place, the last photo deleted and returned, what a tap hits. `photolist`: a place is not «Точка удалена». `sheetfit.test.js`: a place moves, one falls off the sheet. The merge and the clean-up leave photos of places alone.

## Owner check

On the NAS copy, on the iPhone from the icon:
1. «План» → «📷» under the drawing → tap a free place → «Снять фото» → «Использовать фото»: the photo opens; close it, a small camera is on the plan.
2. Tap the camera: the photo; «📷 Ещё фото», add one more. Two photos behind one camera.
3. «📷» → tap a point → take a photo: it is in the point's card under «Фото точки», a small camera is by the point.
4. «📷» → tap a place → close the menu without a photo: nothing stays.
5. Delete both photos of the first camera: it leaves the plan.
6. «⚙️ Инструменты» → «Значки фото»: they hide and come back.

Wrong: the menu does not open after the tap, or the photo lands on the wrong point.

## Not verified before the owner

The iPhone's menu opening from a tap on the drawing; how well the camera is seen on the real drawing.
