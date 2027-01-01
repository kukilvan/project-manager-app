Status: in review
Complexity: complex
Blocked by: 09, 11

# 14. Photos in the PDF of the drawings

Cameras on the management drawings and on the owner's «PDF с номерами»; a tap opens the photo on a page of the same file. Idea 033, ADR 0032.

## Spec sections

Idea `docs/ideas/033-photo-on-plan.md` («PDF of the drawings»). Spec § 4.2 and § 6 (the photos of the problem list, the night). ADR 0032, ADR 0024 (row links).

## What to do

1. **First:** a sample PDF with a camera, a photo page and links there and back, tried by the owner in Google Drive on the computer and on the iPhone. If Drive's viewer does not follow links inside a file, say so and agree: a downloaded file, or the number of the page beside the camera.
2. **Drive's old versions:** read in the current documentation how long the versions of a replaced file are kept and whether they take the owner's space; count it for a drawing of 20 MB replaced every night. Too much: delete the old versions, or refresh photos less often.
3. The input, pure, one for the app and the night: the photos of a drawing — places, points, open problems — grouped by camera; a picture of several points once, with all their names. Solved problems are left out.
4. `src/tohnit/numbered.js`: the cameras (drawn into the page with `flat`, as annotations otherwise), on a layer «Фото»; the photo pages after the legend; links there and back. On a management drawing the camera must not lie under the row link of its point. Hebrew captions through `hebrew.js`: the point or «מקום בתוכנית», the problem's Hebrew name, the date. A line in the legend, in both languages.
5. Pictures by `photoJpeg` (arrows drawn in), about 1,000 px, smaller when there are many (`photoSide`).
6. The fingerprint (`numberedHash`) covers photos, arrows and places, and stays as it is for a drawing without photos, so nothing is rebuilt for no reason.
7. «Для руководства»: the box «Фото на чертежах», off at first, with the line «Фото увидит каждый, у кого есть ссылка на папку.»; `project.managers.photos`. The owner's own file always has photos.
8. The app: «📄 PDF с номерами», «☁️ На Диск» and «🔄 Обновить всё сейчас» load the photos first («Загружаю фото: N из M…», as the preview of the problem list does), and say how many are missing.
9. The night (`updateProjectNumbered`, `runTables`): `photos` are read where there is a file store and a drawing needs them, a new photo counts as a change; one photo at a time in memory; a missing one is a line in the log, not an error. The app and the night must give one fingerprint.
10. `docs/nas-requirements.md` if the memory or the time of the night grows; `docs/coding-standards.md` is unchanged. Guide, translations, header comments, `CONTEXT.md` (**Management drawing** in **Management folder**), ADR 0032 without «planned», `node tools/code-map.mjs`. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- A drawing without photos gives the same file and fingerprint as before.
- 150 photos on one drawing: the size and the memory are measured in Node and written into the ticket.
- On the local PocketBase with Drive stubbed, the night and the app make the same file.

## Tests to add

The numbered PDF read back: every camera leads to its photos and back, a point with a row link and a camera, a place, a shared photo once, a solved problem left out, the box off, a missing picture. The fingerprint: a new photo, an arrow, a moved place, no photos. The night: a new photo alone rebuilds the drawing and not the sheets.

## Owner check

On the NAS copy:
1. «Для руководства» → tick «Фото на чертежах» → «🔄 Обновить всё сейчас».
2. On the computer, open a drawing of the folder: a camera where the photos are; a click opens the photo, the link there leads back. A click on a point still opens its row in the table.
3. «План» → «☁️ PDF и Диск» → «PDF с номерами»: the same cameras in your own file.
4. The next morning: a photo added in the evening is in the drawing of the folder.

Wrong: a click on a camera opens the table, a photo of a solved problem, or the file no longer opens on the phone.

## Not verified before the owner

Google Drive's viewer, the first real night, the time of the file on the iPhone.

## Done (2027-01-01)

- **The sample in Google Drive** (`mockups/photos-in-drawing-sample.pdf`, made by `make-photos-sample.mjs`): links inside the file work on the owner's computer and iPhone when they are GoTo actions, which MuPDF's `createLink` writes; a plain destination did nothing on the computer. No page numbers beside the cameras are needed.
- **Old versions on Drive:** kept 30 days or up to 100 versions; only the current one and those marked «Keep forever» take the owner's space (Drive API, «Manage file revisions», `quotaBytesUsed`). Nothing to delete, the photos are refreshed every night.
- **Measured** in Node on the test drawing, grainy pictures made for it: 150 photos at 700 px (82 KB each) — 12.2 MB, 185 MB of memory for the whole process (61 MB before); 40 photos at 1,000 px (156 KB each) — 6.3 MB, 151 MB. No change in `docs/nas-requirements.md`: the agent peaked at 501 MiB of 1 GiB.
- **The same file:** on the local PocketBase with Drive stubbed the night found both files of the app «без изменений»; a photo added afterwards made both anew.
- **Differs from the plan:** the cameras are drawn into the page in the owner's own file too (as an annotation one would swallow the click of its link), and the white patches with them when there are photos. A page per photo, 420 pt wide, its height follows the photo.
- **Missing photos:** a file made without some has another fingerprint and keeps their number (`numberedLost`, `managers.drawings[id].lost`): the night looks for them again and makes the file anew only when one has come.
- **Drive upload of the night:** above 5 MB the resumable upload, as Google asks (`scripts/google-api.mjs`).
