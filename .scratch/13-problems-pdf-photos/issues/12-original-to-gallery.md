Status: in review
Complexity: medium
Blocked by: 06

# 12. «💾 В галерею»: the original in full quality

A button under every photo saves the original into the phone's gallery in two taps. Idea 033.

## Spec sections

Idea `docs/ideas/033-photo-on-plan.md` («💾 В галерею», data, edge cases). Spec § 7.3, § 7.4, § 8.

## What to do

1. **First, before any code:** ask the owner to open a photo on the iPhone, press «Поделиться» and say whether the window has «Сохранить изображение». It uses the same `navigator.share({ files })`; WebKit's reports of 2021–2023 (bugs 231995, 245854, 255544) name versions of iOS where the line was missing or the promise never settled. No such line: stop, tell the owner the other way (hold the finger on the picture → save) and agree what to build.
2. `src/app/pb/files.js`: a new store in IndexedDB `pm-files` (its version goes up; the waiting photos must survive that) for the originals: 7 days and at most 500 MB, the oldest go first, never at the cost of a waiting photo. Its twin in `src/app/memfiles.js`. No room: the photo is kept without the original, quietly.
3. `src/app/photo.js`: the chosen file goes there untouched, under the photo's key. The same for photos of a problem, of a point and of a place. It is never sent: it holds the place and the camera data.
4. `views/photoview.js`: «💾 В галерею» in the lower row. The file is read beforehand, as for «Поделиться»: the window opens only right inside a tap. Do not wait for the promise of `share()`: the button must work again even when it never settles. The original without arrows.
5. No original here: the compressed picture, and a line above the buttons: «Оригинала на этом телефоне нет — сохранится сжатое фото». On a computer the button is not shown.
6. The lower rows must fit 375 px in the three languages.
7. Guide, translations, header comments, `node tools/code-map.mjs`. Self-check, push to `main`.

## As built (2027-01-01)

Step 1: the owner's iPhone offers «Сохранить изображение», and the window opens a second time.

Step 2 differs: the originals are a database of their own, `pm-originals`, not a new store in `pm-files`. A raised version of `pm-files` would shut an older build (after a rollback) out of the waiting photos.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- On the local PocketBase: photos that wait from the build before are still sent after the update of `pm-files`; no request carries an original.

## Tests to add

`files-queue.test.js`: the original kept, dropped after 7 days and over 500 MB, no room, a waiting photo untouched, the update of the database with waiting photos in it.

## Owner check

On the NAS copy, on the iPhone from the icon:
1. Take a photo on any point. Under it «💾 В галерею» → «Сохранить изображение».
2. Open «Фото»: the picture is there, sharp when enlarged; its size in «ⓘ» is several megabytes.
3. The same button once more, and on a photo with an arrow: it is saved without the arrow.

Wrong: no «Сохранить изображение» in the window, a blurred picture, or the button stops working after the first time.

## Not verified before the owner

The iPhone's window and the size of the picture its camera gives to the app (the event log writes it: «Фото: 4032×3024 …»).
