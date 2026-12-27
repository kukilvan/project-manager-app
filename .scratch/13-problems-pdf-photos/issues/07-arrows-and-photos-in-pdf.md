Status: in review
Complexity: complex
Blocked by: 04, 05, 06

# 07. Arrows, «Поделиться», photos in the list and in the PDF

A red arrow is put on a photo, stretched and turned; the photo with its arrows can be shared; the list of problems shows photos, and the PDF, also the one in the folder, prints them.

## Spec sections

§ 0 (D16), § 2 (the small photo, the filter «Фото»), § 4.2 (photos in a card, their size), § 6 (photos in the fingerprint), § 8 (arrows, «Поделиться»), § 11 (many photos, one refused or waiting, a deleted photo with a new arrow), § 13.

## What to do

1. New `src/domain/arrows.js` (pure): the rules and the drawing points, one for the screen, the shared photo and the PDF.
2. The full screen: «➡️ Стрелка», choosing, stretching, turning, moving, «Убрать стрелку»; saved when the finger is lifted.
3. «Поделиться»: the photo with the arrows drawn in, through `shareFile`.
4. «Открытые проблемы»: the small photo with the number of photos in a row; «Фото» («С фото», «Без фото») in the funnel on the owner's copy.
5. The PDF: all photos of a card's problems under the picture, two in a row, with the numbers of their points; 1,000 px, over 40 photos 700 px; a card past the page goes on with «המשך». The preview waits for full pictures that are not on the phone yet and says so.
6. The folder and the night job: photos and arrows in the file and in its fingerprint; the job reads the files as the `jobs` superuser (`scripts/pb-source.mjs`) — how a protected file is fetched is tried on the local PocketBase first. The text under the box «Список проблем (PDF)» gets «и фото» (§ 6; left out in ticket 05, there were no photos yet).
7. Guide, translations, header comments, `node tools/code-map.mjs`. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` and on the local PocketBase at 375 and 420 px: the arrows of `mockups/photos.html`; a PDF with one, two and seven photos on a problem, looked at page by page.
- The night job's code makes a file with photos from a local PocketBase.

## Tests to add

New `tests/arrows.test.js`: ends, turning, the edge, the least length, the drawing points. `problempdf.test.js`: one, two and seven photos, a card that continues, a photo still waiting. `problemlist.test.js`: the filter «Фото». The tables tests: a new arrow makes the file anew.

## Owner check

On the NAS copy, on the iPhone from the icon:
1. Open a photo → «➡️ Стрелка»: pull its end to the place, turn it; close and open again: it stayed.
2. «Поделиться» → send to yourself: the arrow is on the picture.
3. «Открытые проблемы»: the small picture in the row; «▽» → «Фото» → «С фото».
4. «📄 PDF» → «➡️ Отправить»: in the file the photos with arrows stand under the piece of the plan, with the numbers of their points.

Wrong: the screen moves instead of the arrow, a photo without its arrow, or a photo of another point in a card.
