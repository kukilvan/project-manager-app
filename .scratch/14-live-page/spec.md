Status: accepted

# Stage 14. Live page for management — spec

Built from `.scratch/14-live-page/description.md` (accepted 2027-01-02), which takes in idea 026. Where this spec, the description, the mockups and the idea differ, this spec wins; the differences are in § 0. Mockups: `mockups/live-page.html`, `mockups/live-card.html`. Code that was tried for this spec and carries no owner's data: `trial/` (`live.pb.js`, `migration.js`, `pack.mjs`).

Words: the **page** is the live page, the **card** is «🌐 Живая страница» in the app. The **extract** is the only data the page gets. The **key** is the secret part of the link, after «#». A **pack** is one sheet of a drawing cut into ready pictures, in one file. The **job** is the command `live` of the job runner on the NAS. A **point** of a size is the PDF unit (the owner's sheets are 2,863 × 1,757).

## 0. Decisions of this spec

| # | Decision | Why |
|---|---|---|
| D1 | The extract is made by the **job on the NAS**, every 5 minutes, and only when something changed. Not by PocketBase's hooks. | The rules of colours, statuses and problems are `src/domain/` and run in Node as they are; the hooks' engine would need a second copy of them. 31 ms for 725 points. |
| D2 | Drawings are **ready pictures**, not the PDF with the app's reader. ADR 0035. | Both drawings: 6.6 MB instead of 8.0; no reader of 10.4 MB and no drawing work on a weak phone. § 12 |
| D3 | The key and the switch live **on the server only**, in a collection of their own, never in the project's data. ADR 0036. | Otherwise the key gets into the history, the JSON backup on GitHub, the Drive copy and «Импорт данных». Switching off and changing act at once, without waiting for the job. |
| D4 | The link and the content are two collections. | The job writes the content, people write the link: a slow job cannot bring an old key back. Tried, § 12. |
| D5 | The key goes to the server in a **request header**, never in an address. | It is in no log: checked in PocketBase's own log, § 12. |
| D6 | The page has a small service worker of its own, written by hand, not Workbox. | The app's service worker deletes every Workbox cache whose name holds its address, and `https://<host>/` is a part of `https://<host>/live/`: each update of the app would take the page's offline copy away. Found in Workbox's code. |
| D7 | The page has **no web manifest**. | Without one the iPhone puts the present address on the home screen, the key with it; a manifest would send every icon to one address without a key. To be proved on the iPhone in ticket 02, § 7.4. |
| D8 | The page's texts are a file of its own, not the app's translation layer. | The app's layer reads the app's settings on the device, and its dictionaries are ten times the page. |
| D9 | **Works «не в готовности» are not on the page** (new against the description). | They would stand as «not done» on a point that is dark green and «готово», and the owner has set them apart himself. |
| D10 | The work of the pull is one line, «Протяжка», with «1 из 2» while it is unfinished; no kinds of cable, no circles per cable, no «ЭМ» / «МХ» on doors. | As in the mockup; what is not promised stays private. |
| D11 | A faulty check counts as not done in the list of works. | «Проверка ✓» beside «неисправна» would contradict itself. |
| D12 | An **archived** project goes on as before until the page is switched off; a **deleted** one answers as a dead link at once. | Nothing changes in an archived project, so its data is always right. |
| D13 | The time on the page is when the job last **looked**, not when something last changed. | «Данные на вчера» on a page that is right would frighten for nothing. |
| D14 | The owner's own opening with «🔗 Открыть» does not count as «Последний раз открывали»; opening the link from a chat does. | The line answers «смотрят ли они», and the page knows nobody. |
| D15 | For use without a network: all drawings, all small photos, and the full photos of open problems up to 40 MB. Other full photos come at a tap. | The owner's photos are 590 KB each on average; a hundred of them is too much for a manager's phone. |
| D16 | The page erases what it keeps of **every** dead link on the phone, not only of the one being opened. | After «Сменить ссылку» nobody opens the old address again, and the phones and photos would stay. |
| D17 | Six tickets, the server side first. | The owner sees data only when the NAS project runs the job: that request has to go out first. § 15 |

One promise of the idea cannot be kept as written: a **first** visitor whose network works while the NAS is off sees Cloudflare's own error page, because the page itself comes from the NAS. «Сервер не отвечает, попробуйте позже» is shown to those who have opened the page before.

## 1. The card «🌐 Живая страница» — `src/app/views/livecard.js` (new)

On the screen «Ещё → Для руководства», above «📁 Папка для руководства». Only where the repo has `live` (the NAS copy); the Firebase and on-device copies and `?mem=1` do not show it. `src/app/pb/livelink.js` (new) asks the routes of § 4.2.

| State | What the card shows |
|---|---|
| off | the switch and the explaining text |
| on, no data yet | the link, the three buttons, «Страница готовится. Первые данные появятся в течение 10 минут.» |
| on, with data | the link, «➡️ Отправить», «📋 Скопировать ссылку», «🔗 Открыть»; «Данные на странице: сегодня, 14:10. Чертежей: 2.»; «Последний раз открывали: …» or «Ещё не открывали.»; «🔁 Сменить ссылку» |
| the job looked over 30 minutes ago, or nothing is made 30 minutes after switching on | instead of the line of the data, in orange: «⚠ Данные не обновляются с 12:05. На домашнем сервере не работает задание.» |
| a drawing is not ready | «Чертёж «…» готовится.» or, in red, «Чертёж «…»: сервер не может его открыть. Нажмите ниже «🔄 Обновить всё сейчас».» |
| no drawing is ticked | «Ни один чертёж не отмечен. Отметьте их ниже, в «Тохниты в папке».» |
| no network | «Нет связи: ссылка видна только с интернетом.»; the switch does not answer |
| the server has no such route yet | «Сервер ещё не обновился. Попробуйте через несколько минут.» |

- Asked when the screen opens, after every action, and every 20 seconds while it is on the screen.
- The switch: on — at once. Off — the question «Выключить страницу?». Off and on again keeps the key. «🔁 Сменить ссылку» — the question «Сменить ссылку?».
- «➡️ Отправить»: the phone's share window (`share.js`) with the address only, no name of the project.
- «🔗 Открыть» opens `https://<host>/live/#<key>.me`. The page keeps «this is the owner's device» in its own store, takes `.me` off the address, and from then on does not report its openings (D14). The iPhone opens it in the window of the app itself, with no way back (the owner's check of ticket 02): so a page opened this way has «←» on top, and «← Вернуться в приложение» on the screens of one message; not on a computer, where it has a tab of its own.
- Any member of the project may do all this, as with the folder today.
- The names and ticks of the drawings stay in «Тохниты в папке». Its text gets a sentence: «Эти же чертежи и названия видны на живой странице.»

## 2. The extract — `src/domain/liveextract.js` (new, pure)

### 2.1 What is in it

`liveExtract(ctx, project, { packs, dict })` → `{ extract, names }`: the extract, and the names of the files a visitor may ask for (`names`: the packs and the photo keys in it). It **builds** every object field by field from the list below and never copies a record or spreads one, so a new field of a record is private until somebody adds it here.

| Part | Fields |
|---|---|
| head | `v` (the format, 1), `name: { ru, he }` of the project |
| `types`, `works`, `kinds`, `roles` | names as `[ru, he, en]`; points and problems refer to them by number |
| `icons` | by type: the small picture, `w`, `h`; only of types that have a point drawn by its icon |
| `drawings` | `id`, `name`, `pages: [{ page, w, h, pack, size }]`; `pack: null` — not ready yet |
| `points` | `id`, `label`, `type`, `rack`, `floor`, `status` with two numbers for «1 из 2», `kind` (the line of the legend), `color`, `works: [[work, done, total]]`, `problems`, `photos` |
| `marks` | one per mark on a shown sheet: drawing, page, `x`, `y`, `w`, `h`, `kind`, `color`, `full`, whether it needs a label or an icon, the numbers of its points |
| a problem | `id` of the mark, `kind`, `text` (own text, one string) or `desc` (`[ru, he, en]`), `role`, `name`, `nameHe`, `phone` as typed, `call` for `tel:`, `since` (Israel's day) |
| a photo | `file` (its key), `w`, `h`, `arrows`, `day` |
| `places` | drawing, page, `x`, `y`, `photos` |

**Never in it:** lengths and meters, kinds and numbers of cables, MAC, serial numbers, ports, panels, notes, `planName`, the door configuration, delay reasons and culprits, to-dos, contacts as a list and their notes, days, entries, pulls, who did, marked or photographed anything, names and e-mails of members, file ids of Google Drive, `project.managers`. A solved problem and its photos are not there either.

### 2.2 The rules

- **Points:** every living point of the project, as on «Готовность» of the app.
- **Drawings:** those of `sortedDrawings` ticked in `project.managers.drawings`, in their order, named as in the folder (`managerName` moves from `managersfolder.js` into `src/domain/managers.js`). The pages are those with a point or a place; a drawing with none shows its first page.
- **`kind` and `color`:** of `planColor` for a point, of `markColor` for a mark: red → `problem`; `full` → `ready`; blue → `measured`; gray → `new`; brown → `pulled`; the gradient → `after`.
- **`status`:** `ready` when `planColor` gives `full`, else by `info.status` (§ 11.3). So a point with all its works done and an open problem reads «проверена», red, with the problem under it.
- **`works`:** of a composite point its tasks, those of one work added up by quantity; the pull is one line over all its cables; works with `planColour: false` are left out (D9); a work in `badWorks` is not done (D11). Of an old point the stages of `pointStages`. The pull first, then the order of the app's card.
- **Problems:** `openProblemsOf` (a duplicate once), the solver by `solverOf`. `gone` — only the role, without «человека нет в контактах». The phone only of a `person`, and only when `phoneOf` can call it.
- **Photos:** `photosOfPoint`, `photosOfMark`, `placesOn` of the shown drawings. A photo whose file has not come from its phone yet is in the extract too (§ 6.4).
- **Names:** Hebrew — `nameHe`, else the app's Hebrew dictionary, else the Russian. English — `nameEn`, else the English dictionary, else the Russian. `dict` is given by the job from `src/i18n/*.json`. The names of the project, drawings and people and the own text of a problem are shown as typed and never looked up (KI-34). A person: on the Hebrew page `nameHe`, else the name as typed.
- Invisible direction marks are taken off every text (`plainText`).

### 2.3 The fingerprint

`tag` — the first 16 letters of SHA-256 of the extract's JSON. Nothing in the extract depends on the clock: «3 дня» is counted on the phone from `since`.

## 3. Data on the server

### 3.1 Schema 7 — `pb/pb_migrations/1764000004_pm_schema_7.js`

Three collections, every API rule `null` (rule 14), each row with its `project` (erased with it). Only adds.

| Collection | Fields | Who writes |
|---|---|---|
| `live_links` | `project` (unique), `key` (unique), `on`, `opened` (ms), `by`, `onAt` (ms), `updated` | people, by § 4.2; `opened` — the public route |
| `live_pages` | `project` (unique), `extract` (JSON, up to 5 MB), `names`, `tag`, `checkedAt`, `madeAt`, `fullAt` (ms), `v`, `report` | the job |
| `live_files` | `project` + `name` (unique), `file` (up to 30 MB, protected), `created` | the job |

`live_pages` and `live_files` also have `created` and `updated` (ticket 01): the job's reader goes page by page in that order.

- The key: 22 letters and digits from PocketBase's `$security.randomString`, about 131 bits. It is kept as it is, because the card has to show it again.
- `live_files` is apart from `files`, so the night cleaning of photos never sees the drawings.
- `PB_SCHEMA` = 7. An app with schema 7 on a server with 6 gets the answer it knows («server older»).
- Before the push: the migration on a copy of the real data, a word to the owner about the backup, a rollback branch (`docs/workflow.md`).

### 3.2 Copies and restoring

- PocketBase's nightly zips hold all three. The packs add about 7 MB, 14 times: 100 MB, inside the 60 GB of R-DATA-1.
- The JSON export does **not** hold them (D3). After a restore from it the page is off; switching it on gives a **new** link, which has to be sent again. A line in `ВОССТАНОВЛЕНИЕ.md`.

## 4. The routes — `pb/pb_hooks/pm/live.js` (new), registered in `pm.pb.js`

### 4.1 Public, without a sign-in

The key comes in the header `X-Live-Key`. Every answer has `Cache-Control: no-store` and `X-Robots-Tag: noindex`.

**`GET /api/pm/live`**

| Case | Answer |
|---|---|
| no key, a wrong, an old or a switched-off one; the project is deleted | 404 `{"status":404,"code":"no_page"}`, the same in every case |
| the link is good, the job has not made the page yet | 503 `not_ready` |
| `X-Live-Have` is the present fingerprint | 204 with `X-Live-Tag` and `X-Live-At` |
| else | 200, the extract, `X-Live-Tag`, `X-Live-At` = `checkedAt` |

- Headers of our own instead of `ETag` and 304: Cloudflare may rewrite or drop an `ETag` when it packs an answer, and the page would then load everything every two minutes.

- A key that is not 22 letters and digits is refused before the database is asked.
- `X-Live-Open: 1` (a page has just been opened): `opened` is written, at most once a minute, by one SQL update of that field alone. It touches no record of the project, no history, no phone.

**`GET /api/pm/live/file/{name}`**, `?small=1` for the small picture of a photo

- The key as above; then the name must be in `names` of the project's page, else 404 `no_file`. Only then the file is looked for: a pack in `live_files`, a photo in `files` with the same `project`.
- A name that is allowed but has no file yet (the photo is still on a phone): 404 `no_file`.

### 4.2 For members

`GET /api/pm/live-link/{project}` and `POST` of the same with `{ "do": "on" | "off" | "new" }` → `{ on, key, onAt, opened, checkedAt, drawings: [{ name, ready, error }] }`; before the first «Включить» `{ on: false }`. Not a member — 404 `no_project`; another `do` — 422. In one transaction; two people switching on at once get one key. `new` on a page that is off changes the key and leaves it off.

### 4.3 Limits and safety

- PocketBase's limits of R-PB-6 stay: 300 requests in 10 s for a guest address. The page asks one thing at a time for packs and two for photos, and at 429 waits 15 s.
- Guessing a key of 131 bits is hopeless at any speed; 200 wrong keys at once were answered without trouble (§ 12).
- The page is on the same address as the app, where a helper's sign-in is kept. So: the page puts texts on the screen only as text, never as HTML; a `Content-Security-Policy` in its `index.html` allows scripts and requests only to itself (`default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'`); `referrer` is `no-referrer`. The only addresses it makes are `tel:` with the number of `phoneOf`.

## 5. The job — `node scripts/nas-jobs.mjs live`

`scripts/live-job.mjs` (new) over the PocketBase source, which gets the methods for the three collections. Started by the agent every 5 minutes.

1. A lock `live.lock` in `PM_STATE`; another `live` still working — end quietly with 0. It does not wait for `backup` or `tables`.
2. The links that are on. None — end, print nothing.
3. Per project, whether anything changed since `checkedAt` minus 10 minutes: the project itself, `changedSince` over the collections the extract reads (those of the night sheets without `culprits`, `delayReasons` and `units`, plus `photos`; `cabinetSettings` stays, ticket 01: on an old point it says how many cables are to be pulled), the pool's `problems` and `roles`. Made anew without asking: no page yet, another `v`, a pack is missing, `fullAt` is over 24 hours old.
4. Changed: read, build, compare the fingerprint, write `live_pages`. Not changed: only `checkedAt`.
5. Packs that are missing, one at a time (§ 5.1). The extract goes out first with `pack: null`, so points are seen at once, and again after each pack.
6. Packs no extract names any more are erased 24 hours after they were made.
7. `state.json` gets `live: { ok, at, error, okAt }`. A line is printed only when something was made or failed.

A failure of one project does not stop the others; the exit code is then 1. A drawing that failed is tried again after an hour, or at once when its entry changed.

### 5.1 A pack — `src/tohnit/livepack.js` (new, MuPDF)

- The PDF is taken from Google Drive with the service account, as the night files are. The rights are those the app gives when «🔄 Обновить всё сейчас» puts the drawing into the folder; without them the card says what to press (§ 1).
- Three sizes: 1, 2 and 4 pixels per point. A sheet whose largest picture would pass 150 million pixels gets smaller ones in the same proportion.
- Hidden captions (`drawing.hidden`) are painted white first, as in «PDF с номерами».
- Drawn in blocks of 2,048 px, cut into tiles of 512 px, each a PNG with a palette of 64 colours; white tiles are left out. Drawing tile by tile took over 100 s for the second drawing, in blocks 18 s.
- The file: `PMT1`, the length of the index, the index as JSON (`w`, `h`, `tile`, and per size `z`, `cols`, `rows`, `tiles: [[from, length] or 0]`), the pictures.
- The name: `dw_` and a fingerprint of the drawing's `id`, `fileId`, `addedAt`, `size`, its hidden captions, the page and the version of the look. A changed drawing is a new name, so nobody gets an old sheet under new points.

## 6. The page — `src/live/` (new), built into `dist-nas/live/`

Vanilla JS as the app, one script and one style, no MuPDF, nothing loaded later by parts: an open page must not ask for a file that the next build has removed.

### 6.1 The build

`vite.live.config.js`, run by `scripts/build-nas.mjs` after the app's build, base `/live/`. The Pages build has no page. The app's service worker: `live/**` is not in its cache, and `/live` is in `navigateFallbackDenylist`, so the app never answers for the page.

What the page takes from the app: `src/domain/` (legend, search, arrows, zoom of a photo, days of Israel), `h()` of `src/app/ui.js`, `createViewer` of `views/planview.js`, `arrowdraw.js`. Two changes in the app, without a change in behaviour:
- `createViewer` takes the picture of a piece from `render(page, clip, zoom)` when it is given, else from the worker as now; `sharpest` — the largest zoom worth asking for (4 for a pack);
- the drawing of frames, labels and cameras moves from `views/plandraw.js` into `views/markdraw.js`, which does not know the app's store; `plandraw.js` passes it on.

A test walks the imports of `src/live/`: nothing of `store.js`, `repo.js`, `pb/`, `google.js`, `log.js`, `src/i18n/`, no `localStorage`, no `innerHTML`.

### 6.2 Opening

1. The key from the address; `.me` is taken off. The rest of the address stays: the icon on the home screen needs it. Another key put into the open page (`hashchange`) — the page starts anew with it.
2. No key: one link is kept on this phone — it is opened; several — a list of their projects; none — «Откройте ссылку, которую вам прислали.» in three languages.
3. The first time on a device: the choice עברית, Русский, English, under the name of the project. Kept for all links; «🌐» on top changes it. The page is right to left in Hebrew; the drawing, labels and phones stay left to right.
4. What is kept is shown at once, then the server is asked.
5. Later: every 2 minutes while the page is on the screen, and when it comes back to the screen or the network returns. Data is at most 5 + 2 minutes and the job's own work old.

| Answer | What is seen |
|---|---|
| 200, 204 | «Обновлено в 14:10» (`X-Live-At`); of another day «Обновлено 01.01, 14:10»; older than 30 minutes — orange, «Данные на 14:10» |
| 404 with the code `no_page` | everything kept of this link is erased; «Ссылка больше не действует. Попросите новую.» in three languages |
| 503 `not_ready` | «Страница готовится. Откройте её через несколько минут.»; asked again every 30 s |
| no network | «⚠ Нет связи. Данные на 14:10»; with nothing kept «Сервер не отвечает, попробуйте позже» in three languages |
| anything else: 429, 5xx, a 404 without our code, a page of Cloudflare | as no network; **nothing is erased** |

The title and the icon's name become the name of the project after the data has come. What stands in the file itself, and so in the preview in a chat, is neutral: «תוכנית הפרויקט · План объекта · Site plan». `noindex` in the page.

### 6.3 «План»

- The sheets as tabs under the top; a drawing of several pages — a tab per page, «קומה 0 · 2».
- The marks as on the app's plan: the frame of the mark's colour, thicker when ready, a label where the drawing does not name the point, the icons of types, cameras at points and places (`photoplaces.js`). Zoom with two fingers, «＋», «−».
- **The legend** under the drawing: the six lines of the app without the circles. A tap leaves only these points bright, the others pale and without labels; the second tap on the same line gives all back. A mark of several points is bright when one of them is of that line.
- **The search:** the rule of `pointsearch.js` over label, rack, type, floor and problems, in the three languages. Up to 50 answers under the field; «Ничего не найдено». A tap opens the sheet, puts the point into the upper part of the screen with a blue ring and opens its card. A point of a pale line: the legend is switched off.
- A tap on a mark opens the card; several points on one mark — first the list «Точки на этой отметке». A tap on a camera opens its photos.
- A sheet without a pack: the marks on white and «Чертёж готовится».

### 6.4 The card of a point and photos

- As in the mockup: type, rack, floor, status; the open problems, each in a red box: the kind, the description, «Решает: …», since when, «📞», photos; «Работы: сделано 2 из 4», done ones with ✓, others with ○ and «1 из 2»; «Фото точки».
- A part that is empty is left out: no floor, no photos, nobody to solve. A point without a place: «Места на плане нет».
- «Решает»: the role and the name; only what is there.
- New data while the card is open: the card stays and shows the new state. The point is gone: it closes, «Этой точки больше нет».
- A photo on the full screen: left and right, zoom, red arrows, the point, the problem, the day. No author, no saving button. The full picture is not here: the small one enlarged and «Полное фото — только с интернетом»; the file has not come from its phone: «Фото ещё не пришло».

### 6.5 «Проблемы» and «Готовность»

- **«Проблемы N»**: a row per open problem of a point, the newest on top, ties by label: a small photo with the number of photos, the label, type, drawing, the kind, the description, who solves it, the age. A tap shows the place on the plan with the card; without a place — the card alone. None: «Открытых проблем нет».
- **«Готовность»**: «Готово точек: 85 из 725» with a bar; bars by rack in the order of the app, then by type by name. A point without a rack: «Без шкафа». Ready is `kind: ready`, so the bars, the plan and «Проект» of the app agree.

## 7. What the page keeps

### 7.1 The store

IndexedDB `pm-live`, nothing else: `links` (by key: the extract, its fingerprint, the time, last opened), `files` (by key and name: packs and photos), `meta` (the language; `own`, which belongs to the device and not to one link, ticket 02: it outlives «Сменить ссылку» and a page that was off). No sign-in, no `localStorage`. Where the browser refuses a store (private window) the page works and keeps nothing.

### 7.2 Loading everything

In this order, and again after every change of the extract: the sheet on the screen, the other sheets, the small photos, the full photos of open problems from the newest on until 40 MB are kept. With «save data» on, no full photos.

- The line under the top: «Скачано: 1 из 2 чертежей» with a bar, then «Скачано: 5 из 14 фото», then for 4 seconds «✓ Всё скачано. Страница работает и без интернета».
- A file that fails is tried three times, then at the next asking; the line does not stand still because of it.
- No room on the phone: «На телефоне мало места: без интернета откроется не всё», and the page goes on without keeping.
- Files the new extract does not name are erased. Links not opened for 60 days are erased.
- At every opening with a network the other links kept on the phone are asked too (§ 4.1); those answered `no_page` are erased (D16).

### 7.3 The service worker — `src/live/sw.js`

Address `/live/sw.js`, scope `/live/`. Keeps only the page's own files, in the cache `pm-live-shell-<build>` (the name must never contain `-precache-`, D6); `<build>` is a fingerprint of the page's files (ticket 02), so a release of the app alone does not make the phones take the page again. A navigation under `/live/` gets the kept `index.html`; requests to `/api/` are never touched. A new build is taken at the next opening. An extract with a `v` the page does not know: the page asks for the new build, starts anew once, and if that does not help shows what it had.

### 7.4 The home screen

- The hint under the top, until it is closed with ✕; not on a computer and not when opened from an icon. iPhone: «Чтобы страница открывалась без интернета: «Поделиться» → «На экран „Домой“», потом откройте её оттуда один раз с интернетом». Android: «Чтобы страница была под рукой: меню «⋮» → «Добавить на главный экран»».
- The iPhone gives the icon a store of its own, so the language is asked and everything is loaded once more.
- An icon of its own (`live-180.png`), so that a helper does not take it for the app.
- **Proved on the owner's iPhone, 2027-01-02 (ticket 02):** the icon opens the page with its key, so neither the manifest nor the field below is needed. Sources confirm that without a manifest the present address is taken, not that the part after «#» stays. If it is lost: a manifest made on the spot with the key in `start_url`; if that fails too, the field «Вставьте ссылку» on the screen without a key.
- A browser inside another app (Telegram and the like) may have no service worker: no «Всё скачано», instead «Чтобы страница работала без интернета, откройте ссылку в Safari или Chrome».

## 8. Who sees what

| Who | Sees |
|---|---|
| with the link | the extract, the packs, the photos in it |
| without it, with an old one, a search engine, the preview of a chat | a neutral title and «Ссылка больше не действует» |
| a member of the project in the app | the key, when it was opened |
| another user of the app | nothing: 404 |

A link that got to the wrong person: «🔁 Сменить ссылку» closes it for everybody at once. What was loaded before is erased at the next opening with a network; until then a phone without a network shows it (the owner knows).

## 9. Edge cases

| Case | Expected |
|---|---|
| Two people press «Включить» at once | one key for both |
| Two people press «Сменить ссылку» at once | the last one holds; the first one's card shows it within 20 s |
| «Сменить ссылку» while the job works | the new key holds; the job does not touch links |
| A drawing gets a new version while a page is open | a new extract with a new pack name; the old pack is there for 24 hours, so a page in the middle of loading does not break |
| The tick of a drawing is taken off | gone from the page with the next extract; its points stay in the search and in «Готовность», «Места на плане нет» |
| A drawing was never sent to Drive | it cannot be ticked today; it is not on the page |
| A drawing ticked in the folder but deleted from the project (the owner has such an entry) | left out |
| A project without drawings | «План» says «Чертежей пока нет»; the page opens on «Проблемы» |
| A problem solved while a manager reads it | the card loses the red box with the next data |
| The solver is changed or deleted | the phone leaves the extract; what a manager wrote down is theirs |
| A phone that cannot be called | the name without «📞» |
| A number of 60 photos and more | small ones all, full ones until 40 MB |
| The clock of a manager's phone is wrong | the ages and «сегодня» are off; the time of the data is the server's |
| The NAS was off for the night | the page shows its time in orange; the job goes on with the next start |
| The hooks are older than the page (the minute of an update) | a 404 without our code: as no network, nothing erased |
| A restore from PocketBase's zip | the link of that day works again, also one changed since: the memo says to press «Сменить ссылку» after such a restore |
| A restore from the JSON export | the page is off; a new link |
| The app and the page on one phone | two service workers, two stores; signing out of the app leaves the page, the page never reads the sign-in |
| «Импорт данных» makes a second project from a backup | no link comes with it |
| A project name or a text with HTML in it | shown letter by letter |

## 10. Numbers the NAS project needs

- A new line in the agent's schedule: `*/5 * * * *`, `node scripts/nas-jobs.mjs live`. Expected, not measured on the NAS: nothing changed — about 2 s and no line in the log; changed — a few seconds; a new drawing — about a minute, once. Measured on the NAS (report 11, 2027-01-02): nothing to do — 0.3 s, 79 MiB; a run that makes a page is not measured yet; the alert on `okAt` is set up.
- Memory: 218 MB at most on the owner's heavier drawing, on the PC. It may run beside `tables` (501 MiB at most): together inside the 1 GiB.
- `state.json` has `live`. Please alert when `okAt` is over an hour old while the agent runs, not on a single failure.
- The first address that answers without a sign-in, apart from the site: `GET /api/pm/live`, `GET /api/pm/live/file/…`. R-PB-6 stays. R-SITE-3 (no cache at Cloudflare) now also guards a switched-off link.
- The home's upload: a first visitor takes about 7 MB of drawings and the photos, a later one almost nothing.
- `nas-check` gets A16: `/live/` is the page, and `/api/pm/live` without a key answers 404 `no_page` with `no-store`.

## 11. Texts

### 11.1 The card (the app's translations, rule 12)

| Russian | English | Hebrew |
|---|---|---|
| 🌐 Живая страница | 🌐 Live page | 🌐 דף חי |
| План, точки и проблемы по ссылке, без входа и без приложения. Только просмотр. Видны и все фото, и имена с телефонами тех, кто решает проблемы. Увидит каждый, у кого есть ссылка. | The plan, points and problems by a link, without a sign-in and without the app. View only. All photos are seen too, and the names and phones of those who solve the problems. Everyone who has the link will see it. | התוכנית, הנקודות והתקלות לפי קישור, בלי כניסה ובלי האפליקציה. לצפייה בלבד. רואים גם את כל התמונות, ואת השמות והטלפונים של מי שמטפל בתקלות. כל מי שיש לו הקישור יראה. |
| Страница готовится. Первые данные появятся в течение 10 минут. | The page is being prepared. The first data will appear within 10 minutes. | הדף בהכנה. הנתונים הראשונים יופיעו תוך 10 דקות. |
| Данные на странице: {}. Чертежей: {}. | Data on the page: {}. Drawings: {}. | הנתונים בדף: {}. תוכניות: {}. |
| Последний раз открывали: {}. | Last opened: {}. | נפתח לאחרונה: {}. |
| Ещё не открывали. | Not opened yet. | עדיין לא נפתח. |
| ⚠ Данные не обновляются с {}. На домашнем сервере не работает задание. | ⚠ The data has not been updated since {}. The job on the home server is not working. | ⚠ הנתונים לא מתעדכנים מאז {}. המשימה בשרת הביתי לא פועלת. |
| Чертёж «{}» готовится. | The drawing “{}” is being prepared. | התוכנית „{}” בהכנה. |
| Чертёж «{}»: сервер не может его открыть. Нажмите ниже «🔄 Обновить всё сейчас». | The drawing “{}”: the server cannot open it. Press “🔄 Update everything now” below. | התוכנית „{}”: השרת לא יכול לפתוח אותה. לחצו למטה על „🔄 עדכון הכול עכשיו”. |
| Ни один чертёж не отмечен. Отметьте их ниже, в «Тохниты в папке». | No drawing is ticked. Tick them below, in “Drawings in the folder”. | לא סומנה אף תוכנית. סמנו למטה, ב„🗺 תוכניות בתיקייה”. |
| Эти же чертежи и названия видны на живой странице. | The same drawings and names are seen on the live page. | אותן תוכניות ואותם שמות מופיעים בדף החי. |
| Нет связи: ссылка видна только с интернетом. | No connection: the link is seen only with internet. | אין חיבור: הקישור מוצג רק עם אינטרנט. |
| Сервер ещё не обновился. Попробуйте через несколько минут. | The server has not been updated yet. Try in a few minutes. | השרת עדיין לא התעדכן. נסו בעוד כמה דקות. |
| 🔁 Сменить ссылку | 🔁 Change the link | 🔁 להחליף קישור |
| Сменить ссылку? | Change the link? | להחליף את הקישור? |
| Старая ссылка перестанет работать у всех. Новую нужно будет отправить заново. | The old link will stop working for everyone. The new one will have to be sent again. | הקישור הישן יפסיק לעבוד אצל כולם. את החדש צריך לשלוח מחדש. |
| Выключить страницу? | Switch the page off? | לכבות את הדף? |
| Страница перестанет открываться у всех. Если включить её снова, ссылка останется прежней. | The page will stop opening for everyone. If you switch it on again, the link stays the same. | הדף יפסיק להיפתח אצל כולם. אם תפעילו אותו שוב, הקישור יישאר אותו קישור. |
| Сменить · Выключить (there already, ticket 02) | Change · Turn off | להחליף · כיבוי |
| Новая ссылка готова, старая не действует | The new link is ready, the old one does not work | הקישור החדש מוכן, הישן לא פעיל |

Names of other buttons and blocks inside these texts are written as the app's dictionaries have them; the ticket checks it. «➡️ Отправить», «📋 Скопировать ссылку», «🔗 Открыть», «Ссылка скопирована», «Отмена» are there already.

### 11.2 The page — `src/live/texts.js`

| Russian | English | Hebrew |
|---|---|---|
| План · Проблемы · Готовность | Plan · Problems · Progress | תוכנית · תקלות · התקדמות |
| Только просмотр | View only | לצפייה בלבד |
| Обновлено в {} · Обновлено {} | Updated at {} · Updated {} | עודכן בשעה {} · עודכן {} |
| Данные на {} | Data as of {} | הנתונים משעה {} (of another day: הנתונים מ-{}) |
| ⚠ Нет связи. Данные на {} | ⚠ No connection. Data as of {} | ⚠ אין חיבור. הנתונים משעה {} |
| ← Вернуться в приложение (ticket 02, § 1) | ← Back to the app | → חזרה לאפליקציה |
| Проекты (the list of several kept links, ticket 06) | Projects | פרויקטים |
| Выберите язык | Choose a language | בחרו שפה |
| Ссылка больше не действует. Попросите новую. | This link no longer works. Ask for a new one. | הקישור כבר לא פעיל. בקשו קישור חדש. |
| Сервер не отвечает, попробуйте позже | The server does not answer, try again later | השרת לא מגיב, נסו מאוחר יותר |
| Страница готовится. Откройте её через несколько минут. | The page is being prepared. Open it in a few minutes. | הדף בהכנה. פתחו אותו בעוד כמה דקות. |
| Откройте ссылку, которую вам прислали. | Open the link you were sent. | פתחו את הקישור שנשלח אליכם. |
| Скачано: {} из {} чертежей | Downloaded: {} of {} drawings | הורדו {} מתוך {} תוכניות |
| Скачано: {} из {} фото | Downloaded: {} of {} photos | הורדו {} מתוך {} תמונות |
| ✓ Всё скачано. Страница работает и без интернета | ✓ Everything is downloaded. The page works without internet too | ✓ הכול הורד. הדף עובד גם בלי אינטרנט |
| На телефоне мало места: без интернета откроется не всё | The phone is low on space: not everything will open without internet | אין מספיק מקום בטלפון: בלי אינטרנט לא הכול ייפתח |
| Чтобы страница открывалась без интернета: «Поделиться» → «На экран „Домой“», потом откройте её оттуда один раз с интернетом | To open the page without internet: Share → Add to Home Screen, then open it from there once with internet | כדי שהדף ייפתח בלי אינטרנט: „שיתוף” ואז „הוספה למסך הבית”, ואז פתחו אותו משם פעם אחת עם אינטרנט |
| Чтобы страница была под рукой: меню «⋮» → «Добавить на главный экран» | To keep the page at hand: menu “⋮” → Add to Home screen | כדי שהדף יהיה זמין: תפריט „⋮” ואז „הוספה למסך הבית” |
| Чтобы страница работала без интернета, откройте ссылку в Safari или Chrome | For the page to work without internet, open the link in Safari or Chrome | כדי שהדף יעבוד בלי אינטרנט, פתחו את הקישור ב-Safari או ב-Chrome |
| Найти точку · Ничего не найдено | Find a point · Nothing found | חיפוש נקודה · לא נמצא דבר |
| Точки на этой отметке | Points on this mark | הנקודות בסימון הזה |
| 👆 Нажмите на цвет — останутся только такие точки · 👆 Нажмите ещё раз — вернутся все точки (under the legend, the owner's wish at the check of ticket 05) | 👆 Tap a color to show only such points · 👆 Tap it again to show all points | 👆 לחצו על צבע — יישארו רק נקודות כאלה · 👆 לחצו שוב — יחזרו כל הנקודות |
| Чертёж готовится · Чертежей пока нет | The drawing is being prepared · No drawings yet | התוכנית בהכנה · עדיין אין תוכניות |
| Шкаф · Этаж · Без шкафа · Без типа | Cabinet · Floor · No cabinet · No type | ארון · קומה · ללא ארון · ללא סוג |
| Решает: {} | To be solved by: {} | לטיפול: {} |
| Работы: сделано {} из {} | Works: {} of {} done | עבודות: בוצעו {} מתוך {} |
| {} из {} | {} of {} | {} מתוך {} |
| Фото точки · Место на плане | Photos of the point · Place on the plan | תמונות של הנקודה · מקום בתוכנית |
| Места на плане нет · Этой точки больше нет | No place on the plan · This point is gone | אין מקום בתוכנית · הנקודה כבר לא קיימת |
| Полное фото — только с интернетом · Фото ещё не пришло | The full photo needs internet · The photo has not arrived yet | התמונה המלאה רק עם אינטרנט · התמונה עדיין לא הגיעה |
| Открытых проблем: {} · Открытых проблем нет | Open problems: {} · No open problems | תקלות פתוחות: {} · אין תקלות פתוחות |
| Готово точек: {} из {} | Points ready: {} of {} | נקודות מוכנות: {} מתוך {} |
| с {} (a date, after the age) | since {} | מ-{} |

The age is `ageText` of `problemlist.js` in three languages. Every sentence made of parts is checked in all three (KI-7). Numbers in Hebrew lines: rule 16.

### 11.3 Status and legend

| Code | From | Russian | English | Hebrew |
|---|---|---|---|---|
| `new` | Новая | новая | new | חדשה |
| `measured` | Посчитана | померяно | measured | נמדדה |
| `pullPart` | Протянуто a/b | протянуто {} из {} | pulled {} of {} | הושחלו {} מתוך {} |
| `pulled` | Протянута | протянута | pulled | הושחלה |
| `terminated` | Захивучена | захивучена | terminated | חווטה |
| `instPart` | Установлено a/b | установлено {} из {} | installed {} of {} | הותקנו {} מתוך {} |
| `installed` | Установлена | установлена | installed | הותקנה |
| `checked` | Проверена | проверена | tested | נבדקה |
| `faulty` | Неисправна | неисправна | faulty | תקולה |
| `ready` | `full` of `planColor` | готово | ready | הושלם |

The legend: Russian and Hebrew of `PLAN_LEGEND` without its last line; English «new · measured · pulled · works after the pull · ready · problem / faulty». A test fails when `status.js` gives a status this table does not know.

## 12. Checked for this spec (2027-01-02)

**Drawings** (the owner's two, on the PC; the processor of the NAS is weaker, by guess three times):

| | First, 1.1 MB, 615 points | Second, 3.6 MB, 109 points |
|---|---|---|
| a pack with 1, 2, 4 px per point | 2.9 MB, 396 pictures | 3.8 MB, 383 pictures |
| made in, peak memory | 6 s, 191 MB | 18 s, 218 MB |
| with 6 px per point instead of 4 | 1.2 MB more | 2.2 MB more, 35 s |

- Both as pictures: 6.6 MB. Both as PDF with the reader: 4.4 + 3.6 = 8.0 MB, and the reader needs 10.4 MB unpacked and draws the second drawing anew for every move: 0.2 s a piece on the PC.
- Sharpness: half of the captions are 5.7 points high, 23 pixels at 4 px per point. Looked at on both drawings: names, room numbers and the text inside door symbols are readable. Enlarged further they get soft, as a photo does. The labels and frames the page draws itself stay sharp.
- Not measured: a real iPhone and a weak Android phone. Counted: the whole sheet is 20 MB in the phone's memory, the pieces on the screen about as much. Ticket 03 looks at it on the iPhone.

**The extract** of the current project: 725 points, 33 problems, 118 KB, 21 KB packed, 31 ms. 85 points «готово», none of them with a work left on its list, so D9 and D11 hold on real data. One point is on no shown drawing. Every type, work, kind of problem and role has Hebrew; five names have no English and are shown in Russian, as in the app.

**The routes** against a real PocketBase 0.42.3 (`trial/live.pb.js`): all rows of § 4.1 and § 4.2; the extract in 2–5 ms, a pack of 3 MB in 30 ms; the old key dead and the new one alive at once; the key not brought back by a job writing at the same moment; 200 wrong keys at once (the local server has no limits of R-PB-6). The key is not in PocketBase's log. `/live` leads to `/live/`, `/live/sw.js` comes with the right type.

**The night of 2027-01-02:** the summary of `polevoy-backups` says 14 photos, 0 copied, which is the state before the first upload. The check of ticket 13.9 stays for the folder of 2027-01-03.

**Not checked:** the icon on the iPhone with the key (§ 7.4); the home screen of an Android phone; the speed and memory of the job on the NAS.

## 13. Tests

**Automated:**

- `liveextract.test.js`: every field of every record of the test drawing is filled with a marked word, and the extract holds only the words of § 2.1: a new field of any record stays private by itself. Statuses, works with `planColour: false`, a faulty check, old points, the solver's four kinds, a duplicate problem, photos of solved problems, names without Hebrew and English, a drawing without a tick, deleted, of several pages. The same data gives the same fingerprint on another day.
- `livepack.test.js`: the index leads to real PNGs; a pixel of the sheet is where it should be in every size; hidden captions are white; an empty tile; a very large sheet; another name after each change.
- `live-job.test.js`, fakes: nothing on, nothing changed, a changed point, a missing pack, Drive refuses, two runs at once, old packs, a project that fails among good ones, `state.json`.
- `pb-live.test.js`, a real PocketBase: § 4 whole; the key never in the log; rules of the three collections closed (rule 14); schema 7 on a server with data; files go with a project erased for good; the JSON export has nothing of it.
- `live-page.test.js`: the answers of § 6.2 (what erases and what does not), the order and the limit of § 7.2, several links. The walk over imports of § 6.1. `live-texts.test.js`: three languages for every text, the same number of `{}`.
- `live-build.test.js`: the cache name without `-precache-`; `live/` in the NAS build and not in the Pages build; the app's service worker leaves `/live/` alone.
- The plan of the app is the same after the two changes of § 6.1.

**In the browser:** `npm run build:nas`, `tools/pb-dev.mjs up --serve dist-nas`, then `node tools/live-dev.mjs` (new): the job against the local PocketBase with the test drawings instead of Drive, `--drawings <folder>` for other files. 375 and 420 px and a computer, three languages, dark and light; PocketBase stopped and started again; the link changed in a second tab; the app and the page in one browser, each updated while the other is kept.

**The owner,** on the NAS copy: the check of idea 026, by tickets.

## 14. Documents

- ADR 0035 and 0036 (written with this spec, planned until tickets 03 and 01). ADR 0026 and 0034 → accepted without «planned» in the last ticket.
- `CONTEXT.md`: **Live page** reworded; new, planned: **Extract**, **Live link**, **Drawing pack**.
- `docs/nas-requirements.md` in 01: a version line, schema 7 in R-PB-8, `live` in R-JOB-1, R-SITE-1 (`/live/`), R-SITE-3, R-DATA-1 unchanged, A16; `nas-message-13.md` in this folder, with what message 12 still owes: 60 minutes for `backup` are enough, and the separate result of the photos in `state.json` is left for now (KI-45).
- `docs/coding-standards.md`: rule 12 names `src/live/texts.js`; a new rule 19 in 01: the extract is built field by field, and the page never touches the app's data.
- `docs/workflow.md`: `tools/live-dev.mjs`, the page in the self-check. `CLAUDE.md`, Run: one line. `PROJECT_CONTEXT.md`, Environment: IndexedDB `pm-live`.
- `ВОССТАНОВЛЕНИЕ.md`: «Живая страница не обновляется», and the link after a restore.
- `KNOWN_ISSUES.md`: nothing new; KI-34 and KI-41 stay open, KI-7 is checked for the page's own texts.
- The guide with each ticket that shows something (rule 8).

## 15. Proposed tickets

| # | Ticket | Complexity | Blocked by |
|---|---|---|---|
| 01 | The server side: schema 7, the routes, the job with the extract (no pictures yet), the message to the NAS project (§ 2–5 without 5.1, § 10) | complex | — |
| 02 | The card, and the page with its languages, states, store, service worker and «Готовность»; the icon on the iPhone (§ 1, § 6.1, 6.2, 6.5 in part, § 7.1, 7.3) | complex | 01 |
| 03 | The drawings: packs, «План» with the marks, loading with its line (§ 5.1, 6.3 without the search and the legend as a filter, 7.2 for drawings) | complex | 02 |
| 04 | The card of a point, «Проблемы», phones, photos and cameras (§ 6.4, 6.5, 7.2 for photos) | complex | 03 |
| 05 | The search and the legend as a filter (§ 6.3) | medium | 04 |
| 06 | Without a network to the end: several links, room on the phone, hints, a new build while a page is open, a walk over § 9; the NAS project's first numbers (§ 7.2, 7.4, § 9) | medium | 05 |

- After 01 the owner gives `nas-message-13.md` to the NAS project. Ticket 02 can be built before the answer, but its check on the real data needs the job in the schedule.
- The owner's check of 01: the app works as before. Nothing new is seen yet.
- With the slicing and the review that is eight sessions after this one: ten for the stage, as planned.
