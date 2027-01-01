Status: accepted

# Stage 13. Problems: PDF and photos — spec

Built from `.scratch/13-problems-pdf-photos/description.md` (accepted 2026-12-26), which takes in ideas 024 and 025. Where this spec, the description, the mockups and the ideas differ, this spec wins; the differences are in § 0. Mockups: `mockups/problems.html`, `mockups/photos.html`, `mockups/problem-cards-beside.pdf`. Code that was tried for this spec and carries no owner's data: `trial/` (`rooms.mjs`, `hebrew-order.mjs`, `files.pb.js`).

Words: a **height** is the height of a caption on the drawing (§ 3.1), the unit for every size on a plan. A **piece** is the part of the plan a card shows. The **owner's copy** is the NAS copy. The **phone** is one installed copy of the app, also on a computer.

## 0. Decisions of this spec

| # | Decision | Why |
|---|---|---|
| D1 | Rooms are found by the drawing's own **layers** of walls and doors, not by dark pixels. A drawing without such layers gets fixed pieces only. ADR 0029. | On the owner's 29 points: 25 right rooms, 4 fixed pieces that are right too, none wrong (by pixels: 14, 7, 8). § 12 |
| D2 | A door is closed by its own symbol: the leaf and the arc reach both ends of the wall. No search for gaps. | It worked on both drawings; a gap search would also close narrow corridors. |
| D3 | «Кому решать» is kept on the mark as the contact's id and a copy of the role. A person deleted from the contacts leaves the role. | The person has left, the work still waits for an electrician. |
| D4 | The screen is called «Открытые проблемы». | «Проблемы» is already the shared list of kinds of problems in «Выпадающие списки». |
| D5 | A tick of a row that a filter or the search hides is taken off. | What is seen is what is sent. |
| D6 | In the PDF a number belongs to a mark on the drawing, not to a point: two points under one caption share it. | One frame cannot carry two numbers. |
| D7 | The day a problem was added is the earlier of `createdAt` and `markedAt`; a copy made by a point merge carries `addedAt`. | A changed description rewrites `markedAt`, a merge gives a new `createdAt`. |
| D8 | «📷 Фото» opens the phone's own menu (camera, gallery); the app has no window of its own for it. New against the mockup. | One tap less; the iPhone offers both by itself. |
| D9 | A photo is two things: a **record** of the project (point, problem, arrows) and a **file** under a key. One file may serve several records. ADR 0030. | 14 of the owner's 29 marks were made for several points at once: one picture, several points. |
| D10 | Files go through two routes of ours, not PocketBase's record API. | Rule 14; no address with a pass in it, and sending twice is harmless. Tried, § 12. |
| D11 | The phone makes both sizes, the full one (1,600 px) and the small one (320 px), and sends them together. | Lists need the small one at once, also offline. |
| D12 | The copy on Drive is one archive per month, sent only when that month changed. The app makes the files on the owner's Drive, one tap for a year. | One archive of everything would be sent whole every night; a service account cannot make files on the owner's Drive. |
| D13 | The space for the NAS copy goes from 20 GB to 60 GB. | Each photo is held 15 times: once in the data, 14 times in the nightly zips. § 7.5 |
| D14 | The PDF in the folder is made anew every night while there are open problems. | «לפני 12 ימים» grows by itself. |
| D15 | Nine tickets instead of eight: the list screen and the Drive copy are tickets of their own. | § 15. |
| D16 | **A problem holds any number of photos**, and so does a point; each has its own arrows. They are added when the problem is marked and at any time later, several at once from the gallery. All of them go into the PDF. | The owner's remark at the check of this spec, 2026-12-26. |

## 1. «Кому решать»

### 1.1 Data

Optional fields of a `problemMarks` record; no migration, old marks read as «не указано».

| Field | Value |
|---|---|
| `solverId` | the contact's id, or `null` |
| `solverRoleId`, `solverRole`, `solverRoleHe` | the role and a copy of its names: of the contact at the moment of choosing, or the role chosen without a person |
| `addedAt` | only on a copy made by a point merge (D7) |

`contacts` get `nameHe`. An older build writes marks by deep merge, so it keeps the fields it does not know.

### 1.2 The rules — `src/domain/solver.js` (new, pure)

- `solverOf(mark, ctx)` → `null` or `{ kind, name, nameHe, phone, role }`:

| Kind | When | Name and phone | Role |
|---|---|---|---|
| `person` | the contact is alive | the contact's present ones | the contact's present role |
| `gone` | `solverId` is set, the contact is deleted or missing | none | the living role by `solverRoleId`, else the copy |
| `role` | only a role | none | the same |

- `solverText(solver, lang)`: «Электрик, Моше»; without a role «Моше»; `gone` — «Электрик (человека нет в контактах)».
- `pdfName(contact)`: `nameHe`, else `name` when it has no Cyrillic letters, else empty.
- `solverOps(marks, choice, ctx)`: writes the four fields only; `markedAt` does not change.
- `addedAt(mark)`: `mark.addedAt`, else the earlier of `createdAt` and `markedAt`. The order everywhere: the newest on top, ties by the point's name.
- `sameText(a, b)`: descriptions are equal without invisible direction marks and double spaces (two of the owner's five pairs differ only by such a mark).

### 1.3 On the screen

- **Changed by ticket 10 (ADR 0031):** a point holds several open problems of one kind when the descriptions differ; a tap on a problem in the point card changes it in the same window; the drop-down «Проблема» has «➕ Новая проблема».
- **The window «Кому решать».** On top «Люди — из «Контактов» проекта. Если человека нет, можно выбрать только роль.» Then «Люди» (the order of «Контакты», with role and number), «Только роль» (living roles by name), «Не указано», «➕ Новый контакт» (the contact form; the new person is chosen after saving). The present choice has «✓». A tap chooses and closes.
- **The form «⚠ Проблема»** gets the field «Кому решать» after the description. One point whose chosen problem is open already: the field shows its solver. Several points: the field is written only when it was touched; new marks without it stay empty.
- **The point card:** under an open problem «Кому: Электрик, Моше», with «📞» and «💬» for a person with a number; a tap on the line opens the window. Empty: «👤 Кому решать».
- **The contact form:** «Имя на иврите (для PDF)», optional, right to left. Cyrillic is refused: «Имя на иврите пишется без русских букв». «Взять из другого проекта» copies it.
- **Deleting a contact** who has open problems adds to the question: «Он указан в «Кому решать» у открытых проблем: 3. Там останется только роль.»
- **The management sheet**, column «Проблема» / «בעיה»: ` · кому: Электрик, Моше` / ` · לטיפול: חשמלאי, משה` after the problem, without the number. The night job then reads `contacts` and the pool's `roles` too.
- **History:** `FIELDS.problemMarks` gets «кому решать», `FIELDS.contacts` «имя на иврите».
- **Point merge:** the copy of a mark carries the solver fields and `addedAt`.

## 2. «Открытые проблемы» — `src/app/views/problemlist.js` (new)

Opens from «⚠ Открытых проблем: N — показать» on «Проект», as a wide window like «Проверки с ошибками». `showProblemPoints` goes away; the filter «Проблемы» of «Точки» and «План» stays.

- **From top to bottom:** the search (`searchField`, rule 17) with «▽»; «Открытых проблем: 12 из 29 · новые сверху»; the rows; the bar at the bottom.
- **A row** is one problem of one point (`openProblemsOf`; several of one kind are several rows): a tick, the name and the type, the problem in red, «Кому: …», «23.12 · 3 дня» (today — «сегодня»), a small photo with the number of photos, «📞», «💬». A tap on the row opens the point card over the list; own texts are `data-notr`.
- **The funnel:** «Кому решать» (each person, each role without a person, «Не указано»), «Проблемы», «Шкафы», «Типы», on the owner's copy «Фото» («С фото», «Без фото»). These are the list's own filters, kept while the app is open, per project; not shared with «Точки».
- **The bar.** Nothing ticked: «📄 PDF: все показанные (12)». Ticked: «Выбрано: 3», «👤 Кому решать», «✔ Решено» (two and more — «Отметить решёнными: 3?»), «📄 PDF (3)». «☑ Все показанные» stands in the line of the count.
- The list follows the data while it is open. Nothing open: «Открытых проблем нет».
- **`problemButtons`** («Точки», «План», the rack screen) gets the third button «📄 PDF», active when a selected point has an open problem; it takes all open problems of the selected points.

## 3. Pieces of the plan

### 3.1 The height

Per drawing page: the median of the smaller side of `pos.w` × `pos.h` over the project's points on it, between 3 and 30; no sizes — 6. On the owner's drawings 5.7 and 5.8.

### 3.2 Rooms — `src/tohnit/rooms.js` (new, MuPDF; runs in the worker and in the night job)

`prepareRooms(mupdf, bytes, page, height)` once per page, then `roomOf(rooms, pos)`:

1. **Layers.** Walls: names with `WALL`, `GLAZ`, `COLS`, `COLUMN`, `קיר`, except `CWMG`. Doors: `DOOR`, `דלת`, except `TXT`, `TEXT`. Layers the drawing itself switches off are left out. No wall layer → no rooms on this drawing.
2. **The grid.** Only what stands in these layers is drawn, black on white, 6 cells per height (fewer when the page would pass 8 million cells; under 4 — no rooms). A cell darker than 235 of 255 is wall; walls are widened by one cell against hairline gaps.
3. **Regions** of connected empty cells.
4. **The region of a point:** the one with the most cells inside the caption's box, at least 30 % of it, counting only regions of 40 square heights and more. None — the box is widened by one height, then by two. So a door gets the room its caption stands in.
5. **It is a room** when its longer side is at most 62 heights, it fills at least 45 % of its own box, and it is not longer than 30 heights with a side ratio over 5 (a corridor). Everything else → the fixed piece.
6. **The number of a room:** texts like `FA-03` (`^[A-Z]{1,3}-?\d{1,3}[A-Z]?$`) of the layers `AREA-IDEN` and `ROOM` inside the region. One or two different ones are shown («FA-23 / FA-24»), more — none.

The constants stand together at the top of the module. The event log gets the time: «Комнаты: 343 мс, областей 418».

### 3.3 Cards — `src/domain/problemcards.js` (new, pure)

Input: the problems with their points, for each point its region or none, the pieces set by hand. Going from the newest problem to the oldest, a point goes to the first card that takes it:

1. **by hand** — points with the same `point.piece`; a point of the same room without a piece of its own joins when its caption is inside the piece;
2. **a room** — the points of one region;
3. **a fixed piece** — points of one page whose captions together fit into 29 × 21 heights;
4. **no place** — a card of its own, without a picture.

**The clip.** A room: its box with 2.5 heights around, all frames of its points inside, then widened to at least 28 × 20 heights and to a side ratio of at most 4:3 (tall) and 2:1 (wide). Fixed: 35 × 27 heights around the middle of the captions. Never past the edge of the page.

**Inside a card** problems with the same text, solver and day are one group; the groups and the numbers go newest first. Numbers run through the whole file, one per mark (D6).

**A point the drawing does not name** (added on site, an icon without a number): its type icon, when it stands for the point on «План», and its name in a white box beside the frame, on the picture and on the full plan of the PDF (the owner's remark at the check of ticket 03).

### 3.4 A piece set by hand

`point.piece = { sheet, page, box: [x0, y0, x1, y1] }`, written to every point of the card. «Как было» writes `null`. It counts only while the point stands on that sheet. A new drawing version moves it with its point (the box around its four moved corners); a point without a place there loses it. The night job uses the same pieces.

## 4. The PDF

### 4.1 Hebrew lines — `src/tohnit/hebrew.js` (new; KI-35, KI-42)

`visualOrder` and the drawing of a line move here from `legendhe.js`, which uses them. Checked against the browser's own order on 33 lines (§ 12); the tried code is `trial/hebrew-order.mjs`.

- Invisible direction marks are dropped first; a character neither font has is left out.
- A number is a unit with one `. , : / + -` between its digits and with `% ₪ $ € ° #` next to it. A number after a Latin word belongs to that word (`FA/D-03`).
- Signs between two numbers, or between a number and a Hebrew word, take the direction of the line. Brackets go by what they hold.
- `×` and `÷` are signs. Today's code takes them for letters.
- `wrapHe(text, size, width)` breaks by words before the order is counted. A telephone number is a piece of its own, always left to right.

### 4.2 The file — `src/tohnit/problempdf.js` (new)

`problemPdf(mupdf, input)` → bytes; the worker's command `problems` and the night job call it. A4 upright, Hebrew.

**The head of page 1:** «תקלות פתוחות: 29»; the project (`nameHe`, else `name`, as in the management sheet); «לטיפול: …» when one solver stands on every problem of the list; «עודכן: 26.12.2026 09:41»; «לחיצה על תמונה פותחת את התוכנית המלאה, לחיצה על מסגרת בתוכנית מחזירה לכאן». Every page: «עמוד 1 מתוך 7».

**A card,** the text on the right, the picture on the left:

| Part | What |
|---|---|
| the picture | at most 290 × 210 pt, a caption never over 7 pt, rendered at 3 px per pt, JPEG 80; a red frame per mark with its number in a red circle at the first free corner |
| «חדר FA-03» | when the room is known and has a number |
| the problem | red, 13 pt, wrapped: «תשתית: אין צינור» |
| its points | «❶ FA/D-03 · דלת», the type by its Hebrew name |
| the solver | «לטיפול: חשמלאי, משה» and the number, blue and underlined, a `tel:` link. A part that has no Hebrew is left out (§ 5) |
| the date | «נוסף: 23.12.2026, לפני 3 ימים»; «היום», «לפני יום», «לפני יומיים» |
| photos (ticket 07) | all photos of the card's problems, under the picture, two in a row, 140 × 105 pt (an upright one 105 × 140), with the numbers of their points; one picture of several points stands once in a card, with all their numbers |
| the link | «הצג בתוכנית המלאה» |

A card never crosses a page: what does not fit goes into the next card with «המשך». Without a place: «אין מיקום בתוכנית»; the drawing is not at hand: «התוכנית לא נטענה». Both have no picture and no link.

**The full plan:** a page per drawing with a listed point, the customer's own page as it is (vector, its layers), with only the red frames and numbers drawn in. `newGraftMap` copies the page together with `OCProperties`; a plain `graftPage` shows the layers the drawing had switched off (§ 12).

**Links:** a picture and «הצג…» → the plan at the frame; a frame → its card. Changed at the owner's check of ticket 04 (2026-12-26): no zoom is asked for, because the viewer of the iPhone keeps the zoom of the screen and puts the named place into its top left corner. Instead the page of the plan is enlarged (36 caption heights in the width of a card), with white margins, and the link names a place a third of a screen before the frame. **Photos** go in at 1,000 px, JPEG 70, with the arrows drawn; over 40 photos in one file — 700 px.

**No problems:** one page «אין תקלות פתוחות» with the date (only the folder needs it).

## 5. The preview and sending — `src/app/views/problempreview.js` (new)

«📄 PDF» opens the window «PDF: проблем 12», which follows the data.

- **Lines on top, only when needed:**

| When | Line | Button |
|---|---|---|
| a person without a Hebrew name | «У «Моше» нет имени на иврите: в PDF будут только роль и телефон.» | «Вписать» |
| a role without a Hebrew name | «У роли «Мегадиси» нет названия на иврите.» | «Вписать» (the form of the role) |
| no solver | «Без «Кому решать»: 4» | — |
| a drawing is not on the phone | «Чертёж «0» не загружен: карточки будут без картинок» | «Загрузить» |

- **The cards:** the picture with frames and numbers, «Комната FA-03», the problems in the language of the app. «Нажмите на картинку, если место вырезано неудачно.»
- **«Какое место показать»:** the drawing around the card with a blue frame. One finger inside moves the frame, a corner (24 px around it) changes its size, two fingers move and zoom the drawing (`gesture.js`). At least 12 × 9 heights; the frames of the points may fall outside, then «Точка FA/D-03 не попадёт в картинку». «Как было», «Готово».
- **The file** is made in the background half a second after the last change. Until then the button reads «Готовлю PDF…» and is off: the iPhone opens the share window only right inside a tap.
- **«➡️ Отправить»** — `shareFile` in `src/app/share.js`: `navigator.share({ files })` when `canShare` agrees and it is not a computer; else the file is downloaded: «Файл скачан — приложите его к сообщению». Closed without a choice — nothing.
- **«👁 Открыть PDF»** shows the pages inside the app, as an instruction in PDF does.
- **The name:** `תקלות פתוחות 2026-12-26.pdf`.
- An error: «PDF не получился: …», the cards stay.

## 6. The folder «Для руководства»

- The card of the folder gets the box «Список проблем (PDF)» with the line of its state, as the drawings have. The file is `תקלות פתוחות.pdf`; under the box: «Со всеми открытыми проблемами, именами, телефонами и фото. Видят все, у кого есть ссылка на папку.»
- `project.managers.problems = { on, fileId, hash, at, error, server }`. «🔄 Обновить всё сейчас» makes the file (`putNumbered`, kind `managers`) and shares it with the server for writing, and every drawing used for reading.
- **The night** (`updateProjectProblems` in `server-tables-lib.mjs`): a project with the box on is read every night, not only when something changed. The fingerprint holds the version of the look, the head, the texts, numbers, pieces, photos with arrows, the files of the drawings, and, while there are open problems, Israel's day (D14). The same → «без изменений». The result goes back by `setProject({ managers: { problems } })`.
- An error of this file does not stop the other files; it is counted like theirs.

## 7. The file store (the owner's copy only)

### 7.1 The record `photos`

A project subcollection, written like everything else (history, delta reads, the JSON backup): `{ file, pointId, markId, w, h, size, takenAt, arrows, gone }`.

| Field | Value |
|---|---|
| `file` | the key of the file, `ph_` and 16 letters and digits. Marking several points with one photo makes a record per mark with the same key |
| `markId` | the problem mark, or `null` — a photo of the point |
| `arrows` | `[{ ax, ay, bx, by }]`, parts of the width and the height, 0…1; `b` is the tip |
| `gone` | written by the night job when the file is erased; such a record is shown nowhere |

One photo — one record, so a problem has as many as were added (D16), in the order they were taken. An open problem shows the photos of every open mark of that problem on that point (two phones may have marked it twice). `photos` is listened to only where there is a file store. It is not in the app's own project file (`IMPORTABLE`), nor in «Удалённое».

**Point merge:** photos go with their mark; when the mark is closed because the kept point has the same problem open, to that one; photos of a removed point — to the first kept one.

### 7.2 The server

**Migration `1764000003_pm_schema_5.js`**, only adds: the collection `files`, every API rule `null`.

| Field | |
|---|---|
| `project` | relation, `cascadeDelete`: a project erased after a year takes its files along |
| `key` | text, unique, `^[A-Za-z0-9_-]{8,64}$` |
| `by` | the id of the sender |
| `full`, `small` | file, `image/jpeg` by content, 3 MB and 200 KB, `protected` |
| `created`, `updated` | as everywhere |

`PB_SCHEMA` and `PM_SCHEMA` become 5; `MIN_CLIENT_SCHEMA` stays 1.

**Routes**, for a signed-in user, in `pb/pb_hooks/pm/files.js`; body at most 4 MB:

| Route | Answers |
|---|---|
| `POST /api/pm/file` (form: `key`, `pid`, `full`, `small`) | 200 `{ ok }`; the key is there already in this project — 200 `{ ok, there }`; 403 `forbidden` — not a member, or a key of another project; 404 `no_project`; 422 `invalid`; 413 |
| `GET /api/pm/file/{key}`, `?small=1` | the picture with `Cache-Control: private, max-age=31536000, immutable`; not a member or no file — 404 `no_file` |

### 7.3 The phone — `src/app/pb/files.js` (new)

IndexedDB `pm-files`, a database of its own: an older build could not open `pm-pb` after its version went up. A row: `{ key, pid, uid, state, full, small, bytes, used }`, `state` — `wait`, `here`, `refused`.

- `repo.files`: `add(pid, { full, small })` → the key, `get(key, { small })` → a picture or `null`, `state(key)`, `waiting()`. `null` on the Firebase and on-device copies: no photo button is drawn. In `?mem=1` it lives in memory (`&memFiles=wait` keeps files waiting).
- **Sending:** one file at a time, after the write queue of this person is empty (the project must be on the server first). Kicks as for the write queue: a new file, `online`, return to the app, a reconnect, sign-in. At most 120 s per try.

| Answer | What happens |
|---|---|
| 200 | `here` |
| 401; 404 without a code (an older server) | waits, with the banners of today |
| no network, 429, 5xx | again after 2, 5, 10, 30, 60 s |
| 403, 404 `no_project`, 413, 422 | `refused`: «⚠ не принято сервером» on the photo, only «Удалить»; the event log names the reason |

- **«⬆ N»** counts waiting files too. Signing out with waiting files asks as for unsent records; another person's files wait for them.
- **Room on the phone:** full pictures up to 200 MB, small ones up to 60 MB; over that the ones not looked at longest go, never a waiting one.
- **Showing:** the small one first; the full one on a tap. Not here and no network: a grey tile «нет сети». 404: «Ещё не пришло с телефона Ивана», after 7 days «Файл так и не пришёл».

- **Originals (ticket 13.12):** the chosen file as it is, in IndexedDB `pm-originals` (apart from `pm-files`, so that an older build still opens that one), on the phone that added the photo only: 7 days, at most 500 MB, the oldest go first, before any waiting photo is given up. Never sent. «💾 В галерею» hands it to the share window; without it, the compressed picture and a line that says so.

### 7.4 Making the picture — `src/app/photo.js` (new)

The input `image/*`, several at once. Turned as the camera says, the long side 1,600 px, JPEG 0.8 (over 1 MB — 0.65); small — 320 px, JPEG 0.7. Drawing it anew drops the place and the camera data. Cannot be read: «Это фото не открылось. Попробуйте другое.» No room: «Фото не сохранено: на телефоне нет места». The problem is saved in both cases.

### 7.5 Space

A photo of 0.4 MB takes 6 MB: once in the data, 14 times in the nightly zips. At 100 photos a month — 7 GB a year; at 330 — 24 GB. So R-DATA-1 becomes 60 GB, enough for about 9,500 photos. From 2.5 GB of photos «Фото проекта» says: «Фото занимают 2,6 ГБ. Удалите ненужные.»

## 8. Photos and arrows on the screen

- **The form «⚠ Проблема»:** «Фото» — small pictures with «✕» and «📷 Фото», which stays there after every photo: the camera gives one at a time, the gallery several. They are written with «Сохранить». Several points: «Фото будет у каждой из 4 точек.»
- **The point card:** all small pictures of the problem, wrapped into rows, and «📷 Фото» after them under each open problem, so more can be added any day; solved ones show theirs without the button. The block «Фото точки»: «Как было», «как сделано». В PDF проблем не попадают.» A new photo opens on the full screen.
- **The full screen — `src/app/views/photoview.js` (new):** the photo, the point, the date and who took it; left and right through the photos of the same problem or point; two fingers zoom.
- **Arrows:** «➡️ Стрелка» puts one in the middle, a quarter of the width long, pointing up to the right. Red `#e11d2e`, the line 1.6 % of the long side, the head 5 %, a white edge. A tap chooses an arrow; an end stretches and turns it, the middle moves it (24 px around each), «Убрать стрелку». Not shorter than 6 %, always inside the photo. Written when the finger is lifted; of two people the later one wins.
- **«Поделиться»** gives the photo with the arrows drawn in; **«Удалить»**: «Удалить фото? Вернуть можно 30 дней.» A photo shared by several points: «Оно убирается только у этой точки.»
- The rules of arrows and their drawing points are `src/domain/arrows.js` (new, pure), one for the screen, the shared photo and the PDF.

## 9. «Фото проекта» — `src/app/views/photos.js` (new)

«Ещё» → «🖼 Фото проекта», under «Контакты», on the owner's copy.

- On top «Фото: 214, занимают 86 МБ», a file counted once. The state of the Drive copy (§ 10).
- «Проблема решена», «Старше месяца», «Точка удалена» — buttons that add up; «☑ Все показанные».
- A row per file, the newest on top: the small picture, the points («FA/12.In-03 и ещё 3»), «Проблема: …», «Проблема решена: …» or «Фото точки», «точка удалена», the date and the size.
- «Удалить выбранные (12, 5 МБ)»: «Удалить фото: 12? Вернуть можно 30 дней, потом они сотрутся совсем.» It deletes every record of these files.
- «↩ Вернуть удалённые (3)» opens the deleted ones of 30 days, each with the days left and «↩ Вернуть».
- **Erasing:** the job `backup`, after the copy has left the NAS, removes the files whose every record was deleted more than 30 days ago and marks the records `gone`; also files without any record older than 60 days.

## 10. The copies

- **On the NAS** PocketBase's nightly zips hold the files (§ 7.5).
- **On Drive:** the folder «Копия фото» in «Менеджер проектов» of the administrator, files «Фото 2027-01.zip». Inside: `<project id>/<key>.jpg`, full pictures only. The month is the one of `created`.
- **The files are made by the app:** «Фото проекта» → «Завести файлы для копии на Диске» (the administrator, Google's permission) makes this month and the next eleven, empty, and shares them with the server for writing. Later the app adds missing months by itself whenever the permission is there anyway, as `ensureServerAccess` does.
- **The job** (`backup`, after the zip of the data): for every month the fingerprint of its keys; equal to the one in the file's description → nothing. Else the archive is written to a file in `PM_STATE`, one photo at a time, and sent in parts of 8 MB (a resumable upload), so the job holds one photo and one part in memory.
- **The state** goes into every project with photos: `photoCopy = { at, files, missing, error }`. The line on the screen: «Копия на Диске: 26.12, все 214», «⚠ Копии на Диске нет: не заведены файлы», «⚠ Копия на Диске не обновилась: …». No file for a month is a warning; a failed upload makes the job red.
- **«Проверка копий»:** `ИТОГ.json` gets `photos: { files, copied, at }` of the last night; check 7 «Фото на Диске» is red when there are photos and the copy is older than 3 days or lacks files older than that. No photos — «пропущено».
- **Restoring:** `scripts/pb-restore.mjs … --photos <folder>` loads the unpacked archives; the small pictures are made anew by MuPDF. `ВОССТАНОВЛЕНИЕ.md` § 6 and § 7.

## 11. Edge cases

| Case | Behaviour |
|---|---|
| A solved problem marked again | A new mark: on top, the new day, its own photos |
| A photo added offline to a problem solved meanwhile on another phone | It stays with the solved one, seen in the card and in «Фото проекта» |
| A photo deleted on one phone, an arrow drawn on another | It stays deleted: `arrows` does not touch `deleted` |
| The point or the problem is deleted | The photos stay in «Фото проекта», «точка удалена» |
| The app is closed while a photo goes out | It goes again at the next start; the key makes it one |
| The record came, the file did not, and the other way round | § 7.3; a file without a record is erased after 60 days |
| «Откат записей» brings back a photo whose file is erased | `gone`: not shown |
| A person is removed from the project | 403 for their waiting files, 404 for reading |
| Many photos on one problem | All in the card and in the PDF; a card that grows past the page goes on in the next one with «המשך» |
| One of several photos is refused or still waits | Only that one carries the mark; the others are shown, sent and printed |
| Two points under one caption | One frame, one number, both names in the line |
| A drawing without wall layers, a scan, glass without a layer | Fixed pieces |
| The caption of a door stands outside | The fixed piece around it shows the door and a part of the room |
| Two rooms with no wall between them | One card, both numbers |
| The older project: open problems, drawings of another office | As above; its drawings were not tried |
| A project without any drawing | Cards without pictures, no plan pages |
| The Firebase and on-device copies | «Кому решать», the list, the preview and the PDF work as here; no photo buttons, no «Фото проекта». The Firebase night job is switched off, so its PDF in the folder is made by «🔄 Обновить всё сейчас» |
| The list is longer than 100 problems | Made all the same; the preview draws its pictures as they come into view |
| An own description with Latin letters, numbers, signs | § 4.1 |
| Hebrew interface | Rows mirror; numbers of telephones and points stay left to right |
| The app is newer than the server | Records and files wait, today's banner |

## 12. Checked for this spec (2026-12-26)

On the owner's two drawings and a copy of the data, in the scratchpad; nothing of it is in the repo.

| What | Result |
|---|---|
| Rooms of the 29 points with open problems | 25 rooms, all right; 4 fixed pieces: two cameras outside, two doors of an open server room |
| Other points of the drawing «0»: every 16th, 38 of 609, looked at one by one | 21 rooms, all right; 17 fixed pieces (corridors, halls, outside) |
| All 609 points | 428 rooms, 181 fixed pieces |
| The roof drawing: 109 points, 27 looked at | 22 rooms, 87 fixed pieces, no wrong room |
| Room numbers | 94 of 102 rooms have one, 7 have two, 1 none |
| Time on the PC | 0.35 s for the rooms of a page, 1.2 s for 16 pictures, 1.8 s for the whole file. **Not measured on the iPhone** |
| Cards | 29 problems → 16 cards, 29 numbers |
| The file | 7 pages, 2.0 MB, of it 0.9 MB pictures; 61 links, none broken; a made-up file with both plans — 4.5 MB |
| Layers switched off in the drawing | `graftPage` shows them; with the graft map and `OCProperties` they stay off |
| Memory of the file in Node | 265 MB (the agent has 1 GB) |
| Hebrew order against the browser | 33 lines; 32 equal at once, the last after `×` became a sign |
| A photo to a real PocketBase 0.42.3 | sent, sent again, two at once → one file; a stranger 403 and 404, no sign-in 401; a page called `.jpg` 422; 3.5 MB 422, 5 MB 413 |
| PocketBase's own address of a file without a pass; the record API as a member | 404; 403 |
| Deleting a record, a project | the files leave the disk |
| 60 photos one after another; the zip of PocketBase | 0.7 s; the zip holds them |

**Not checked, first in their tickets:** the time of the rooms on the iPhone (03); the share window with a PDF from the icon (04); links in WhatsApp's reader for this file, tried with a sample in the description (04); the camera, a 48-megapixel photo and the memory of the iPhone (06); a resumable upload by the service account into a file the app made (09).

## 13. Texts

English and Hebrew of the main new strings; the tickets add the rest in the same words («шкаф» — cabinet, ארון; «чертёж» — drawing, תוכנית). `{}` is an inserted value. Hebrew of the PDF is in § 4.

| Russian | English | Hebrew |
|---|---|---|
| Кому решать | Who must solve it | לטיפול |
| Кому: {} | For: {} | לטיפול: {} |
| не указано | not set | לא צוין |
| Люди | People | אנשים |
| Только роль | Role only | תפקיד בלבד |
| ➕ Новый контакт | ➕ New contact | ➕ איש קשר חדש |
| {} (человека нет в контактах) | {} (the person is not in the contacts) | {} (האדם לא נמצא באנשי הקשר) |
| Имя на иврите (для PDF) | Name in Hebrew (for the PDF) | שם בעברית (ל-PDF) |
| Имя на иврите пишется без русских букв | A Hebrew name has no Russian letters | שם בעברית נכתב בלי אותיות רוסיות |
| Открытые проблемы | Open problems | תקלות פתוחות |
| Открытых проблем: {} из {} · новые сверху | Open problems: {} of {} · newest first | תקלות פתוחות: {} מתוך {} · החדשות למעלה |
| Открытых проблем нет | No open problems | אין תקלות פתוחות |
| 📄 PDF: все показанные ({}) | 📄 PDF: all shown ({}) | 📄 PDF: כל המוצגות ({}) |
| Отметить решёнными: {}? | Mark as solved: {}? | לסמן כפתורות: {}? |
| PDF: проблем {} | PDF: {} problems | PDF: {} תקלות |
| У «{}» нет имени на иврите: в PDF будут только роль и телефон. | “{}” has no Hebrew name: the PDF will show only the role and the phone. | ל„{}” אין שם בעברית: ב-PDF יופיעו רק התפקיד והטלפון. |
| Без «Кому решать»: {} | Without a solver: {} | ללא גורם מטפל: {} |
| Чертёж «{}» не загружен: карточки будут без картинок | The drawing “{}” is not loaded: the cards will have no pictures | התוכנית „{}” לא נטענה: הכרטיסים יהיו בלי תמונות |
| Комната {} | Room {} | חדר {} |
| Нажмите на картинку, если место вырезано неудачно. | Tap a picture if the wrong place is shown. | הקישו על תמונה אם המקום נחתך לא טוב. |
| Какое место показать | Which place to show | איזה מקום להציג |
| Как было | As it was | כמו שהיה |
| Готовлю PDF… | Making the PDF… | מכין PDF… |
| 👁 Открыть PDF | 👁 Open the PDF | 👁 לפתוח את ה-PDF |
| Файл скачан — приложите его к сообщению | The file is downloaded — attach it to a message | הקובץ הורד — צרפו אותו להודעה |
| Список проблем (PDF) | List of problems (PDF) | רשימת תקלות (PDF) |
| 📷 Фото | 📷 Photo | 📷 תמונה |
| Фото точки | Photos of the point | תמונות של הנקודה |
| Фото будет у каждой из {} точек. | Each of the {} points will have the photo. | התמונה תופיע בכל אחת מ-{} הנקודות. |
| ➡️ Стрелка | ➡️ Arrow | ➡️ חץ |
| Убрать стрелку | Remove the arrow | להסיר את החץ |
| Удалить фото? Вернуть можно 30 дней. | Delete the photo? It can be returned for 30 days. | למחוק את התמונה? אפשר להחזיר במשך 30 יום. |
| Ещё не пришло с телефона {} | Not here yet from the phone of {} | עוד לא הגיעה מהטלפון של {} |
| ⚠ не принято сервером | ⚠ refused by the server | ⚠ השרת לא קיבל |
| Фото не сохранено: на телефоне нет места | The photo is not saved: the phone is full | התמונה לא נשמרה: אין מקום בטלפון |
| Фото проекта | Photos of the project | תמונות הפרויקט |
| Фото: {}, занимают {} | Photos: {}, they take {} | תמונות: {}, תופסות {} |
| Проблема решена · Старше месяца · Точка удалена | Problem solved · Older than a month · Point deleted | התקלה נפתרה · ישנות מחודש · הנקודה נמחקה |
| Удалить выбранные ({}, {}) | Delete the chosen ({}, {}) | למחוק את המסומנות ({}, {}) |
| ↩ Вернуть удалённые ({}) | ↩ Return deleted ({}) | ↩ להחזיר מחוקות ({}) |
| Завести файлы для копии на Диске | Make the files for the copy on Drive | ליצור קבצים לגיבוי ב-Drive |

## 14. Tests and documents

**Automated:**

- `solver.test.js`: the table of § 1.2; a role renamed, deleted; `pdfName`; `addedAt` after a change, a merge, a second marking; `sameText`. `merge.test.js`: the copy keeps solver and day; photos of § 7.1. `report.test.js`: the column in both languages, unchanged without a solver.
- `problemlist.test.js`: order, days, filters, ticks of hidden rows. `filter-control.test.js`: rules 13 and 17 cover the new screen.
- The test drawing (`testplan.js`) gets the layers `A-WALL`, `A-DOOR`, `A-AREA-IDEN`: rooms with doors, a corridor, a hall, two rooms without a wall between them, a door whose caption is outside. `rooms.test.js`: each of them, a drawing without layers, a layer switched off, a turned page, a caption on a wall. The checks of the plan stay as they are.
- `problemcards.test.js`: grouping, the clip at the edge of the page, pieces by hand, shared marks, numbers. `sheetfit.test.js`: a piece moves with its point.
- `hebrew.test.js`: the 33 lines with the browser's order as the expected one; wrapping; the legend of the management drawings changes only where KI-35 and KI-42 say.
- `problempdf.test.js`: read back from the made file: every card leads to its frame and back, the `tel:` links, the number of pages, a problem with one, two and seven photos, a card that continues, a point without a place, layers switched off, no problems.
- `tables` tests: the box off, the same day twice, the next day, a solved problem, an error of this file alone.
- `pb-files.test.js`, a real PocketBase: every row of § 7.2; schema 5 on a server with data; both write rules and the record API closed (rule 14). `files-queue.test.js`, fakes: every answer of § 7.3, a cut in the middle, a restart, another person, the write queue first, room on the phone, five photos of one problem added at once offline.
- `arrows.test.js`: ends, turning, the edge, the drawing points. `photocleanup.test.js`: 30 days, one of two records deleted, files without a record.
- `photocopy.test.js`: months, an unchanged month, a missing file, a cut upload; the archive opens with `unzip`. `backup-check.test.js`: check 7. The restore with `--photos` against a real PocketBase.

**In the browser**, `?mem=1&memPlan=1`, 375 and 420 px, Russian and Hebrew, dark and light: both mockups walked through. Photos also on the local PocketBase, two people, off and on again.

**Before the push of ticket 06:** the migration on a copy of the real data (`docs/workflow.md`), a word to the owner about the backup, a rollback branch.

**The owner,** on the NAS copy on the iPhone: the checks of both ideas; in 03 the pieces on the real drawing; in 06 three photos on one problem: two at marking, one the next time.

**Documents:**

- ADR 0029 and 0030 (written with this spec, planned until tickets 03 and 06). ADR 0027 → accepted without «planned» in 09.
- `CONTEXT.md`: Solver, Problem list, Problem photo lose «planned» in their tickets; new, planned: Piece, File store, Photo copy.
- `docs/nas-requirements.md` in 06: a version line, schema 5, R-DATA-1 60 GB, `pb_data/storage`; in 09 the photo archives in R-BAK-2 and R-JOB-1. `nas-message-11.md` in this folder in 06.
- `docs/workflow.md`: `&memFiles=wait`. `PROJECT_CONTEXT.md`, Environment: IndexedDB `pm-files`.
- `KNOWN_ISSUES.md`: KI-35 and KI-42 → fixed (04).
- `ВОССТАНОВЛЕНИЕ.md`: photos in § 1, § 6, § 7; § 3.4 names check 7.
- The guide with each ticket (rule 8); the tour: «Открытые проблемы» in the topic of problems, if there is one, else no new topic.

## 15. Proposed tickets

| # | Ticket | Complexity | Blocked by |
|---|---|---|---|
| 01 | «Кому решать»: the field, the window, the card, the Hebrew name, the sheet (§ 1) | medium | — |
| 02 | The screen «Открытые проблемы» (§ 2 without «📄 PDF») | medium | 01 |
| 03 | Pieces of the plan: rooms, cards, the preview with the frame; no file yet (§ 3, § 5 without the file) | complex | 02 |
| 04 | The PDF: Hebrew lines, cards, the full plan, links, sending, the button on «План» (§ 4, the rest of § 5) | complex | 03 |
| 05 | The PDF in the folder and at night (§ 6) | medium | 04 |
| 06 | The file store: the migration, the routes, the queue; «📷 Фото» on a problem and a point, the photo on the full screen (§ 7, § 8 without arrows) | complex | 01 |
| 07 | Arrows, «Поделиться», photos in the list and in the PDF (the rest of § 8, § 4.2) | complex | 04, 06 |
| 08 | «Фото проекта», returning, erasing (§ 9) | medium | 06 |
| 09 | The copy on Drive, «Проверка копий», restoring (§ 10) | complex | 08 |

With the slicing and the review that is eleven sessions after this one.
