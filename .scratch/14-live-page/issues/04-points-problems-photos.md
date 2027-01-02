Status: in review
Complexity: complex
Blocked by: 03

# 04. The card of a point, «Проблемы», phones, photos and cameras

A manager taps a mark and reads what is done and what is wrong on a point, sees the photos, and calls who has to solve a problem.

## Spec sections

§ 6.3 (taps, cameras), § 6.4, § 6.5 «Проблемы», § 7.2 (photos), § 9 (problem solved, solver changed, phone that cannot be called, 60 photos, no drawings), § 11.2 (the age). ADR 0034, ADR 0026. Mockup `mockups/live-page.html`.

## What to do

1. A tap on a mark opens the card of the point; several points on a mark — first «Точки на этой отметке».
2. The card (§ 6.4): type, rack, floor, status, the open problems in red boxes with «Решает», the age and «📞» (`tel:` from `phoneOf` only), «Работы: сделано {} из {}», «Фото точки», «Места на плане нет»; empty parts left out; new data under an open card, «Этой точки больше нет».
3. The tab «Проблемы N» (§ 6.5): a row per open problem of a point, newest first; a tap goes to the place with the card. A project without drawings opens on it.
4. Cameras at points and places on the sheets (`photoplaces.js`, `markdraw.js`); a tap opens their photos.
5. Small pictures and the full screen: left and right, two fingers zoom (`photozoom.js`), red arrows (`arrowdraw.js`), point, problem, day; no author, no saving button; «Полное фото — только с интернетом», «Фото ещё не пришло».
6. Loading (§ 7.2): after the sheets all small photos, then the full photos of open problems from the newest up to 40 MB; none with «save data» on; two requests at a time; «Скачано: 5 из 14 фото».
7. Documents: guide; ADR 0026 and 0034 as far as built. Header comments, `node tools/code-map.mjs`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- At 375 and 420 px, three languages, on the local PocketBase: every kind of solver, a phone that cannot be called, a point without a place, a photo on a place, a card open while the problem is solved in the app.
- A project name, a description and a person's name with HTML in them are shown letter by letter.
- A walk over the network log: no request outside the page's own address; no field of § 2.1 "Never in it" in the extract.

## Tests to add

`tests/live-page.test.js`: the order of the photos and the limit of 40 MB, «save data», what a card shows of a point (pure part in `src/live/`).

## Owner check

On the iPhone, the icon of the page:
1. Tap a red mark: the card shows the problem, who solves it and since when; «📞» calls.
2. «Проблемы»: the same number as «Открытые проблемы» in the app; a tap shows the place.
3. Tap a camera on the plan: the photos with red arrows, zoom, swipe.
4. «✓ Всё скачано», aeroplane mode: the card and the photos still open.
5. In the app solve one problem; within 10 minutes it is gone from the page.

Wrong: a name or a number that should not be seen (a MAC, a length, a note), a phone without «📞» that can be called in the app.

## Done differently

- A photo somebody is looking at is asked for at once, beside the loading, so the card does not wait for the drawings. A full photo that is not of an open problem is not kept: the last six stay in memory while the page is open.
- A photo that has not come from its phone does not stand in the way of «✓ Всё скачано»: everything the server has is there. It is asked for again after every answer of the server, without a line.
- Full photos over 40 MB: when a newer problem brings a photo, the oldest ones are erased. Without room on the phone no full photos are loaded at all.
- «Проблемы» sorts by the day of Israel (the extract has no time), then by label.
- The point whose card is open has the blue frame on the plan. A tap does not move the drawing; coming from «Проблемы» does.
- The script of the page: 72 KB (limit of the test now 85,000 bytes).

## Not verified before the owner

The real call from the iPhone, the memory with many full photos.
