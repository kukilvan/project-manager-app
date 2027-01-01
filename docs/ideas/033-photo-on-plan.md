# Idea 033: Photos on any place of the plan, in the gallery and in the PDF of the drawings

Status: done — tickets 13.11–13.14, checked by the owner 2027-01-01; sliced into `.scratch/13-problems-pdf-photos/issues/11-photo-on-plan.md`, `12-original-to-gallery.md`, `13-move-photo-mark.md`, `14-photos-in-drawing-pdf.md`
Added: 2026-12-27

## Why

A photo can be added only to a point or to a problem. The owner wants to photograph any place of the building and to see on the plan where the photo was taken. Some photos are also needed in the phone's own gallery in full quality. Management should see the photos on the drawings they already get.

## Scenario

1. «План» → the small button «📷» under the drawing. The screen scrolls to the drawing, a strip says «Нажмите место на плане».
2. A tap on a free place → the iPhone's menu (gallery, camera, file) → a photo → «Использовать фото». The photo opens on the full screen, as today. On the plan a small camera stays at that place.
3. A tap on a point instead: the photo becomes an ordinary photo of the point («Фото точки»), and a small camera stands by the point.
4. Later: a tap on the camera opens its photos; «📷 Ещё фото» adds one more, «Удалить» deletes.
5. A photo that is worth keeping: «💾 В галерею» under it, then «Сохранить изображение» in the iPhone's window.
6. The camera stands a little off: hold it for a second, drag it, a magnifier above the finger shows the place.
7. A manager opens the drawing from the management folder, taps a camera and lands on the page with the photo in the same PDF; a link there leads back to the plan.

## Behaviour

- **The button** stands between «⚙️ Инструменты» and «☁️ PDF и Диск», without a caption (`aria-label` «Фото на плане»). A second tap switches the mode off. After one photo the plan is back in its usual mode.
- **A tap in this mode:** a camera already there — the photo is added to it; a point (also a pale one) — a point photo, several points on one mark are asked about first, as today; anything else — a new place. The menu given up: nothing stays on the plan.
- **The mark:** a small camera, easy to find among the marks of the points and quieter than they are. By a point it is smaller still and stands at its side; when the whole sheet is shown the cameras of points are left out where they would cover their neighbours.
- **A camera by a point** stands for every photo of the point: its own and those of its open problems, also those taken before this idea. A tap on the camera opens the photos, a tap on the point its card, as today.
- **«⚙️ Инструменты»** gets «📷 Значки фото: скрыть / показать»; remembered on the phone, shown by default.
- **The full screen** of a photo of a place is titled «Место на плане» and has «📷 Ещё фото». The last photo deleted — the camera leaves the plan; the photo returned from «Фото проекта» — the camera is back.
- **«💾 В галерею»** stands on the full screen of every photo, of points and problems too. It gives the original in full quality, without arrows. The app and the server keep the compressed picture, as today. The original stays 7 days, only on the phone that added the photo; afterwards, and on other phones, the button gives the compressed picture and a line says so.
- **PDF of the drawings:** the photos of this drawing's free places, points and open problems, arrows drawn in, on pages at the end of the file; a camera on the plan leads to its photos, the page leads back. Under a photo, in Hebrew: the point's name or «מקום בתוכנית», the problem's name if it is one, the date.
  - The management copies: one box «Фото на чертежах» in «Для руководства», off at first. New photos come at night or by «🔄 Обновить всё сейчас».
  - The owner's own «PDF с номерами»: always. Photos that are not on this phone and cannot be loaded are left out, and a message says how many.

## What changes in existing behaviour

- Point photos were for the app only; with the box on, whoever has the link of the management folder sees them.
- A management drawing: a tap on a point still opens its row in the sheet (idea 010), only the camera opens photos.
- The night job reads `photos` for the drawings too, not only for the problem list.
- «Фото проекта» shows photos without a point; they must not count as «Точка удалена».

## Data and external services

- The record `photos` gets an optional `place`: an id shared by the photos of one camera, the position on the drawing in the shape of `point.pos`, the time of the last move. `pointId` and `markId` are empty then. No migration: project records are general JSON (ADR 0020).
- Originals: IndexedDB `pm-originals`, a database of its own (ticket 13.12), 7 days and at most 500 MB, the oldest go first. They are never sent anywhere: they hold the place and the camera data that the compressed picture drops.
- The PDF: photos about 1,000 px, 100–150 KB each, so 150 photos add 15–20 MB. The owner has about 14 GB free on Drive (2026-12-27). Drive keeps earlier versions of a replaced file for some time, and they take space: ticket 14 checks how much.
- The photos themselves reach Drive with the monthly archives of ticket 13.9, those of places too.

## Edge cases

- No network: as every photo today, it waits and goes out by itself; the camera is on the plan at once.
- A new version of the drawing: the cameras move with the points. A place that falls outside the new sheet stays in «Фото проекта».
- The drawing is removed from the project: its photos stay in «Фото проекта», with the drawing's name.
- One person moves a camera while another adds a photo to it offline: one camera at the place of the last move, with all photos.
- A place next to a point: the point wins, as with a tap today; the full screen names it, so a mistake is seen at once.
- The original is too large for the free space of the phone: the photo is kept without it.
- A photo on the server is missing at night: the PDF is made without it, the log says so.
- The Firebase and on-device copies: no camera, no button (no file store, ADR 0027).

## Out of scope

- Saving into the gallery by itself: Apple does not let a web app do it, a person confirms each time.
- Text on the plan or under a photo (notes on the plan were declined on 2026-12-24).
- Photos of solved problems in the PDF.
- Hiding one photo from management: one box for all.
- The live page (stage 14): its description decides whether it shows these photos.

## Decisions

- The phone's menu instead of the camera at once — owner.
- A button at the bottom of the photo instead of a question after each one or a collected list — owner: not every photo is needed in the gallery.
- Cameras by points too; a switch for all of them in «⚙️ Инструменты» — owner.
- Photos of places, points and open problems in the PDF; one box for management; the owner's own «PDF с номерами» too — owner.
- The photos inside the PDF, not files on Drive with links — owner, confirmed by the agent: the night job cannot make new files on the owner's Drive (ADR 0032).
- Only the drawing's own photos in its PDF, not all of the project — agent: smaller files.
- The mode ends after one photo — agent: a tap on the plan opens cards again without one more step.
- Moving with a magnifier is in — agent: the viewer can already give a finger to a screen (`onGrab`).
- After ticket 13.9 — owner: until then a restore from the export loses photos (KI-43).

## Owner check

In the four tickets.

## Tests

In the four tickets.

## Open questions for the stage

- Whether links inside a PDF work in Google Drive's own viewer: the first step of ticket 14.
- Whether the iPhone's share window offers «Сохранить изображение» from the app's icon: the first step of ticket 12.
