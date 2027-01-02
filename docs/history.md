# History

Dated details of every accepted step, newest first. Read only when a session needs a past detail.

## 2027-01-02 — «Тикет 14.6» accepted

- The live page without a network to the end, commit `317a44e`, build 2027-01-02 17:46, checked by the owner on the NAS copy. New: `src/live/others.js` (several kept links, the dead ones erased, 60 days), `hint.js` (the home screen, Safari or Chrome); «no room on the phone» in `loading.js`. ADR 0026 accepted without «planned».
- The walk of spec 14 § 9 on the local PocketBase: its rows are in the message of commit `317a44e`; what differs from the spec is in the ticket, "Done differently".
- The first deploy run stood still in the tests and passed when run again (KI-47).
- The photo copy of ticket 13.9 was not checked: no folder of 2027-01-03 yet.

## 2027-01-02 — «Тикет 14.5» accepted

- The search of points and the legend as a filter on the live page, commits `e97e712` and `794e9ad`, build 2027-01-02 16:39, checked by the owner on the iPhone. New: `src/live/find.js` (pure: the rule of `pointsearch.js` over the extract), `searchbox.js`; the filter and the way to a found point in `plan.js`.
- At the check the owner asked for a line that says the legend can be tapped: it was not seen by itself. Added under the legend.
- What differs from the spec is in the ticket, "Done differently".
- `pointsearch.js` brought the starter lists of `seed.js` into the script of the page (83 KB of 85); two `/* @__PURE__ */` marks took them out (76 KB).
- Two server tests failed once each in two full runs on the PC and passed in the next ones (KI-17).
- The photo copy of ticket 13.9 was not checked: no folder of 2027-01-03 yet.

## 2027-01-02 — «Тикет 14.4» accepted

- The card of a point, «Проблемы», phones, photos and cameras on the live page, commit `7872baf`, build 2027-01-02 13:40, checked by the owner on the iPhone. New: `src/live/points.js` (pure: the card, the rows, the order of the photos), `card.js`, `problems.js`, `photos.js`; taps, cameras and the way to a point in `plan.js`; the photos in `loading.js`. ADR 0034 built.
- What differs from the spec is in the ticket, "Done differently".
- On the local PocketBase with a made-up project: every kind of solver, a phone that cannot be called, a point without a place, names with HTML shown letter by letter, a problem solved and a point deleted under an open card, no network; all requests to the page's own address, nothing private in the extract.
- On a copy of the real data: 725 points, 33 problems, a move of the drawing drawn in about 1.5 ms on the PC.
- Not measured: the memory of an iPhone with many full photos. The photo copy of ticket 13.9 was not checked: no folder of 2027-01-03 yet.

## 2027-01-02 — «Тикет 14.3» accepted

- The drawings on the live page, commit `beed5ba`, build 2027-01-02 12:01, checked by the owner on the iPhone. New: `src/tohnit/livepack.js` (the pack), `src/live/pack.js`, `plan.js`, `loading.js`, `src/app/views/markdraw.js`; the job `live` makes, retries and erases packs (`scripts/live-job.mjs`, three methods in `pb-source.mjs`); `tools/live-dev.mjs --drawings`. ADR 0035 built.
- What differs from the spec is in the ticket, "Done differently".
- On a copy of the real data: packs of 3.0 and 3.9 MB, the whole job 25 s and 275 MB on the PC; the marks on their places on both drawings.
- The app's plan was compared with the one before call by call (`drawPoints` on the test drawing, four zooms, icons and door letters): the same.
- Found in the self-check: without a network the marks were shown but not the kept drawing, because the loader began only after an answer of the server; MuPDF opens an HTML page given to it as a PDF, so the pack checks for a real one.
- Not measured: the time and memory of the job on the NAS. The photo copy of ticket 13.9 was not checked: no folder of 2027-01-03 yet.

## 2027-01-02 — «Тикет 14.2» accepted

- The live page opens by its link, commits `5d1c3be` and `8c7a373`, build 2027-01-02 11:26, checked by the owner on the iPhone. New: `src/live/` (the page, its store `keep.js`, the link `session.js`, the service worker `sw.js`, `texts.js`), `vite.live.config.js`, the card `src/app/views/livecard.js` with `src/app/pb/livelink.js` and `src/domain/livecard.js`, `shareLink` in `src/app/share.js`, a guide section, § 3.15 of `ВОССТАНОВЛЕНИЕ.md`. NAS check A16 also looks at `/live/`.
- Proved on the owner's iPhone: an icon on the home screen without a web manifest keeps the address with the key after «#».
- Found by the owner: «🔗 Открыть» on the iPhone opens the page in the window of the app, with no way back. The page opened this way now has «←»; the manager's link and the icon do not.
- What differs from the spec is in the ticket, "Done differently".
- `docs/nas-requirements.md` was 130 bytes over its budget only on Windows, where line ends count twice; two sentences were shortened.
- The photo copy of ticket 13.9 was not checked: no folder of 2027-01-03 yet.

## 2027-01-02 — «Тикет 14.1» accepted

- The server side of the live page, commit `d5f01ed`, build 2027-01-02 07:35, checked by the owner on the NAS copy. New: `src/domain/liveextract.js`, `scripts/live-job.mjs`, `pb/pb_hooks/pm/live.js`, migration `1764000004_pm_schema_7.js`, `tools/live-dev.mjs`, NAS check A16, coding standard 19. Rollback branch `rollback-2027-01-02`.
- What differs from the spec is in the ticket, "Done differently": `cabinetSettings` is read, a new link sets `opened` to 0, the methods of `live_files` come with 14.3.
- On a copy of the real data (backup of 2027-01-02): every collection the same before and after the migration; 725 points, 33 problems, 85 ready, as on «Проект»; 199 KB, 24 KB packed; the job 0.5 s for both projects.
- `isText` and the rule of a point's own tag (`needsTag`) moved from `plandraw.js` to `src/domain/plan.js`, `managerName` from `managersfolder.js` to `src/domain/managers.js`; the app looks the same.
- The owner was told about the backup only after the push, not before it, as the ticket asked; the NAS had its own copy (`before-update`).
- The NAS project answered the same day (`.scratch/14-live-page/nas-report-11.md`): the job is in the schedule, A16 passes through Cloudflare, no key in its logs. Its finding about `state.json` is KI-46. The first archives of photos went to the Drive in the night of 2027-01-02: 8 and 6 photos, 25 s in all.
- The first night with photos in the drawings (13.14), 2027-01-02, was clean: «PDF с номерами» and the management copy of the changed drawing made anew at 00:00 UTC, no error.

## 2027-01-02 — «Тикеты 14» accepted

- Six tickets in `.scratch/14-live-page/issues/`, the split of spec § 15: the server side, the card and the page, the drawings, points with problems and photos, the search and the legend, without a network. The owner took them without remarks.
- Settled in the tickets beyond the spec: ticket 02 writes all page texts at once and `scripts/i18n-extract.mjs` skips `src/live/`; only built tabs are shown until 03 and 04; check A16 gets its API part in 01 and the `/live/` part in 02; the list of several kept links is in 06.
- The photo copy of ticket 13.9 was not checked: no folder of 2027-01-03 yet.

## 2027-01-02 — «Спека 14» accepted

- `.scratch/14-live-page/spec.md`, ADR 0035 (drawings as ready pictures) and 0036 (the link on the server only), the trial code without data in `trial/`. The owner took it without remarks.
- Decided by the agent and told to the owner: the job runner makes the extract every 5 minutes; works with `planColour: false` are not on the page; an archived project goes on, a deleted one answers as a dead link; the owner's own «🔗 Открыть» is not counted; full photos only of open problems, up to 40 MB.
- Measured on the owner's two drawings: packs of 2.9 and 3.8 MB (1, 2 and 4 pixels per point) made in 6 and 18 s on the PC with at most 218 MB of memory, against 8.0 MB for the PDFs with the reader. The extract of 725 points: 118 KB, 21 KB packed, 31 ms.
- Tried on a real PocketBase 0.42.3: the public routes, the change of the key at the same moment as the job writes, a deleted project, the key absent from the log.
- Found in the code: Workbox of the app would delete the offline cache of a page under `/live/` at every update, so the page gets a service worker of its own; an `ETag` may be rewritten by Cloudflare, so the fingerprint goes in our own headers.
- Not known yet: whether an icon on the iPhone keeps the part of the address after «#» (ticket 02), the speed of the job on the NAS.

## 2027-01-02 — «Описание 14» accepted

- `.scratch/14-live-page/description.md` with two mockups (`mockups/live-page.html`, `live-card.html`), idea 026 taken in, ADR 0034.
- The owner, asked with the mockup at hand: the phone of who solves an open problem is shown (the agent proposed name and role only), all photos always, without a box; one link per project; no wishes. The rest as proposed: three tabs, the search, the legend as a filter, the drawings ticked for the management folder, the time of the last opening without names.
- Counted on the backup of 2027-01-02, outside the repo: an extract of 725 points is 164 KB, 19 KB packed; the weight is in the drawings (1.1 and 3.6 MB) and the PDF reader (3.6 MB packed).
- Seen in the same backup: the first night with photos in the drawings (ticket 13.14) made «PDF с номерами» and the management copy of one drawing anew without an error.

## 2027-01-01 — «Ревью 13» accepted, stage 13 closed

- All 19 tickets against the spec and the coding standards; `.scratch/13-problems-pdf-photos/review.md`. Two findings, both fixed in the session, no fix round. Tests 1181.
- F1: `withPresentChoices` (`src/domain/managers.js`) keeps the boxes and the names of the drawings a person changed while «🔄 Обновить всё сейчас» was working. F2: a point merge moves deleted photos too, so one returned later is on the kept point (`src/app/views/pointmerge.js`).
- Seen in `polevoy-backups` (`2027-01-01_0130`): the night made the problem list of the folder without an error in a project with 8 photos. Not seen yet: the first night with photos in the drawings and with the archives on Drive, 2027-01-02.
- The browser pane was hidden during the walk, so the app was driven in a headless Chrome over its debugging port, without an installed package.

## 2027-01-01 — Ticket 13.14: photos in the PDF of the drawings

- Checked by the owner on the NAS copy and in Google Drive, build `2027-01-01 18:22` (commit 28d0e8c). Idea 033 done, ADR 0032 built; the last ticket of stage 13. The first night with photos in the drawings was not seen yet.
- Before the code a sample PDF in Google Drive: links inside the file work on the computer and the iPhone as GoTo actions (what MuPDF's `createLink` writes), a plain destination not on the computer. Old versions of a replaced file do not take space on Drive.
- `src/domain/drawingphotos.js` gives the cameras, the pictures and the fingerprint to the app and the night alike, `src/tohnit/photopages.js` draws the cameras (layer «Фото») and a page per photo after the legend. A drawing without photos gives the same bytes and fingerprint as before.
- The owner's own file always has photos, the management copies with the box «Фото на чертежах», off at first. The cameras are drawn into the page in both: an annotation would swallow the click.
- The night: a new photo alone makes the drawings anew and not the sheets; a file made without some photos (`numberedLost`, `managers.drawings[id].lost`) is looked at again every night. Files over 5 MB go to Drive as a resumable upload.
- 150 photos: 12.2 MB, 185 MB of memory in Node on made-up pictures.

## 2027-01-01 — Ticket 13.13: a camera moved by a held finger

- Checked by the owner on the iPhone, build `2027-01-01 17:20` (commit 6575719). The last part of idea 033 on the plan itself; the PDF of the drawings is ticket 13.14.
- A finger still for 0.6 s (the tap's 6 px) takes the camera of a free place: `createHold`, `keepOnSheet`, `lensSpot` in `src/domain/gesture.js`, the option `onHold` of `views/planview.js` (`onGrab` of «Какое место показать» is as before). A camera by a point does not move.
- While it is held the scene is drawn once and only copied: the screen's size and twice as large for the magnifier, capped by the canvas memory of an iPad.
- `placeMove` (`src/domain/photoplaces.js`) writes `pos` and `movedAt` to every photo of the place, deleted ones too, in one save; `movedAt` is never earlier than one already known.

## 2027-01-01 — Ticket 13.12: «💾 В галерею», the original of a photo

- Checked by the owner on the iPhone, build 2027-01-01 16:59 (commit 837305a). Before the code the owner's iPhone offered «Сохранить изображение» from the share window, and it opened a second time.
- The chosen file is kept untouched on the phone that added the photo (7 days, 500 MB, never sent); without it the button gives the compressed picture and a line says so (`src/app/pb/files.js`, `oldOriginals` in `src/domain/filestore.js`, `views/photoview.js`; not on a computer).
- Differs from the ticket: a database of its own, `pm-originals`, instead of a new store in `pm-files` — a raised version would shut an older build (after a rollback) out of the waiting photos.
- The lower buttons of a photo stand in two rows on a phone: four do not fit 375 px.

## 2027-01-01 — Ticket 13.11: a photo on any place of the plan

- Checked by the owner on the iPhone, build `2027-01-01 15:11` (commit a2fd8c2): the phone's menu opens from a tap on the drawing. Idea 033, its first ticket.
- A record of `photos` may have `place: { id, pos, movedAt }` and no point; no schema change. The photos of one camera share `place.id`, the latest `movedAt` says where it stands. Rules in `src/domain/photoplaces.js`, `ctx.photosByPlace` in `context.js`.
- The menu is opened from the browser's `click` (`onClick` of `planview.js`), not from `pointerup`: only there may every browser open it. Nothing is awaited before `pickPhotos()`. Making and writing a photo is one function for all, `addPhotos` of `src/app/photo.js`.
- The look, compared on the test drawing: a full violet camera on a free place, a pale and smaller one by a point; white and dark ones are lost among the lines. On the whole sheet the camera of a point is left out when it would cover its neighbours; pale points have none.
- «Значки фото» is remembered per device (`pz.planCameras`); while a photo is being placed the cameras are shown anyway. A new version of the drawing takes the places along, those of deleted photos too.
- The mode ends with the tap, so a menu given up leaves nothing; a tap beside the sheet is refused.

## 2027-01-01 — Ticket 13.19: the icons of works

- Checked by the owner on the iPhone, build `2027-01-01 12:35` (commit 3682923). Idea 035 done, ADR 0033 built. The owner saw the whole set before the push and took it as it was.
- 192 pictures in 10 groups (`src/domain/iconset.js`): 140 copied from Tabler Icons 3.65.0 (MIT, the license in the module and in the built site), 52 our own in the same style. No package at run time; about 39 KB minified (11 KB compressed) in the main chunk.
- A work's record in `workLooks` gained `icon` and `color`, no schema change. `START_ICONS` of `worklook.js` gives the starting ones; `icon: ''` is «Без иконки»; an id this build lacks shows the letter. The ids of the pictures are never renamed or reused.
- The window «Иконка» and the field are `src/app/views/workicon.js`; a long press on a picture names it (a phone shows no hover hint).

## 2027-01-01 — Ticket 13.18: the list of works — a window of its own, sections, the order

- Checked by the owner on the iPhone, build `2027-01-01 11:10` (commit 27a87c2). Idea 035 without the icons, ADR 0033.
- A new shared list, the pool kind `workLooks`: a record per work (`sectionId`, `order`) and per section. `PB_SCHEMA` 6 without a migration; the NAS's updater took it by itself, as it took 4. `OPTIONAL_KINDS` of `src/domain/shared.js` (roles, looks of works): refused by older rules, each costs only itself; `&memPoolDenied=<kind>` shows it in test mode.
- Rules in `src/domain/worklook.js`, screens in `src/app/views/worklist.js`. A moved work gets a number between its neighbors, one write, so two people at once keep both moves. A section is taken away by an empty name: the `deleted` mark stays the administrator's.
- The field type `choice` of `formModal` (a dependent list that opens a window of the app), `moveArrows` shared with «Контакты», `redrawWhileOpen` in the store.
- Without a place works stand by name, in «Несколько работ» too, and its entries are written in that order (before: as the works were added to the catalog).

## 2027-01-01 — Ticket 13.17: «− 1 +» for quantities, capital letters in the fields

- Checked by the owner on the iPhone, build `2027-01-01 08:29` (commit c9caf1f). Idea 036, done (with ticket 13.15).
- One control, `stepper` of `src/app/ui.js`, made from the extra-hours field; the form field type `quantity`; rules in `src/domain/quantity.js` (coding standard 18). The units of the owner's list: «шт», «точка», «по кабелю», «м», «мин» — pieces are all but the last two (four works are in meters: мерирон, таала, кобра, шаршур).
- The 1 of a new entry is not saved while the field is hidden and goes away for a work in meters; an edited entry shows its own number. «Работы на точках» start from the number the points have now; points that differ show an empty field, «+» sets 1.
- Text fields begin with a capital; off for searches, mail and links, keys, labels, and the names of cables and units (compared letter by letter). «Адрес объекта» keeps the capital: the ticket's «address» was read as mail and links. The helper «Сам» counts as «сам».

## 2027-01-01 — Ticket 13.16: favourite contacts and «↕ Порядок»

- Checked by the owner on the iPhone, build `2027-01-01 08:11` (commit 6a5e730). Idea 034.
- A field `fav` on a contact, no migration; `contactList` puts the favourites first, so «Кому решать» and copying follow. A star put on or taken off sends the contact to the end of its new part (`starPatch`); `moveContact` moves inside one part.
- «⬆ Поднять в списке» and «Место в списке» left the contact form; «▲» and «▼» stand one above the other beside the star.

## 2027-01-01 — Ticket 13.15: the squeezed drawing, the choice on the plan, points of other pulls, the button of problems

- Checked by the owner on the iPhone, build `2027-01-01 07:28` (commit 7576ba4). Idea 036, KI-44 fixed.
- KI-44 reproduced before the fix: a box that changes with no `resize` squeezed the letters, and «Протяжки» lost the listener for good on a `resize` during step 2. The viewer now watches its own box (`ResizeObserver`) and has no `resize` listener.
- «☑ Выбрать на плане»: `drawingHeight` no longer counts the panel of the choice; switching the mode on scrolls to the drawing. To see the buttons, two fingers go down (the ticket said up).
- Step 1 of a pull: `takenElsewhere` of `src/domain/pull.js` (chosen in another pull that is not deleted and not finished, not pulled in it); the box «Скрыть точки из других протяжек», the line with their number, the question of the search.
- «⚠ Открытые проблемы» on «Проект» is a button (`.prob-btn`).

## 2027-01-01 — The NAS project's report 10 taken in

- `.scratch/13-problems-pdf-photos/nas-report-10.md` answers message 12. The nightly zip of 2026-12-28 and the four after it hold the photos (8 photos, 32 files in `storage/`, 4.7 MB). `--photos` was tried at once in a throwaway PocketBase on the NAS: 8 written, none failed, none missing; the archive was made there from the nightly zip, not one our job had sent.
- On its side: `load --replace` is refused while the server has photos until `--photos <folder>` or `--without-photos` is said, and the agent stays stopped until the photos are back, so no `backup` replaces the archive of the month in between. `ВОССТАНОВЛЕНИЕ.md` § 6 says so.
- Its proposal, a result of its own for the photos in `state.json` → KI-45, left for now by the owner; `ВОССТАНОВЛЕНИЕ.md` § 3.2 explains the false alarm until then.
- Its question, whether a month of photos may need more than the 60 minutes `backup` has: no by our reckoning, about 40 MB a month is five parts of 8 MB, each cut off after 5 minutes; the first real night will show the time.
- Not seen yet: the first night with the archives (2027-01-02), the real archives in a drill (about 2027-03-04).

## 2027-01-01 — Ideas 034–036 accepted (contacts, the list of works, small fixes)

- Eight wishes of the owner in one session: `docs/ideas/034-favourite-contacts.md`, `035-works-list-with-icons.md`, `036-small-fixes-2.md` and KI-44 (the squeezed drawing), sliced into tickets 13.15–13.19. ADR 0033: the icon, the section and the place of a work are one shared list for all projects.
- They go before the photos on the plan (13.11–13.14), the owner's choice; ticket 13.9 was accepted during the session, so the Next step moved from 13.11 to «Тикет 13.15».
- Owner's decisions: «↕ Порядок» at the bottom of «Контакты», the star common to the project; rows with icons, not tiles, sections closed in the report, everything set in «Каталог работ», one work at a time; «− 1 +» only for pieces; the panel of the choice stays and pushes the drawing down, the screen scrolls by itself; a search for a point of another pull asks.
- Not checked yet: the cause of KI-44 (not reproduced, first in 13.15); the licence and the contents of the icon set (13.19).

## 2027-01-01 — «Тикет 13.9» accepted by the owner (the copy of photos on Google Drive)

- The step after the data zip in the job `backup`: `scripts/photo-copy.mjs` makes one archive per month (`<project id>/<key>.jpg`, stored, written to `PM_STATE/photo-copy`), sends only a month whose fingerprint or size differs from the description of its Drive file, and writes `photoCopy` into the projects. `scripts/drive-resumable.mjs` is the resumable upload by Drive's guide. Rules in `src/domain/photocopy.js`.
- The description is written after the contents, not with them: a stopped night repeats an archive, never skips it. A month without photos on the server is left alone, its archive may be the only copy.
- Differs from spec § 10: the files are made from December 2026 (the first photos), not from the current month; `photoCopy` also has `run` (the last night that looked) and `months` (without a file); `photos` of «ИТОГ.json» also has `since`, the age of the oldest photo when there is no whole copy yet, and tells about the night before, because the export comes first. `photoFiles` of any project speaks for all: the files are shared by the projects.
- `pb-restore.mjs --photos <folder>`, also without a backup folder; a photo no record names or an erased one is not loaded. Restored files get the month of the restore. KI-43 fixed. `nas-message-12.md`. ADR 0027 accepted whole. No migration.
- Tried on the local PocketBase with a fake Drive: the button, a night without Google, a night that sends, one that sends nothing; the archive opens with `unzip` and in Windows. Not seen at acceptance: the real upload (the first night is 2027-01-02) and check 7 on real data (2027-01-03).
- Four names of problems added in the app got their English and Hebrew (KI-25). The first push of them had a double entry; it was pushed with a red test, and the next push replaced it.
- Commits `a7193cb`, `7a465b1`, `2d8f1e5`, build 2027-01-01 06:22. 1107 tests.

## 2026-12-27 — Idea 033 accepted (photos on any place of the plan)

- `docs/ideas/033-photo-on-plan.md`, sliced by the idea session into tickets 13.11–13.14, done after 13.9; the Next step stays «Тикет 13.9». ADR 0032: photos reach management inside the PDF of the drawing.
- Owner's decisions: the phone's menu after the tap on the plan, not the camera at once; «💾 В галерею» as a button under a photo (not every photo is needed there); cameras by points too, with a switch; photos of places, points and open problems in the management drawings (one box) and in the own «PDF с номерами».
- Not checked yet, first in their tickets: «Сохранить изображение» in the iPhone's share window (13.12); links inside a PDF in Google Drive's viewer and the space of old file versions (13.14).

## 2026-12-27 — «Тикет 13.8» checked by the owner («Фото проекта»: size, deleting, returning)

- `src/app/views/photos.js` under «Ещё» (only with a file store), rules in `src/domain/photolist.js`; the night rules in `src/domain/photocleanup.js`, run by `runPhotoCleanup` (`scripts/server-backup-lib.mjs`) after the copy is pushed to GitHub; `DRY_RUN=1` only reports. No migration, no hook change.
- The three buttons add up (spec § 9): a photo stays when any pressed one holds; the mockup narrowed instead — the owner was told and may ask for that. «Проблема решена» and «Точка удалена» hold only when they hold for every record of a file; a deleted problem reads «Проблема удалена».
- Records are marked `gone` before the file is removed, so a stopped run is finished the next night. `repo.revertTo` and the undo of a deletion keep `gone`; the undo of an erased photo is refused. A point merge copied deleted photos to the second point (since ticket 13.6); fixed.
- A photo taken off one point while others keep the file is its own row of «↩ Вернуть удалённые».
- Checked on the local PocketBase: the job erased a file deleted 31 days before and kept a fresh one. On the NAS no file can go before 2027-01-26.
- Commit `c6c7417`, build 2026-12-27 17:45. 1093 tests.

## 2026-12-27 — «Тикет 13.7» checked by the owner (arrows, «Поделиться», photos in the list and in the PDF)

- `src/domain/arrows.js` holds the rules and the drawing points of an arrow; `src/app/arrowdraw.js` draws them on the screen, on the small pictures and on the shared photo, `src/tohnit/photojpeg.js` with MuPDF on the picture for the PDF. No migration: `arrows` was in the record since ticket 13.6.
- On the full screen only a chosen arrow is pulled; another one is tapped first, so turning the photos over does not move it. With a chosen arrow a finger beside it does not go to the next photo. A second finger puts the arrow back and zooms. A refused photo can only be deleted. The shared picture is made beforehand, because the iPhone opens the share window only inside a tap.
- The PDF: an upright photo takes 105 × 140 pt (spec § 4.2 said 140 × 105 for all, changed there); one picture of several points stands once in a card with all their numbers, with other arrows it is another picture; a point without a place is named under its photo. Lines and photos of a long card go on apart. A photo that has not come yet is left out of the file.
- The preview says «Загружаю фото: N из M…», gives up after 45 s of failed waiting, says how many are missing and looks for them again every 20 s.
- The night job reads `photos` only for the problem list (not in `NEED`, so a new photo alone does not touch the sheets). Tried on the local PocketBase: a protected file needs the pass of `POST /api/files/token` (180 s); the superuser's own token gives 404. `LOOK` of the folder file is 2.
- Not measured: the time of a PDF with many photos on the iPhone.
- Commit `81c7add`, build 2026-12-27 17:22. 1081 tests.

## 2026-12-27 — The NAS project's report 9 taken in

- `.scratch/13-problems-pdf-photos/nas-report-9.md` answers messages 10 (it reached that project only on 2026-12-27) and 11: schema 5 installed at 16:22 UTC, the budget 60 GB with a warning from 48 GB, at most 359 MiB of the agent's memory with the night of the problem list (33 problems) in it, all four push services answer from the container, no limit on `/api/pm/file` but Cloudflare's 100 MB a request.
- Its warning: a restore from the JSON export loses the photos → KI-43, `ВОССТАНОВЛЕНИЕ.md` § 3.7, 3.12, 3.14, 6, 7. Its question, how the files come back from the Drive and under which keys, is answered with ticket 13.9.
- Not seen yet: a nightly zip with photos (due 2026-12-28, the NAS project looks), an upload of two minutes over a weak network.

## 2026-12-27 — «Тикет 13.6» checked by the owner (the file store and «📷 Фото»)

- Migration `1764000003_pm_schema_5.js` adds the collection `files`; `pb/pb_hooks/pm/files.js` holds `POST /api/pm/file` and `GET /api/pm/file/{key}`. On a copy of the export of 2026-12-27 every record (5667), history entry (13652) and rule of the other collections stayed the same; a second start changed nothing. The owner was asked before the push. Rollback branch `rollback-2026-12-27`.
- `src/app/pb/files.js` (IndexedDB `pm-files`, stores `rows` and `pics`; rules in `src/domain/filestore.js`) sends one file at a time after the write queue; a file that does not go lets the others pass. `src/app/memfiles.js` stands in for it in `?mem=1`. `photos` is read only where the repo has a file store (`collectionsOf`).
- Differs from spec § 7.3: a 403 or 404 without our code (a block page, an older server) is tried again, only our own refusal is for good. The state of a file is kept apart from its pictures, so the start does not read 260 MB into memory.
- `src/app/photo.js` makes both pictures, one photo at a time; `views/phototiles.js` the small ones, `views/photoview.js` the full screen (`openFull` in `ui.js`, gestures in `src/domain/photozoom.js`). The window that edits a problem has no «Фото» field: the button is in the card under the problem. The window «⚠ Проблема» asks before it closes with photos not saved.
- A point merge moves the photos with their problems; into singles, a copied problem gets records of its own over the same files.
- On the local PocketBase, two people: seen by the other at once; two photos added with the server down and the app started again went out once each. The owner's iPhone check passed.
- `docs/nas-requirements.md` asks for 60 GB; `nas-message-11.md` waits with the owner. KI-17 was seen again.
- Commit `52bf7a7`, build 2026-12-27 16:19. 1066 tests.

## 2026-12-26 — «Тикет 13.5» accepted by the owner (the problem list in the folder «Для руководства»)

- A box «Список проблем (PDF)» (`project.managers.problems`) keeps `תקלות פתוחות.pdf` in the folder. `src/domain/problemfolder.js` makes the input of the PDF and its fingerprint for both sides: «🔄 Обновить всё сейчас» (`views/managersfolder.js`, the tohnit worker) and `updateProjectProblems` of the night job. The fingerprint needs no drawing file and holds Israel's day while problems are open, so a project with the box on is read every night.
- The server writes the file and reads every drawing of the project (`read` beside `server`); `ensureServerAccess` shares a drawing added later.
- The groups of the problem cards are by Israel's day now, not by the clock of the process. No migration.
- The text under the box has no «и фото» until ticket 07. A box taken off leaves the file in the folder, and the screen says so.
- On the local PocketBase with Google stubbed: the app and the night code gave one fingerprint. The owner's «Работает» came before the first night run on the NAS.
- Commit `240e910`, build 2026-12-26 20:23. 1033 tests.

## 2026-12-26 — «Тикет 13.4» checked by the owner (the Hebrew PDF of open problems)

- `src/domain/problemfile.js` turns the place cards into Hebrew words (Israel's clock), `src/tohnit/problempdf.js` draws them: a card per place, «המשך» for a long one, then the customer's pages with their layers and the same numbers, links both ways, `tel:` links. The preview makes the file in the background; `shareFile` in `src/app/share.js`; the viewer of the manuals became `src/app/views/pdfview.js` and shows this file too; «📄 PDF» is the third button of `problemButtons`.
- `src/tohnit/hebrew.js` holds the Hebrew lines, 33 of them equal to the browser's order; KI-35 and KI-42 fixed, in the legend of the management drawings only the line with the date and the time changes.
- On a copy of the owner's data: 29 problems, 16 cards, 7 pages, 2.0 MB, 61 links; the plan equals the customer's page away from the marks.
- Changed at the owner's check: links left the point at the edge of the screen or outside it, because the viewer of the iPhone keeps its zoom and does not carry out the one the link asks for. Two trial files were tried on the phone: the enlarged plan was taken, a sheet of its own per point refused. After a very strong zoom the point is still just past the edge; the guide says to zoom out and tap again.
- Commits `33e76f4`, `b2ee520`, build 2026-12-26 20:00. 1026 tests. KI-17 (a refused rename in a Windows test) was seen twice more.

## 2026-12-26 — «Тикет 13.3» checked by the owner (pieces of the plan, the preview of the cards)

- `src/tohnit/rooms.js` finds the room of a caption by the wall and door layers (ADR 0029, now built; the worker's command `rooms`); `src/domain/problemcards.js` makes the place cards: room, piece by hand, fixed piece, no place, with the clip, the groups and the numbers. «📄 PDF: все показанные» and «📄 PDF (N)» of «Открытые проблемы» open `src/app/views/problempreview.js`; «Какое место показать» writes `point.piece`, which moves with its point to a new drawing version (`movePiece` in `sheetfit.js`). No migration, no file yet (ticket 13.4).
- On the owner's two drawings the same regions as the tried code for all 718 points: the 29 open problems 25 rooms and 4 fixed pieces, 16 cards, no wrong room. On the owner's iPhone: rooms 202 ms, 17 cards with pictures 1.2 s.
- Added at the owner's check: a point the drawing does not name (added on site, an icon without a number) has its icon and name on the picture, as on «План»; the PDF of ticket 04 draws the same.
- The test drawing has wall, door and room-number layers.
- Commits `64943f7`, `ce0a918`, build 2026-12-26 16:39. 1008 tests.

## 2026-12-26 — «Тикет 13.10» checked by the owner (several problems of one kind, editing a problem)

- One problem of a point is a kind and a description (ADR 0031, in place of a part of ADR 0017): `problemKey`, `openCopies`, `editOps`, `solveMarkOps` in `src/domain/problems.js`; the rows of «Открытые проблемы», «✔ Решено», the management sheet and the point merge follow it. No migration.
- A tap on a problem in the point card (sign «✎») opens the marking window filled with it; who marked it and when stay; an edit that would make two equal problems is refused. «➕ Новая проблема» in the drop-down opens the form of the shared list with the types of the points ticked.
- Added at the owner's check: «➕ Новое описание» in the drop-down «Описание» adds a ready description to the problem for good (`withDesc`); «Своё описание» stays for a case that happens once.
- Commits `c4a351b`, `c0185e1`, build 2026-12-26 14:41. 985 tests.

## 2026-12-26 — «Тикет 13.2» checked by the owner (the screen «Открытые проблемы»)

- `src/app/views/problemlist.js` with `src/domain/problemlist.js`: every open problem, newest on top, date and days, search, «▽», ticks for «Кому решать» and «Решено»; opened from «Проект» in place of the filtered «Точки» (`showProblemPoints` is gone).
- Commit `aac7544`, build 2026-12-26 13:23. 979 tests.
- Added at the check by the owner: idea 032 (edit a problem, several of one kind on a point, a new problem from the marking window), taken in as ticket 10 of stage 13, done before ticket 03 (the agent's choice, left to it by the owner).

## 2026-12-26 — «Тикет 13.1» checked by the owner («Кому решать»)

- A problem mark says who has to solve it, a contact or only a role: `src/domain/solver.js`, the window `src/app/views/solverwindow.js`, the field in «⚠ Проблема», «Кому: …» with «📞» «💬» in the point card. A contact has «Имя на иврите (для PDF)»; the column «Проблема» of the management sheet names the solver without the number (the night job reads `contacts` and the pool's `roles`); a point merge copies the solver and `addedAt`. No migration.
- In the Hebrew sheet a person without a Hebrew name stands with the name as typed (only the PDF of 13.4 leaves such a name out).
- Commit `5c52290`, build 2026-12-26 12:39. 972 tests.

## 2026-12-26 — «Тикеты 13» accepted (nine tickets)

- `.scratch/13-problems-pdf-photos/issues/01` … `09`, as the spec proposed in § 15. No code changed.
- Medium: 01, 02, 05, 08. Complex: 03, 04, 06, 07, 09. 06 is the largest one and carries the migration to schema 5.
- One difference from § 15: 07 is blocked by 05 too, because it puts photos into the folder's PDF and the night job.

## 2026-12-26 — «Спека 13» accepted (problems: PDF and photos)

- `.scratch/13-problems-pdf-photos/spec.md`, nine tickets proposed (the description had eight). ADR 0029 (rooms by the drawing's wall layers) and ADR 0030 (a photo is a record and a file by key). Code tried for it, without the owner's data: `trial/`. No app code changed.
- Tried on the owner's two drawings and a copy of the data: 25 of the 29 points with open problems got their right room, 4 a fixed piece, none a wrong room; a trial PDF of 16 cards, 7 pages, 2 MB, 61 links; the file store on a throwaway PocketBase; the Hebrew line order against the browser on 33 lines.
- Owner's remark, taken in as D16: any number of photos on one problem, at marking and later, all of them in the PDF.
- The agent's, accepted: the screen is called «Открытые проблемы»; a person deleted from the contacts leaves the role; one photo may serve several points; the phone's own menu for the camera; monthly photo archives on Drive, their files made by the app; 60 GB on the NAS instead of 20.
- Not checked: the time of the rooms on the iPhone, the share window with a PDF, the camera, the upload of a monthly archive by the service account. Each comes first in its ticket.

## 2026-12-26 — «Описание 13» accepted (problems: PDF and photos)

- `.scratch/13-problems-pdf-photos/description.md` takes in ideas 024 and 025; clickable mockups `problems.html`, `photos.html`; two layouts of the PDF, `problem-cards-beside.pdf` and `problem-cards-under.pdf` (`make-cards.mjs`). No code changed.
- Owner's decisions: one card per place with a number on every red frame and the same numbers in the text and on the full plan, no lines; «Кому решать» with the role, the name and the phone, without the note; photos of points without a problem too; the text beside the picture; names, phones and photos also in the PDF of the management folder, but no separate file of contacts there.
- The agent's, accepted: the screen «Проблемы», «Кому решать» for several problems at once, a Hebrew name of a contact, the room number on the card, a preview before sending, the fixed piece counted in caption heights, the role and name in «בעיה», 30 days to return a photo.
- Tried on the owner's drawing with a throwaway script: rooms by walls around 29 points, 14 right, 7 none or small, 8 wrong (door blocks break the walls). 125 room numbers are readable, room names are not reliable.
- Not checked: the iPhone (time of the room search, the share window with a file), the file store.
- Found: KI-42, an invisible direction mark drawn in a Hebrew PDF, to be fixed in this stage with KI-35.

## 2026-12-26 — «Ревью 12» accepted, stage 12 closed

- One finding, fixed in the session, no fix round (`.scratch/12-report-todos-contacts/review.md`). F1: an hour of reminders that went by with nothing to send closed the whole day, so a later hour set the same day brought nothing although the form promised it. Now the phone's record keeps `passed`, the moment its hour went by without a message; only a sent reminder closes the day (`remindMoment` in `src/domain/urgent.js`, `takeTurn` and `savePhone` in `pb/pb_hooks/pm/push.js`). A phone with a changed address keeps the marks of the former one. No migration, schema stays 4.
- Tests: 957. The fix was not checked by the owner on the phone.

## 2026-12-26 — Ticket 12.8: the three new searches

- «Проверки/Шилют», step 3 «Метраж» of a pull and «Поставить точки в панель» got the search with «▽»; no screen has a filter row of its own any more, and rule 13 of the coding standards has no exceptions.
- `stepLine` in `src/app/views/searchfield.js` is the answer line of a drawing with one list of points (`tests/stepline.test.js`).
- Decided in the ticket: a text is acted on once, so Enter after the pause or a save in between does not bring the choice back (D18); «✖» and typing the name again goes to the point anew. A single similar name is chosen too, the line says «Точного названия нет». Step 3 of a pull is built once per open pull and now follows the data while open.
- Accepted on build 2026-12-26 05:37. The owner also saw the 07:30 reminder (ticket 12.3) and the morning window of urgent to-dos (ticket 12.2).

## 2026-12-25 — Ticket 12.7: the funnel on the four screens that have a search

- «Что осталось», the points of a work in the report, the point for a mark on the plan and step 1 of a pull show the search with «▽» beside it; «Работы» of «Что осталось» stays on the screen and survives the funnel's reset (`resetRemaining` in `src/domain/remaining.js`). «Только не протянутые» and «Только точки без места на чертеже» are boxes of the funnel.
- These four lists and their filter values now follow the data while the window is open (they were a snapshot at opening). Step 1 of a pull is built once per open pull, so the typed text and the cursor stay.
- Rule 13 of the coding standards: filters stand in the funnel; the test allows a filter row only in the files of ticket 12.8. Accepted on build 2026-12-25 21:29.

## 2026-12-25 — Ticket 12.6: «➕ Добавить точки»

- On «Точки» the two add buttons became one «➕ Добавить точки» in the line of the count; it opens a window with a group, one point and «📐 Из чертежа». The upper buttons stand in two rows of two. `menuWindow` moved from `views/planmodal.js` to `views/menuwindow.js`.
- The number of points with a length moved from «Точки» to the line under the table of «Проект».
- The tour topic «Добавить точки» goes through the new button and window; the guide and the empty lists name it.
- The owner's phone wrapped «☑ Выбрать» to a second line: the buttons of the line got 14px text and less padding (checked at 375 px). Accepted on build 2026-12-25 21:13.

## 2026-12-25 — Ticket 12.5 accepted (the address of a site, copying contacts), checked by the owner on the NAS copy

- «Контакты» starts with the card of the address (`src/app/views/siteaddress.js`): project fields `address` and `place`, «📍 Я сейчас здесь», «🚗 Waze». «Взять из другого проекта» is `src/app/views/contactcopy.js`; who is already there and what is copied are rules of `src/domain/contacts.js`. Address and point are in the backup file.
- Added at the owner's check: a site may have no address, so the window takes «Ссылка на точку» (`mapLink`) — a map link or bare coordinates; the point is one, a new link removes the remembered place and «📍» removes the link. A short Google Maps link holds no coordinates and opens as it is by «🗺 Карта» (spec 12 § 5.1).
- Decided in the ticket: «📍» writes at once and keeps the window, so a typed address is not lost.
- Build on the NAS: 2026-12-25 20:48, commit `b5bcf5b`. Tests: 945.

## 2026-12-25 — Ticket 12.4 accepted (roles and contacts, schema 4), checked by the owner on the NAS copy

- «Ещё» → «👤 Контакты»: rules in `src/domain/contacts.js` (numbers, order, a role's name), the screen and the form in `src/app/views/contacts.js`. The project subcollection `contacts` is in the backups, the import, the history and «Удалённое».
- The shared list «Роли» (`pool_roles`, `src/app/views/roles.js`): `PB_SCHEMA` 4 without a migration. In `src/app/shared.js` roles are read and seeded apart from the other lists; `listenPool` got `optional`, so a database with older rules shows no red «⬇» for them; an import writes them in a call of their own.
- Decided in the ticket, where the spec left a gap: the field is «Номер телефона» («Телефон» is a cable in the Hebrew dictionary); 1-700 and 1-800 numbers can be called, without WhatsApp; «Место в списке: 2 из 5» under «⬆»; equal places left by two phones are numbered anew by «⬆»; adding the name of a deleted role brings that role back; the row says «Людей: 4» until ticket 12.5 adds the address. KI-41 is new.
- `formModal` got the field type `tel`.
- Build on the NAS: 2026-12-25 20:03, commit `a2e239c`. Tests: 938.

## 2026-12-25 — Quick fix: «Время напоминаний» is the button «🔧» in the heading

- At the owner's word the button left the place under the list of urgent to-dos and stands between «⏰ Срочные дела» and «➕ Добавить», as a wrench only; the hour is seen in its window. On the Firebase and on-device copies the same button opens «Конец рабочего дня». Differs from spec 12 § 2.3.
- The owner saw the window «Время напоминаний» scroll sideways on the iPhone: Safari there adds the paddings of date and time fields to their width (30 px). Fixed for all such fields in `src/style.css`, inside `@supports (-webkit-touch-callout: none)`, so other browsers keep their look.
- Checked by the owner on the iPhone, build 2026-12-25 17:25, commit `312c79a`.

## 2026-12-25 — Ticket 12.3 accepted (reminders, the number on the icon, schema 3), checked by the owner on the NAS copy

- The first migration since the move, `1764000002_pm_schema_3.js`: `push` and `push_keys`, every rule `null`, outside the export. Before the push it ran on a restored copy of the export of 2026-12-25: every record and rule of the other collections equal, a second start changed nothing. The owner let it go out without a backup of their own; rollback branch `rollback-2026-12-25` (`0e0642b`).
- Server: `pb/pb_hooks/pm/webpush.js` (P-256, SHA-256, AES-128-GCM, RFC 8291 and 8292), `pm/push.js` (phones, test message, the cron `pm_remind`), `pm/urgent.js` generated from `src/domain/urgent.js`. Phone: `src/app/pb/push.js`, `src/push-sw.js` (NAS build only), plugged into the shared screens by `setReminders` of `src/app/urgent.js`.
- Decided in the ticket, where the spec left a gap: a phone subscribed after today's hour starts the next day (else a reminder would come at once, or twice after a repair); a phone sends its former address, and the server drops it; the state «waiting» when the server was not reached; `pz.push` also keeps the person.
- Another way than the spec (D5): «🔄 Обновить приложение» on a subscribed phone does not clear the app's cache. The kept service worker would not fill an emptied cache, and the app would not open offline. It waits for a new version to install, or loads the cached files again in place.
- Tried in a real Chrome with a throwaway profile: a reminder of the real cron came through Google's push service with the app closed; a lost subscription came back at the next start; the subscription outlived the update button with and without a new build; the app opened offline afterwards.
- Build on the NAS: 2026-12-25 16:58, commit `044acae`. Tests: 922. The owner accepted before the first morning reminder (2026-12-26 07:30).

## 2026-12-25 — Ticket 12.2 accepted (urgent to-dos), checked by the owner on the NAS copy

- A to-do with `due` (and `dueTime`) is urgent: no migration. Rules in `src/domain/urgent.js` (Israel's clock by our own summer-time rule, the color, the words in three languages, `remindDays` and `dueCount` for ticket 12.3), written in the syntax of rule 15; the second copy for the hooks comes with ticket 12.3.
- `store.js` listens to `todos` of every living project (`allTodos`), on the Firebase copy of the open one only. `src/app/urgent.js` holds the list, the circle and the moment of the morning window (`pz.urgentShown.<uid>`), `src/app/views/urgenttodos.js` the block, the form and the windows.
- Decided in the ticket: a start or a return lasts until the data is there; when a window is open or a field has the focus then, the morning window waits for the next return. The form writes only what was changed in it. «✔ Выполнено» saves a changed text too. «Сделать срочным» stands only in the form of an open to-do.
- While «Новое дело…» has the focus the shell repaints only what is around it (`repaintTodos`), so the focus stays. `formModal` got the field type `time` and `fail(message)` in `onSubmit`.
- Build on the NAS: 2026-12-25 15:23, commit `82e2efb`. Tests: 886. The morning window itself was not seen on the iPhone yet: it comes the next morning.

## 2026-12-25 — Ticket 12.1 accepted (sending the report, KI-39), checked by the owner on the NAS copy

- «➡️ Отправить» of the day (three languages) and of «Отчёт за месяц» opens the phone's share window; a computer copies the text. The link to the Shortcuts command «Doh» is gone (`src/app/share.js`, which also holds `copyText` now).
- A report with a gap is shown first: `src/domain/reportcheck.js` (the kinds of spec 12 § 1.2), `src/app/views/reportcheck.js` (the window, filling on the spot).
- A work deleted from the list keeps its name in every text about the past (`workOf`, `ctx.goneWorks`); a work erased for good reads as its type of work; the day says «работа удалена из каталога» until accepted (`changedSince`, `goneSeen`).
- Decided in the ticket, where the spec left a gap: after filled lengths, every pull entry of the day with these points is saved again, not only the one of that cable (a point with two cables would turn the day red); a report line of a deleted work counts on composite points as before the deletion; a filled meters gap gets the green line «метры указаны».
- Build on the NAS: 2026-12-25 14:59, commit `3de0640`. Tests: 875.

## 2026-12-25 — «Тикеты 12» accepted (eight tickets)

- `.scratch/12-report-todos-contacts/issues/01` … `08`, as the spec proposed in § 12. No code changed.
- Simple: 06. Medium: 01, 05, 07, 08. Complex: 02, 03, 04. Order: 03 after 02, 05 after 04, 08 after 07; 03 is the largest one and carries the first migration since the move.

## 2026-12-25 — «Спека 12» accepted (report, to-dos and contacts, with ideas 030 and 031)

- `.scratch/12-report-todos-contacts/spec.md`, ADR 0028; ideas 030 and 031 taken in, `docs/project-spec.md` (stages 12 and 13) and `CONTEXT.md` («Push subscription») updated. No code changed.
- Reminders are sent by a cron in PocketBase's hooks, not by the job runner: no schedule is asked from the NAS project. Two new collections, closed to users and outside the export; schema 3 with the first migration since the move, schema 4 for the list of roles.
- Tried with throwaway local servers and made-up keys: the example of RFC 8291 equal; about 25 ms a message inside PocketBase; delivered through Mozilla's push service; Apple tells our signature (`BadWebPushToken`, an unknown phone) from a broken one (`BadJwtToken`); `$http.send` needs a `Uint8Array`; the hooks have no time zones, so Israel's summer time is a rule in the code, equal to the real data for 2026–2040.
- The agent's decisions, accepted with the spec (§ 0): late by 6 hours at most; the days of a reminder on its button; «Проверить уведомление»; the morning window is used up by the first opening; «В других проектах: N»; 0 m is a gap; people from archived projects; «🔄 Обновить приложение» keeps the service worker, because the subscription dies with it.
- Not checked: the share window and a notification with the app closed on the real iPhone — first in tickets 01 and 03; Firestore by reading only.
- Eight tickets instead of the five of the description; the stage is ≈ 12 sessions.

## 2026-12-25 — «Описание 12» accepted (report, to-dos and contacts)

- `.scratch/12-report-todos-contacts/description.md` takes in ideas 021–023; clickable mockups `report-send.html`, `urgent-todos.html`, `contacts.html`. No code changed.
- Owner's decisions: the check before sending looks for gaps only, points deleted on purpose are no finding; a work deleted from the list keeps its name in the report; no mark «отправлен»; reminders the day before and on the day; a deadline without an hour is 14:00, the end of the working day (Sunday to Thursday); a number on the app's icon; the roles of contacts are the owner's own list with two examples, the same list serves «Кому решать» of stage 13.
- The agent's, accepted: «the day before» is the last working day; roles are one list for all projects, people belong to a project; roles stay out of the public starter pool.
- The proposed check was run on the backup of 2026-12-25 (36 working days): one missing time, no missing length on the evening of its day.
- Not checked: Web Push and the share window on a real iPhone.
- Found: KI-39, «undefined 2 undefined» in the report, to be fixed in this stage.

## 2026-12-25 — Idea 031 accepted (one button «➕ Добавить точки»)

- `docs/ideas/031-add-points-button.md`: on «Точки» the two add buttons become one, right of «Точек: N», with a window of three lines (a group, one point, «Из чертежа»); the number of points with a length moves to «Проект». The owner chose stage 12 over a quick fix; its spec takes the idea in, because its description was already being written. Stage 12 is now ≈ 11 sessions (with idea 030). The Next step stays. No code changed.

## 2026-12-25 — Idea 030 accepted (the search and the funnel on every screen with point filters)

- `docs/ideas/030-funnel-everywhere.md`: the search on the left and «▽» on the right in «Что осталось», the point pickers, «Протяжки», the checks window and points into a panel; the last three searches are new. «Работы» of «Что осталось» stays on the screen; the two boxes ticked from the start go into the funnel and do not count in its number. It overturns the out-of-scope line of stage 11 on these screens.
- The owner chose stage 12 over a quick fix (≈ 10 sessions instead of 8). «Описание 12» was already on its way: the idea is taken in by it, or by the spec. The Next step stays.

## 2026-12-25 — «Ревью 11» accepted, stage 11 closed

- `.scratch/11-plan-search-rollback/review.md`: 5 findings, no fix round. Fixed: «U38» finds the points of a whole panel again (`byPanel` in `pointsearch.js`); a deleted cable fault is not returned next to a newer open one (`returnPlan` in `deletedlist.js`); a replacing import clears `mergedInto` (`runImport` in `views/import.js`). Deferred as rare: KI-37, KI-38 (KI-38 confirmed by running). Spec §§ 3.2 and 7.6 have the rules.
- Checked on the backup of 2026-12-25 with the domain code and on a local PocketBase; in the app in test mode. The fixes are not checked on the phone.

## 2026-12-25 — Ticket 11.7 accepted («Удалённое» and «↩ Вернуть», `mergedInto`)

- `src/domain/deletedlist.js` (new): `deletedList` (kinds, order, the last 30 days), `searchDeleted`, `mergedNames` (by the mark, older merges by their traces), `returnPlan` (ops, questions, refusals, the stuck ports, the cables with an open fault). `src/app/views/deletedview.js` (new): the view with «Что», «Кто удалил», the search, and `returnRecord`, used by the undo of a deletion in `views/history.js` too. `merge.js` and `pointmerge.js` write `mergedInto`; `repo.js`: `restore` leaves `snap` alone, a new deletion drops an old `mergedInto`. Guide, tour, translations. No migration, no hook.
- Decided here, beyond the spec: in the ticket, «Decided while building». Not fixed: KI-37 (an entry deleted before a merge), KI-38 («Время за день» after a return into another day).
- On a local PocketBase with the data of 2026-12-25: 159 and 713 deleted records, 86 older merges recognised; returns online and offline changed only the returned records and the port of a returned label.
- Checked by the owner on the NAS copy (build 2026-12-25 07:21): «Работает».

## 2026-12-25 — Ticket 11.6 accepted («Откат записей»: the search, what changed, «Показать ещё 300»)

- `src/domain/historysearch.js` (new): `changedFields` (up to three fields with their values), the events of a point (`inPoints`; pulls by D10), old names (`historyIndex`), the words. `src/app/historyfind.js` (new): the three questions of a search, the answers kept while the screen is open, the fallback to the phone. `repo.findHistory` → `pb/backend.js`, `pb/reader.js` (ten ids a request, 6 s each; no migration, no hook). `pointsearch.js`: `readNames`, `isPast`. `views/history.js`: the field, what changed in every row, «Показать ещё 300», the second sentence of the undo question. Guide, translations (`24-history.json`).
- On a local PocketBase with the data of 2026-12-25: 126 names of points, no event of the backup missing; a sample of the renamed points found by both names.
- Decided here, beyond the spec: in the ticket, «Decided while building». `changedFields` of `pool.js` has the same name, so `historysearch.js` is not in `src/domain/index.js`.
- Checked by the owner on the NAS copy (build 2026-12-25 06:56): «Работает»; the time of a search on the NAS was not told.

## 2026-12-25 — Ticket 11.5 accepted (works from «Точки» and from the point card, KI-36)

- `views/points.js`: every «осталось» row of a point card is a button (`recordLeft`: `remainingPreset` decides «Добавить работу» or «Несколько работ»), the card stays open under the form, «➕ Добавить работу на эту точку» too. The panel of the choice on «Точки» has «➕ Работа на выбранные» and «✔ Работы: сделано / не сделано»; the choice stays after both. Guide, tour, translations.
- KI-36: empty blocks are left out before `replaceChildren` — the card, the rack size window (`racks.js`), the device color field (`doorchips.js`); `tests/dom-children.test.js` guards it (coding standards 9).
- Also: the card translates a work name on its own, so a done pull has no Russian «по точкам» on the English and Hebrew screens.
- Checked by the owner on the NAS copy (build 2026-12-25 06:24): «Работает».

## 2026-12-25 — Ticket 11.4 accepted (the funnel, shared stages and problems, floors, the search on every list)

- `views/funnel.js` (new): the button «▽» and the window «Фильтры» of «План» and «Точки». `sharedfilters.js` holds five sets (stages and problems too); «Этапы» lost its section «Проблемы» (`waitingWorks` in `plan.js`, `stageOptions` and `stageOptionsHere` in `planfilters.js`, `problemOptions` in `filters.js`); a ticked value the drawing has no point of is shown greyed. «Этаж» on «Точки» (`floorOptions`, `floorMatch`).
- `views/searchfield.js`: `listLine` and `missedLine`; «Точки», «Что осталось», the pickers, both fields of «Протяжки» and «История» find points by `pointsearch.js` (`listAnswer`). «Найти точку и добавить» asks before it adds several or similar points. Coding standards 13 (funnel) and 17 (new). Guide, tour and translations.
- Decided here, beyond the spec: in the ticket, «Decided while building» — «Нет в этом списке: …», the reset leaves the text everywhere, ticks of «Что осталось» survive a search, «История» uses the rule too.
- Checked by the owner on the NAS copy (build 2026-12-25 06:09): «Работает».

## 2026-12-25 — Ticket 11.3 accepted (the search rule and the search on the plan)

- `src/domain/pointsearch.js` (new): names, lists, ranges, both numbers of a double, racks, ports, words, similar names; the found points by drawings and the steps of «‹» «›». `views/searchfield.js` (new): the field, the pause, Enter, the paste of several lines, one index per context. `views/plananswer.js` (new): the lines under the field. `planmodal.js`: found points are bright and tappable through the filters, one is shown at once, the text stays over drawings. «Test drawing 2» got three points, four points stand on no drawing. Guide, tour and translations.
- Decided here, beyond the spec (all in the ticket, «Decided while building»): talk around names («на», «в 10», «2 шт», a word that fits no named point) does not drop or add points and is reported; two racks add up; a found point is put in the middle of the visible part of the drawing (`visibleMiddle` in `planlayout.js`).
- Checked on a copy of the backup of 2026-12-24: all 1,016 points of both projects by their own names, every number of the doubles; a search about 0.01 ms.
- Checked by the owner on the NAS copy (build 2026-12-24 22:53): «Работает».

## 2026-12-24 — Ticket 11.2 accepted (the order of the plan screen)

- `views/planmodal.js`: the rows of spec 11 § 2.1; the rare actions are lines of three windows (`menuWindow()`: «🔧», «⚙️ Инструменты», «☁️ PDF и Диск»); a strip with «Выключить» for a switched-on tool; the panel of the choice and a two-column legend. `src/domain/planlayout.js` (new) is the height of the drawing, `setHeight()` of the viewer applies it. Guide, tour and translations.
- Decided here, beyond the spec: the window with a drawing has the full height of the screen (else the height would depend on the content it sizes); a tool that is on shows «✔» in its line of «⚙️» and a second tap switches it off, as the old button did; a drawing opened without a remembered view sits in the middle of the tall viewer.
- Checked by the owner on the NAS copy (build 2026-12-24 19:30): «все ок»; the owner noted that the filters are still separate buttons, which is until ticket 11.4 (the funnel).

## 2026-12-24 — Ticket 11.1 accepted (two fingers on the drawing)

- `src/domain/gesture.js` (new): what two fingers do, the fingers of one gesture, the glide of the page; the thresholds and the glide are constants at its top. `views/planview.js` moves the drawing or the nearest thing that scrolls, for every screen with a drawing. «＋», «－», «⤢ Весь лист» left the plan and both steps of «Протяжки»; the windows for parsing, assigning and a new version keep them. Guide and translations.
- Decided here, beyond the spec: the phone tells of the fingers one after another, so the mode is decided only on places of both, else two fingers one above the other going down together would zoom; with one finger left the drawing or the page follows it; a touch that stops the glide opens no card; past an end of the page the way back starts at once; any touch in the window stops the glide.
- Checked by the owner on the iPhone on the NAS copy (build 2026-12-24 19:05): «Работает»; the numbers of spec 11 § 1 stay (14 px, 1.5, 325 ms, 0.02 px/ms). This was the open question of the spec, the gesture on a real iPhone.

## 2026-12-24 — «Тикеты 11» accepted (seven tickets)

- `.scratch/11-plan-search-rollback/issues/`: 01 two fingers on the drawing (complex), 02 the order of the plan screen (medium), 03 the search rule and the search on the plan (complex), 04 the funnel and the search on the lists (complex), 05 works from «Точки» and the card, KI-36 (medium), 06 «Изменения» with the search (complex), 07 «Удалённое» and «Вернуть» (complex). In order; 06 needs only 03. No code changed.
- The split of spec 11 § 12. Set at the borders: the switch «Изменения» / «Удалённое» comes with 07, when there is a list to switch to; the old filter buttons stay on the plan from 02 to 04; from 03 to 04 the new search is on the plan only.

## 2026-12-24 — «Спека 11» accepted (plan, search and rollback)

- `.scratch/11-plan-search-rollback/spec.md`: the two-finger gesture, the order of the plan screen, one search rule, the funnel, works from «Точки» and the card, the history of a point, «Удалённое»; seven tickets (the description had about six: «Удалённое» is one of its own). No code changed.
- Decided here and shown to the owner: «Проблемы» leaves the plan's «Этапы» and both are shared; a list hides what a filter hides, the plan shows a found point through it; the reset of filters keeps the search text; the history is shown for at most 40 found points; an old undo warns about later changes; a returned entry of a deleted day brings the whole day; the card stays open under the work form; a point merge leaves the mark `mergedInto`.
- Tried on a copy of the owner's backup: a draft of the search rule on every kind of point name, the history queries on a local PocketBase as a member (35–66 ms for one point). Every save of a pull is an event, 416 for one point, so pulls are filtered on the server.
- Not checked: the gesture on a real iPhone (ticket 01 begins with it), the speed of these queries on the NAS, the Firestore side.

## 2026-12-24 — «Описание 11» accepted (plan, search and rollback)

- `.scratch/11-plan-search-rollback/description.md` takes in ideas 017–020; clickable mockups `plan-screen.html`, `points-screen.html`, `rollback-screen.html`. No code changed.
- Owner's decisions: two fingers moving together on the drawing scroll the page and never while zooming (the owner's idea, instead of moving «⚙️» and «☁️» right under the drawing: they stay under the legend); no double tap and no «Весь лист»; the zoom buttons leave «Протяжки» too; «Этапы» shared by «Точки» and «План»; the new search rule everywhere a point is looked for.
- Changed against the ideas: idea 017 took a double tap on the drawing for existing, there is none; the drawing gets lower while points are chosen; an exact name wins over similar ones; names may be separated by spaces only.
- Not checked: the two-finger gesture on a real iPhone (only simulated touches on the mockup).
- Found: KI-36, the word «null» in the point card, to be fixed in this stage.

## 2026-12-24 — Quick fix «Правка: выпуск не ждёт перевода» (KI-25, KI-26)

- A starter pool name without English no longer fails the deploy: `tests/pool-names.js` reports it (a line in the test output, a warning annotation from its own step of `pages.yml`), `tests/catalog-en.test.js` holds only the names of the code. `docs/workflow.md`, «Self-check» step 5: the session that pushes adds the translations. This overrides «Ревью 5» (F5).
- The history test of the NAS backend has a clock that always moves on: equal `at` left the order to the random history ids (failed in 15 of 30 runs with a frozen clock, 0 after).
- Branch `claude/fix-release-translation`; tests 767; the app did not change. Accepted by the owner («Работает»), build 2026-12-24 17:53, nothing to check on the phone. Not seen: a warning on a real run (every pool name is translated).

## 2026-12-24 — Quick fix «Правка: мелочи» (idea 016, KI-21)

- The guide opens without a project (`src/app/shell.js`). A new project takes the helper of the open project instead of a fixed name (`wizard.js`, `projects.js`); the guide says so. A report without contractor and object shows the project's name (`headerParts` in `src/domain/doh.js`).
- One spelling «шилют» and «Не размеченные» in the app, the dictionaries, tests, `README.md`, `ПЕРЕЕЗД.md` and the night job's report; the plan's technical line stays in the event log only; the guide line about notes no longer advises keeping passwords there.
- Branch `claude/fix-small`; tests 766, walked in `?mem=1` at 420 px. Accepted by the owner («Работает»), build 2026-12-24 16:47.

## 2026-12-24 — Ideas 016–029 accepted: two quick fixes and stages 11–16

- How it came: the owner asked for a list of what could be added; the agent read the code and the docs, walked the app in test mode and offered 30 points, then ten more twice. The owner answered every one. `docs/ideas/016`–`029`, stages 11–16 in `docs/project-spec.md`, ADR 0026 (live page) and 0027 (photos), glossary terms marked «planned».
- Order: quick fix «Правка: мелочи» (016, KI-21), quick fix «Правка: выпуск не ждёт перевода» (KI-25, KI-26: names people add in the app no longer stop a release), then stage 11 (plan screen, search, works from «Точки», rollback), 12 (sending the report with a check, urgent to-dos with reminders, contacts), 13 (Hebrew PDF of problems, photos), 14 (live page), 15 (devices with a stock, meters of cable), 16 (Uzbek; ask first).
- The owner's own additions: «Кому решать» and lists by person or picked on the plan, the full plan inside the PDF with links, new problems on top with the date added, the hour of reminders, a stock that goes down by itself, mirrored parts of the building for the estimate of meters and its limit of 20 %, arrows that stretch and turn.
- Checked in the session: the links of a sample PDF work on the owner's iPhone, in WhatsApp's own reader too; rooms found by their walls on a made-up plan, four points of five; the search and the report rules on sample points. Not checked: anything on the owner's drawings and data.
- For later: several crews (KI-5, KI-19, KI-31, tasks for helpers), points from Excel, prices. Declined ideas are listed in `docs/project-spec.md`, "Features".
- KI-35 (two numbers in a Hebrew line of a PDF). `docs/models.md` names Opus 5.6 and Sonnet 5.6; descriptions run on Opus 5.6 with effort high (owner).
- Commits `39c678c`, `6cfbdd9`. No code of the app changed.

## 2026-12-24 — State lines moved from `PROJECT_CONTEXT.md` (stages 1–9, quick fixes of ideas 011–013 and KI-29)

Moved as they were to keep that file within its budget; the entries of each step below have the details.

- 2026-11-10: project moved onto this workflow (`docs/history.md`); `HANDOFF.md` split into these docs and removed (original at commit `44ac16d`).
- Stage 1: description, spec and slicing accepted 2026-11-10 — all Russian comments translated in this stage; 9 tickets in `.scratch/01-code-docs/issues/` (01 tools, 02 domain, 03 app core, 04–06 views, 07 drawings/scripts/config, 08 tests and Python, 09 architecture and strict checks); every ticket proves «only comments changed, built site byte-identical» with `tools/same-code.mjs` (ticket 01) and goes live without waiting for «Работает»; the owner checks once after the stage review.
- Stage 1: baseline 1,751 Russian comments in 144 files, 0 left; every one of the 127 modules in `docs/code-map.md` has an English header; the map has its architecture section; `PENDING` is gone, so `tools/code-map.mjs` and `tools/ru-comments.mjs` (and `tests/code-docs.test.js`) are strict; `tools/tohnit/__pycache__` is no longer tracked.
- Stage 1 done 2026-11-15: «Ревью 1» accepted (16 findings: 15 fixed, KI-3 deferred; no fix round), the owner checked the stage on the phone (spec 12).
- Stage 2 done 2026-11-15: «Ревью 2» accepted (15 findings, all fixed; no fix round). Output: `docs/nas-requirements.md` (the NAS document, version `11f01e9`: requirements R-…, checks A1–A14), ADR 0013 and 0014, `tools/nas-check.mjs` (checks A1–A9) with `tests/nas-check.test.js`. Checked on a local PocketBase 0.40.6 and the document's Dockerfile in Docker; through the real Cloudflare Tunnel by the NAS project on 2026-11-27 (8 pass, 3 skip). The site did not change. Details: `docs/history.md`.
- Stage 3 done 2026-11-16: «Ревью 3» accepted (6 findings, all fixed; no fix round). Management sheets: legend, update stamp «Обновлено» in E2 written on every refresh (date-only write when the data is unchanged), no pink, thin borders, sections by point type in the profile's `typeOrder`, the last tab «Итоги по шкафам» (percents rounded down, progress colours), profile ticks for sections and the rack sheet, KI-4; `STYLE_V` 7. Checked by the owner on the phone and the PC ticket by ticket; the Sheets requests were accepted by Google on the owner's file. Not checked against a real response: a profile with no points (review F1, guarded). Details: `docs/history.md`.
- Stage 6 done 2026-11-19: «Ревью 6» accepted (5 findings: 4 fixed, KI-8 deferred; no fix round). Field improvements, ideas 001–006 in 8 tickets, each checked by the owner on the phone: day off with a reason (KI-5); shared delay reasons, culprits and problems in the pool (ADR 0016, KI-6; the owner published the rules 2026-11-18); problems on points in the subcollection `problemMarks` (ADR 0017), red on the plan and in the management sheet (column «Проблема», `STYLE_V` 8); plan colours by works after the pull (idea 006: pink, OKLab gradient, pull circles; `NUMBERED_V` 4 after the review); the English and Hebrew UI translated with a coverage test (rule 12, KI-7). Details: `docs/history.md`.
- Stage 7 done 2026-11-21: «Ревью 7» accepted (2 findings, both fixed now; no fix round). Field improvements 2, idea 007 in 7 tickets, each checked by the owner on the phone: the test drawing `?mem=1&memPlan=1` (`src/domain/testplan.js`); several-value point filters with «✖ Сбросить фильтры» on every screen (`src/domain/filters.js`, `src/app/views/multifilter.js`, coding-standards rule 13); rack, type and door-configuration filters shared by «Точки» and «План» (`src/app/sharedfilters.js`), plan stages, modes, missing values and focus point (`src/domain/planfilters.js`); «Что осталось» recording several works through «Несколько работ» in one save, a pull only for the ticked cables (`remainingPreset`); English names of catalog items (`nameEn`, own names first, KI-7 catalog half fixed, KI-7 stays open for sentences built from parts). Details: `docs/history.md`.
- Stage 8 done 2026-11-24: «Ревью 8» accepted (4 findings, all fixed now; no fix round). Field improvements 3, two tickets, each checked by the owner on the phone: works not in the plan colour (idea 008: `planColour: false` on a project catalog work, dropped in `colourInfo` inside `planColor`, kept out of the pool by `PROJECT_ONLY` in `bare()`, ADR 0018, FA/C-06 in the test drawing); the plan remembers the drawing, place and zoom (idea 009: `src/domain/planmemory.js`, `pz.planView.<projectId>`, the viewer keeps the centre on resize, «Test drawing 2»). Details: `docs/history.md`.
- Stage 4 done 2026-11-28: «Ревью 4» accepted (7 findings: 4 fixed now — a refused change undone on the phone, the NAS backup's Drive copy without a clone, an accepted project's name, KI-10; KI-19…KI-21 deferred; no fix round). PocketBase storage in 15 tickets (`.scratch/04-pocketbase-storage/`, ADR 0019–0021): users write only through the route `POST /api/pm/save` (`src/domain/pbwrite.js` and its generated hook copy, rules 14–15); the NAS build (`npm run build:nas`, release `nas-build`: `nas-site.zip`, `nas-pb.zip`, `nas-jobs.zip`, `nas-site.json`, installed by the NAS within ≈ 2 min of a push); sign-in, local copy and write queue in IndexedDB `pm-pb`, reader with realtime (`src/app/pb/`); Google Drive and Sheets with the owner's client; job sources and the runner `scripts/nas-jobs.mjs`; the restore tool `scripts/pb-restore.mjs` and the way back; the rehearsal `docs/nas-move-rehearsal.md`; the phone instructions `ПЕРЕЕЗД.md`; NAS document version 2026-11-28 (2). The owner's phone works on the NAS copy (sign-in from the icon, Drive, the sheet); the move itself is stage 5. Details per ticket: `docs/history.md`.
- Stage 5 done 2026-12-11: «Ревью 5» accepted (5 findings: 4 fixed now, KI-25 kept; no fix round), the owner's phone check of spec § 6 on the NAS copy as expected (the night steps on 2026-12-12). After the move, 4 tickets: every build writes `build.json` and `node tools/nas-live.mjs` waits until the NAS serves the pushed build (ADR 0022; the address in `.nas-host` on the owner's PC); `KEEP_BACKUPS` 30; the Drive file «Автокопия данных.zip», renamed by the job (worked on the real Drive on the first night); the «Проект» line red after 2 days on the NAS copy, 4 on Firebase; the copy check «Проверка копий» (`scripts/backup-check.mjs`, `src/domain/backupcheck.js`, `.github/workflows/backup-check.yml`) every Sunday 04:17 UTC in `polevoy-backups` through its caller (kept here as `tools/check-copies.yml`), green on the real copies (18 277 documents on 2026-12-11), a failed run e-mails the owner; the memo `ВОССТАНОВЛЕНИЕ.md` for the NAS world with the NAS project's answers (report 7); ADR 0023 (no way back into Firebase); `nas-message-8.md` and `nas-message-9.md` to the NAS project. A new name in the shared pool without English stops the deploy (KI-25, kept): after the Monday pool bot look at the deploy. Details: `docs/history.md`.
- Stage 9 done 2026-12-12: «Ревью 9» accepted (5 findings, all fixed now; no fix round). Field improvements 4, idea 010 in two tickets, each checked by the owner on the NAS copy: the tabs of a management sheet keep the ids `1000 + i` through every rebuild (ADR 0024, `STYLE_V` 9); in the management drawings a click on a point's frame, circle or tag opens its row of the main sheet (`src/domain/rowlinks.js`), the marks are drawn into the page (`flat` in `src/tohnit/numbered.js`); the owner's own «PDF с номерами» unchanged. The review's fixes were not checked on the real Drive. Details: `docs/history.md`.
- Quick fix 2026-12-12 (idea 011), checked by the owner on the NAS copy (build 2026-12-12 12:40): «Несколько работ» groups works by type with an «all» box and opens from the plan, a rack and a point card too (`src/domain/batchworks.js`). 2026-12-14, checked: form buttons wrap to the next line instead of squeezing a caption.
- Quick fix 2026-12-13 (idea 012), checked by the owner on the NAS copy (build 2026-12-13 17:28): extra hours of a day — the field and its keypad in the day form, the place line of the daily report, «Отчёт за месяц» with the total, the Excel column (`src/domain/extrahours.js`); the service worker's precache file limit is 3 MiB (`vite.config.js`). The first night run on stage 9's code: the owner found the management sheet and drawings right.
- Quick fix 2026-12-13 (KI-29), checked by the owner on the iPhone (build 2026-12-13 18:20): a note has one header row that stays while the text is typed, «✓» stands in place of «🗑»; the header and tall windows stay below the status bar with the keyboard open.
- Quick fix 2026-12-22 (idea 013), checked by the owner (build 2026-12-22 16:37): the rack bars on «Проект» count a point as done when the plan makes it dark green (`readinessByCabinet` in `src/domain/plan.js`); the box of idea 008 is «Учитывать в готовности точки».

## 2026-12-23 — Review 10 accepted, stage 10 closed (checks and labels)

- `.scratch/10-checks-and-labels/review.md`: commits `a36e597..8dd17ec` (tickets 10.1–10.8) against the spec, idea 015 and the coding standards, plus the code-review skill at effort high. 761 tests at the start, 765 at the end.
- Run here: 600 random series of taps, forms, deletions and undos and 1,200 random point merges over the domain code; the owner's backup of 2026-12-23 (1,016 points) with the code before and after the stage: the same statuses, colours, report texts, Excel files and management sheets; the windows of the stage in test mode at 420 px, Hebrew too.
- Fixed now: F1 an entry changed to «Работает» left the cable red after a failed check later that day (`editedCheckTime`: a changed result or work is a check made now, `checkedAt`); F2 a fault already fixed opened again beside a newer one of its cable (`reopenFaults`); F3 «Текен хивута» was missing from the backup file; F4 «Работает» in an earlier day closed a fault marked later (`faultsAsked` takes the day of the entry); F5 the undo of «ОК» in «Откат записей» left its fault closed (`entriesUndone`). The rules are in spec 10 §§ 2.5 and 7.
- Commit `3755884`. F3, F4 and part of F5 were checked by tests only; none of the fixes on the phone. No stage is planned after this one.

## 2026-12-23 — Ticket 10.7 accepted (faults in the management sheet, the night job, the guide)

- The column «Проблема» / «בעיה»: the open problems, then the open faults in cable order, then the failed checks without details (`faultLine` in `src/domain/cablefaults.js`, `pointFaultRows` in `src/domain/checkround.js`); «Результат проверки» says «не работает» for any faulty point. Row colour, status and `STYLE_V` (9) unchanged; a project without faults gives the same sheet as before.
- The night job already read `cableFaults`: only a test (a new fault rebuilds the sheet, an unchanged project is not read). The guide describes the round in three languages; ADR 0025 `accepted`.
- A choice within spec § 8: a failed check without details names only the cables still failed (the point's label when all of them are).
- The first deploy failed on the flaky history test (KI-26), green on the rerun. Commit `b0ea910`; checked by the owner on the NAS copy, build 2026-12-23 17:34.

## 2026-12-23 — Ticket 10.6 accepted (the list of faults, the card, the rack panel, the forms)

- `src/app/views/faultlist.js` (new): «✖ Проверки с ошибками: N» of «Что осталось», the list by rack and the «Ошибки кабелей» block of the point card; rows of `faultRows` (`src/domain/checkround.js`): an open fault, a failed check without details, another failed check, a fault of a cable the point no longer has (its window shows only «✔ Решено» and «🗑 Удалить ошибку»). The card names the cable of a record; the rack panel marks each port by its own cable (`portCheck`).
- «Добавить работу», «Несколько работ» and a change of an entry to «Работает» ask before closing open faults (`newlyWorking`, `faultsAsked` in `checkrecord.js`); ✕ on the question saves nothing. Beyond the ticket: an entry changed away from «Работает» reopens the faults it closed (spec § 7).
- The owner's remark: «Шкаф» of a point card opened over the list and the fault window showed the rack behind them. `closeAllModals()` in `ui.js` closes every window first, asking about unsaved marks.
- KI-34 (the screen translation may change the owner's own text). Commits `b0ae17c`, `3782b5d`; checked by the owner on the NAS copy, build 2026-12-23 17:06.

## 2026-12-23 — Ticket 10.5 accepted (the fault window)

- `src/app/views/faultwindow.js` (new): the window «Ошибка» (spec 10 § 4). The checks window passes `save`, `solve`, `remove` (its line of the last record, «↩ Отменить», the next cable); without them the window writes by itself and shows «Карточка точки» and «Показать на плане» — for ticket 10.6. `src/domain/cablefaults.js`: `toggleCut`, `swapWires`, `toggleShort`, `swapGroups`, `contactOf`, `marksLine`, `WIRE_COLOURS`, `wiringStdOf`.
- `ui.js`: `openModal` takes `mayClose` (asked on ✕ and on a click outside), a select of `formModal` takes `noEmpty`. Project form: «Текен хивута» (`project.wiringStd`). Coding standard 16: a plain hyphen between numbers in Hebrew.
- Beyond the letter of spec 10: a tap swaps the wires, not the contacts, so a cycle follows the wire tapped; the Hebrew line gives swapped wires as groups («1-2-3»); the question of «Удалить ошибку» mentions the check only when one goes with the fault; «ошибка удалена» in the checks window can be undone; taps in the first 400 ms after opening are ignored (a double tap on «Ошибка»). The guide lines come in ticket 10.7.
- Checked in test mode at 420 px (every kind of mark, both standards, a double point, «Решено», removal, undo, unsaved marks, the dark theme, the light theme in Hebrew, the window without the checks window), then by the owner on the iPhone, build 2026-12-23 16:23.

## 2026-12-23 — Ticket 10.4 accepted (the checks window)

- `src/app/views/checkswindow.js` (new): the window «Проверки/Шилют» from «Точки» (spec 10 § 3). After a save it goes on only when the context shows the record (`inContext` in `checkrecord.js`, at most 1.5 s). «Ошибка» records a failed check without details until ticket 10.5.
- `src/domain/checkday.js` (new): `dayRows`, `windowRow`, `windowRecords`; `export.js` uses the same grouping. `src/app/views/checkdaylist.js` (new): the list behind a day row, ✕ and «Время за день» (`removeEntryOps`, `dayTimeOps`). `checkItem` also gives `short` and `have`.
- Beyond the letter of spec 10: the button that removes a record says «Снять запись» («Снять» is translated as «Clear»); «Осталась только эта точка» when «Дальше» has no other point; «Нажмите на точку в списке» without a drawing; ✕ mentions the fault list only when the cable has an open fault; the number of records of a day counts rows; the undo line stands right under the buttons, «Порядок» below it. In Hebrew a rack and its number have a word between them, otherwise they swap places. The guide lines come with 10.7.
- Checked in test mode at 420 px (both orders, a double point, undo, taking back, ends of a rack and a type, lists without a drawing, the day, dark theme, light theme in Hebrew) and on a local PocketBase with two users offline (one day, both cables kept, the same cable one entry); then by the owner on the iPhone, build 2026-12-23 15:58.

## 2026-12-23 — Ticket 10.8 accepted (time in hours and minutes, idea 015)

- `src/domain/timepad.js` (new): stored minutes ↔ the boxes «часы» and «минуты», the keys, folding of minutes over 59, 0 = no time, nothing typed keeps the stored value. `src/app/views/timepad.js` (new): `timeField(value, title, onChange)` — the field and its window; ticket 10.4 uses it for the day's time of «Шилют».
- The entry form (`views/doh.js`): «Время» and «⏱ Задержка: время» are that field; the toast is «Укажите время»; the guide line and the translations follow. «Дополнительные часы» keep their own keypad (no shared code: the key rules differ).
- A choice within the idea: tapping the already chosen box starts it over, as choosing the other one does.
- Checked in test mode at 420 px (the owner's steps, computer keys, an old entry of 1500 minutes, clearing with 0, a pull split by cable kind, the light theme in Hebrew); the owner checked on the iPhone, build 2026-12-23 15:20.

## 2026-12-23 — Ticket 10.3 accepted (the round, the taps, the shared drawing module)

- `src/domain/checkround.js` (new): `readyForCheck`, `checkItem`, `checkMarkColour`, `nextPoint` → `{ item, skipped }`, `roundEnd` (what the messages of spec 10 § 3.7 need). `src/domain/checkrecord.js` (new, not in `index.js`: `problems.js` has its own `solveOps`): the six operations → `{ ops, undo, at }`, `canUndo`, `dayForTap`, `freePorts`, `reopenFaults`. `info.cables7.last` — the journal row that decides each cable.
- `releaseChecks` in `views/doh.js` replaces `releasePorts`: also reopens the faults the removed entries had closed; «Откат записей» calls it too, for an undone day as well.
- `src/app/views/plandraw.js` (new): opening a sheet, frames, tags, pull circles and the tap, moved out of `planmodal.js`; `pullview.js` uses it. The test drawing has 22 points, five of them ready for checking, B-05 with a fault.
- Beyond the letter of spec 10: a day created by a tap stays when the tap is undone or taken back (another phone may have written into it); a day `d<date>` moved to another date also gives a random id; the undo compares contents, not only `updatedAt` / `updatedBy` (phone clocks differ), and puts back only the fields the tap wrote; «Удалить ошибку» removes the failed window checks of every day the fault was saved on; «С ошибками» counts what the message names (rack and type, type, or drawing); an open fault does not show a point that has neither the check nor the label work.
- Checked in test mode at 420 px (the plan, doors, selection, adding a point, «📍 На чертеже», «Протяжки»; a deleted entry, day, point of an entry and an undone creation reopen the fault), then by the owner on the iPhone.

## 2026-12-22 — Ticket 10.2 accepted (reports of checks)

- `src/domain/doh.js`: `entryLine` stays the text in the app and in `snap`, new `reportLine` without the result; `checkUnits` and `checkCount` count a day's checks by different units (also in `monthSummary`); an entry of the checks window prints its minutes, zero too. `reachedCables` (`compose.js`), `cableShortName` (`rack.js`). `export.js`: one row per work and result for window entries; the history names the cables of a point that has several.
- `monthSummary` and `monthReportRu` / `He` are not shown by any screen: «Отчёт за месяц» lists only days and places.
- An old point without composition counts its cable check by cable (spec 10 § 6.2), before it was one per point; the owner has no such points. The guide lines come with 10.7.
- Checked on a copy of the owner's backup of 2026-12-22: check counts 14 = 14 and 36 = 36, all 76 report texts, the month summaries and the Excel sheets the same as before.

## 2026-12-22 — Ticket 10.1 accepted (a cable has its own state)

- `src/domain/cablefaults.js` (new, no imports): `cableStates`, `badWorksOf`, `checkResultOf`, `cableWorksOf` (the check and label works of a point, no work id named). `buildContext`: rows with `idx`, `at`, `entryId`; `faultsByPoint`. `pointInfo` and `composedInfo` give `badWorks` and `cables7`. KI-30 fixed for old records too: nothing is stored, no migration. The guide says that another check does not clear «Неисправна».
- `cableFaults` in `COLLECTIONS`, the backup, the import, the history («Ошибка кабеля»), the point merge and `NEED` of the night job; the golden files of `tests/server-jobs.test.js` got the empty list.
- Beyond the letter of spec 10 § 1: an open fault makes the point «Неисправна» also when its cable or the check work is gone from the point; a check entry that names devices covers only the cables of those devices (as before the stage); two label rows naming the same port count it once.
- Merge (`cableMover` in `src/domain/merge.js`): `portIdx`, `portQty`, `shStuck` and faults (closed ones too) move by cable. Ordinary check and label entries that cover only some cables of the kept point get a `portIdx` as well, so a failed check of one single is not hidden by the good check of the other; so an entry with `portIdx` is not always a window entry (`src: 'checks'` tells). A double made from singles without their own cables gets the count by its label. Left: KI-32 (rows of «Правка»), KI-33 (a double with too few cables).
- Checked on a copy of the owner's backup of 2026-12-22: 1,016 points of both projects, the same statuses, plan colours, offered works and report texts as before the ticket. On a real PocketBase: a fault written through the write route, seen by a second member, read back by an empty phone (`tests/pb-backend.test.js`).

## 2026-12-22 — Idea 015 accepted (time in hours and minutes)

- `docs/ideas/015-time-in-hours-and-minutes.md`, filed into stage 10: «Время», «⏱ Задержка: время» and the day's time of «Шилют» open the app's own window with the boxes «часы» and «минуты»; still stored in minutes, so reports and Excel do not change. «Дополнительные часы» stay as they are (owner). Stage 10 was sliced while the idea was being written, so this session added its ticket: 08, medium, done before 04, which now waits for it. The Next step is still «Тикет 10.1»; 08 is in the order after it.

## 2026-12-22 — «Тикеты 10» accepted (seven tickets)

- `.scratch/10-checks-and-labels/issues/`: 01 data per cable and statuses (complex), 02 reports (medium), 03 rules of the round, operations and the shared drawing module (complex), 04 the checks window and its day row (complex), 05 the fault window (complex), 06 the list, card, rack panel and ordinary forms (medium), 07 the management sheet, night job and guide (medium). 02 and 03 follow 01; 04 needs both; then in order.
- Changed against spec 10 § 14: the drawing module of D13 moved from 04 to 03 (04 gets smaller, 03 gets an owner check: «План» works as before); the walk of two phones offline moved from 01 to 04 (nothing to tap before it); the coding rule on the plain hyphen (D9) comes with 05, where wire numbers first show.

## 2026-12-22 — «Спека 10» accepted (checks and labels)

- `.scratch/10-checks-and-labels/spec.md`, seven tickets proposed; ADR 0025; KI-31 (two devices starting one day offline make two days); terms «Cable index» and «Window entry» in `CONTEXT.md`. No code changed.
- Decided: a tap in the checks window is an ordinary entry of its own (one point, one cable, a fixed id), shown in the day as one line per work and result; a fault is a record of the new subcollection `cableFaults`, and an open one keeps the point «Неисправна» whatever is recorded later (KI-30); the report counts different cables of a day and has no results, `snap` keeps them; Hebrew wire numbers are written with a plain hyphen.
- Owner's decisions: «Шилют» of the window goes to the report as time, «Шилют 0 мин», and the owner writes the day's minutes there in the evening (offered: pieces, no number, no line); the Hebrew words of a fault for the sheet are right.
- Added by the agent and accepted with the spec: «Удалить ошибку» for a fault marked by mistake; a fault saved from the checks window records today's failed check, from the list it does not; a second press within 400 ms is ignored.
- Checked on a copy of the owner's backup: 173 of 201 and 57 of 393 cat7 points are ready for the window; counting by cable gives today's numbers on every day with checks; no «Не работает» in either project, so no old report changes.

## 2026-12-22 — «Описание 10» accepted (checks and labels)

- `.scratch/10-checks-and-labels/description.md` takes in idea 014; mockups `checks-window.html` and `fault-list.html` added, `fault-window.html` also shows the window as opened from the list. No code changed.
- Owner's decisions: a rack filter and the mark «📦 есть шилют» in the checks window; the button on «Точки» only; the ordinary «Проверка» entry stays for the whole point. Offered and not chosen: keeping the screen on, a «⚠» mark for open problems.
- Changed against the idea: the undo is a line under the buttons, not a pop-up; one rule for moving on (every cable has a result and the labels are stuck); taking back a record of an earlier day asks first; messages use the type's own name; the rack panel shows the check per port.
- Found for the spec: `entry.pointIds` is written whole, so two devices adding to one entry offline lose points; `changedSince` would mark every old failed check once the report text loses «(не работает)»; the starter work «Шилют» is measured in minutes.

## 2026-12-22 — Idea 014 accepted (checks and labels on the plan), stage 10 opened

- `docs/ideas/014-checks-and-labels.md`: the window «Проверки/Шилют» with the plan and the automatic move to the next point, the RJ45 fault window, «Проверки с ошибками» in «Что осталось», the setting «Текен хивута»; the daily report gets the count of all checks without results (owner), the management sheets get the fault details in Hebrew (owner). Mockup of the fault window: `.scratch/10-checks-and-labels/mockups/fault-window.html`. Found on the way: KI-30. Next step: «Описание 10».

## 2026-12-22 — The deploy is green again (KI-25)

- The deploys of 2026-12-15, 2026-12-21 and 2026-12-22 failed on the pool text «Нет таалот» without English; added «No cable tray» (`src/i18n/src/20-filters.json`); it went to `main` with the quick fix below.

## 2026-12-22 — Fix: readiness by rack counts the same works as the plan colour (idea 013)

- The bars on «Проект» count a point as done when `planColor` gives it dark green: `readinessByCabinet` moved to `src/domain/plan.js`, `isFinished` removed. The box of idea 008 is now «Учитывать в готовности точки» (mark «· не в готовности»), the field stays `planColour`. KI-28 closed: the weekly copy check runs, hours late. Commit `dafcded`; checked by the owner («Работает», build 2026-12-22 16:37).

## 2026-12-22 — Idea 013 accepted (readiness by rack as on the plan)

- `docs/ideas/013-readiness-as-on-plan.md`: the bars «Шкаф FA — 2 из 171» on «Проект» count a point as done when the plan's rule makes it dark green (no unticked works, no open problem); the box of idea 008 becomes «Учитывать в готовности точки», one for both. The table by type, reports and management sheets stay. The owner chose one quick fix instead of a stage; it is the Next step.

## 2026-12-14 — Fix accepted: the buttons under a form keep their captions whole

- On the iPhone «Сохранить всё» of «Несколько работ» was squeezed by «Одна работа с подробностями» and its text ran out of the button. All form buttons now wrap to the next line instead (`.formbtns`, `src/style.css`). Checked by the owner on the iPhone, build 2026-12-14 13:55 (commit `0725c86`).

## 2026-12-13 — Fix accepted: the note header and tall windows (KI-29)

- Checked by the owner on the NAS copy, build 2026-12-13 18:20 (commit `aafc09c`). No stage and no fix is waiting: «дальше» asks the owner what is next.
- The session had first answered «дальше» from a checkout that was not fetched and missed the Next step; `git fetch` comes before reading `PROJECT_CONTEXT.md`.

## 2026-12-13 — Fix: the note header and tall windows under the status bar (KI-29)

- A note has one header row, always visible; «✓» (mousedown cancelled) stands in place of «🗑» while a field has the focus, the «✓ Готово» row is gone. With the keyboard open `.noteed` and `.sheet` keep the room of the status strip. Guide line and its translations changed. Tests 664; checked in the browser at 402 × 874 with a simulated strip of 59 px and visible height 530 px; the real iPhone keyboard waits for the owner's check.

## 2026-12-13 — KI-29 accepted (the top of a note under the status bar)

- From the owner's screenshot of a new note, filed as a bug, not an idea: with the iPhone keyboard open, the title and «✓ Готово» of a note and the head of tall windows are under the status bar. The owner chose one header row that is always visible (it replaces hiding the title while typing, `3c2536a`), the windows in the same fix, and the fix as the Next step.

## 2026-12-13 — Fix accepted: extra hours of a day (idea 012)

- New `src/domain/extrahours.js` (value, word by the number, report addition, keypad rules) and `src/app/views/hourspad.js` (the field and its keypad); `days.extraHours`, no migration. The addition is in `headerParts`, so every report text gets it; «Отчёт за месяц» ends with the total; the list of days, the month card and the Excel column «Доп. часы». `tests/extrahours.test.js`; tests 664.
- The build failed on the way: the main chunk was 5 KB under workbox's 2 MiB precache limit; `maximumFileSizeToCacheInBytes` is now 3 MiB.
- KI-28: the first scheduled «Проверка копий» (2026-12-13 04:17 UTC) had not started 13 hours later.
- Checked by the owner on the NAS copy, build 2026-12-13 17:28 (commit `2267493`); idea 012 is done. The owner also found the management sheet and drawings right after the first night run on stage 9's code.

## 2026-12-13 — Idea 012 accepted (extra hours of a day)

- `docs/ideas/012-extra-hours.md`: «Дополнительные часы» in the day form («−» / «+» by 0.5 and the app's own keypad), added to the place line of the daily report in three languages and of «Отчёт за месяц», with the month's total. The owner chose one quick fix instead of a stage; it is the Next step.

## 2026-12-12 — Fix accepted: several works at once from the plan (idea 011)

- «Несколько работ» groups the works by type with an «all» box (not for «Перетяжка», «Перенос», «Доп. работа»), shows how many points wait for each work, and opens from the plan, a rack and a point card too; «Одна работа с подробностями» leads to the one-work form. New module `src/domain/batchworks.js`, `tests/batchworks.test.js`.
- Also fixed on the way: a pull of «Несколько работ» wrote an already pulled point of the old scheme (no composition) again.
- Checked by the owner on the NAS copy, build 2026-12-12 12:40 (commit `9dcfae6`); idea 011 is done.

## 2026-12-12 — Idea 011 accepted (several works at once from the plan)

- `docs/ideas/011-several-works-from-plan.md`, from the owner's voice note: «Несколько работ» grouped by work type with an «all» box, opened also from the plan, the rack and the point card; the one-work form behind «Одна работа с подробностями». The owner chose one quick fix instead of a stage; it is the Next step.

## 2026-12-12 — Review 9 accepted, stage 9 closed (field improvements 4)

- `.scratch/09-field-improvements-4/review.md`: commits `3463a23..e14694d` (tickets 9.1 and 9.2) against the spec and the coding standards, plus the code-review skill at effort high. 646 tests at the start, 648 at the end.
- Run here: 24 random projects against a simulated Drive and Sheets, 5,280 row links followed, none wrong; the app's fingerprint holds at night; the owner's own «PDF с номерами» byte-identical to the code before the stage; 11 unusual PDFs flattened without a pixel of difference; «🔄 Обновить всё сейчас» and «📁 Разложить файлы на Диске по папкам» in the app with Google stubbed.
- Fixed now: F1 the Hebrew legend was a view into MuPDF's memory and could die before it was opened, so some management drawings failed to build (`legendhe.js`); F2 «📁 Разложить файлы на Диске по папкам» moved the management sheets out of their shared folder (`organizeDrive`); F3 a move refused by Drive was recorded as done (`moveInto` answers `null`, `syncTable`, `syncRackTable`); F4 a sheet created before a failure was forgotten and the next press made a second one (`updateManagersFolder`); F5 no row links to a sheet still empty after such a failure. F2–F4 are older than the stage.

## 2026-12-12 — Ticket 9.2 accepted (row links in the management drawings)

- `src/domain/report.js`: `pointRows` on every sheet (point id → row, not in the hash), `nightlyOn` shared with the night job. New `src/domain/rowlinks.js`: `rowLinks` (links only while the main sheet is in the folder and refreshed every night), `withRowLinks`, `managerExtra` (`MANAGER_V` 1: every management copy is rebuilt once). `NUMBERED_V` stays 5: the owner's own files keep their fingerprints.
- `src/tohnit/numbered.js`, option `flat`: our marks are baked into the page with their layers, the drawing's own annotations and links kept; links over the frame or circle, then over the tags; the blue Hebrew line in the legend. The result is now a copy, not a view into MuPDF's memory. Callers: `updateManagersFolder` (takes the sheets' fresh patches by hand, so the first press already links) and `updateProjectNumbered`.
- Guide line in three languages, KI-27 (links of a downloaded copy go off after points are added), KI-4, CONTEXT.md **Row link**.
- Tests 646. Checked: 14 clicks in Chrome and Edge (frame, circle, tag, rotated page) with «Back» each time; flattened pages equal today's pixel by pixel; «🔄 Обновить всё сейчас» driven in the test mode with Google's network calls stubbed (`?mem=1` taken off the address after the start, so the upload runs). Live on the NAS (build 2026-12-12 07:24, commit `fae2eac`); the owner checked it with real Google: «Работает».

## 2026-12-12 — Ticket 9.1 accepted (fixed tab ids of the management sheets)

- `src/domain/report.js`: every sheet of `buildReport` has `sheetId` `1000 + i`, the rack sheet last, not in the hash; `STYLE_V` 9, so every management sheet rebuilds once. `src/app/managers.js`, `rebuildSheets`: one batch — temporary tab `999`, old tabs deleted, new ones added under their ids with the final titles, the temporary tab deleted, formatting; no random ids and no rename step. ADR 0024.
- Tests 638. In `?mem=1&memPlan=1` the request to the Google stub has that order and the same ids after a data change. Live on the NAS (build 2026-12-12 07:04, commit `d2074b5`); the owner checked it: «Работает».

## 2026-12-12 — Slicing 9 accepted (two tickets)

- `.scratch/09-field-improvements-4/issues/`: 01 fixed tab ids of the management sheets (medium), 02 row links and marks drawn into the page in the management PDFs (complex, blocked by 01). Both follow spec 9; no new decision.

## 2026-12-12 — Spec 9 accepted (row links in the management PDFs)

- `.scratch/09-field-improvements-4/spec.md`: two tickets — 01 fixed tab ids of the management sheets (`1000 + i`, temporary tab `999`, one batch, `STYLE_V` 9, ADR 0024), 02 row links and flattened marks in the management PDFs.
- Owner's decision: the marks of the management copies are drawn into the page («Впечатать»): in Edge an annotation tag swallows the click and every mark shows a comment icon. The hover text «FC/B09 — Камера» goes, the layers stay; the owner's own «PDF с номерами» do not change.
- Changes to the description and the idea: the URL has `?gid=<id>#gid=<id>&range=<row>:<row>` (without `?gid=` the browser's «Back» stays on the sheet); rows by point id, not label; the tag is clickable too; links only when the main sheet is really in the folder and its nightly refresh is on; in a browser's reader the sheet opens in the same tab.
- Checked: deleting and re-adding tabs with the same ids in one batch, twice, on the owner's test sheet through Google's API Explorer (the owner gave the access); the clicks in Chrome 158, Edge 158 (Adobe engine) and pdf.js 6.5; flattening with MuPDF pixel for pixel, layers kept, the drawing's own annotations set aside. Not checked: Acrobat Reader as a program, Firefox itself, Preview.
- With the owner: delete the test sheet «Тест 9 — можно удалить», revoke the access of Google APIs Explorer.

## 2026-12-11 — Description 9 accepted (field improvements 4, idea 010)

- `.scratch/09-field-improvements-4/description.md`: idea 010 taken in — a click on a point in a drawing of the management folder opens the main management sheet «Для руководства» on its row; the idea's status points to the description.
- Owner's decisions: the Hebrew legend line «לחצו על נקודה כדי לראות את הנקודה בטבלה» (Russian source «Нажмите на точку, чтобы увидеть её в таблице»); the target is ordinary PDF readers (Chrome, Edge, Firefox, Adobe Acrobat Reader, Preview where possible), not Google Drive's own viewer, which already leaves out part of the marks; no other wishes for stage 9.
- Agent's decisions, agreed: `STYLE_V` +1 so every management sheet is rebuilt once with stable tab ids; no `NUMBERED_V` bump — the link data goes into the fingerprint of the management copies only, so the owner's own «PDF с номерами» are not rebuilt; KI-4 (an editor's sort) stays open and its entry will say the links are off in the same window; the rack and labels table keeps its own `rebuildRackSheets`.
- `docs/project-spec.md` stage 9 updated (ordinary readers; sheets rebuilt once). Next step: «Спека 9».

## 2026-12-11 — The NAS project's report 8 taken in («Отчёт NAS 8»)

- `.scratch/05-nas-move/nas-report-8.md` (answer to `nas-message-9.md`): the agent's log of 2026-12-10 01:30 UTC has the Drive rename line «Автокопия данных (обновляется каждые 2 дня).zip» → «Автокопия данных.zip»; the next night uploaded straight into the new name; both jobs `ok: true`. The Drive warning of review 5 F1 keeps `ok: true`, so the NAS project's Telegram watcher stays quiet on it, as it should.
- `ВОССТАНОВЛЕНИЕ.md` § 3.11 corrected from the report: a routine UGOS update waits for the NAS project's monthly session, a security fix the owner installs alone at once; never in the agent's job hours, 00:00–02:30 and 07:15–08:00 UTC (Israel winter 02:00–04:30 and 09:15–10:00, summer 03:00–05:30 and 10:15–11:00); right after it the owner runs the NAS health check on the PC (`python tools/nas.py check`, the NAS project's guide), a NAS session only when it is not green. The rest of the memo's § 3 changes confirmed by the NAS project.
- The NAS project's watcher of «Проверка копий» will be built in its stage 5 as our message 9 described (newest completed run of any event, 🟡 once per run id, 🟡 for no run in 8 days, token «Actions: read-only»); a `simulate: broken` trial of ours will reach the owner's Telegram too. Nothing needs code here.

## 2026-12-11 — Review 5 accepted, stage 5 closed (after the move to the NAS)

- `.scratch/05-nas-move/review.md`: commits `445f355..57003d3` (tickets 5.1–5.4, the Drive retry quick fix, NAS message 8 and report 7) against the spec, the coding standards and report 7; the code-review skill at effort xhigh, then the spec pass. 636 tests at the start and the end (four extended), both builds, code map and Russian-comment checks clean.
- Run here: `nas-live` against the real NAS green (build `2026-12-09 07:34`, commit `57003d3`, schema 2); the copy check on a fresh clone of `polevoy-backups` (scratchpad) green — 18 277 documents restored and equal, the NAS's first nights `2026-12-10_0130` and `2026-12-11_0130` — and red with `broken` (one difference); the caller in `polevoy-backups` equals `tools/check-copies.yml`; the stale line on the Pages build in `?mem=1` (3.9 days plain, 4.5 red).
- Fixed now: F1 a network failure of the Drive description/rename request after the upload is a warning («… (нет связи) …»), not a failed `backup` (`scripts/drive-backup-lib.mjs`; ticket 5.2 had kept the failure); F2 `nas-live` reports a served build with a failing `/api/pm/info` as «serves the new site but /api/pm/info does not answer…», not «did not install»; F3 its scrubber hides every parent domain of two or more labels (a `.co.il`-style host; the real one is not affected); F4 `ВОССТАНОВЛЕНИЕ.md` from report 7: § 3.9 the SSD (the app is down about half a day, PocketBase runs from it; no new secrets while the disk mirror lives; the NAS project's guide by ≈ 2027-02-22), § 3.11 UGOS updates installed by the owner by hand with the NAS project in the daytime, § 3.12 Telegram at 85 / 95 / under 80 %, § 3.1 Healthchecks.io after ≈ 15 minutes, § 5.4 UGREENlink stays off, § 1 the next drill ≈ 2027-02-22. Deferred: F5 KI-25 kept (the deploy test keeps the pool's names English; sessions meet a red deploy before their report).
- The owner's phone check of spec § 6 on 2026-12-11, steps 1–6 as expected: the build line, «Тест NAS» with points offline and back («Ждут отправки» 0), the phone and the PC browser in step within seconds, the management sheet refreshed, Google Drive holds only «Автокопия данных.zip» of that day — the job's rename worked on the real Drive. The night steps on 2026-12-12 (the owner comes back only if something is wrong); the helper step waits for a helper.
- `nas-message-9.md` for the NAS project: read `conclusion` of the newest completed run of `check-copies.yml` (no artifact, no status file; a manual `broken` run is red on purpose and followed by a green one), the first nights and the Drive rename, the memo changes for them to correct; the requirements document stays at version 2026-12-09.

## 2026-12-09 — Ticket 5.4 done, checked by the owner (the memo, ADR 0023, the NAS message)

- Commit `6d1db99`. `ВОССТАНОВЛЕНИЕ.md` rewritten: § 1 what is where (the table of copies, the weekly copy to the owner's PC from the NAS project's guide, the old icon to delete), § 2 whom to ask, § 3 «что делать, если…» in 14 sections (3.4 the failed copy check, named by the check's summary), § 4 the monthly look, § 5 the account steps (Google, GitHub with e-mail for failed workflows, Cloudflare and the domain, UGREEN), § 6 developer commands (the restore tool, tried on the newest real copy: the plan run), `server-restore.mjs` as an untested last resort, the old Firebase text left to git (last version `da7d2dc`), § 7 what is outside. `ПЕРЕЕЗД.md`: a record of the move, § 6 items 4–5 and § 7.3 replaced by a pointer, the old icon may be deleted.
- ADR 0023 (no way back into Firebase; prevention instead) and ADR 0019's status; `docs/nas-requirements.md` version 2026-12-09 (R-MOVE-2, § 12), its byte budget in `tests/nas-check.test.js` 34,000 → 35,000; `nas-message-8.md`; CONTEXT.md «Memo» and «Restore tool»; README line; KI-15 fixed, KI-16 closed as not needed, KI-26 added.
- Decided in the ticket: the facts of the weekly copy (shortcut «Копия NAS», drive `H:`, 8 weeks, the guard's «подозрительно много перемен») come from the ticket text, not from the NAS project's guide, which is not in this repo; the NAS project is asked to confirm. The question about the guard stopping on the ordinary cleanup is repeated in `nas-message-8.md` § 5.
- The deploy of the previous commit failed once on `tests/pbbackend.test.js` (edge case 21), green on the PC and on the next run: KI-26. Tests 636.

## 2026-12-09 — Ticket 5.3 done, checked by the owner (the weekly copy check)

- Commit `cdaf2e5`. `src/domain/backupcheck.js`: the six checks (fresh within 30 h, `source` pocketbase, files parse and «ИТОГ.json» matches, the restore, not smaller than the copy ≥ 6 days older — more than 10 % and more than 20 live documents, history left out — and the GitHub sizes) and the Russian summary; e-mails in keys shown as «<почта>», at most 20 difference lines. `scripts/backup-check.mjs`: a throwaway PocketBase (`startPocketBase`, `users: false`), `writeRestore` + `countCheck` + `verifyRestore`, `PM_CHECK_SIMULATE=broken` changes one record before the compare, exit 0 / 1 / 2. `.github/workflows/backup-check.yml` (only `workflow_call`, PocketBase cached by `PB_VERSION`, the fetch never fails the step so a missing binary reaches the check as «⚠️ Проверка не запустилась»); `tools/check-copies.yml` copied to `polevoy-backups/.github/workflows/check-copies.yml` (commit `b1c645e` there; nothing else touched). The summary texts are marked not-UI in `src/i18n/not-ui.json`. Tests 636.
- Decided in the ticket: a red check wins over a part that could not run (exit 1, the reason still shown); a full copy that does not parse is check 3's, check 2 looks only at the parsed ones; a missing «ИТОГ.json» is red in check 3; a repository under 0.1 GB is shown in MB; a failed server start is «could not run», not a red check 4.
- Self-check on a copy of the real `polevoy-backups` (scratchpad): green, and red with `broken`; then in GitHub the manual run `48243369752` green, the `broken` run `48243493584` red with one difference; the week-earlier folder compared was a Firebase one (2026-12-02_0600). The first scheduled run is Sunday 2026-12-13 04:17 UTC.

## 2026-12-09 — Quick fix: repeats of the Drive upload («Правка: повтор загрузки на Диск»)

- Asked by the NAS project (its KI-53): on 2026-12-09 at 01:30 UTC Google answered HTTP 500 «Unknown Error» to the zip upload and the whole night `backup` failed; the same build `ccfc76a` uploaded fine by hand 4 hours later.
- `scripts/drive-backup-lib.mjs`: `retrying` repeats a request after 5, 20 and 60 s on 5xx, 429 or a network error (4 tries, about 1.5 minutes); all three Drive requests of `uploadDriveBackup` go through it; each repeat is a `::notice::` line in the log, a failure that stays names the step and the number of tries. 4xx is not repeated. Tests in `tests/nas-jobs.test.js`.
- Not proven here: a real Google 5xx — the first night it happens on the NAS.

## 2026-12-09 — Ticket 5.2 done, checked by the owner (small fixes)

- Commit `da7d2dc`. `KEEP_BACKUPS` 30 (`scripts/server-backup-lib.mjs`); `scripts/drive-backup-lib.mjs`: `DRIVE_FILE_NAME` «Автокопия данных.zip», `OLD_DRIVE_FILE_NAMES`, `uploadDriveBackup` returns `{ name, notes }` (rename in the description's metadata change, a refused rename or description is a warning, both names → the new one used and the old one left); `nas-jobs.mjs` and `server-drive-backup.mjs` log the notes and the real name; `backupAge` and `BACKUP_STALE_DAYS` in `src/domain/sync.js` used by `autoBackupLine`; new name in `ПЕРЕЕЗД.md`, `ВОССТАНОВЛЕНИЕ.md` (also «каждую ночь» in its table) and `server-backup.yml`. KI-22, KI-23 fixed. Tests 619.
- Decided in the ticket: the guide line «Копия делается и сама на сервере раз в несколько дней» lost «раз в несколько дней» (true on neither copy) — one translation key changed, no new string; metadata-change errors thrown by the network (not an HTTP answer) still fail the run, as before.
- Self-check: `?mem=1` on the Pages build red after 4 days (3.9 not, 4.5 yes); the NAS build on the local PocketBase red after 2 days (1.5 not, 3 yes). Not proven here: the rename on the real Drive (the key is only on the NAS) — the first night after the release.

## 2026-12-08 — Ticket 5.1 done, checked by the owner (checks on the NAS)

- Commit `ccfc76a`. Both builds write `build.json` (`vite.config.js`; `PM_BUILD_STAMP`, `PM_BUILD_COMMIT` for `tools/same-code.mjs`); new `tools/nas-live.mjs` with `tests/nas-live.test.js` and `tests/build-info.test.js` (two real builds); ADR 0022, `docs/workflow.md` (self-check step 5, where the owner checks, the build line first). The owner saw build `2026-12-08 18:13` in the icon «Проекты дом».
- Decided in the ticket: the scrubber also hides the parent domain (certificate errors name it); when the wait ends the line tells the last answer that came, «does not answer» only when none did; a newer build with a higher schema is green.
- Found: every deploy had failed since the pool bot's commit of 2026-12-07 22:31 UTC (five «Проблемы» texts without English); translations added, the cause is KI-25, a quick fix was proposed. Docs-only sessions did not see the red deploy.
- For «Ревью 5»: the hand-written part of `docs/code-map.md` was already over its 10,000-byte budget before this ticket.

## 2026-12-08 — Tickets 5 accepted («Тикеты 5»)

- Four tickets in `.scratch/05-nas-move/issues/`, the split of spec § 12 unchanged, done in order: 01 checks on the NAS (medium), 02 small fixes (medium), 03 the weekly copy check (complex), 04 the memo, the account steps and `nas-message-8.md` (medium).
- Added by the slicing: ticket 03 pushes to `main` before the caller goes into `polevoy-backups` (it points to `@main`; Actions there allow reusable workflows, checked); `runRestore` returns no differences, so the check uses `verifyRestore`; ticket 04 keeps the failed-check section of the memo at § 3.4, which the check's summary names.
- Added later the same day: ticket 04 also puts the NAS project's weekly copy to the owner's PC (`H:\NAS-copy`) into the memo. Found while helping with it: its mass-change guard stopped on the ordinary cleanup of old daily folders (489 of 1363 files, all of 2026-11-21…24); nothing was wrong on the NAS, the fix belongs to the NAS project.

## 2026-12-08 — Spec 5 accepted («Спека 5»)

- `.scratch/05-nas-move/spec.md`; `docs/project-spec.md` stage 5 and the stage table: ≈ 8 sessions (the slicing step was not counted before).
- Checks on the NAS (ADR 0022 in ticket 5.1): both builds write `build.json` (version, build, commit, backend); `tools/nas-live.mjs` reads it and `/api/pm/info` from the NAS until the pushed commit (or a later one containing it) is served; the host lives in a git-ignored `.nas-host` of the main checkout, never printed. Where each kind of change is checked: the app on the NAS, jobs the next morning, Pages/Firebase-only changes by the self-check alone.
- The weekly copy check: GitHub Actions of the private `polevoy-backups`, Sundays 04:17 UTC, a caller file there and the reusable workflow `backup-check.yml` here; six checks (fresh, from the NAS, readable, restores and compares in a throwaway PocketBase, not shrunk against a week earlier, fits GitHub); a failure e-mails the owner; a `broken` trial run proves the e-mail.
- Small fixes: `KEEP_BACKUPS` 30; the Drive file «Автокопия данных.zip», renamed by the job in the same metadata call as the description (a refused rename only warns); the stale line red after 2 days on the NAS copy (`backupAge` in `src/domain/sync.js`), 4 on Firebase.
- The memo: one `ВОССТАНОВЛЕНИЕ.md` with «что делать, если…» per failure row, a monthly 2-minute look and the account steps (Google, GitHub with failed-workflow e-mail, Cloudflare with the domain's renewal, UGREEN); no account status in the public repo. `nas-message-8.md`: the way back dropped, the release, the weekly check, questions (agent SSD, auto-updates, disk-space alert, TCP 443, UGREEN remote access, whether alerts run outside the NAS).
- Decided with the owner: the NAS-lost case (fire, theft) is not considered. Found while specifying: a restore onto a new server gives users new ids, so writes waiting on phones stay unsent — KI-24, not planned (PocketBase 0.42.3 accepts a given user id, checked locally).

## 2026-12-08 — Description 5 accepted («Описание 5»)

- `.scratch/05-nas-move/description.md`; `docs/project-spec.md` stage 5 rewritten to it (≈ 7 sessions).
- The owner's wish replaced the planned way back into Firebase (difference-only restore, resume, rehearsal): think through what can go wrong on the NAS and prevent or fix each problem instead. A failure list of 16 rows (disks, the agent's SSD, power, the NAS lost, internet, domain, faulty release, migrations, auto-updates, disk space, attacks, accounts, ransomware, broken copies, missed alerts, knowledge in one head), each with what covers it and the gap.
- Decisions: prevention only — a spare server on the PC and the Firebase way back offered and declined; in the stage: the owner checks changes on the NAS (new ADR replacing the check part of ADR 0011), the memo «что делать, если…» (`ВОССТАНОВЛЕНИЕ.md` for the NAS), a weekly automatic restore-and-compare of the copies, account protection steps, questions to the NAS project (agent SSD, auto-updates, disk-space alert, the forwarded TCP 443); `KEEP_BACKUPS` 30 (KI-22), the Drive copy renamed by the job (KI-23), the stale-copy line after 2 days on the NAS copy, part 2 of the phone check; KI-15 and KI-16 close. The owner confirmed the UPS. The old Firebase icon: not answered; the memo will recommend deleting it.

## 2026-12-05 — The NAS project's move report taken in (R-MOVE-3)

- The NAS project switched over on 2026-12-04 (10:58 Israel time, from the Firebase export `2026-12-04_0839`, every document matched); the first night ran `catch-up`, `backup` and `tables` green. Report: `.scratch/05-nas-move/nas-report-5.md`; answer: `nas-message-7.md`.
- Its question «do `ownWorks`, `snap`, `updatedAt` show in the sheets?», checked on the NAS exports `2026-12-04_0856` and `2026-12-05_0130` in the scratchpad: `updatedAt` and `snap` never; `ownWorks` can (a work added or removed changes «Установлено x/y» and the status of a point made of devices), but the 144 edits only changed the quantity of an existing «Установка» work. Sheet hashes before and after the edits equal the stored one, all 10 numbered-drawing hashes too. The one sheet rewrite of 2026-12-04 was the owner's profile change in the app.
- The NAS project's answer (`nas-report-6.md`): `--automigrate=false` on since 15:32 UTC (`/api/pm/info` schema 2, `pb_migrations` only ours; its KI-33 closed); `2026-12-04_0839` kept on the NAS outside the agent's clone, equal to commit `f39adfa` of `polevoy-backups`.
- Decisions: migrations run first on a copy of the real data on the PC (`docs/workflow.md`, NAS tickets); NAS document version 2026-12-05 with `--automigrate=false` in R-PB-2; the way back writes only the difference from `2026-12-04_0839` and resumes (KI-16 updated; the NAS keeps that folder); `KEEP_BACKUPS` 30 (KI-22) and the Drive copy's name (KI-23) in stage 5; the Firebase jobs stay disabled. «Export starter pool» checked on the NAS export: same content, one new shared problem, key order differs.

## 2026-11-28 — Review 4: stage 4 closed («Ревью 4»)

- Before the review the owner prepared the move (`ПЕРЕЕЗД.md` § 1, § 7.1, § 7.2 steps 1–2; «Server backup» by hand at 08:00 UTC, folder `2026-11-28_0801`, 16,132 documents read); `nas-message-6.md` got section 0 (the day's status; the owner is the only user, the second test address not needed). The NAS project restored that backup for the parallel test and postponed the switch-over until its agent container exists (`nas-report-4.md`). The owner then chose the review before the move.
- Range `3b9760f..f49f283` (43 commits, tickets 4.1–4.15 and the quick fixes inside), standards pass with the code-review skill at xhigh, spec pass. 7 findings, `.scratch/04-pocketbase-storage/review.md`:
  - fixed now: F1 a change the server refuses stayed on the phone for good (the reader skipped the same server version) — `refusedRepair` in `src/domain/pbqueue.js`, `refuse()` in the local copy, a full re-read after any refusal; F2 the NAS backup skipped the Drive copy when the backups clone could not be made — the export goes to `PM_STATE/backups-local` and Drive; F3 an invitation accepted before the server answered showed a nameless project — `withInvitationNames` in `src/domain/pbread.js`; F6 KI-10 fixed (the NAS guide without the Firebase section, `nasMore` lines of «Проект», «Подробнее» of «Домашний сервер», the shared-list toasts; 7 strings in English and Hebrew);
  - deferred: KI-19 (a resend after a lost answer can undo another phone's change), KI-20 (the administrator's inbox when the administrator is known late), KI-21 (the guide does not open without a project, older than stage 4).
- The phone check list of spec § 13 in `review.md`: part 1 (now, read-only on the NAS copy) done by the owner, all as expected; part 2 after the switch-over (stage 5).
- Checked: 603 tests (5 new), both builds, the Pages build free of PocketBase; in the browser pane on the NAS build with a local PocketBase: F1 (a refused delete of a shared door configuration comes back), F3 (accepted offline, named at once), the NAS guide; the Pages guide unchanged. Not checked here: the real NAS, the iPhone, two people at once, the jobs with real secrets.


## 2026-11-28 — Ticket 4.15: the switch-over instructions («Тикет 4.15»)

- Commits `df550a7`, `26a8a9e`. `ПЕРЕЕЗД.md` (Russian): before the move (send everything from the old icon, drawings and manuals to Drive, delete the trial icon), the new icon, the check against the old one, the old icon, the way back, and the owner's own steps (connect link saved, «Server backup», the GitHub jobs disabled with no run in progress, the first off-site copies, the return). README, code map and `docs/workflow.md` point to it.
- NAS document version 2026-11-28 (2), commit `df550a7`: R-JOB-1 (real secrets only from the switch-over on; `state.json`, `FULL`, `DRY_RUN`), R-BAK-2 and A10 (the off-site copies start on the switch-over day, seen before anyone records), R-MOVE-2 (the phone instructions), stage 4 history shortened to keep 34,000 bytes. `docs/nas-move-rehearsal.md` go / no-go got step 8. Message: `.scratch/04-pocketbase-storage/nas-message-6.md`.
- Guide section «Домашний сервер»: wait for «⬇» to go after the first sign-in (KI-18), in three languages.
- Decided: how A10 holds before the switch-over (KI-15, left by ticket 14) — it does not; only the PocketBase backups hold before, the owner accepted. Found while writing: the app's own Google buttons on a trial NAS copy with real data write over the live files (added to KI-15). KI-10 left for «Ревью 4».
- Checked: 598 tests, both builds, the guide text and the instruction's app screens on the local NAS copy at 420 px; deploy green, `nas-site.json` names `26a8a9e`. Not checked: iPhone, Android and GitHub button names, the move itself.

## 2026-11-28 — Ticket 4.14: the rehearsal of the move («Тикет 4.14»)

- The move done on the PC with the newest full backup (folder 2026-11-27_1820): `pb-restore` plan → `--write` → count check → `--verify` passed first time (17,151 records, ≈ 6 s), also from a standalone copy of the job scripts and with the rate limits of R-PB-6; the PocketBase export restored into a second server equals it. `docs/nas-move-rehearsal.md` (commands, times, counts, go / no-go) and R-MOVE-1 point to it; NAS document version 2026-11-28 (commit `6052ab5`).
- The app compared with the backup in test mode: 106 computed comparisons (reports of every day and month in Russian and Hebrew, statuses, racks, sheet previews, history) and the screen texts of both projects; every difference explained.
- Found and fixed (commit `6052ab5`, live): the administrator's first sign-in on an empty local copy wrote the starter set over the whole shared pool (now `poolEmptyOnServer` asks the server first); the server version `_pb` reached the screens and filled the pool inbox (listeners strip it); documents and same-moment history entries ordered unlike Firestore (document id order); the tour offer shown before the settings were read. `tools/pb-dev.mjs password <e-mail>` signs in as a restored user.
- Decision: the empty app data before the restore includes `users` (a trial user would keep its id and send unsent trial changes into the restored data). Left open: KI-15 (A10 before the switch-over, ticket 15), KI-16 (the way back against 20,000 writes a day), KI-17 (a Windows test flake), KI-18 (lists empty before the first read).
- Proof: 598 tests on the PC; deploy green (build, `nas-build`, deploy). Not checked: the NAS, the iPhone, real Google sign-in, Drive and Sheets, the way back into a real Firebase. The owner's backup stayed in the session scratchpad. The owner accepted: «Работает».

## 2026-11-28 — Ticket 4.13: the restore tool and the way back («Тикет 4.13»)

- `scripts/pb-restore.mjs <folder> [--write] [--resume] [--admin <e-mail>] [--verify]` (spec 4 § 6): `PB_URL`, `PB_SUPERUSER_EMAIL`, the password from `PB_SUPERUSER_PASSWORD_FILE` (never printed). The plan needs no server; a write refuses a server with projects unless `--resume`, which skips every existing record; superuser batches of 500 through `/api/batch` (429 → 2 s and again; a refused batch names its record); the count check prints a ✓/✗ table per collection and project; `--verify` reads back through `pb-source` (the export of ticket 4.11), maps ids back and compares every document ignoring `updatedAtServer` (`allowed` and the administrator by e-mail). Each step prints its time. Test knobs `PM_RESTORE_BATCH`, `PM_RESTORE_PAUSE_MS`.
- Rules in `src/domain/pbrestore.js`: users from member pairs and `removedMembers`, names from `memberNames`, else `createdByName`, else the newest history `byName`; uid mapping of exact values and keys, inbox keys by their uid prefix; `members` only of existing users; invitations from `invitesOf`; inbox data without `id`.
- Decisions: any conflict stops the write before a server call — duplicate keys (history across projects), keys over the PocketBase limits, collection names PocketBase refuses, documents without id, no administrator, and a uid with two e-mails or an e-mail with two uids (the compare could not map them back); prefs of a uid with no e-mail, unknown pool kinds or common collections are warnings; the backup's administrator replaces one made by an earlier first sign-in.
- The way back: `runFirestoreRestore` in `server-backup-lib.mjs` (the CLI keeps its lines); a PocketBase export gets Firebase uids by e-mail (`getUserByEmail`; unknown e-mails stay with their PocketBase id and are named) and the server time in `updatedAtServer`. Found on the way: an id with `/` (catalog items) broke the Firebase restore — it now goes to `docKey(id)` with its `id` kept in the data.
- Found on the way: PocketBase's automigrate wrote a migration file into `pb/pb_migrations/` when a test changed the `users` OAuth2 options; `tools/pb-dev.mjs` now starts with `--automigrate=false`, and the test checks no file appears.
- Proof: `tests/pb-restore.test.js` (plan, mapping, conflicts, compare, the way back on the fake Firestore, now with write batches) and `tests/pb-restore-live.test.js` (write, counts, verify, refusal and resume, a CLI run killed mid-way finished by `--resume`, OAuth2 linking with a fake OIDC provider: same id, `isNew: false`, export → restore round trip, that export back to Firestore); synthetic fixture `tests/fixtures/restore-backup/`. 591 tests; the built site byte-identical (`same-code` check 2). The owner read `ВОССТАНОВЛЕНИЕ.md` § 7.

## 2026-11-27 — Ticket 4.12: the NAS job runner («Тикет 4.12»)

- `scripts/nas-jobs.mjs backup | tables | catch-up` (spec 4 § 5.1), run from `nas-jobs.zip`: PocketBase export into a clone of `polevoy-backups`, commit and push, cleanup, the zip (`scripts/zip-lib.mjs`) into the owner's Drive file; the night sheets through `runTables`; `catch-up` when the last successful backup is over 24 h old. Settings and secret files as in R-JOB-1; the GitHub token reaches git only through an environment variable and a credential helper scoped to github.com.
- New modules: `nas-git.mjs`, `drive-backup-lib.mjs` (also used by `server-drive-backup.mjs`, which keeps the `zip` command), `google-api.mjs` (also used by `server-tables.mjs`).
- Decisions: the cleanup runs only after a successful push; the Drive copy is made even when the push or the cleanup failed; any table or drawing error makes `tables` exit 1 (GitHub Actions only warns); `state.json` is `{backup, tables}`, each `{ok, at, error, okAt}`; one backup at a time (a lock file with a heartbeat); `catch-up` waits up to 2 minutes for PocketBase.
- Found on the way: `previousBackups` would have let the Firestore delta backup build on a NAS copy in the same repository (now skipped by `source`); a Google key that is not JSON would have been quoted by the parser's error; KI-15 (jobs on the live files before the switch-over), notes added to ticket 15.
- Proof: `tests/nas-jobs.test.js` (offline with a bare repository, and against a real PocketBase; the unpacked zip starts alone); 572 tests on the PC and in the deploy; the packed zip with the real packages ran `catch-up` and `tables` against `pb-dev`; `server-drive-backup.mjs` run with fakes. Not run against real GitHub or Google. The push to `main` was first refused by the app's permission check and went out after the owner's yes.

## 2026-11-27 — Ticket 4.11: job sources and the export («Тикет 4.11»)

- The server jobs read and write through a job source picked by `PM_SOURCE` (`scripts/job-source.mjs`; secrets from the environment or `PM_SECRETS` files): `scripts/fs-source.mjs` wraps every Firestore call of the jobs (firebase-admin imported only there, dynamically), `scripts/pb-source.mjs` talks to PocketBase over HTTP as the jobs superuser (keyset pages of 1,000, project fields through `/api/pm/save`, the night sheets' list patches as `itemPatches`, a project without a `tables` list gets the whole list, cleanup through the record API).
- The runs moved into `runServerBackup`, `runCleanup` (`scripts/server-backup-lib.mjs`) and `runTables` (`scripts/server-tables-lib.mjs`); `server-backup.mjs`, `server-cleanup.mjs`, `server-tables.mjs` keep names, arguments, messages and Firestore behaviour. Workflows unchanged. The Firestore places of the jobs are listed in commit `08ed9d1`.
- The PocketBase export (`src/domain/pbread.js`: `serverStamp`, `exportDoc`, `exportProject`, `exportCommon`) is the old folder format: documents `{id: key, ...data}` with `updatedAtServer` from `updated` (the project too, as Firestore stores it), Firestore id order, `allowed` `{id, email, at}`, `meta` admin, prefs `{uid, id: 'main', data}`, plus `"source": "pocketbase"` in full copies. Always a full read on PocketBase; cleanup on PocketBase at most 5,000 per server collection (`records`, `history`) per run.
- Proof: `tests/server-jobs.test.js` runs the real scripts on a fake Firestore (`tests/fake-firestore.js`, `tests/jobs-harness/`) and compares files, log lines and the database with a golden run recorded from commit `307a0f9`; `tests/pb-jobs.test.js` (real PocketBase) — export equals the Firestore export of the same data apart from `source`, `itemPatches`, the night run, cleanup with DRY_RUN and the budget; export shapes in `tests/pbread.test.js`. 551 tests; the built site byte-identical; `PM_SOURCE=pocketbase` scripts run against `pb-dev`.
- Owner-approved hand runs: «Server tables» green on the new code (real projects, drawings rebuilt); «Server backup» stopped with `RESOURCE_EXHAUSTED: Quota exceeded` after the day's scheduled backup and the tables run had used the reads — KI-14 filed (the winter retry at 07:20 UTC comes before the 08:00 UTC quota reset). The owner accepted without waiting and checks the scheduled backup of 2026-11-29 and the night sheets later.
- `CONTEXT.md`: term «Job source». Ticket 12 got notes (secrets already read, `google-auth-library` and `mupdf` for `tables`, the Drive step still Firestore-keyed and using the `zip` command).

## 2026-11-27 — Quick fix: NAS Google sign-in, one button («Правка: вход через Google на NAS»)

- The NAS project's note (`.scratch/04-pocketbase-storage/nas-report-3.md`): on the iPhone «Войти через Google» ended on Cloudflare's block page — PocketBase's window flow answers `307` to its dashboard page `/_/#/auth/oauth2-redirect-success|failure`, which R-NET-4 rule 1 blocks; only «Войти (запасной способ)» worked.
- Decided in the session: its option A — `signInGoogle` (the SDK's window flow) removed from `src/app/pb/auth.js`; the NAS sign-in panel (`src/app/pb/signin.js`, also in «Войти снова») has one «Войти через Google» running the manual code flow back to `https://<host>/`. No new UI texts; the Firebase sign-in screen is unchanged.
- NAS document version 2026-11-27 (2), commit `d58903a`: R-NET-4 says rule 1 stops the window flow and stays; R-GOOG-2 needs only `https://<host>/` (`/api/oauth2-redirect` unused, removal optional). `docs/project-spec.md` stage 4 facts and the stage 4 spec § 3.2 note updated. Reply: `nas-message-5.md`.
- Self-check on `pb-dev` at 420 px: one button; «не настроен» without Google; with a fake Google provider the button left for Google with `pz.pbOauth.redirect` = the site root; password sign-in. The pane refuses `?code=` addresses, so the return was not walked here. 537 tests. The owner checked the sign-in on the iPhone NAS copy: works.

## 2026-11-27 — Ticket 4.10: KI-8, the shared lists with old Firebase rules («Тикет 4.10»)

- `deltaListen` (`src/app/repo.js`) calls `onError` for an error it does not retry; the Firestore `listenPool` passes it on; `createMemoryBackend({ poolDenied })` refuses every pool listener (`?mem=1&memPoolDenied=1`). `startShared` (`src/app/shared.js`): on `permission-denied` no merge and no seeding in this start, one toast «Общие списки не читаются…»; the PocketBase backend's `onError` (403) takes the same path.
- Decided in the session: both «rules out of date» toasts stay 12 s (`toast(message, ms)`, one per start for the two); every toast is as wide as its text up to 90 % of the screen, a rounded box that lets taps through. The labels inside the English and Hebrew toast are the dictionaries' «📋 Copy rules» / «📋 העתק כללים» (the ticket), not the wording of the spec's text table.
- No guide line (the toast explains itself). KI-8 fixed; KI-10 now covers the new toast on the NAS copy.
- Tests: `tests/shared.test.js` (five `startShared` cases); 537 tests. Self-check at 420 px in test mode, Russian, English and Hebrew; the toast seen on the live site. Not checked against a real database with old rules. The owner accepted. Next: «Тикет 4.11».

## 2026-11-27 — Ticket 4.9: Google Drive and Sheets on the NAS copy («Тикет 4.9»)

- `src/domain/googleauth.js` (client and scopes, authorization and return addresses, `driveReturn`, the Client ID from `auth-methods`) now serves both editions; `src/app/google.js` takes the NAS client through `setNasGoogle`; `src/app/pb/drive.js` reads the ID at every start and, with none kept, at the first use (4 s at most, so the tap can still open Google's window) and keeps it as `pm.pbGoogleClient`; a server without a Google provider forgets it.
- `startDecision` (`pbauth.js`) ignores a return with the Drive flow's state.
- Decided in the session: the NAS return address is always the root of the host; a different user's sign-in on the phone forgets the Google token (not in the spec; on Firebase it stays, KI-13).
- No new UI texts, no guide line; the «only its own files» guide line is wrong on the NAS copy (added to KI-10). KI-11 (waiting Drive action with an expired token), KI-12 (shared-client fallback on the NAS address), KI-13 filed.
- Tests: `tests/googleauth.test.js`; 532 tests.
- Self-check on `pb-dev` at 420 px (`127.0.0.1:8090`; `localhost` did not open in the pane) with `auth-methods` faked in the page and Google's window stubbed: both client cases, both returns, the user switch; `?mem=1` and no PocketBase code in `dist/`. The owner accepted: Drive and the management sheet work as before on the Firebase site; the NAS icon on the phone showed a placeholder, so nothing was checked there. Next: «Тикет 4.10».
- Later the same day the owner found the real app on the NAS copy and walked the NAS check on the phone (update, Drive drawings, opening one, the management sheet): all works as in the old app.

## 2026-11-27 — The NAS installs our builds, taken in («Записка NAS: сборки на NAS»)

- The NAS project's updater (R-SITE-2) and migrations install (R-PB-8) are live: build `577592e` (schema 2) installed on `<host>`, ≈ 3 s downtime; `nas-check` at `8ae88cb` there: 11 pass, 0 fail, 0 skip (A8, A9, A15 now pass); idle realtime cut after 125 s again. It reads `nas-site.json` every minute, keeps the previous 2 builds, rolls back a migration that keeps PocketBase from starting and never retries that release. `4b6b66d` was never installed. The owner can now do A14 and the phone checks of stage 4. Kept as received: `.scratch/04-pocketbase-storage/nas-report-2.md`.
- Its remark «schema 2 but only the schema-1 migration in `nas-pb.zip`»: on purpose — schema 2 (ticket 4.7) changed only the hooks (the project key inside `invites.data`). Reply: `.scratch/04-pocketbase-storage/nas-message-4.md`. Nothing in the code or the NAS document changed.

## 2026-11-27 — Ticket 4.8: the NAS screens («Тикет 4.8»)

- `createShell` takes `server` (from `src/app/pb/screens.js`: `banner`, `openConnection`, `readStatus`, `onReadChange`) in place of `banner`; without it the Firebase texts, counters and read state are used. Pure rules in `src/domain/pbstate.js`. `signin.js` exports `expiredCard()`.
- Decided in the session: one banner with the priority sign-in expired → app older → server older; «Сейчас» shows «нет связи» before «сервер не обновлён» (offline the last known schema says nothing about now); «Последнее обновление» is the later of the reader's and the sender's time, saved on every keep-alive too; «Перечитать всё» (`reader.rereadAll()`) removes the stamps of the last full reads, so it still happens at the next connect when there is no answer now; the colleague message is sent in the screen's language; `rejectReason(code, backend)` maps `invalid` to Firestore's `invalid-argument` text.
- Fixed on the way, `src/app/pb/sender.js`: a probe of an updated server answered with a refusal left the queue held; a 5xx (the tunnel with the server down) counted as the last server answer.
- KI-9 fixed on both editions: each «⚠» item keeps its `uid` (`ownRejected` in `sync.js`); older items without one show to everyone.
- KI-10 filed: guide lines about the connect link and Firebase, and the shared-list refusal toast, still show on the NAS copy (proposed for ticket 15).
- `tools/pb-dev.mjs`: `PM_DEV_SCHEMA` serves a copy of the hooks with another schema.
- Tests: `tests/pbstate.test.js`, additions to `tests/pbqueue.test.js` and `tests/pbread.test.js`; 523 tests.
- Self-check on `pb-dev` at 420 px (`127.0.0.1:8090`), Russian, English, Hebrew; two accounts one after the other; `?mem=1` and the Pages build unchanged. «App older» and «⬇ ошибка» are checked by tests only. The first push command (commit and both pushes at once) was refused by the session's permission check; the owner allowed it in chat. The owner accepted («Работает»: the site is as before); the NAS screens' phone checks need the NAS (gathered by «Ревью 4»). Next: «Тикет 4.9».

## 2026-11-27 — Ticket 4.7: the rest of the backend on the NAS copy («Тикет 4.7»)

- Every method of `createFirestoreBackend` is answered by `src/app/pb/backend.js`; its header lists method → scope. `loadAdmin` / `claimAdmin` answer from `POST /api/pm/admin` (`resolveAdmin`); `loadSettings` / `saveSettings` left out on purpose (Firestore has none, nothing calls them).
- Decided in the session: the invite record gets the project key (`invites.data.key`, `invitesOf(project, key)` in `src/domain/pbwrite.js`, `setInvites` in `pb/pb_hooks/pm/pbstore.js`) — the invitee cannot read the project, and accepting writes to it by key; this hook change raised `PB_SCHEMA` / `PM_SCHEMA` to **2** (a server still on 1 shows «server older» and holds sending). `invitationsOf` (pure, `src/domain/pbread.js`) shapes invites as the banner reads a project and hides one whose project the copy holds with the user as a member or without the user's e-mail invited, so accept / decline hide at once while queued; an invite without a key is left out.
- Reader: `errorKind` 403 → `refused` → `onRefused(part)`; for `pool` the backend's `poolRefused` calls each pool listener's `onError` once with `code: 'permission-denied'` (the `startShared` side stays with ticket 10, note in its file). A realtime project with no server version in the copy (accepted here, queued) gets its records read in full; `orphanRecords` sweeps records of dropped projects once no queued item touches them; a `forbidden` answer makes `pbstart.js` read the project list at once (edge case 3).
- `listenInbox` for the administrator only, entries `{...data, key}` (queued ones too); `loadHistory` = `mergeHistory` of the server's entries and the phone's own.
- Import: no code needed — `repo.save` makes one queue item that the queue chunks; checked: 2,500 points in 17 requests (16 × 300 + 205), «⬆» 2503 → 0, server and both copies 2,500 live.
- Fix found on screen: «🕘 Откат записей» printed «null» under the dates when no member was selected (`replaceChildren(null)` in `src/app/views/history.js`), on the Firebase site too.
- KI-9 filed (the «⚠» list is per phone, not per user; ticket 07 kept the Firestore behaviour, ticket 08 may fix it). Notes added to tickets 08 and 10.
- Tests: `tests/pbbackend.test.js` (pure backend: restart with pool / inbox / prefs in the queue and `store.pendingCount`, invitations, inbox, pool `onError`, history merge, administrator), `tests/pb-backend.test.js` (real server, two full phones: invitation round trip with capitals, shared-list rights, inbox, history and rollback, removal with a refused queued change), additions to `tests/pbread.test.js`; 512 tests.
- Self-check on `pb-dev` (port 8091: the pane's profile held the old `pm-pb` of port 8090 open, so a delete blocked every open) at 420 px with A and B; `?mem=1&memPlan=1` and the Pages build unchanged. The owner accepted («Работает»); the phone checks need the NAS (gathered by «Ревью 4»). Next: «Тикет 4.8».

## 2026-11-27 — Ticket 4.6: reading on the NAS copy («Тикет 4.6»)

- `src/domain/pbread.js` (pure, `tests/pbread.test.js`): record → document (`_pb: {id, updated}`; an inbox entry with `key`; an invite keyed by its record id with `_pb.project`, `_pb.email` — the project key is not in `invites`, ticket 07 decides), marks as PocketBase server-time text (compared as text), list pages by keyset `updated,id` (not page numbers: a record changed during a read would shift a page and be skipped), delta `updated > mark − 10 min`, `readMode` through `decideMode` of `sync.js` (Saturday, fewer documents than the last full read), `rolledBack`, `shouldApply`, `serverVersion` (queued ops on top), `fullReadRemovals` (queued documents and documents newer than the read's newest record stay), `dropsEveryProject`.
- `src/app/pb/reader.js`: one SDK realtime connection (`projects`, `records`, `pool`, `invites`, `prefs`, `pm_ping`, `inbox` for the administrator) subscribed before the reads; after every `PB_CONNECT` the six steps of spec § 3.5, then `sender.wake()`. Decided in the session: marks move only with completed reads (an event must not move a mark past records a broken read missed), while the rollback check's `seen|r` takes events too; after a rollback the server version wins and nothing newer is kept; `/api/pm/info` **and the project list** are re-read every 10 min (a removed member gets no realtime event, so the removal otherwise waits for the next reconnect); a watchdog re-makes a stream silent for 150 s; the SDK does not retry a first connect that failed (offline start), so the reader retries with back-off 2–60 s and on `online` / visible; a 401 closes the stream until the next sign-in. `readState()` / `onReadState()`: `realtime`, `lastServerAt`, `serverSchema`, `serverOlder`, the parts (waiting / done / error with the code after 3 server errors; no answer keeps a part waiting). History and `readColl` / `readPool` read the server (history: 6 s, else the phone's store; loaded entries kept 60 days).
- `backend.js`: `listenScope`, server reads through the reader; `localcopy.js`: `entries(prefix)`, `putHistory`; `pbstart.js` wires the reader. `sync.js` needed no change (its header names the new user). `tests/pb-read.test.js` against a real PocketBase with a small EventSource for Node in `tests/pb-helper.js`: a new phone reads everything; a change arrives in ≈ 140 ms; a delta after a cut; reconnect after a restart; rollback after the data folder was restored; removal; a project shared later read in full; nothing for a non-member.
- Self-check on `pb-dev` at 420 px, two tabs (A at `127.0.0.1`, B at `localhost`): A's change in B after 0.4 s (with the sender's 300 ms), a soft delete too; B's empty copy read the project, points and day; B away with the server stopped and a superuser change → caught up by `updated > mark − 10 min`; the data folder restored from a snapshot → «на сервере данные старее…», the lost point gone; B removed → the project gone at the 10-minute check, a new shared project with its point at once; `pm_ping` every full minute; `?mem=1` and the Pages build unchanged (no `PB_CONNECT` in `dist/`). The phone checks need the NAS (gathered by «Ревью 4»). The owner accepted («Работает»). Next: «Тикет 4.7».

## 2026-11-27 — The NAS project's first `nas-check`, taken in («Ответ NAS: первый nas-check»)

- The NAS project ran `tools/nas-check.mjs` at `b3dba35` on the NAS, from outside through Cloudflare and the tunnel: 8 pass, 0 fail, 3 skip (A8, A9, A15: no build installed yet); idle realtime cut after 125 s, as R-NET-5 says. Done there: R-PB-5/6/9, R-BAK-1, R-AUTH-1/2, R-NET-2/3/4, R-SITE-3, R-GOOG-1/2; next there: the site updater and the migrations install. Kept as received: `.scratch/04-pocketbase-storage/nas-report-1.md`.
- Its finding, reproduced on PocketBase 0.42.3: a collection name matches in any letter case (`_SUPERUSERS`, `_SuperUsers` → 400 at the login), the id only exactly (`PBC_…` → 404). `tools/nas-check.mjs` A3b makes a third probe by `_SuperUsers` (`SUPERUSERS_MIXED_CASE`); tests updated, the document test asks for `lower()` in R-NET-4.
- `docs/nas-requirements.md` version 2026-11-27 (commit `8ae88cb`, accepted by the owner): R-NET-4 rule 2 with `lower(http.request.uri.path)`; R-NET-3 names Web Analytics with automatic setup; R-GOOG-1: a second client secret is fine, the previous one stays enabled while the Firebase copy lives (Firebase Authentication may use the same client), this repo uses no client secret; A3 row; § 12. Reply: `.scratch/04-pocketbase-storage/nas-message-3.md`. The site did not change.

## 2026-11-27 — Quick fix: pulled points are brown («Правка: коричневый цвет протянутых»)

- The owner: the pink of a pulled point (`#E0609F`, idea 006) looked too much like the problem red. `PLAN_PALETTE.pink` → `PLAN_PALETTE.pulled` = `#79443B` in `src/domain/plan.js`: the plan, its legend and «PDF с номерами»; the pull circles (`PULL_DOT` in `src/app/views/planmodal.js`) take the same brown instead of `#A8285F` — the owner's choice. `NUMBERED_V` 4 → 5, so the nightly job re-renders every numbered PDF once, also those with no pulled point (their legend changes). Guide line and its English and Hebrew updated; `CONTEXT.md` «Progress colour». Checked by the owner on the phone («Работает»).

## 2026-11-27 — Ticket 4.5: the local copy and the write queue («Тикет 4.5»)

- `src/domain/pbqueue.js` (pure, `tests/pbqueue.test.js`): local copy keys `<scope>|<pid>|<coll>|<key>` (scopes `p`, `r`, `pool`, `inbox`, `prefs`; history apart as `<pid>|<id>`), `replayOps` over a server version, `queueCount` (non-history ops of this user, minus the confirmed chunks of a large item, so «⬆» counts down), `planRequest` (300 ops, 1.5 MB of UTF-8 JSON, a larger item in chunks of its own, one item per request after a 413), `classify` / `settle` for every answer of spec § 3.4 (a 422 with index -1 counts as an unknown 400), back-off 2–60 s.
- `src/app/pb/localcopy.js`: IndexedDB `pm-pb` (`docs`, `queue` with explicit increasing keys, `meta`, `history`), read whole into memory; a queue item written in the same call, documents batched 150 ms and at `pagehide` / hidden; another user's copy cleared at start (`meta.uid` written at once — found in the tests: a batched uid let a second switch go unnoticed), only this user's items replayed; history over 60 days dropped, also when replayed from the queue. Without IndexedDB it runs in memory. `src/app/pb/sender.js` (fake `fetch` in tests): holds while expired, server or app older, or offline; server older → one probe a minute; `wake()` for ticket 06. `src/app/pb/backend.js`: every write → one queue item and a promise; a refused item with no live promise (queued before a restart) goes to «⚠» through `noteRejected` of `repo.js`; `_pending`/`_pb` never sent. `repo.js` exports `notifyPending`, `noteRejected`; `createShell` takes a `banner` (the «Вход истёк» one); `markExpired` in `auth.js`; `otherAccountNotice` in `pbauth.js` (three languages); the placeholder string removed.
- `tests/pb-queue.test.js` against a real PocketBase: saves reach the server, a cut and a lost answer resend harmlessly, a refusal → «⚠» `forbidden`, 400 points in 300/300/200. Self-check on `pb-dev` at 420 px: the wizard's project, points and a day on the server; reopen from IndexedDB; «⬆ 3» with the server down, gone at once after it came back; «⚠ forbidden» for another user's project; 400 points with «⬆» 400 → 250 → 100 → 0; sign-out question with the real count; the other-account notice and the first user's item sent after their return. Not verified: reopening with the server down (the pane shows a blank page for a down origin). Notes for ticket 07 in its issue file (an empty copy seeds the shared lists; «⚠» is per device). The owner accepted («Работает»: the site as before). Next: «Тикет 4.6».

## 2026-11-27 — Ticket 4.4: sign-in on the NAS copy («Тикет 4.4»)

- Dependency `pocketbase` 0.29.0, imported only by `src/app/pb/` (reached through `src/app/pbstart.js` in the `isPocketBase()` branch of `src/main.js`); `tests/pb-import.test.js` walks the import graph from `src/main.js` with acorn and allows only that one edge; `dist/` has no `PB_CONNECT` or `pocketbase_auth`.
- `src/domain/pbauth.js` (pure, `tests/pbauth.test.js`): `startDecision` (a return with `code`, `state` or `error` is finished only when `state` equals `pz.pbOauth`; a failed return falls back to the saved sign-in or the screen), `refreshOutcome` (401 → expired, anything else → unchanged), `codeFlow` (`authURL` + the encoded `<origin>/`), `signInErrorKind`/`signInMessage` (status 0 with a fetch `TypeError` → server unreachable; the SDK's «Missing or invalid provider» → no Google; other SDK messages → «Не удалось войти: …»), `signOutQuestion`, `signInEvent`.
- `src/app/pb/client.js`: the signed-in client (`autoClearAuthStore(false)`, no auto-cancel) and `guestPb()` with an in-memory store for every sign-in request, then `adoptSignIn` — found in the self-check: with an expired token in `pocketbase_auth` even `auth-methods` answered 401, so «Войти снова» failed. `src/app/pb/auth.js`: start, background refresh (retried once on `online`), popup flow (the window opened inside the tap; closing it frees the buttons after 2 s, a late success still signs in), manual code flow, password sign-in, `/api/pm/admin` → `pm.admin.pb` (6 s wait on a new device), `unsentCount()` stub with `setUnsentCounter`, `signOut`. `src/app/pb/signin.js`: the screen, the shared panel, the «Вход истёк» banner. `window.__pmPb` for browser checks.
- Self-check on `pb-dev` at 420 px: password sign-in and the e-mail, start from the saved sign-in offline, refresh 200 online, a broken token → banner, «Войти снова» as another user (event `sameUser: false`), sign-out question with the stub at 2, no Google provider, wrong `state`, the built Google address with a stubbed `auth-methods`, a correct return reaching `auth-with-oauth2`, «Сервер недоступен…», Russian, English and Hebrew; `?mem=1` on the Pages build as before. The owner accepted («Работает»); real Google flows and the iPhone icon wait for the NAS (A14, «Ревью 4»). Next: «Тикет 4.5».

## 2026-11-26 — Ticket 4.3: the NAS build and the release `nas-build` («Тикет 4.3»)

- `npm run build:nas` → `scripts/build-nas.mjs` (Vite with `VITE_BASE=/`, `VITE_BACKEND=pocketbase`, into `dist-nas/`). `isPocketBase()` in `src/edition.js`; `vite.config.js` defines `import.meta.env.VITE_BACKEND` as a string literal in every build, so the Pages build folds the check to `false` and has no `pbstart` chunk (the NAS build keeps a cheap runtime check). `src/main.js` starts the NAS build through `src/app/pbstart.js`: a placeholder «Хранилище на домашнем сервере появится в следующих версиях.» (English, Hebrew in `src/i18n/src/21-nas.json`); `?mem=1` works in both builds. Service worker `navigateFallbackDenylist` adds `^<BASE>api/` and `^<BASE>_/` (checked: under the service worker `/_/` and `/api/oauth2-redirect` reach PocketBase, an unknown path gets the app).
- `scripts/zip-lib.mjs`: zip writer over `zlib` (sorted entries, DOS date 1980-01-01, no permission bits, deflate level 9 or stored), reader with CRC check (moved here from `tools/pb-dev.mjs`, which imports it). `scripts/nas-pack.mjs out/`: `nas-site.zip`, `nas-pb.zip`, `nas-jobs.zip` (`scripts/`, `src/`, `package.json`, `node_modules/` of `google-auth-library@9` and `mupdf` at the locked version, npm-installed fresh into `.cache/nas-jobs/`, npm's `.bin` and `.package-lock.json` left out; 25 packages, ≈ 10 MB; unpacked and imported in the scratchpad), `nas-site.json` (spec § 4 fields; `builtAt` is the pack time). Refuses a `dist-nas/` whose manifest `start_url` is not `/`. Three runs on the PC gave identical zips.
- `pages.yml` job `nas-build` (`needs: build`, main only, `contents: write`): `gh release create nas-build --prerelease` if missing, zips then `nas-site.json` with `--clobber`. First run 2026-11-26: four assets, checksums of the downloaded zips equal the manifest. `tools/nas-check.mjs` A15 (PASS on `pb-dev up`; SKIP live on a PocketBase without hooks and site); NAS document version 2026-11-26 (commit `b3dba35`) with the A15 row; section 5 of `nas-message-2.md`. Tests `tests/nas-pack.test.js` (10), A15 in `tests/nas-check.test.js`; 421 in all.
- Found: the browser pane cannot register a service worker on a tab opened by plain URL (local PocketBase); a `.claude/launch.json` attach entry `pb-dev` fixes it (gotcha in `PROJECT_CONTEXT.md`). The owner accepted («Работает»): the release page with four files, the site on the phone as before. Not verified: the NAS updater and A9/A15 on the NAS. Next: «Тикет 4.4».

## 2026-11-25 — Ticket 4.2: the PocketBase server side («Тикет 4.2»)

- `tools/pb-dev.mjs`: `fetch` (0.42.3 for `linux_amd64` / `windows_amd64` into `.cache/pocketbase/0.42.3/`, the zip's SHA-256 checked against spec § 1 — it matched on Windows and in CI — unzip over `zlib`), `up [--empty] [--port N] [--serve <dir>]` (data `.cache/pb-dev/data`, detached, `state.json`, log `.cache/pb-dev/pocketbase.log`), `down`; `startPocketBase` / `stopPocketBase` / `ensureUser` for tests. Local only: superuser `admin@pm.test`, test users `a@`, `b@`, `c@pm.test` with a fixed password, password sign-in and the batch API switched on by the tool through the superuser API (not by the migration).
- `pb/pb_migrations/1764000001_pm_schema_1.js`: the nine collections of spec § 2.1 with `created`/`updated`, indexes, `maxSize`, list/view rules, write rules `null`; `users` rules; empty down step. `pb/pb_hooks/pm.pb.js`: the write route runs `runSave` inside `$app.runInTransaction`; a refusal is kept in a variable and the transaction aborted by a throw, then answered (a commit failure → 500 `server`); a body that is not a JSON object → 422 `invalid` index -1 (else `runSave` would answer 426); `bodyLimit` 4 MB → 413; `/api/pm/admin` retries the read when a parallel first call won the unique `slot`. `pb/pb_hooks/pm/pbstore.js` (hand-written): the store over records through the transaction's app; invites updated only when their data changed.
- `tests/pb-server.test.js` + `tests/pb-helper.js` (SSE client): 23 tests (3 without a server: `PM_SCHEMA = PB_SCHEMA`, `require` only inside handlers, no non-null write rule in the migration source). 400 ops: ≈ 0.2 s on the PC, 0.45 s in CI. CI: cache `.cache/pocketbase` by version, `pb-dev fetch`, `PB_TESTS_REQUIRED=1`. `tests/pbwrite.test.js`: the CRLF case normalises the source first (it failed on a Windows checkout). `tools/nas-check.mjs` against `pb-dev up`: A1, A4, A7 pass; A5, A6 fail only by the local settings, as expected. Rule 14, `CLAUDE.md` Run, `docs/workflow.md` (NAS tickets: two users in two origins `127.0.0.1` / `localhost`), `.gitignore` `.cache/`, code map. Built site byte-identical (`tools/same-code.mjs`, check 2). The owner accepted («Работает»). Next: «Тикет 4.3».

## 2026-11-25 — Ticket 4.1: write semantics and rules («Тикет 4.1»)

- `src/domain/pbwrite.js`: `PB_SCHEMA = 1`, `MIN_CLIENT_SCHEMA = 1`, `POOL_KINDS`, limits; `toOps` for every repo write (commit, commitPool, setInbox, allowEmails, saveUserPrefs; `updatedAtServer` and array-op field values dropped; keys are the app's ids, not `docKey`); `mergeDeep`, `mergeFields`, `applyArrayOps`, `applyItemPatches`, `mergeDoc`; `validateOp`, `checkOp`, `changedKeys`, `invitesOf`, `membersOf`; `runSave(store, env, request)` computes every op against a request-local overlay and writes only when all passed (a store error → rollback, 422 `invalid` with the op index; request-level errors use index -1). Store interface: `find`, `put(target, data, derived)`, `setInvites`, optional `begin/commit/rollback`.
- `scripts/pb-hooks-build.mjs` (`npm run pb:hooks`, `--check`) writes the CommonJS copy `pb/pb_hooks/pm/pbwrite.js` (LF in `.gitattributes`); the test loads it as CommonJS through `new Function`, since the repo's `package.json` is ESM. `tests/pbwrite.test.js`: 30 tests, the repo write shapes taken from the real `createRepo` with a recording backend. Rule 15; `CONTEXT.md` «Schema version» refined.
- Decided in the session: shared pool lists accept a non-administrator's write only when `deleted` is absent or `false` (Firestore's `get('deleted', false) == false`); a resent history entry or allowed e-mail is skipped but still checked; a superuser names the user of a `prefs` op (`op.user`), a user cannot. Built site byte-identical to `3b9760f` (`tools/same-code.mjs`). The owner accepted («Работает»). Next: «Тикет 4.2».

## 2026-11-25 — Slicing 4: PocketBase storage («Тикеты 4»)

- 15 ticket files in `.scratch/04-pocketbase-storage/issues/` (01 write semantics, 02 server, 03 NAS build and release, 04 sign-in, 05 local copy and queue, 06 reading, 07 rest of the backend, 08 NAS screens, 09 Google Drive and Sheets, 10 KI-8, 11 job sources and export, 12 job runner, 13 restore tool, 14 rehearsal, 15 switch-over). Branch `claude/s04-tickets`.
- Decided: the spec's first ticket (server schema and write route) was too large for one session and became 01 (pure module `pbwrite.js` with `toOps`, merges, rules, `runSave`, the generator of the hook copy) and 02 (migration, hook routes, `tools/pb-dev.mjs`, server tests in CI); later tickets moved up by one and the spec's references were renumbered. 19 sessions with the review, inside the estimate of 21.
- Decided: the owner's phone checks that need the NAS are listed in each ticket as «Needs the NAS»; the owner answers «Работает» for what can be checked now and «Ревью 4» gathers the rest into one phone list (as stage 1). Self-check of NAS tickets: `build:nas`, `pb-dev up --serve dist-nas`, browser pane at 420 px, and no PocketBase code in the Pages build (no `PB_CONNECT` in `dist/`).
- Spec refinements (§ 13 slicing notes): chunking, answer classification and back-off live in `src/domain/pbqueue.js` with `tests/pbqueue.test.js`; the export shape test is added by ticket 11; the Drive zip keeps its name (§ 8 decides; § 5.1 had said it would be renamed).

## 2026-11-25 — Spec 4: PocketBase storage («Спека 4»)

- `.scratch/04-pocketbase-storage/spec.md`, checked on a local PocketBase 0.42.3 in Docker with a prototype migration and hook (scratchpad): route writes in one transaction with rollback and the refused op's index, exact invitations through an `invites` collection (`:lower` in rules), realtime only to members and from route saves, keep-alive cron, delta by `updated`, 401 on a bad token (0.42), `users` create only through OAuth2, Google Client ID in the public `auth-methods`, OAuth2 linking a pre-created user by e-mail (fake OIDC provider), superuser batches not rate limited (6,400 creates in 2.6 s). The owner's backup of 2026-11-23 read for counts only.
- Found: PocketBase left GitHub on 2026-10-26; the latest release is 0.42.3 on `ganigeorgiev.com`, not 0.40.6. Decisions: ADR 0020 (one write route that merges like Firestore and checks the rules; general collections `projects`, `records`, `history`, `pool`, `inbox`, `allowed`, `admin`, `prefs`, `invites`), ADR 0021 (full local copy and write queue on the phone); NAS build by a flag; Drive access stays a separate consent (not at sign-in); release, job runner, restore tool and rehearsal names fixed; KI-8 fixed in stage 4; 14 tickets.
- `docs/nas-requirements.md` version 2026-11-25 (2) (commit `626a548`): PocketBase 0.42.3 and its new download host, R-PB-8, R-SITE-2, R-JOB-1/2, R-MOVE-1/2 names, the jobs table and data-volume bullets condensed; its guard test allows `ganigeorgiev.com` and 34,000 bytes. Message for the NAS project: `.scratch/04-pocketbase-storage/nas-message-2.md` (the NAS project confirmed `ae41367` the same day; its updater installs migrations itself; it keeps no off-site copy of its own). `CONTEXT.md` terms: NAS build, write route, local copy, write queue, schema version, restore tool, job runner, rehearsal of the move. Next: «Тикеты 4».

## 2026-11-25 — Description 4: PocketBase storage («Описание 4»)

- `.scratch/04-pocketbase-storage/description.md` and mockup `mockups/nas-copy.html` (sign-in, «Подключение к базе», the «server older than the app» notice on the NAS copy). The owner started the stage before the NAS checks: code is self-checked on a local PocketBase.
- Owner's decisions: the NAS project does the whole move, all code stays here (ADR 0019); the NAS build moves from stage 5 into stage 4; off-site copy once the NAS is main = daily JSON in `polevoy-backups` + a zip on Drive (R-BAK-2, before the switch-over); project files on the NAS — an idea after the move; the NAS project reports back after the move (R-MOVE-3); the move is rehearsed here on a copy of the owner's backup and the phone side of the switch-over is written here. KI-8 is fixed in this stage.
- `docs/nas-requirements.md` version 2026-11-25 (commit `ae41367`): who does what, R-PB-4 `0.0.0.0`, tailnet in Superuser IPs, home-only HTTPS dashboard name, settings by script, R-PB-8 delivery with `schema`, R-SITE-1/2 stage 4, `cloudflared` pinned by the NAS project, R-BAK-2 stage 5, R-MOVE-1…3, A11 before the switch-over, A12 accepted, data volume of 2026-11-23. Answers to the NAS project: `.scratch/04-pocketbase-storage/nas-answers.md`. `docs/project-spec.md` stages 4 (≈ 21 sessions) and 5 (≈ 3) and «Later»; `CONTEXT.md` term «NAS project». Next: «Спека 4».

## 2026-11-24 — Review 8: stage 8 closed («Ревью 8»)

- Tickets 8.1 and 8.2 (`06e4960..47997ab`) against spec 8 and the coding standards, plus the code-review skill at effort high; walked in `?mem=1&memPlan=1` at 420 px (two drawings, pan, resize, «📍 Отметить на плане»). Output `.scratch/08-field-improvements-3/review.md`.
- 4 findings, all fixed now and live (commit `0067d11`): F1 a plan opened for placing replaced the drawing's remembered view with the fitted one, F2 a slow page load during `restore()` could store page 1 fitted — `planModal.show()` now saves nothing until it has chosen the view (`settled`), then queues it once, and a placing open queues the drawing's old entry; F3 `centre()` is `null` for a 0×0 viewer; F4 (older than stage 8) `addBundleOps` writes `deleted: false`, so an item the project deleted comes back with a pool type (test extended). No fix round, no deferral. Tests 357.
- Wish: move the view choice of `planModal.show()` into `planmemory.js` if it grows. Next: «Описание 4» once the NAS passes its checks.

## 2026-11-24 — Ticket 8.2: the plan remembers the drawing, place and zoom («Тикет 8.2»)

- Idea 009 live and checked by the owner on the phone. `src/domain/planmemory.js` (pure): `parsePlanMemory`, `viewFor`, `rememberView`, `drawingToOpen`, `centreOf` / `cornerOf`. `createViewer` gets `onView()`, `centre()`, `restore()` and keeps the centre and zoom on resize for every caller. `planModal` reads and writes `pz.planView.<projectId>` (0.5 s after the view stops, on close, on `visibilitychange` to hidden); internal redraws now return to the same place instead of fitting (D10).
- Decisions: `rememberView` drops the written drawing too when it is not in `liveIds` (a drawing removed meanwhile keeps nothing); a pending view carries its drawing id and is flushed before switching drawings. «Test drawing 2» (`DR_test2`, `test-plan-2.pdf`) added to `?mem=1&memPlan=1`. Tests 340 → 357. Next: «Ревью 8».

## 2026-11-24 — Ticket 8.1: works not in the plan colour («Тикет 8.1»)

- Idea 008 live and checked by the owner on the phone. `inPlanColour`, `colourInfo` (inside `planColor`) and `planColourPatch` in `src/domain/plan.js`: a work with `planColour: false` (not «Протяжка») is dropped from the status the colour is built from, so the plan, shared marks and «PDF с номерами» agree; the card, «Что осталось», reports and sheets keep it. `NUMBERED_V` stays 4.
- `PROJECT_ONLY = ['planColour']` in `bare()` (ADR 0018) keeps the box out of the pool, inbox and type library; `addBundleOps` and the administrator's accept and edit now write through `bare()`. The box, its hint and the list mark « · не в цвете плана» in `REFS.catalog` (hidden for «Протяжка» and in pool forms; `itemForm` passes `pool` to `fields` and `prepare`). FA/C-06 in the test drawing (16 captions). English and Hebrew, guide line, 14 new tests (340 in all).
- Also fixed: five starter-pool names added by the pool bot on 2026-11-23 had no English (`catalog-en` test red, every deploy since failed); translated in `src/i18n/src/04-data.json`.

## 2026-11-24 — Tickets 8: stage 8 sliced («Тикеты 8»)

- Two tickets accepted in `.scratch/08-field-improvements-3/issues/`: 01 works not in the plan colour (idea 008; `inPlanColour`, `colourInfo`, `planColourPatch`, `PROJECT_ONLY` in `bare()`, the box and list mark in the catalog, FA/C-06 in the test drawing, ADR 0018), 02 the plan remembers the drawing, place and zoom (idea 009; `planmemory.js`, viewer `onView` / `centre()` / `restore()`, «Test drawing 2»). Both medium, independent, 01 first. Next: «Тикет 8.1».

## 2026-11-24 — Spec 8: stage 8 specified («Спека 8»)

- `.scratch/08-field-improvements-3/spec.md` accepted by the owner. Idea 008: `inPlanColour` (absent or `true` = counted, a «Протяжка» work always counts) and `colourInfo` inside `planColor`, so the plan, shared marks and «PDF с номерами» agree while the card, «Что осталось», filters and sheets keep the full task list; `NUMBERED_V` stays (the fingerprint already holds the colours). The box is kept out of the pool by `bare()` (`PROJECT_ONLY = ['planColour']`), the administrator's accept writes through `bare()`; the form writes `false` / `true` / nothing because project writes merge; hidden for «Протяжка» works and in the pool forms.
- Idea 009: `src/domain/planmemory.js` (record validation, `viewFor`, `rememberView`, `drawingToOpen`, `centreOf` / `cornerOf`); the viewer gets `onView`, `centre()`, `restore()` and keeps the centre on resize; the plan saves 0.5 s after a move, on close and when the page is hidden; the opening point and placing keep today's view, internal redraws return to the remembered place.
- Test drawing: FA/C-06 (all done but `HIV_DEV`) and «Test drawing 2». Two tickets instead of three: the box and the pool rule must go live together. Next: «Тикеты 8».

## 2026-11-24 — Description 8: stage 8 described («Описание 8»)

- `.scratch/08-field-improvements-3/description.md` accepted, with the rough mockup `mockups/catalog-work.html` (catalog list mark « · не в цвете плана», the box in the work's edit window, plan colour before and after). Takes in ideas 008 and 009 as written; their status lines point to the description.
- Owner's decisions: no work is unticked by default — the owner unticks the rack termination per project (replaces the idea's `HIV_DEV` default; its live pool name is «Хивут в шкафа бакары»); the box is a project setting, not stored or compared by the shared pool, and a pool update never changes it; no other wishes for the stage. Agent: test mode uses the same `pz.planView.<projectId>` key (test projects have their own ids).
- No open KI fits the stage. `docs/project-spec.md`: stage 8 lines corrected, stage 4 data line for `planColour` on project works only; the stage 4 line of the Next step too. Next: «Спека 8».

## 2026-11-23 — Quick fix: «Только не протянутые» on by default («Правка: pull-meters»)

- Checked by the owner on the phone. Step 1 of a pull (`src/app/views/pullview.js`) opens with «Только не протянутые» ticked, so pulled points are hidden from the plan, «Все видимые» and the frame; untick it to see all. «✖ Сбросить фильтры» returns it to ticked and shows up when it is unticked. Search still finds a pulled point. Guide line updated in three languages.

## 2026-11-23 — Quick fix: a pull takes the card length by itself («Правка: pull-meters»)

- Checked by the owner on the phone. The owner: chosen points that already had a length in their card showed «без метража» and «Метраж: 0 из N» in «Протяжки»; the card length was taken only after «✓ Оставить из карточки» on each point. Now `reconcilePull` (`src/domain/pull.js`) also gives every unmeasured, not pulled point with a card length «kept from the card» (total as in the card, «до шкафа» not added); it runs when a pull opens, in the pull list and whenever points are added or removed in step 1 (`toggle` in `src/app/views/pullview.js`). A different length can still be entered over it. Test in `tests/pull.test.js`, a guide line in «Шаг 3. Протяжка».

## 2026-11-21 — Review 7: stage 7 closed («Ревью 7»)

- Reviewed commits `9b30097..77e7f13` (seven tickets) against spec 7, coding-standards rules 1–13 and the running app (`?mem=1&memPlan=1`, 420 px, Russian, English, Hebrew); 326/326 tests, build, code map and comment check pass. The owner checked the stage on the phone (spec 7 § 10, nine steps) and accepted it.
- Two findings, both fixed now, no fix round: F1 KI-7 marked fixed for the catalog names (test in `tests/catalog-en.test.js`), still open for sentences built from parts; F2 the stage 4 data line in `docs/project-spec.md` names `nameEn` on project and pool items of the five kinds.
- Checked and left: the missing-rack line reads «FC — нет на этом чертеже» without «Шкаф» (spec § 8 string); «Точки» follows the plan through the in-place listener instead of `ui.render()` on close; `remainingPreset` takes `ctx`; «Несколько работ» from a day screen also saves in one `repo.save`. Wishes: if a very large project feels slow, mark the «Точки» tab stale instead of refilling it while the plan filters change; stage 4 carries `nameEn`.

## 2026-11-21 — Ticket 7.7: English names of catalog items («Тикет 7.7»)

- New optional `nameEn` («Название (English)», right after the Hebrew name) on works, point types, devices, cables (`settings.js`) and shared problems (`problems.js`); pure `nameEnPatch(value, existing)` and `ownNameMap(ctx)` in the new `src/domain/ownnames.js`: written only when not empty, `''` clears, no key for an item that never had one, so the pool fingerprint is unchanged. Door configurations get no field (D5). `pool.js` labels it «English» in the change list, `poolview.js` shows it.
- Display: `ctxNames` in `shell.js` now runs in English and gives `ownNameMap` to `addOwnNames` in `src/i18n/index.js`; `tr()` order in English is own names → dictionary → `extra` → patterns, so sentences with a name show them too; an own name keyed by a Latin id (cable «cat7») also works. Hebrew and Russian never read `nameEn`.
- The seven example-problem texts left `not-ui.json` and got English and Hebrew; «по умолчанию (…)» in `shilutsettings.js` is two literals. Seed and starter pool unchanged (D4). Guide line 5 in «Справочники». `CONTEXT.md` and `docs/project-spec.md` updated.
- Tests 317 → 326: `tests/catalog-en.test.js` (every built-in name in English with no Cyrillic, own names win in English, Hebrew order unchanged, patch and map rules, fingerprint); the `tr()` loader moved to `tests/i18n-loader.js`. Walked at 420 px in `?mem=1&memPlan=1` in English and Hebrew. KI-7 stays open until «Ревью 7».

## 2026-11-21 — Ticket 7.6: «Что осталось» records several works («Тикет 7.6»)

- Record button of `remainingModal` by spec 7 § 4.1: one recordable key — the one-work form, two or more — «✅ Записать выбранные работы (n)» opens «Несколько работ» (`addWorksForPoints` in `doh.js`) with the ticked points and works; only `s:` keys — disabled; `s:` keys besides others — a toast «Не записываются отсюда (старые точки): …»; `todayBlocked()` before the window closes. `batchForm(day, preset)`: the picker and works start from the preset, the pull line reads «<work> — только cat7, 6005», «Сохранить всё» writes the new day and all entries in one `repo.save`; nothing to write → «Записей добавлено: 0», no day.
- D3 fixed: `pullGroups(..., onlyCables)` in `compose.js` keeps only the ticked cables (old points by their main cable); the one-work form gets `onlyCables` from «Что осталось», shows «Протяжка записывается только для кабеля {}», and drops the limit for good when the work type leaves «Протяжка».
- `remainingPreset(tickedKeys, pointIds, ctx)` and `pullWorkOf(ctx)` in `src/domain/remaining.js` (takes `ctx`, not the catalog, because the pull work must apply to points through `workUsesPoints`); `p:` keys without a pull work by points count as not recordable. `singleWorkKey` removed. `tests/remaining-record.test.js` (presets, the pull limit on the test drawing's FB/K-01, entries of «Несколько работ» and of the one-work form read the same); tests 312 → 317.
- Found and fixed: in English the pull line came out «Cable pull по точкам — only …» (the pattern «Протяжка {}» won over «{} — только {}»): the work name is translated with `tr()` on its own. Guide line 4 of § 8 and strings in three languages. Walked at 420 px in Russian, English and Hebrew (the pane's delayed taps land on sliding windows: buttons pressed through JS there); owner checked on the phone: works.

## 2026-11-21 — Ticket 7.5: pickers («Тикет 7.5»)

- Points picker (`doh.js`): racks (when more than one value), types with group lines and door configurations are `multiFilter` buttons with counts; own sets, empty when the picker opens; search and sets cleared by the reset button under the row. Point chooser (`pointchooser.js`): types and racks («Без шкафа» included) as buttons; `choosePoint({ typeId })` opens with that type ticked (a full set counts as off); the reset also ticks «Только точки без места на чертеже» again. Panel dialog (`racks.js` `placeModal`): types as one button, plain types, opens with nothing ticked (was: a single type preselected); «Отметить все» ticks the shown points.
- `typeMatch`, `cfgFilterOptions`, `cfgFilterValid` removed; the rule-13 allow-list of `tests/filter-control.test.js` is empty and the rule text in `docs/coding-standards.md` no longer mentions it. No new UI strings. Tests stay 312. Walked at 420 px in `?mem=1&memPlan=1`; the owner checked on the phone: works.

## 2026-11-21 — Ticket 7.4: «Что осталось» and «Протяжки» filters («Тикет 7.4»)

- `remainingModal` (`points.js`): works, racks («Без шкафа» included), types and door configurations are `multiFilter` buttons with counts, own sets reset when the window opens, racks and types covering (D1), works not; «Протяжка: все» stays a drop-down; reset button under the row; chips of every ticked work outlined; «Точек: N — фильтр по работе» while any work is ticked. Pull step 1 (`pullview.js`): types, door configurations, racks with «Без шкафа»; «Все видимые» uses the new matching; reset also unticks «Только не протянутые». Step 3: types of the chosen points as one button, «▶ Следующая» and «Метраж: X из Y» use the set.
- New pure `worksMatch` and `singleWorkKey` in `src/domain/filters.js`; `typeFilterValid` removed; `points.js` and `pullview.js` left the rule-13 allow-list (left: `doh.js`, `pointchooser.js`, `racks.js`). Tests 308 → 312.
- Decision: the record button follows the works filter: exactly one ticked `w:` / `p:` key behaves as before, none or several — disabled with «Сначала выберите работу в фильтре»; ticket 7.6 replaces it by recording several works (spec 7 § 4). The owner asked about this after the check: it stays planned for 7.6. Walked at 420 px; owner checked on the phone: works.

## 2026-11-20 — Ticket 7.3: plan filters («Тикет 7.3»)

- `planModal`: types (with the plan modes «❔ Не размеченые» / «🙈 Скрытые»), door configurations, racks («Без шкафа» included now) and stages are `multiFilter` buttons with counts of this drawing; racks, types and door configurations read and write the shared sets, covering is computed against this drawing's values; a shared value absent on the drawing stays ticked and greyed at the end of the window («{} — нет на этом чертеже») and is never pruned by the plan; stage window with the sections «Осталось» (no counts), «Работа», «Проблемы»; reset button; the muted line «Под фильтры на этом чертеже точек нет». The point in focus (card «📍 На чертеже», «Найти точку», «🚪 Двери», review list) is drawn bright and tappable through the filters and hides again with the focus frame. The type, rack, door and stage drop-downs are gone; `planmodal.js` left the rule-13 allow-list.
- New `src/domain/planfilters.js` (`stageOptions`, `stageMatch`, `shownPoints`, `noneUnderFilters`), `rackOptions` / `missingValues` in `filters.js` (`rackOptions` now also builds «Точки»'s racks), `tests/planfilters.test.js`; tests 301 → 308. `multiFilter`: ticking a mode unticks missing values, re-ticking a missing value unticks the modes.
- Decisions: «Точки» follows plan changes through ticket 7.2's in-place listener, so no extra `ui.render()` on close; ticking every rack of the drawing on the plan stores the set empty (D1 against the drawing); with a single shared rack ticked, «➕ Точка на плане» preselects it. Found and fixed: the plan's status line («(файл …)», «точек на чертеже», «не размеченых») stayed partly Russian in Hebrew and English — now built from separate parts. Walked at 420 px in Russian and Hebrew (taps on the drawing at desktop width: the pane's phone emulation misplaces clicks); owner checked on the phone: works.

## 2026-11-20 — Ticket 7.2: filter control and «Точки» («Тикет 7.2»)

- `src/domain/filters.js` (pure rules: ticking, group lines, «⚠ С проблемами» against single problems, plan modes, «all ticked = off» only for racks and types, button text, matching) with `tests/filters.test.js`; `src/app/views/multifilter.js` (`multiFilter`: button with «…» at 190 px and a separate «▾», window with 22 px checkboxes, counts at the far end, scroll inside 55vh, ticks applied once on close by any way; `resetButton`); `src/app/sharedfilters.js` (`createSharedFilters(pidOf)`: racks, types, door configurations in memory per project, listeners). `typeOptions()` in `typegroups.js`, `cfgOptions()` / `cfgSetMatch()` in `cfgfilter.js` (`cfgFilterOptions` now built from `cfgOptions`).
- «Точки»: racks, types, door configurations (shared) and problems as `multiFilter` buttons with point counts of the whole project, «План: …» stays a drop-down; vanished values pruned (shared sets only here, and only when the project has points); `showProblemPoints()` clears the shared sets; a shared change from elsewhere refreshes the rendered tab in place (hook for ticket 7.3); a filter window closed after the tab was drawn again (new data) calls `ui.render()`.
- Decisions: every window line shows its count in a separate column and its text without «(N)» (new keys «⚠ С проблемами», «Проблема: {}», «⚠ Без запирания», «Без конфигурации»); names in the button are translated one by one with `tr()`; a window with no change applies nothing (so the plan will not clear a shared set by just opening and closing). Coding-standards rule 13 with `tests/filter-control.test.js` (allow-list: `planmodal.js`, `points.js` for «Что осталось», `pullview.js`, `doh.js`, `pointchooser.js`, `racks.js`; `wizard.js` outside the rule). Strings «Шкафы: {}» … «Проблемы: {}», «✖ Сбросить фильтры» and guide lines 1–2 of § 8 in three languages. Tests 283 → 301. Walked at 420 px in Russian, English and Hebrew; owner checked on the phone: works.

## 2026-11-20 — Ticket 7.1: test drawing ("Тикет 7.1")

- `src/domain/testplan.js` (pure): `testPlanPdf()` builds a one-page 600 × 400 PDF (Helvetica 9 pt captions, grey rooms, true xref offsets and /Length), `testPlanData()` gives the drawing entry, 16 points of spec 7 § 6.3, journal edit rows, one problem mark, the standard electromagnet door configuration, one unlinked caption «X-99» and one hidden «X-98». `src/app/testplan.js` `startTestPlan()` creates the project «Test drawing», caches the PDF in `pz-drawings`, writes everything and opens «Точки»; `src/main.js` imports it dynamically only with `?mem=1&memPlan=1` (own chunk, checked in the build). `tests/testplan.test.js` (10 tests); tests 273 → 283.
- Decisions: FB/G-01 also carries `HIV_DEV` so the plan has an early (FA/C-04) and a later gradient shade; FA/C-02 with only a length shows blue (planColor), not gray; FB/C-10 and FB/C-11 share one mark, so the button «Одинаковые точки в разном виде: 1» is expected. Walked in the browser pane at 420 px: all looks, the type filter lines «Не размеченые (1)» and «Скрытые (1)»; `?mem=1` alone unchanged. Owner checked on the PC: works.

## 2026-11-20 — Tickets 7: field improvements 2 («Тикеты 7»)

- Seven tickets in `.scratch/07-field-improvements-2/issues/`: 01 test drawing (medium), 02 filter control, rules and «Точки» (complex), 03 plan filters (complex), 04 «Что осталось» filters and «Протяжки» (medium), 05 pickers (simple), 06 several works and pull by ticked cables (complex), 07 English names (medium). Order 01 → 02 → 03 → 04 → 05 → 06 → 07; 07 has no dependency.
- Decisions: the coding-standards check for `multiFilter` starts as an allow-list of screens not yet converted and each of tickets 03–05 shrinks it, ticket 05 leaves it empty; ticket 04 keeps the record button on one work (disabled for none or several), ticket 06 replaces it by the table of spec § 4.1; KI-7 is closed only after the review.

## 2026-11-20 — Spec 7: field improvements 2 («Спека 7»)

- `.scratch/07-field-improvements-2/spec.md`: one filter control for every point filter (`src/domain/filters.js` pure rules, `src/app/views/multifilter.js` button and checkbox window, `src/app/sharedfilters.js` racks/types/door configurations shared by «Точки» and «План» per project in memory), «✖ Сбросить фильтры» per screen with its «active» and defaults table, «Что осталось» → «Несколько работ» with a preset (`addWorksForPoints`, the day created in the same save), English names, the test drawing `?mem=1&memPlan=1` (`src/domain/testplan.js` builds the PDF; points at every plan look). RU/EN/HE strings and guide lines in § 8; 7 proposed tickets.
- Spec decisions the owner accepted with «Коммит»: «all ticked = off» only for racks and types (door configurations, problems, works and stages do not cover every point); a shared value missing on the drawing stays ticked and greyed in the plan's window; the one-work pull from «Что осталось» is also limited to the ticked cable (found: `entryForm` took every open cable of points made of devices); the seed and starter pool are not changed — the dictionaries already translate 103 of 123 built-in names, the gap is the example problems and «по умолчанию (…)»; `nameEn` on works, types, devices, cables and problems, not door configurations; an own English name wins over the dictionary in English only.
- Stage 7 estimate → 11 sessions.

## 2026-11-20 — Description 7: stage 7 described («Описание 7»)

- `.scratch/07-field-improvements-2/description.md` with the mockup `mockups/filters.html`. It takes idea 007 in full (several values in every point filter, «✖ Сбросить фильтры», filters shared by «Точки» and «План», «Что осталось» recording several works through «Несколько работ»). It also adds KI-7's catalog part (English names of catalog items: built-in by the Russian name, an optional `nameEn` for own items) and the review-6 test drawing `?mem=1&memPlan=1`.
- Owner's decisions: a pull ticked per cable in «Что осталось» records only the ticked cables; the test drawing and English catalog names are part of stage 7. Agent: the English fallback by the Russian name of a built-in item, so no data migration.
- Facts for the spec: `batchForm` has no preset and does not create today's day (`addWorkForPoints` does); filters are inline `<select>`s with no shared control. `docs/project-spec.md`: stage 7 line updated (≈ 8 sessions), stage 4 carries `nameEn`. Idea 007 status → taken in.

## 2026-11-19 — Review 6: stage 6 closed («Ревью 6»)

- Reviewed `6dc9e20..a918180` (tickets 6.1–6.8) against the spec, idea 006 and the coding standards; tests 272 → 273. Walked in `?mem=1` at 420 px: day off (checks, day screen, recording block, the other-project block, «Месяц»), the shared-list merge and seeding, administrator delete, problems (fit on a mixed selection, own Hebrew text, filter, «Проект» line, card block), the management sheet through the Google stub, the plan with a generated drawing.
- F1: the plan and Hebrew PDF legends of ticket 6.8 said משיכה; now השחלה as everywhere, also one drawing-version line; `NUMBERED_V` 4, so every «PDF с номерами» on Drive is rebuilt once. F2: 18 Russian texts had two different translations in `src/i18n/src` (the build keeps the last file's); the overridden entries removed — built translations unchanged, compared key by key — and `tests/i18n.test.js` fails on a new clash. F3: the guide line of the «Проблема» column had a wrong path and tied the red row to the column. F4: ADR 0016 / 0017 accepted, glossary «planned» marks, the project-spec stage-6 line, a «Changed» note in spec § 4. F5 deferred as KI-8: a database with rules older than ticket 6.2 cannot read the shared lists (no merge, no seeding, no toast, empty lists in a new project).
- Test drawing recipe for `?mem=1`: a PDF string with `/MediaBox[0 0 600 400]`, Helvetica and `BT /F1 12 Tf x y Td (D-01) Tj ET` per caption, xref offsets computed in the page, `TextEncoder` → `File`; open «🗺 План» → «➕ Чертёж (PDF)», set the hidden file input's `files` through a `DataTransfer` and dispatch `change`; points get `pos: { sheet: <file name>, page: 0, x, y: 400 − pdfY, w: 30, h: 10, text }`; progress through journal edit rows `{ pointId, editDate, editWorkId, editCableId }` (catalog ids such as `PR_PTS`, `HIV_DEV`).

## 2026-11-19 — Ticket 6.8: plan colours by works («Тикет 6.8»)

- `src/domain/plan.js`: `planColor` by idea 006 (pink for pulled, `gradientColor` — OKLab yellow → green at `t = (j − 1) / (M − 1)`, dark green when all done, red over all), `pull: { done, total }` counted in cables (composite: quantity of pull tasks, legacy: counts of cable kinds), `markColor` ranks by `progressOf`, new `PLAN_PALETTE` / `PLAN_LEGEND` (gradient and circles entries), `NUMBERED_V` 3.
- `src/app/views/planmodal.js`: pull circles in the tag (or under a caption with no tag), legend swatches, phone frames ×0.75, the focus frame cleared on opening a card and on a tap on an empty spot. `numbered.js`: legend without the circles line.
- Decisions: `M = 1`, the only work done and the pull not — the top shade (not yellow); the owner made the pink stronger at the check: `#E99AC4` → `#E0609F`, circles `#A8285F`. Checked in a throwaway dev server at phone width with a generated PDF; the owner checked on the phone: works. Commits `0cb81f1`, `0080eb4`.

## 2026-11-19 — Ticket 6.7: translations 2, the rest and the coverage test («Тикет 6.7»)

- `scripts/i18n-extract.mjs` exports `collectStrings()`; everything inside the arguments of `info` / `warn` / `error` and `console.*` is skipped (the event log is Russian). `tests/i18n-coverage.test.js` runs each string through the real `tr()` with `{}` → `0` (Russian may stay only inside quotes or `{…}` tokens), cuts the guide's «• » / «# » prefix, fails listing up to 30 strings with files, and fails on a stale or reason-less `src/i18n/not-ui.json` entry (63 entries: Drive folder and file names, Russian report and sheet captions, seed data, stored stage keys, label-template tokens).
- 54 strings translated in `src/i18n/src/19-rest.json`. Sentences built from parts are now translated per part with `tr()`: plan-version notes (`planversion.js`), own-works line (`ownworks.js`), Drive move toast (`project.js`), history rows (`history.js`); `tr()` got a trailing « ×N» rule like «(N)»; merge notes join with « / » instead of « и ».
- Rule 12 in `docs/coding-standards.md` (rule 8 keeps only the guide), `docs/workflow.md` Ticket paragraph and quick-fix list point to it. KI-7: the test cannot see sentences built from parts; catalog names (colours, example problems) have no English.
- Screen check in `?mem=1` at 420 px: about 100 screens in English and 50 in Hebrew walked by script (menu, tabs, lists, labels, history); found and fixed «Подключение в шкафу ×3» and the history rows. Not walked: plan (no drawing in `?mem=1`), forms behind danger-word filters (Google, Drive, export). Owner checked English and Hebrew on the phone: works.
- Commit `8ffa48b`; the push to `main` was first stopped by the auto-mode classifier and went after the owner's «Да, в main».

## 2026-11-19 — Ticket 6.6: translations 1, the guide («Тикет 6.6»)

- A check of every `guide.js` literal through `tr()` said all covered, but the guide shows lines without their leading «• » / «# » (`body()`), and `tr()` translated the raw literal through its icon branch. On screen 15 lines (added by tickets 1–5) stayed Russian; their keys and values lost the prefix in `src/i18n/src/` files 07, 13, 15, 16, 17, 18.
- Quoted names aligned with the real buttons: Hebrew «תקולה», «השחלת כבלים», «רשימות נפתחות»; English «Termination in the cabinet», «Your own database», «Drop-down lists». Hebrew Latin point-code runs wrapped in LRI/PDI.
- Checked in `?mem=1` at 420 px in English and Hebrew (all guide sections, day form, day off, shared lists, problem forms, point card): no Russian except the Russian input examples. Ticket 07 got a note so its coverage test strips the guide prefixes. Owner checked: works.

## 2026-11-18 — Ticket 6.5: plan colours by progress («Тикет 6.5»)

- `src/domain/plan.js`: `pointStages` (composite — stages with tasks; legacy — the type's `stages`, all five without them), `planColor` (red for an open problem or «Неисправна»; gray / blue when nothing is started; dark green `#1b5e20` with frame ×1.75 when every stage is done; otherwise step clamp(round(k / n × 5), 1, 4) of `#f2c80f`, `#c0ca33`, `#8bc34a`, `#43a047`), `markColor` (a shared mark follows its least finished point, red when any is red), `PLAN_LEGEND`, `LEFT_FILTERS`, `planFilterMatch`, `planFilterGroups`; `numberedInput` gives each point its mark's color and `full`; `numberedHash` got a look version, so every «PDF с номерами» is re-rendered once (by the nightly job when the project changes or at the 3-day full run). `statusColor` stays for the pull screen. `leftTasks` moved from `views/points.js` to `src/domain/remaining.js` (tested against the old function). Commits `a4199f6` … `e07f127`.
- Plan view: one frame, color and tag per mark; legend line; stage filter with groups «Осталось» (new «Осталось: шилют»), «Работа» (works waiting on the drawing's points, with counts) and «Проблемы» (only with open problems), rebuilt as data changes. `numbered.js`: progress colors, thicker frames for finished points, legends of § 4.3; the Russian legend avoids «—», «…», «■» (the annotation font prints dots instead) and keeps «≈» in lines with Cyrillic.
- Owner's changes at the check: stage dots first lost the pull dot, then the dots for pulled-only points, then were removed entirely («больше мешают, чем помогают»); plan lines are twice as thick on a computer with a mouse (`mousePc()` of `ui.js`), thin on the phone. `CONTEXT.md` lost «Stage dots».
- Checked in `?mem=1` (desktop and phone widths) and by rendering both PDF legends; owner checked on the phone and the PC: works.

## 2026-11-18 — Ticket 6.4: problems in the management sheet («Тикет 6.4»)

- `src/domain/report.js`: column `problem` after `delay` (`openProblemsOf`, `problemLabel` in the sheet's language, oldest first, solved hidden), `PROBLEM_COLOR` `#E57373` row colour over any status colour, legend cell G «Есть проблема» / «יש בעיה», both default profiles get the column, `STYLE_V` 8; `src/app/managers.js`: `wrapStrategy: 'WRAP'` on the problem cells of point rows, summary rows sized by their length; nightly job `NEED` has `problemMarks` (`changedSince` covers it through `NEED`; the pool lists were already read once per run).
- After the owner's check: the summary row got an 8th counter «С проблемами» / «עם בעיות» — points with an open problem (not the number of marks). A sheet with the counter rebuilds by hash.
- Decisions: the legend cell is last (G), as the ticket says; saved profiles are not changed; a guide line explains the tick.
- Checked in `?mem=1` (stub requests: column, wrap, red row, solve → empty cell and no red); Google Sheets itself and the nightly run by the owner. Owner checked: works.

## 2026-11-18 — Ticket 6.3: problems on points («Тикет 6.3»)

- `src/domain/problems.js` (`problemFits` by type id or group, `problemsForPoints`, `openProblemsOf`, `marksOf`, `markOps`, `solveOps`, `problemLabel`, `problemCounts`, `hasCyrillic`, `EXAMPLE_PROBLEMS`); `buildContext` builds `ctx.marksByPoint` (marks of existing points, open by `markedAt` desc, then solved by `solvedAt` desc). `problemMarks` added to `COLLECTIONS`, the history labels («Проблема на точке») and, beyond the ticket, to the Drive backup and «Импорт данных» (so a restore keeps the marks). `SHARED_DEFAULTS.problems` = the four examples. Commit `2d8e71d`.
- `src/app/views/problems.js`: the «Проблемы» reference screen and form (type ticks of the project's types and groups, descriptions editable in place, ✕ soft-deletes, administrator-only delete), the mark and solve forms, `problemButtons` for the selection bars of «Точки», the plan and the rack screen, and the point card block (the card now re-renders on store changes). «Точки» filter «Проблемы: все / ⚠ С проблемами / Проблема: …» and red line; «Проект» line opens «Точки» filtered (`showProblemPoints`).
- Point merge (`mergeOps(…, { by, now })`): an open mark of a removed point moves to the first kept point, other kept points get a copy (`<markId>_<pointId>`); a problem the kept point already has open is solved by the merge.
- Decisions: re-marking with two offline duplicates updates the newest one; own text allows Latin letters and digits; descriptions show with `dir="auto"` (Hebrew with a model name reads right).
- Checked in `?mem=1` at 420 px (the seven owner steps, deleted problem and description, merge, history, Hebrew card); the plan and rack bars only by code. Owner checked on the phone: works.

## 2026-11-18 — Ticket 6.2: shared delay reasons and culprits («Тикет 6.2»)

- `firestore.rules` and `firestore.open.rules`: `pool_delayReasons`, `pool_culprits`, `pool_problems` with the door-configuration rule; the owner published them in the console of `polevoy-zhurnal` before the code reached `main`.
- Repo: `listenPool(kind, cb, { withDeleted })`, `readColl` / `readPool` (`getDocsFromServer`, counted), memory backend pool delete is soft, `savePool(ops, { strict })`; `createProject` copies no reasons or culprits and sets `sharedLists: 1`.
- `src/domain/shared.js` (`sharedView`, `choiceList` with `keep` for a record's own value, `mergePlan`, `applyMerge`, `sharedImportOps`); `buildContext` takes `shared`. `src/app/shared.js`: listeners → `store.setShared`, merge on any unmerged live project (not only at start, so an invited project merges in the same session), seeding after the merge, toast once per start. Screens per spec § 2.5; pickers in the point form, mass edit and the day-entry form. Commit `863dbf5`.
- Decisions: deleting a shared item writes `{ he, deleted: true }` as data (works for an item that was only in an old list); the server backup reads the common collections first so «(импорт)» copies carry the shared lists; `__pzTest.setAdminEmail` for checks in `?mem=1`. KI-6 (two devices merging a conflicting Hebrew at once).
- Checked in `?mem=1` at 420 px (merge, conflicts, screens, delete, re-add, rejected write); the backup only by tests. Owner checked on the phone: works.

## 2026-11-17 — Ticket 6.1: day off («Тикет 6.1»)

- `src/domain/dayoff.js` (reasons, `dayOffText`, `dayOffLine`, `dayConflict`), day form with six ordered checks (`src/app/views/doh.js`), `todayBlocked()` for the recording paths (`markShilutForPoints` returns `blocked`), «Отчёты» and «Месяц» lines, Excel row, `messageDialog` in `ui.js`; strings in `src/i18n/src/16-dayoff.json`; KI-5. Commit `7c3f48a`.
- Decisions: a working day is also checked when a day is moved to another date; the clash check for an unchanged off day is skipped (only turning on or a date change); `doh()` of a day off returns the line plus the comment.
- After the check the owner asked to drop «Шаббат», «Погода», «Нет работы на объекте» from the list: they are retired (not offered, still read on saved days).
- Checked in `?mem=1` at 420 px; not checked by the agent: the rack «Поклеил» path, iPhone, real Firestore. Owner checked on the phone: works.

## 2026-11-17 — Tickets 6: field improvements («Тикеты 6»)

- Seven tickets in `.scratch/06-field-improvements/issues/`: 01 day off (medium), 02 shared delay reasons and culprits (complex; goes live only after the owner publishes `firestore.rules`), 03 problems (complex), 04 problems in the management sheet (medium), 05 plan colours (complex), 06 translations of the guide (medium), 07 the rest of the translations and the coverage test (medium). Order 01 → 02 → 03 → 04 and 05 → 06 → 07.
- Decision: ticket 02 builds the pool plumbing for all three lists and seeds only reasons and culprits; ticket 03 plugs the four example problems into the seeding.

## 2026-11-17 — Spec 6: field improvements («Спека 6»)

- `.scratch/06-field-improvements/spec.md`: behaviour, RU/EN/HE strings, data, edge cases, tests and seven proposed tickets for ideas 001–005. Day off: `days.off`, `offReason` (seven ready reasons in `src/domain/dayoff.js`), `offText`; blocked on a day with entries and against a working day / day off of another project on the same date; «Месяц» «Дней: N · выходных: M».
- Shared lists: `pool_delayReasons`, `pool_culprits`, `pool_problems`, read straight from the pool, soft delete by the administrator only; old project lists kept read-only, merged once per project from server reads (`sharedLists: 1`), code defaults seed an empty list; rules like `pool_doorcfg` — the owner publishes them before ticket 02 reaches `main`. ADR 0016 (replaces 0015).
- Problems: project subcollection `problemMarks`, one document per point × problem × time (ADR 0017); mark and solve forms, point card block, filters, «Проект» line «⚠ Открытых проблем: M (точек: N)»; management sheet column «בעיה», row `#E57373`, legend «יש בעיה», `STYLE_V` 8; point merge moves open marks.
- Plan: `planColor` by the share of stages done (rounding table), palette «Жёлтые чуть темнее» (owner's pick), stage dots on the plan only, plan filter «Осталось» + shilut + concrete works + problems. Translations: `src/i18n/not-ui.json` and `tests/i18n-coverage.test.js`.
- Owner accepted the agent's choices with «Коммит»: block a day with entries, the symmetric day-off block, no dots in «PDF с номерами», own red for problems in the sheet, the column ticked by hand in saved profiles. `CONTEXT.md` (Shared list, Problem mark, Stage dots…) and `docs/project-spec.md` stage 4 (new data to carry) updated.

## 2026-11-17 — Description 6: field improvements («Описание 6»)

- `.scratch/06-field-improvements/description.md` with mockups `day-off.html`, `reference-lists.html`, `problems-on-points.html`, `plan-colours.html` (the last one can show a local drawing under the points, nothing uploaded). Ideas 001–005 taken in, in that order; their `Status:` points to the description.
- Owner's decisions: a day off is blocked on a date that has a working day in another project («Месяц» counts all projects); «Виновники простоя» become a shared list like delay reasons (ADR 0015 is to be replaced by ADR 0016 in the spec); problems get point types (empty — all) and an «Открытых проблем: N» counter on «Проект»; no other wishes. Agent's, accepted with the description: plan colour by the share of stages, not single works; Hebrew of ready reasons and example problems proposed by the session.
- Facts: delay reasons are used on points and in day entries (with culprits); the plan already filters by stage except shilut; 284 strings without translation (166 in the guide). `docs/project-spec.md` stage 6 and `CONTEXT.md` (Culprit) updated.

## 2026-11-17 — Quick fix: lock type column («Идея: тип замка в таблице»)

- Asked as an idea, done at once as a quick fix at the owner's request (no idea file). `src/domain/report.js`: column `lockType` «Тип замка» / «סוג מנעול» — ЭМ «אלקטרו מגנט» or МХ «מנעול חשמלי» from the door configuration (`doorLockOf`, new in `src/domain/doorcfg.js`, also used by `doorCfgShort`); old configurations and old door types by the ЭМ / МХ word in their name; off in the default profiles, the owner ticks it in the profile form; the Excel export gets it too. Hebrew words from the owner.
- Guide line, RU/EN/HE strings, a test in `tests/doorcfg.test.js`. Tests 212 → 213. Checked by the owner on the phone with a real Google Sheet.

## 2026-11-16 — Review 3: stage 3 closed («Ревью 3»)

- `.scratch/03-management-sheets/review.md`: the whole stage (`1a50462..a27b68d`) against the spec and coding standards, two passes, then runs in `?mem=1` at 420 px (form, «Обновить» with the stub Google, the date-only write) and a script over every default profile's Sheets requests.
- 6 findings, all fixed now, no fix round: the rack sheet with no filtered points sent a row-height request with an empty range (the whole `batchUpdate` could fail) — sent only when there are rack rows; racks sorted with the device language (`undefined`) — now `'ru'` like the form, so the phone and the night job give one hash (Russian collation puts «Щ1» before «A1», English after); ticket 02's file had garbled encoding since ticket 3.2 — restored; KI-4 wording on viewers; spec §4.4 note with the look the owner chose in ticket 3.3; stage-3 State lines folded into one.
- Tests 210 → 212. No `STYLE_V` bump (no look change). Not checked against a real Google response: the empty-profile requests.

## 2026-11-16 — Ticket 3.4: profile form, guide, glossary («Тикет 3.4»)

- `src/app/views/tables.js`: `typeList` (tick + ▲▼ per point type, «Все» row, `typeOrderOf` order); on «Сохранить» `typeOrder` = the whole ordered list, `types` = the ticked ones; ticks «Разделы по типам точек» and «Лист „Итоги по шкафам“» (on for a new profile and a profile without the fields); the preview counts the rack sheet.
- Six new strings (RU/EN/HE) in `09-wizard-tables.json`, the guide line in `guide.js` and `13-guide-2.json`, glossary terms Section, Rack sheet, Update stamp, KI-4 (an editor's sort scatters section rows).
- Slip fixed before the push to `main`: the first edit missed the two ticks in the form (mixed CRLF/LF line endings, the replace did nothing and was not asserted); found by the `?mem=1` walk at 420 px. Checked by the owner on the phone. Tests: 210, all pass.

## 2026-11-16 — Ticket 3.3: rack sheet («Тикет 3.3»)

- `src/domain/report.js`: `rackSheetOf` (racks in natural order, «Без шкафа» last; per stage the base = points whose type has the stage, done only inside the base, percent ⌊done × 100 / base⌋ / 100, «—» for base 0; partly installed and faults as in the totals; total row), the sheet is last when `rackSheet !== false`, a rack sheet of «perCabinet» with the same name gets « (2)»; `STYLE_V` 7.
- `src/app/managers.js`: `rackSheetRequests` (merges, `0%` format, row heights 34/24/30/34, frozen rows 5 and column A), `progressColor(p)` (white for 0 and «—», else a blend from `#E6B422` to `#C6E5C9`; both cells of a stage), blocks (rack + total, each stage, partly + faults) framed in navy through the header, dotted line inside a stage, teal `#12A3A3` medium lines between racks, thick navy top of the total row and outer frame.
- Decisions: the owner asked for the look in four rounds on browser mockups (gradient, readability, frames through the header, line colour between racks: teal); rack names centred (left and right-to-left alignment both looked wrong on the Hebrew sheet). Two slips fixed on the way: a look-only change needs a `STYLE_V` bump or files stay «актуальна» (shipped without it first), and the phone needs ☰ → «Обновить приложение». Checked by the owner on the phone and the PC.

## 2026-11-16 — Ticket 3.2: sections by point type («Тикет 3.2»)

- `src/domain/report.js`: `typeOrderOf(table, ctx)` (ids of `typeOrder` that still exist, then the rest by name), `pointsCountText(n, lang)` (Russian plural, «נקודה אחת»), grouping in `sheetOf` when `sections !== false` with «Без типа» / «ללא סוג» last, section rows «<type> — <count>», two empty rows between groups, `sectionRows`, `pointRuns` per group, `rowColors` `''` on section and empty rows; `defaultTables()` writes `sections: true, rackSheet: true`. `src/domain/export.js`: builds with `sections: false, rackSheet: false` (Excel unchanged).
- `src/app/managers.js`: section rows white, bold 12, navy text, 28 px, alignment cleared, thick `#1F3B5C` frame, no inner vertical lines; order of borders: point rows, section frames, header frame.
- Decisions: section look is formatted after the column formats (they would centre the row's cells). The owner saw the result on the PC and the phone: works; the grey strip under the frozen rows (PC) and the grey area right of the last column (phone) are Google Sheets display.

## 2026-11-16 — Ticket 3.1: points sheet look («Тикет 3.1»)

- `src/domain/managers.js`: `stampText(date, lang)` (Israel time, 24 h). `src/domain/report.js`: legend row A–F and an empty row under the totals, sheet fields `stamp` (E2, outside `rows` and the hash), `frozenRows`, `frozenCols`, `legendRow`, `legend`, `sectionRows` (empty until ticket 02), `pointRuns`; `buildReport(…, { nameOf, now })`; `STYLE_V` 4; the `blank` rule and `COLORS.pink` removed.
- `src/app/managers.js`: requests for the legend, stamp look, thin `#D0D4D9` borders per point run and the thick `#1F3B5C` header frame (point borders first); `frozenRowCount` from `frozenRows`; `rebuildSheets` writes the stamp into the same values write; `syncTable(…, { now })` with unchanged data writes only the stamp cells and rebuilds when that write fails. `scripts/server-tables-lib.mjs` passes the night job's `now`. `exportSheets` already cut rows from the header down, so Excel is unchanged.
- Decisions: the stamp is a fixed cell E2 on every points sheet; the date-only write failing means a full rebuild (new hash, `changed: true`). Checked on a real test spreadsheet through the Sheets connector (the owner deletes the file): `updateBorders` with `color`, `SOLID_THICK`, `frozenRowCount` 7 accepted. The connector itself rejects parenthesized `fields` masks; the app's own Sheets API calls are unaffected.

## 2026-11-16 — Tickets 3: slicing of the management sheets stage («Тикеты 3»)

- `.scratch/03-management-sheets/issues/`: 01 points sheet look (legend, stamp, no pink, borders, header frame, date-only write with rebuild fallback, `STYLE_V` 4), 02 sections by type (`typeOrderOf`, section rows and frames, export flags), 03 rack sheet (`rackSheetOf`, merges, percents, frozen column), 04 profile form with type arrows and two ticks, translations, guide line, glossary and known issue. Order 01 → 02 → 03 → 04; 02 and 03 touch the same modules, so never in parallel.
- Decision: sections and the rack sheet become visible for every profile as soon as tickets 02 and 03 are live (default on); the ticks to switch them off arrive with ticket 04. The tickets are marked `open`.

## 2026-11-16 — Spec 3: management sheets («Спека 3»)

- `.scratch/03-management-sheets/spec.md`: points sheet rows (title, project and update stamp in E2, totals, legend A–F, empty row, header; 7 or 5 frozen rows), sections by type (column A only, not merged, default alignment so the text overflows; thick `#1F3B5C` frame; «Без типа» last for no or deleted type; Russian plural, «נקודה אחת»), no pink rule, thin borders per point block, header frame; the rack sheet (12 columns, percent base = points whose type has the stage, rounded down, «—» for base 0, green only at 100%, frozen column A); `buildReport(…, { now })`, stamp out of the hash, date-only write on unchanged data with a rebuild fallback, `STYLE_V` 4; profile fields `sections`, `rackSheet` (absent = on) and `typeOrder` (`typeOrderOf`: listed, then by name); form strings with English and Hebrew; a guide line.
- Open questions answered: date on every refresh; the basic filter stays (viewers' sorts are their own; an editor's sort → a known issue in ticket 04); Excel export unchanged; one rack sheet for «perCabinet»; rack-sheet name kept, the clashing rack sheet gets « (2)».
- New Sheets requests (`updateBorders`, `mergeCells`, row height, frozen column, percent format) not checked against a real response: ticket 01 checks them on a test spreadsheet if the owner allows; `batchUpdate` is all-or-nothing, so a bad request leaves the old sheet. Four tickets proposed (01 look and stamp, 02 sections, 03 rack sheet, 04 form and guide).

## 2026-11-16 — Description 3: management sheets («Описание 3»)

- `.scratch/03-management-sheets/description.md` and mockups `status-sheet.html`, `progress-by-rack.html`, `table-profile-form.html`. Owner's and management's remarks: points grouped by type with a section row (name and count; white, large bold dark-blue text, thick dark-blue frame), two empty rows between sections; the column header keeps its colour and gets the same outer frame; update date on row 2; a legend row then one empty row (7 frozen rows); a not-done stage stays white instead of pink; thin borders; the whole row keeps its status colour; no percents in the totals row; a new sheet «Progress by rack» (counts and percents, green only at 100%). Both new parts in every profile, by two ticks on by default; the section order by ↑↓ arrows on the profile's types list (proposed, accepted at «Коммит»). The rack and label sheet stays as it is.
- Old Drive files listed by a read-only search for the owner to delete: the old template sheet, an early template-based sheet, the AppSheet data sheet (it changed on 2026-11-16, so AppSheet goes off first), its copy and the «appsheet» folder; three groups for the owner to decide. Nothing deleted by the session.
- Ten open questions for the spec (date write on unchanged data, percent base, points without a type, per-rack layout, the filter, texts, frozen rows, Excel export, storing the type order, sheet-name clash).

## 2026-11-15 — Review 2: stage 2 closed («Ревью 2»)

- `.scratch/02-nas-requirements/review.md`: the whole stage (`2deeaa5..20d6edf`) against the spec and coding standards, two parallel passes, then runs on a real PocketBase 0.40.6 (Windows binary) and on the NAS document's Dockerfile and Compose example built in Docker (downloads allowed by the owner; all removed from the scratchpad and Docker at the end).
- 15 findings, all fixed now, no fix round: the WAF rule and A3b also cover the superuser collection's id `pbc_3142635823` (a wrong password gets 400, a right one 403, so the id path was a password oracle); `PB_ENCRYPTION_KEY` exactly 32 characters (another length: PocketBase exits, restart loop); the first-superuser command with `--encryptionEnv`; password sign-in off does not stop sign-up through the records API (stage 4 sets the `users` rules, in `docs/project-spec.md`); A8 needs 200 on the second answer, A9 SKIPs only for 404 or the HTML fallback; the cleanup row names history; project-spec stage 4 points to R-ids instead of repeating numbers; settings count as musts; test host allow list as spec § 6; the document test resolves its path from the file; tool naming; `docs/formats.md` allows `accepted (planned, stages …)`; PROJECT_CONTEXT state folded.
- Checked: backup into the separately mounted folder and a restore work in the container; `auth-refresh` is not counted by `*:auth`. Not checked: anything through a real Cloudflare Tunnel. Tests 191 → 192. NAS document version `11f01e9`.

## 2026-11-15 — Ticket 2.2: the NAS check tool («Тикет 2.2»)

- `tools/nas-check.mjs`: A1–A9 and the realtime cut time (A7, A7i); `parseArgs`, `judgeA1…A9`, `checkRealtime`, `runChecks` (takes a `fetch` function), `main`; no file read or written, no dependency. `tests/nas-check.test.js`: 31 tests (stubbed responses, a stubbed realtime stream, the CLI, the NAS document check). `CLAUDE.md` Run line and the `docs/code-map.md` tools line. Tests 160 → 191.
- Beyond the spec: A8 and A9 also SKIP when `sw.js` or the manifest come back as an HTML page with 200 (PocketBase's fallback page before the site is there), not only on 404; `--quick` prints no A7i line; a `--hold` below or equal to 0 is a usage error.
- Self-check on a local PocketBase 0.40.6 (SHA-256 matched `checksums.txt`; the first start of the downloaded binary was stopped by the auto-mode classifier, the owner allowed it in chat): batch off/on flips A4, password sign-in and a dummy Google provider flip A5 (the text names the part), `--origins *` vs a custom origin flips A6, a stopped server gives exit 2. Binary and data removed from the scratchpad. Node's `fetch` checked to return 3xx with `redirect: 'manual'` and to send an `Origin` header.
- Live at `3470fb3`; owner checked `--help`. Next: «Ревью 2».

## 2026-11-15 — Ticket 2.1: the NAS document («Тикет 2.1»)

- `docs/nas-requirements.md` (24,391 bytes): sections 1–12 as spec 2 § 3; 32 requirement ids with phases; a Dockerfile (Alpine 3.22, release zip with SHA-256 re-checked against `checksums.txt`) and a Compose example (`pocketbase`, `cloudflared` 2026.11.0, secrets in `.env`); acceptance checks A1–A14 exactly as spec § 3.10. Added beyond the spec: the placeholder `<docker-subnet>` (superuser IPs need the Docker network's subnet, and the document may hold no real IP); a note that PocketBase also accepts a collection id in the URL, so the WAF rule on `_superusers` is only the outer layer and the superuser IP list is what holds; a "should" that helpers be test users while the OAuth consent screen is in Testing.
- ADR 0014 (D1–D4 with rejected options); `docs/project-spec.md` stage 2 output, stage 4 PocketBase facts and the rate-limit note, start condition A1–A7 and A10–A13, stage 5 contents; `CONTEXT.md`: NAS copy, NAS document, NAS check.
- Version line names commit `a528881` (the content commit); live in `main` at `00aa606`. The push to `main` was first stopped by the auto-mode classifier; the owner approved it in chat. Owner checked the GitHub link.

## 2026-11-15 — Stage 2 slicing («Тикеты 2»)

- Two tickets in `.scratch/02-nas-requirements/issues/` accepted: 01 the NAS document, ADR 0014, project spec and `CONTEXT.md` (complex, Opus 5.5); 02 `tools/nas-check.mjs`, `tests/nas-check.test.js` with the document check, code map and `CLAUDE.md` lines (medium, blocked by 01). Branch `claude/s02-tickets`. Ticket files stay `open` until their own sessions.
- Ticket 01 has no test of its own: the document check lives in ticket 02, so 01 checks size, ids and placeholders by hand. Ticket 02's self-check runs the tool against a local PocketBase 0.40.6 kept in the scratchpad.

## 2026-11-15 — Spec 2: NAS requirements («Спека 2»)

- `.scratch/02-nas-requirements/spec.md`: facts checked on a local PocketBase 0.40.6 (official release, checksum matched, run in the scratchpad), Cloudflare docs, the 2026-11-15 server backup and the owner's Drive. Key facts: batch off by default (50 requests, 3 s), one batch = one transaction; ids with `/`, space or `.` are rejected even with a wide pattern; JSON value ≤ 1 MB; `updated` is server time and works as the delta mark; realtime has no keep-alive, PocketBase closes an idle stream after 300 s and Cloudflare cuts it after ≈ 125 s; password sign-up open by default, token 5 days; the default rate limits count every request inside a batch (a batch of > 20 creates fails); superuser IP list honours `CF-Connecting-IP`; static files have no `Cache-Control`, so Cloudflare would keep `sw.js` 2 hours. Data: 15,827 documents, 18.4 MB JSON, history 87 %; PDFs on Drive ≈ 34 MB.
- Decisions D1–D10: one hostname served by PocketBase (site in `pb_public`, `/api/`, `/_/`); the NAS pulls builds from a public GitHub release `nas-build` (stage 5); server jobs of the NAS copy in an agent container on the NAS, `export-pool.yml` stays on GitHub; no Cloudflare Access, WAF blocks `/_/` and the superuser login; realtime may drop — stage 4 reconnects and delta-reads; drawings stay on Drive; data on the HDD mirror; PocketBase pinned. Exact settings as requirement ids (R-PB, R-SITE, R-NET, R-AUTH, R-GOOG, R-JOB, R-BAK, R-DATA, R-POW), acceptance checks A1–A14.
- Proposed tickets: 01 the NAS document + ADR 0014 + project spec and glossary (complex); 02 `tools/nas-check.mjs` with tests and the document check (medium). Owner accepted; the NAS project has decided nothing yet.

## 2026-11-15 — Description 2: NAS requirements («Описание 2»)

- `.scratch/02-nas-requirements/description.md`: stage 2 writes `docs/nas-requirements.md` (11 parts: PocketBase, site on the NAS, Cloudflare Tunnel, sign-in and Google, server jobs, backups, data volume, power and network, acceptance checks, open questions); no code change. Facts: latest backup 2026-11-13 — two projects, ≈ 15,000 documents, full JSON ≈ 18 MB.
- Owner's decisions: the site moves to the NAS too (new address, icons reinstalled; GitHub Pages stays for everyone else); the copy is used by the owner and the helpers, so public HTTPS without a VPN app; Cloudflare Tunnel to the owner's own domain (≈ 40 ₪ a year); document in English, no Russian summary. Recorded as ADR 0013; `docs/project-spec.md` stage 2 points to the description.
- Open for the spec: one address or two subdomains, build delivery to the NAS, where server jobs run, Cloudflare Access, PocketBase checks on a real instance, drawings size, a `tools/nas-check.mjs` acceptance tool.

## 2026-11-15 — Review 1: stage 1 closed («Ревью 1»)

- `.scratch/01-code-docs/review.md`: the whole stage (`0fa2436..48ceeed`) against the spec and coding standards, two parallel passes; `same-code` over the whole stage exit 0 (only comments changed, built site byte-identical); owner check walked in `?mem=1`, then done by the owner on the phone.
- 16 findings, 15 fixed now: pullview Contents, `src/domain/index.js` header, three test headers, glossary words and American spelling in comments (rule 10 now says so), code-map facts (sync limits, workflow schedules, tohnit files, journal ids by pointer), rule 11 names the open-rules exception; tools: `ru-comments` scope matches the code map, YAML apostrophe, `same-code` compares token source text. KI-3 (two same-code runs at once) deferred. 160 tests.

## 2026-11-15 — Ticket 1.9: architecture section and strict checks («Тикет 1.9»)

- `docs/code-map.md`: the hand-written architecture written from the code and module headers — start, storage and the repo, sync and read saving, offline, data paths, Google Drive and Sheets, server jobs, drawings; the "Not code" list checked against `git ls-files` (added `package.json`, `package-lock.json`, `tests/`, `.gitignore`, the `tools/tohnit/` sources). Hand-written part 8,927 bytes, whole file ≈ 30 KB: the ticket's "≤ 10,000 bytes for the whole file" cannot hold with a built list of ≈ 21 KB, so the spec 13 limit (the architecture section) was kept — left to «Ревью 1».
- `tools/code-map.mjs`, `tools/ru-comments.mjs`: both `PENDING` arrays and every pending path deleted; a module without an English header, or any Russian comment, is always a problem (exit 1). `isPending` became `inPaths(file, list)` — still used for CLI folder arguments and for `--expect`, so `tools/same-code.mjs` follows the rename (two identifiers; a fourth expected exception beyond the ticket's three). The placeholder line now reads `(no English header)`.
- `tests/code-docs.test.js`: pending cases and the stale-entry case dropped; new cases for strict `buildList` (a temp folder) and `inPaths`; 159 tests. `docs/coding-standards.md` rules 3 and 10 say how the strict checks work; `CLAUDE.md` and `CONTEXT.md` already matched.
- Proof: `node tools/same-code.mjs --expect tools/code-map.mjs --expect tools/ru-comments.mjs --expect tests/code-docs.test.js --expect tools/same-code.mjs` — exit 0, built site byte-identical (28 files); `code-map --check` and `ru-comments` (whole scope, 154 files) exit 0; deploy of `main` succeeded (commit `cc52459`).

## 2026-11-15 — Ticket 1.8: tests and Python tools documented («Тикет 1.8»)

- All 14 `tests/*.test.js` start with an English comment saying what they check and which modules they cover (9 got one, 3 were translated); the 276 Russian comments of `tests/` and `tools/tohnit/` are translated. Test names, assertion messages and Russian test data stay (strings).
- `tools/tohnit/tohnit.py`: English header comment after the shebang, English comments and docstrings; the module docstring stays Russian on purpose (printed as usage help by `print(__doc__)`), as do the Russian output texts and the Russian type names in the data. `build_skill.py` translated; `SKILL.md` needs no rebuild.
- `git rm --cached tools/tohnit/__pycache__` (already in `.gitignore`); the `tests/` and `tools/tohnit/` entries are gone from the `ru-comments` `PENDING`, so the stage test now checks every test file.
- Proof: `node tools/same-code.mjs --expect tools/ru-comments.mjs` — all other changed files comment-only, built site byte-identical (28 files); 158/158 tests; `code-map --check` exit 0; 0 Russian comments; deploy of `main` succeeded (commit `d7b0e7e`).

## 2026-11-15 — Ticket 1.7: drawings, scripts, config documented («Тикет 1.7»)

- The 9 modules of `src/tohnit/` and the 12 of `scripts/` have an English header (first sentence = the code-map line; `vite.config.js` got one too, outside the map) and every Russian comment is translated: `src/style.css`, `vite.config.js`, `firestore.rules`, the three workflows with comments. The entries are removed from both `PENDING` lists. Commit `4017aa2`, branch `claude/s01-ticket-07`; deploy of `main` succeeded.
- The one real text change: the two comment literals of `src/domain/openrules.js` are translated and `firestore.open.rules` regenerated from `firestore.rules` (never by hand), so the setup chunk of the built site carries English comments in the rules the wizard copies. Databases already set up need nothing (probe check, spec 1). `same-code` check 1 listed `openrules.js` as expected (read: exactly the two literals); check 2 passed with the new open rules copied into the base build.
- Proof: `node tools/same-code.mjs --expect src/domain/openrules.js --expect tools/code-map.mjs --expect tools/ru-comments.mjs` — every other file comment-only; 158/158 tests; `code-map --check` exit 0; 0 Russian comments in the ticket's paths.
- Found: `scripts/export-pool.mjs` says «run by hand» while the weekly workflow runs `starter-from-backup.mjs`; the header now says so. A stale comment, not a bug: no `KNOWN_ISSUES.md` entry.

## 2026-11-15 — Ticket 1.6: views 3 documented («Тикет 1.6»)

- The last 18 files of `src/app/views/` (`doh`, `settings`, `wizard`, `catalogview`, `project`, `poolview`, `shilutsettings`, `managersfolder`, `tables`, `todos`, `sheetslist`, `history`, `manualsview`, `members`, `journal`, `projects`, `month`, `log`) have an English header (first sentence = the code-map line; `doh.js` and `settings.js` also a Contents list; `log.js` had none before) and all 164 Russian comments translated; their entries removed from both `PENDING` lists, so `src/app/views/` is clean. Commit `2bb81c2`, branch `claude/s01-ticket-06`; deploy of `main` succeeded.
- Proof: `node tools/same-code.mjs --expect tools/code-map.mjs --expect tools/ru-comments.mjs` — code identical without comments (the two tools differ only by the removed `PENDING` entries), built site byte-identical (28 files); 158/158 tests; `code-map --check` exit 0.
- Found: the old header of `settings.js` promised an «installation binding» that the tab does not hold; the new header says what the code does. A stale comment, not a bug: no `KNOWN_ISSUES.md` entry.

## 2026-11-15 — Ticket 1.5: views 2 documented («Тикет 1.5»)

- 11 files of `src/app/views/` (`planmodal`, `tohnitview`, `planversion`, `planpick`, `planlink`, `planview`, `planassign`, `plannumbers`, `pdfpick`, `import`, `guide`) have an English header (first sentence = the code-map line; `planmodal.js`, `tohnitview.js`, `guide.js` also a Contents list, `planversion.js` a short one) and all 150 Russian comments translated; their entries removed from both `PENDING` lists. Commit `f74dd93`, branch `claude/s01-ticket-05`; deploy of `main` succeeded.
- Proof: `node tools/same-code.mjs --expect tools/code-map.mjs --expect tools/ru-comments.mjs` — code identical without comments (the two tools differ only by the removed `PENDING` entries), built site byte-identical (28 files); 158/158 tests; `code-map --check` exit 0. `guide.js` texts are UI strings and stayed as they were.
- Found: nothing wrong; no `KNOWN_ISSUES.md` entry.

## 2026-11-10 — Ticket 1.4: views 1 documented («Тикет 1.4»)

- 12 files of `src/app/views/` (`points`, `racks`, `pullview`, `racktable`, `pointmerge`, `pointsfile`, `pointchooser`, `cablespick`, `doorchips`, `doorcfgview`, `ownworks`, `latinfix`) have an English header (first sentence = the code-map line; `points.js`, `racks.js`, `pullview.js` also a Contents list) and all 139 Russian comments translated; their entries removed from both `PENDING` lists. Commit `634ed75`, branch `claude/s01-ticket-04`; deploy of `main` succeeded.
- Proof: `node tools/same-code.mjs --expect tools/code-map.mjs --expect tools/ru-comments.mjs` — code identical without comments (the two tools differ only by the removed `PENDING` entries), built site byte-identical (28 files); 158/158 tests; `code-map --check` exit 0.
- Found: the old header of `latinfix.js` promised a «search of names typed in the wrong layout», but the file only holds the shortcut list and its dialog (`fixLatin`, `fixCabinet`, `needsFix` are imported and silenced with `void`, never used); the new header says what the code does. A stale comment, not a bug: no `KNOWN_ISSUES.md` entry.

## 2026-11-10 — Ticket 1.3: app core documented («Тикет 1.3»)

- All 35 modules of `src/app/` (with `tour/`), `src/main.js` (no header before), `src/edition.js`, `src/firebase.js`, `src/log.js` and `src/i18n/index.js` have an English header (first sentence = the code-map line; `repo.js` also a Contents list) and every Russian comment translated (359 comments); the seven entries removed from both `PENDING` lists. Commit `e5a5f8f`, branch `claude/s01-ticket-03`; deploy of `main` succeeded.
- Proof: `node tools/same-code.mjs --expect tools/code-map.mjs --expect tools/ru-comments.mjs` — code identical without comments (the two tools differ only by the removed `PENDING` entries), built site byte-identical (28 files); 158/158 tests; `code-map --check` exit 0. The JSON dictionaries of `src/i18n/` untouched.
- Comments that no longer matched the code were rewritten to say what it does (no bug found, no `KNOWN_ISSUES.md` entry): `drawings.js` named an old Drive folder (files now sit in the project's «Чертежи» folder), `shell.js` called the pending-send badge «⏳ N» (it shows «⬆ N»), `store.js` has two comments on one line (the second belongs to `nav`, kept in place), the first of two comments above the Drive placement in `managers.js` was older than the code under it. Cyrillic examples inside comments are in «…» (e.g. «С108» in `repo.js`).

## 2026-11-10 — Ticket 1.2: `src/domain/` documented («Тикет 1.2»)

- All 30 modules of `src/domain/` have an English header comment (first sentence = the module's line in `docs/code-map.md`) and every Russian comment translated (409 comments); `src/domain/` removed from both `PENDING` lists. Commit `464c2a3`, branch `claude/s01-ticket-02`.
- Proof: `node tools/same-code.mjs --expect tools/ --expect tests/code-docs.test.js` — code identical without comments, built site byte-identical (28 files); 158/158 tests.
- Fix beyond the ticket: `tools/same-code.mjs` no longer counts a line break before the *first* token of a file (a header added above `src/domain/index.js`, which had no comment, was flagged as a code change; the first token has no statement before it); one test case added in `tests/code-docs.test.js`.
- Left as is: the two Russian strings of `src/domain/openrules.js` (ticket 07). Misplaced comments kept in place and made true: the «U|порт» line above `hasShilut` in `shilutsheet.js` describes `portsOf`; the rename comment above `replaced` in `points.js` now says what that helper does. No bug found, no `KNOWN_ISSUES.md` entry.

## 2026-11-10 — Ticket 1.1: tools, KI-1, KI-2 («Тикет 1.1»)

- New `tools/code-map.mjs` (module list of `docs/code-map.md`, `--check`), `tools/ru-comments.mjs` (Russian comments; `PENDING` per ticket), `tools/same-code.mjs` (per-file code compare + byte-for-byte build compare in a git worktree with a `node_modules` junction); `tests/code-docs.test.js` (14 tests). Commit `036d628`, branch `claude/s01-ticket-01`.
- Decisions beyond the spec: `same-code --expect <path>` names intended code changes (the expected exceptions of spec 10 could not exit 0 otherwise; spec 6.2 and tickets 07, 09 updated); JS token compare also records whether a line break precedes each token (ASI); the base worktree gets the working tree's `.gitattributes` before checkout, otherwise KI-2 line endings made the setup chunk differ on Windows; `src/app/tour/` was missing from the spec table — added to both `PENDING` lists and to ticket 03.
- Baseline: 1,751 Russian comments in 144 files (the spec's 1,565 counted JS only, guillemets included). KI-1 and KI-2 fixed; tests 158/158 on Windows. The `tests/i18n.test.js` header translated.
- Coding standards 3 (checked), 10 (comments in English), 11 (same-code check); `CLAUDE.md` Run; `CONTEXT.md` Development.

## 2026-11-10 — Stage 1 slicing («Тикеты 1»)

- Nine tickets in `.scratch/01-code-docs/issues/` accepted (01 tools, 02 domain, 03 app core, 04–06 views, 07 drawings/scripts/config, 08 tests and Python, 09 architecture and strict checks). Branch `claude/s01-tickets`. Ticket files stay `open` until their own sessions.
- Found while slicing: the two Russian comment lines inserted by `src/domain/openrules.js` are string literals, so ticket 07 translates them (a string change); `same-code` check 1 lists `openrules.js` as an expected exception and the build differs only in the setup chunk with the open rules text. Noted in spec section 11, tickets 02 and 07.

## 2026-11-10 — Stage 1 spec («Спека 1»)

- `.scratch/01-code-docs/spec.md` accepted. Branch `claude/s01-spec`.
- Checked on the owner's PC: with a fixed `__BUILD__` two builds are byte-identical, and comment edits in JS, CSS and `vite.config.js` leave `dist/` byte-identical; the only comment text in the bundle is `firestore.open.rules` (wizard copy button, `?raw`); pasted rules are checked by the `meta/probe` read, so no re-paste after translation. acorn parses all 141 JS files (1,565 Cyrillic comment tokens). KI-2 fix by `.gitattributes` `eol=lf` verified (domain tests 48/48). `SKILL.md` does not include `tohnit.py`; `tohnit.py` prints its module docstring as usage help (stays Russian). A `.pyc` under `tools/tohnit/__pycache__/` is tracked (untracked in ticket 08).
- Decided: Cyrillic in a comment allowed only inside «…» (UI text, data); test names, assertion messages, event-log lines stay Russian; `PENDING` lists in `tools/code-map.mjs` and `tools/ru-comments.mjs` shrink per ticket, ticket 09 removes them; new `tools/same-code.mjs` (token-level code comparison of changed files + byte comparison of both builds via a git worktree) replaces the browser walk in this stage's self-check; header shape with a Contents list for modules ≥ 30 KB; coding standards 10 (comments in English) and 11 (comment-only change keeps the build identical).
- Tickets: 9 instead of the description's 8 — tests and the Python tool split out (simple), architecture section last; estimate stays ≈ 14 sessions.

## 2026-11-10 — Stage 1 description («Описание 1»)

- `.scratch/01-code-docs/description.md` accepted. Branch `claude/s01-description`.
- Owner's decisions: translate all Russian comments now (code, tests, `style.css`, `firestore.rules`, `tools/tohnit/`, workflows), not gradually (+3–4 sessions, stage ≈ 14); no Russian explainer or diagram for the owner; every ticket gets the self-check plus a built-site-unchanged check and goes live, the owner checks once after the stage review; rollback point before any file change.
- Rollback branch `rollback-2026-11-10` at `172c588` created and pushed (code identical to `2966523`).
- Found: 124 of 127 modules have a Russian header (missing: `src/main.js`, `src/app/views/log.js`, `src/domain/index.js`); ~1,360 Russian comment lines in `src/` and `scripts/`; 4 of 13 test modules have a header. KI-2 cause confirmed (CRLF checkout vs `\n`-joined lines inserted by `openRules`); `docs/project-spec.md` Stage 1 updated.
- Proposed for the spec (owner: no objection): `firestore.rules` comment changes need no re-paste into the Firebase console.

## 2026-11-10 — Adoption onto the workflow («Перенос на схему»)

- The project (version 1.2.0, ~368 commits, last owner-checked commit `2966523`) moved onto the stage workflow. Branch `claude/adopt-workflow`.
- `HANDOFF.md` (47 KB, Russian, the hand-off from the claude.ai project sessions) was split into: `docs/project-spec.md` (purpose, users, done, plans → stages), `CONTEXT.md` (glossary), `docs/adr/0001`–`0012` (decisions), `docs/code-map.md` (architecture), `PROJECT_CONTEXT.md` (environment, keys by name, gotchas), `docs/coding-standards.md` (rules from gotchas and the work order), `docs/workflow.md` (work order with the owner, quick fixes), `docs/rollback.md` (branches). The full original is at commit `44ac16d`. `README.md` and `ВОССТАНОВЛЕНИЕ.md` stay as they were (Russian, for people); README got a docs line.
- Owner's answers: quick fixes as a separate one-session lane; code goes to `main` after the self-check and the owner checks live, as before (ADR 0011); NAS setup is a separate project, this app writes its requirements (stage 2); management sheets remarks come in stage 3's description; PocketBase when the owner trusts the NAS — a full copy tested in parallel for several days, then possibly main (ADR 0012); the owner wants the whole code documented — stage 1, detailed.
- Decided alone: new docs, comments and commit messages in English (cheaper to read every session); `✅ Checked by owner: …` replaces `✅ Проверено Иваном: …`; drawing catalog growth and photos stay "later"; code map script in Node (`tools/code-map.mjs`, stage 1) since the stack is JS.
- Found: 3 of 144 tests fail on Windows (KI-1, KI-2). `npm ci` was run locally (node_modules was missing).
- Owner's NAS: UGREEN DXP2800, 2×3 TB HDD, 500 GB NVMe (HANDOFF said 2×2 TB — corrected by the owner); arrives 2026-11-11 without disks.

## Before 2026-11-10

Work log of the earlier sessions: the git history (Russian commit messages, `✅ Проверено Иваном: …` markers) and `HANDOFF.md` at commit `44ac16d`, sections 3 (done), 4 (plans) and 10 (how we worked).
