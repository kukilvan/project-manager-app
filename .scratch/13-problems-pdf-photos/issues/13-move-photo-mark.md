Status: accepted
Complexity: medium
Blocked by: 11

# 13. Moving a camera on the plan, with a magnifier

Hold a camera for a second and drag it; a magnifier above the finger shows the place. Idea 033.

## Spec sections

Idea `docs/ideas/033-photo-on-plan.md` (scenario 6, edge cases).

## What to do

1. `views/planview.js`: a hold of about 0.6 s without moving more than the tap's 6 px gives the finger to the screen (today `onGrab` takes it at once). Until then the finger moves the drawing as always; after it the drawing stands still. A second finger or a cancelled gesture puts the camera back.
2. The magnifier: a circle above the finger with the drawing, the marks and the camera at the exact place, about twice as large; at the upper edge it goes to the side. It is drawn from the picture the viewer already has, without a new render for every move.
3. Only cameras of free places move; one by a point stands where the point is, a hold on it does nothing.
4. The finger lifted: `place.pos` and `movedAt` of every photo of the place in one save. Dropped on a point it stays a place. The drawing's edge stops it.
5. A sign that it is held: the camera grows a little. No menu of the iPhone, no selection of text.
6. Guide, translations, header comments, `node tools/code-map.mjs`. Self-check, push to `main`.

If the magnifier turns out jerky on the iPhone, it may go; the moving stays (the owner agreed to both ways).

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1`: one finger, two fingers, a tap and the frame of «Какое место показать» work as before.

## Tests to add

The rules of the hold (time, distance, a second finger) as pure functions beside `gesture.js`; the position at the edge of the sheet; a move together with a photo added offline by another person.

## Owner check

On the NAS copy, on the iPhone from the icon:
1. Hold a camera for a second: it grows, the drawing stands still, a magnifier is above the finger.
2. Drag it to another place and lift the finger: it stays there; close and open the plan, it is still there.
3. Drag the drawing with a quick finger starting on a camera: the drawing moves, the camera does not.

Wrong: the camera moves while the drawing is being dragged, or it jumps after the finger is lifted.

## Not verified before the owner

How smooth the magnifier is on the iPhone.

Checked by the owner on the iPhone 2027-01-01, build `2027-01-01 17:20` (commit 6575719).
