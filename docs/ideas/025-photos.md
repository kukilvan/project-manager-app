# Idea 025: Photos of problems, with arrows, and one place to delete them

Status: planned — stage 13, taken in by its description
Added: 2026-12-24

## Why

A photo of a door that was not drilled says more than any description. Photos were put off until there was a concrete use; the PDF of problems (idea 024) is that use.

## Scenario

1. The owner marks a problem on a door: «⚠ Проблема» → «📷 Фото» → takes a picture.
2. On the picture they put an arrow, stretch it and turn it so that it shows the place and the direction.
3. The photo is seen in the card of the point and in the PDF next to the piece of the plan.
4. There is no signal on the site: the photo waits on the phone and goes out by itself later.
5. Once in a while the owner opens «Фото проекта», sees how much space they take, ticks the ones of solved problems and deletes them.

## Behaviour

- «📷 Фото» in the form of a problem and in its row in the point card; the phone offers the camera or the gallery; several photos per problem.
- A photo is made smaller on the phone (long side about 1,600 px, about 300–500 KB) and loses its hidden data (place, camera).
- **Arrows.** «➡️ Стрелка» puts a red arrow with a light edge in the middle. Dragging an end stretches and turns it, dragging the middle moves it. Several arrows, «Убрать стрелку». The photo itself stays untouched: arrows are kept apart and can be changed later; the PDF and the live page show them drawn in.
- A tap on a photo opens it on the full screen; from there «Поделиться», arrows, «Удалить».
- **«Фото проекта»** (on «Ещё»): every photo with its point, problem and date, the total size on top. Filters: «Проблема решена», «Старше месяца». Ticks, «Удалить выбранные (12, 5 МБ)» with a question.
- «Решено» does not delete photos.

## What changes in existing behaviour

Nothing is removed. «⬆ N» counts photos that wait for the network too.

## Data and external services

- Photos are files on the NAS, in PocketBase (ADR 0027). Members see them; nobody else, except through the live page when it is on (idea 026).
- A migration: a collection for files; the schema version goes up. First on a copy of the real data (`docs/workflow.md`).
- Every night the NAS puts a copy on Google Drive. Its service account cannot create files on the owner's Drive, it replaces the contents of a file the owner made once, as «Автокопия данных.zip»: a second such file, or parts by month. The spec counts sizes.
- The nightly PocketBase zips hold files too, 14 of them: the spec checks the space budget of the NAS document (R-DATA-1, 20 GB) and tells the NAS project.
- Why not straight to Drive: on the iPhone Google's permission lasts less than an hour, then the app has to leave for Google's page, so photos would not go out by themselves.
- Firebase and on-device copies have no place for files on their free plan: no photo buttons there.

## Edge cases

- The phone's storage is full, or the picture cannot be read: a plain message, the problem is saved without the photo.
- The app is closed while a photo is being sent: it continues at the next opening, no double.
- A photo deleted on one phone while another adds an arrow: it stays deleted.
- A point or a problem is deleted: its photos go to «Фото проекта» with the mark «точка удалена».
- Points merged into one: photos move with the problem marks.
- Many photos on a weak network: small pictures come first, the full one on a tap; seen photos stay on the phone, the oldest are dropped when they take too much.

## Out of scope

- Reading a MAC or a serial number from a photo (technically failed before).
- Video, sound, text on a photo.
- A second photo of the result at «Решено», before and after side by side (owner, 2026-12-24: not needed).

## Decisions

- Photos of problems, and one place to delete what is no longer needed — owner.
- An arrow that can be stretched and turned — owner.
- Files on the NAS, a nightly copy on Drive — owner, on the agent's advice.
- The original stays, arrows apart — agent: an arrow put wrong is corrected without a new photo.

## Owner check

On the iPhone, NAS copy: a photo with an arrow on a test problem, offline and then online; the same photo on the computer; the PDF with it; deleting it in «Фото проекта», the size on top goes down.

## Tests

- The queue of files: offline, a cut in the middle, closing the app, no doubles; against a real PocketBase.
- Access: a member sees the file, another signed-in person and a visitor do not.
- The arrow: its ends, turning, several arrows, drawn into the copy for the PDF.
- What «Фото проекта» offers to delete, the sizes.

## Open questions for the stage

- Photos of a point without a problem («как было»): the same code; proposed yes, the owner decides.
- How long a deleted photo can be brought back; proposed 30 days.
- A link to the photo in the management sheet: possible only through the live page.
