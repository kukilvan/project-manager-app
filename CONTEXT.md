# Project Manager — glossary

The project's words. Code, docs and messages use them and avoid the listed synonyms. The session that introduces a term adds it here. The owner writes Russian and uses Hebrew trade words without explanation; their Russian form is given in «».

## Site and points

**Project** (code: `project`, `pid`; UI: «Проект»)
One site (object) with its points, days, journal and reference lists, shared by its members. _Avoid_: object, job.

**Point** (code: `point`; UI: «Точка»)
An installation place: camera, door, controller, Wi-Fi, detector… Labels look like `FC/B05-06`, `1A-C154`, `RA/D-09.1`. _Avoid_: device (a point is made of devices), node.

**Single / double / triple point**
By its label: `FC/B29` is single (1 cable), `FC/B05-06` double (2 cables), a range of three — triple. `RANGE` in `src/domain/merge.js` counts 1–8.

**Point type** (code: `type`; UI: «Тип»)
What a point is (camera, door…). Composite types list `devices` and `cables`; legacy types only `defaultCable(s)` (ADR 0006). `type.cables` are the point's own cables, not the devices'.

**Device** (code: `device`) — equipment inside a point with its cables and works. **Cable** (code: `cable`) — a cable kind with works per cable.

**Composition** (code: `src/domain/compose.js`)
Cable → device → point type → the point's own set; tasks and statuses of a point are computed from it. _Avoid_: «cat7×1» field (dropped).

**Own works** (code: `point.ownWorks`; UI: «Работы на точках»)
Per-point works on top of type, devices and cables: `[{ workId, qty, per? }]`, `qty: 0` removes, `per: 'cable'` — per cable. **Cable override** (code: `point.cableOverride`) — the point's own cables as a whole.

**Cables by label** (code: `cablesByLabel`) — default rule: cat7 single → 1 cable, double → 2, triple → 3; doors untouched.

**Rack** (code: `cabinet`; UI: «Шкаф») — a server cabinet with 24-port panels; points are grouped by rack, often by label prefix. **Panel port** — panel U + port 1–24 for cat7 points (`src/domain/rack.js`).

**Door configuration** (code: `doorcfg`) — the kind of door (locking, accessories) giving composition and cables to a «Дверь» point.

**Point filter** (UI: «Все шкафы», «Все типы», «Все конфигурации дверей», «Все работы», «Все этажи»…) — narrows a list of points or the plan. From stage 7 (idea 007) a button opens a window with checkboxes: ticked values of one filter add up (rack FA or FC), different filters narrow each other; nothing ticked — the filter is off, and for racks and types also everything ticked. «✖ Сбросить фильтры» (in the window of the funnel) clears a screen's filters and leaves the text of its search. Code: `src/domain/filters.js` (rules), `src/app/views/multifilter.js` (button and window). _Avoid_: selection (that is the points ticked for an action).

**Shared filters** (idea 007; code: `src/app/sharedfilters.js`) — the rack, type, door-configuration, stage («Этапы») and problem («Проблемы») filters that «Точки» and «План» share while the app is open, per project; kept in memory only, another project clears them.

**Funnel** (idea 018; code: `src/app/views/funnel.js`; UI: «▽», window «Фильтры») — the one button beside a search that holds every filter of its screen and shows how many are on; a box ticked from the start («Только не протянутые») stands under the filters and is not counted. On every screen with point filters (idea 030): «План», «Точки», «Что осталось», the points of a work in the report, the point for a mark on the plan, steps 1 and 3 of a pull, the checks window and «Поставить точки в панель». _Avoid_: filter (that is one of them).

## Work and reports

**Work** (code: `catalog` item; UI: «Работа») — a kind of work from the project's catalog (pull, keystone termination, install, test…).

**Work look** (idea 035, ADR 0033; code: `pool_workLooks`, `ctx.workLooks`, `src/domain/worklook.js`, `src/app/views/worklist.js`, `workicon.js`; UI: «↕ Порядок и разделы» of «Каталог работ», the field «Иконка») — the icon and color of a work and its section and place in the lists, one shared list for all projects, never part of a report. **Work icon** (code: `src/domain/iconset.js`, `START_ICONS`; UI: «Иконка») — one of the app's own line pictures in one of six colors; a work without one shows the first letter of its name; the starting one comes from a table in the code while the list says nothing. _Avoid_: type icon (that is a mark on the plan). **Work section** (UI: «Раздел») — a named part of the works of one type («Установки» in «Доп. работа»), closed in the window «Работа», a heading in «Несколько работ»; any member adds, renames and takes it away. _Avoid_: group (that is the common group of point types), category, type icon (that is a mark on the plan).

**Journal row** (code: `journal`)
Point × work; closes a point task with one row (`done` boolean). Ids: `${entryId}_${pointId}` from a report entry, `edit_${pointId}_${workId}` from a direct edit. _Avoid_: log (that is the event log).

**Day / entry** (code: `days`, `entries`) — a working day and the works recorded in it; `entry.portQty` holds per-point quantities.

**Day off** (code: `day.off`, `offReason`, `offText`, `src/domain/dayoff.js`; UI: «🌴 Выходной») — a day of a project with no work and a reason («Праздник», «Болезнь»… or own text); shown in «Отчёты» and «Месяц», not counted as a working day; blocked on a date that is a working day in another project.

**Extra hours** «шаот носафот» (Hebrew שעות נוספות; code: `day.extraHours`; UI: «Дополнительные часы», short «доп. часы») — hours worked over the normal day, one number per day in steps of 0.5; added to the place line of the daily report and summed in «Отчёт за месяц». Idea 012. _Avoid_: time (that is the «Время» work, in minutes).

**Time window** (idea 015, code: `src/domain/timepad.js`; UI: «Время», «Задержка: время», «Время за день») — the app's own keypad with the boxes «часы» and «минуты» for the time of a work or a delay; the value is stored in minutes (`entry.minutes`, `entry.delayMinutes`). _Avoid_: extra hours (they have their own field and keypad).

**Shared list** (code: `pool_delayReasons`, `pool_culprits`, `pool_problems`, `pool_roles`, `pool_workLooks`, `src/app/shared.js`) — a reference list kept once per database in the shared pool and read directly by every project: any member adds and edits, only the administrator deletes (a `deleted` mark). Old per-project lists are merged in once and kept read-only (ADR 0016).

**Delay reason** (code: `pool_delayReasons`, `point.delayReasonId`; UI: «Причина задержки») — why a point is not done, in general (also the delay of a day entry, `entry.delayReason`); does not make a point red. A shared list (ADR 0016).

**Culprit** (code: `pool_culprits`, `entry.delayCulprit`; UI: «Виновник простоя») — who caused the downtime of a day entry; «Месяц» sums downtime by culprit. A shared list (ADR 0016).

**Problem** (code: `pool_problems`; UI: «Проблема») — a concrete trouble from the shared «Проблемы» list: a Russian and Hebrew name, the point types it is for (empty — all) and ready descriptions. _Avoid_: fault (that is «Неисправна», a failed check).

**Problem mark** (code: `problemMarks`, `src/domain/problems.js`) — a problem on one point: a ready description or own Hebrew text, who and when marked, who and when solved; an open mark makes the point red on the plan, in «PDF с номерами» and in the management sheet; «Решено» closes it and keeps it in history (ADR 0017). A point holds any number of open ones, several of one kind when their descriptions differ; the same kind and description twice is a **duplicate** (two members offline), shown and closed as one (ADR 0031).

**Solver** (stage 13; code: `solverId` and the role copy on a problem mark, `src/domain/solver.js`, `src/app/views/solverwindow.js`; UI: «Кому решать») — who has to solve an open problem: a contact of the project, or only a role when there is no person; chosen on the problem mark; a person deleted from the contacts leaves the role. _Avoid_: culprit (who caused the downtime of a day entry).

**Open problems** (code: `src/app/views/problemlist.js`, `src/domain/problemlist.js`; UI: «Открытые проблемы», Hebrew «תקלות פתוחות») — the screen with every open problem of the project, one row per problem of one point, the newest on top; opened from «Проект». _Avoid_: the list «Проблемы» (the shared reference list).

**Problem list** (stage 13; code: `src/domain/problemfile.js`, `src/tohnit/problempdf.js`, `src/app/views/problempreview.js`; UI: «📄 PDF» of «Открытые проблемы» and of selected points, Hebrew «תקלות פתוחות») — a Hebrew PDF of open problems with the full plan and links; all of them, by solver, or picked by hand; the newest on top, each with the date it was added and its photos. It is made of **place cards**: one piece of the plan (a room, or a fixed piece around a point) with a numbered red frame per point and the problems of these points under their numbers. _Avoid_: the list «Проблемы» (the shared reference list).

**Problem photo** (stage 13, ADR 0027, 0030; code: the records `photos`, `src/domain/photos.js`, `src/app/photo.js`, `src/app/views/phototiles.js`, `photoview.js`; UI: «📷 Фото») — a picture attached to a problem mark, a file on the NAS; one file may serve the marks of several points. Its **arrows** (`arrows` of the record, `src/domain/arrows.js`; UI: «➡️ Стрелка») are kept apart from the picture and drawn over it on the screen, on a shared photo and in the problem list. A **point photo** belongs to a point without a problem and stays out of the problem list. «Фото проекта» (`src/app/views/photos.js`, `src/domain/photolist.js`) is the screen with every photo of a project and the space they take, where both are deleted; a deleted one can be returned for 30 days, then the night job marks its records `gone` and erases the file (`src/domain/photocleanup.js`), as it does a file that no record has named for 60 days.

**Place photo** (stage 13, idea 033; code: `place` of the record `photos`, `src/domain/photoplaces.js`; UI: «📷» under the drawing, «Место на плане») — a photo attached to a free place of a drawing, not to a point. Its **camera** (UI: «Значки фото») is the small mark on the plan that opens the photos of one place, or of a point and its open problems. _Avoid_: icon (that is a type icon), problem photo, point photo.

**Original** (planned, idea 033, ticket 13.12; UI: «💾 В галерею») — the picture as the phone made it, in full quality, kept 7 days only on the phone that added the photo and never sent; the file store holds the compressed one. _Avoid_: full picture (the larger of the two in the file store).

**Piece** (stage 13, ADR 0029; code: `point.piece`, `src/tohnit/rooms.js`, `src/domain/problemcards.js`, `src/app/views/problempreview.js`; UI: «Какое место показать») — the part of a drawing a place card shows: the room of its points, found by the wall layers, or a piece of a fixed size, or the one set by a finger (`point.piece`, on every point of the card). Its sizes are counted in caption **heights**. _Avoid_: crop (that is a command of the worker).

**File store** (stage 13, ADR 0030; code: the PocketBase collection `files`, `pb/pb_hooks/pm/files.js`, `src/app/pb/files.js`, `repo.files`; NAS copy only, in memory in `?mem=1`) — the photos' files on the NAS copy, each under a key; on the phone a queue of its own beside the write queue, counted by «⬆ N» too. **Photo copy** (ADR 0027; code: `scripts/photo-copy.mjs`, `src/domain/photocopy.js`, `photoCopy` and `photoFiles` of a project; UI: «Копия на Диске») — the archives of photos on the owner's Google Drive, «Фото 2027-01.zip» in «Копия фото», one per month of the file's arrival; the app makes the empty files, the night job fills the months that changed. _Avoid_: backup (that is the JSON copy of the data).

**Checks window** (idea 014; code: `src/app/views/checkswindow.js`; UI: «Проверки/Шилют» on «Точки») — the plan with only the points whose cat7 is pulled and terminated at both ends, for checking cables and marking labels point after point; it has its own colours. _Avoid_: plan (that is «План»), copy check, NAS check.

**Cable fault** (idea 014; code: `cableFaults`, `src/domain/cablefaults.js`, `src/app/views/faultwindow.js`, `src/app/views/faultlist.js`; UI: «Ошибка», the list «Проверки с ошибками») — what is wrong with one cat7 cable that failed its check: the side (rack or shetah), wires cut, swapped or shorted on an RJ45 connector, a note; closed by «Решено». Kept in a project subcollection (ADR 0025). _Avoid_: problem (that is an entry of the shared «Проблемы» list).

**Wiring standard** (idea 014; code: `project.wiringStd`, `wiringStdOf`; UI: «Текен хивута») — T568A or T568B, the order of the wires in the connector; a project setting, B by default.

**Cable index** (code: `portIdx`, `cableFaults.i`, `src/domain/cablefaults.js`) — the number of a cat7 cable in its point, from 0: the identity of a cable for checks, faults, labels and panel ports; its name («B19») is made from the point's label. Each cable has its own state — good, faulty or unchecked (`info.cables7.states`). ADR 0025.

**Window entry** (code: `entry.src = 'checks'`, `src/domain/checkday.js`) — a day entry recorded by one tap in the checks window: one point, one cable (or the point's labels), a fixed id; the day shows those of one work and result as one row, and a tap on it opens their list. The time of «Шилют» for the day is one more window entry without points. ADR 0025. _Avoid_: tap, check record.

**Progress colour** (code: `planColor` in `src/domain/plan.js`) — the plan colour of a point by its pull and the works after it: brown `#79443B` for a pulled point (whatever its type; pink until 2026-11-27, too close to the problem red), then an even OKLab gradient from yellow to green with every work done after the pull (works = the lines of the point's work list), a thick dark-green frame when all are done; red for an open problem or «Неисправна». An unfinished pull shows a circle per cable (filled for a pulled one) when zoomed in. Idea 006, ticket 6.8; before it the colour was the share of stages done (ticket 6.5).

**Not in the plan colour** (code: `planColour: false` on a catalog work; UI: box «Учитывать в готовности точки» unticked, «· не в готовности» in the list) — a work recorded as usual but ignored by the progress colour and by readiness, for phases done apart from the points, such as termination in the rack. The card, «Что осталось», reports and sheets still count it. A project setting: `bare()` keeps it out of the shared pool (ADR 0018); a «Протяжка» work always counts. Idea 008, stage 8.

**Readiness** (code: `readinessByCabinet` in `src/domain/plan.js`; UI: the bars «Шкаф FA — 2 из 171» on «Проект») — how many points of a rack are done. A point is done when it is dark green by the progress colour: works not in the plan colour are left out, an open problem, «Неисправна» or no works to count mean not done (idea 013). _Avoid_: progress colour (that is one point on the plan).

**Daily report** «дох» (Hebrew דו"ח; code: `src/domain/doh.js`; UI: «Отчёты»)
The day's report in Russian with Hebrew text, sent to the employer on WhatsApp. Its lines show no check result and count checks by cable, a cable once a day (`reportLine`, `checkCount`); the line in the app and in `entry.snap` keeps «(не работает)» (`entryLine`). _Avoid_: log, journal.

**Report check** (idea 021; code: `src/domain/reportcheck.js`, `src/app/views/reportcheck.js`; UI: «Проверьте отчёт») — the window before sending a daily report that lists its gaps: a missing length, meters or time, a day without entries; each is filled on the spot. _Avoid_: check (that is a cable check).

**Urgent to-do** (idea 022; code: `todos` with `due` and `dueTime`, `src/domain/urgent.js`, `src/app/urgent.js`, `src/app/views/urgenttodos.js`; UI: «Срочное дело») — a to-do with a deadline in its own list; its color goes from green to red as the deadline comes nearer; without an hour the deadline is the **end of the working day** (`prefs.dayEnd`, 14:00 by default). The **circle** on the tab has the color of the nearest deadline over all living projects. The **morning window** shows all of them once a day, at the first opening after 4:00. A **reminder** (code: `remind.<uid>` of the to-do, `prefs.remindAt`, `pb/pb_hooks/pm/push.js`; UI: «🔔 Напомнить», «Время напоминаний»; NAS copy only) is the phone's notification at the hour a person set for all their to-dos, on the last working day before the deadline and on the day itself; one a day per phone. The **number on the icon** counts those of today and earlier days.

**Push subscription** (ADR 0028; code: the PocketBase collection `push`, `src/app/pb/push.js`, `pz.push`) — the address of one installed copy of the app to which the NAS copy sends reminders; made when a person first asks for one, and never in a backup outside the NAS. _Avoid_: phone number, prefs.

**Contact** (idea 023; code: the project subcollection `contacts`, `src/domain/contacts.js`, `src/app/views/contacts.js`; UI: «Контакты») — a person of a project with a role, a phone, an optional Hebrew name (`nameHe`) and a note, called by «📞» and written to in WhatsApp by «💬». **Role** (code: `pool_roles`, `ctx.roles`, `src/app/views/roles.js`; UI: «Роли») — who a person is on a site (electrician, project manager…), an entry of the owner's own shared list, never in the starter pool; a contact keeps a copy of the role's name, so the role may be deleted. _Avoid_: member (that is a user of the app).

**Favourite contact** (idea 034; code: `fav` of a contact, `src/domain/contacts.js`; UI: «☆» / «★», «Остальные: N», «↕ Порядок») — a contact with a star: it stands on top of «Контакты» and of «Кому решать»; on «Контакты» the others are in a closed row. Common to the project. _Avoid_: pinned.

**Site address** (code: the project fields `address`, `place` and `mapLink`, `src/app/views/siteaddress.js`; UI: «Адрес объекта») — where the site of a project is: a typed address and one point: the remembered place (coordinates taken by «📍 Я сейчас здесь») or a pasted map link; «🚗 Waze» (or «🗺 Карта» for a link without coordinates) leads to the point, else to the address.

**Month report** (code: `src/domain/month.js`) — sum of a month's daily reports; the employer bills by it.

**Pull** «протяжка» (code: `pulls`, `src/domain/pull.js`) — laying cable from points to the rack, with meters per point.

**Statement** (planned, idea 027; UI: «Ведомость») — how many devices are still to be installed, for all points, the pulled ones or an area marked on the plan, and how many meters of cable. **Stock** («есть») — the number of a device counted by the owner; recorded installations take from it.

**Meters estimate** (planned, idea 028; UI: «прикидка») — meters for points without a length, learned from the measured ones; for sums only, never written into a point. _Avoid_: length (that is a measured number of a point).

**Event log** (code: `src/log.js`; UI: «Журнал событий») — debug log on the device, always Russian. _Avoid_: journal.

**History** (code: `history` subcollection; UI: «Откат записей») — who changed what and when, one **event** per changed record; rollback source. Its search (`src/domain/historysearch.js`, `src/app/historyfind.js`) finds the events of a point by any name it ever had, or by a word of a record.

**Deleted list** (idea 020; code: `src/domain/deletedlist.js`, `src/app/views/deletedview.js`; UI: «Удалённое» in «Откат записей») — the project's records with a deletion mark, kept for a year, each with «↩ Вернуть». Built from the records, not from the history. A **return** (`returnPlan`) puts a record back with what belongs to it and asks when something is in the way. _Avoid_: trash, archive (that is for projects).

## Drawings

**Drawing** «тохнит» (Hebrew תוכנית; code: `drawings`, `tohnit`) — the customer's PDF plan. _Avoid_: blueprint, map.

**Plan** (UI: «План») — the drawing in the app with points colored by status.

**Plan view memory** (code: device key `pz.planView.<projectId>`) — the last drawing opened on «План» and, for each drawing, its page, centre and zoom, kept on the device across app restarts. Idea 009, stage 8.

**Point search** (idea 018; code: `src/domain/pointsearch.js`, `src/app/views/searchfield.js`, `src/app/views/plananswer.js`) — the one rule by which every search field finds points: names without separators, a single of a double point, lists and ranges, racks, panel ports, words of the type, floor, cables, note and problems. On «План» the found points stay bright and the lines under the field say where the others are; on the lists only they are shown, and the line under the field says how many the filters hide. _Avoid_: filter (that is a choice of values).

**Caption catalog** (code: `pool_catalog`, `src/tohnit/`; UI: «Каталог подписей») — rules by which parsing recognises point captions in the PDF text layer.

**New drawing version** (code: `src/domain/sheetfit.js`) — moving points to an updated drawing by shift + scale + rotation.

**Point merge** (code: `src/domain/merge.js`) — a double point and its singles recorded separately become one. A removed point keeps `mergedInto`, the ids of the kept points.

## Data, access, sync

**Repo** (code: `src/app/repo.js`) — the storage interface; implementations: Firestore, memory (`?mem=1`), IndexedDB (on-device), and from stage 4 PocketBase on the NAS copy. _Avoid_: repository when you mean git.

**On-device mode** (code: `pm.mode = local`; UI: «на устройстве») — data only in the phone's IndexedDB, no Firebase.

**Test mode** — `?mem=1`: in-memory data, stub sign-in and Google (`docs/workflow.md`).

**Test drawing** (code: `src/domain/testplan.js`, `?mem=1&memPlan=1`) — a generated one-page PDF with points at every progress stage, for checking the plan in test mode.

**Connect link** (code: `?connect=…`; UI: «Ссылка для подключения») — carries a Firebase config and OAuth Client ID to colleagues.

**Admin** (code: `meta/admin`) — the first user signed in to a database; runs the shared pool and the allowed e-mails. Members are otherwise equal. **Member** (code: `memberUids`, `invitedEmails`).

**Shared pool** (code: `pool_*` collections; UI: «Общий пул») — reference lists (types, devices, cables, works, captions, manuals, door configs) shared by a database; items carry `nameEn`, an optional English name. **Starter pool** (code: `src/data/starter-pool.json`) — the pool a new database starts with.

**Management sheets** (code: `src/domain/report.js`, `src/app/managers.js`; UI: «Таблицы для руководства») — Google Sheets for management by **profile** (racks, types, statuses, columns), values only.

**Section** (code: `sectionRows`; UI: «Разделы по типам точек») — a heading row before the points of one type with its name and count.

**Rack sheet** (UI: «Итоги по шкафам», Hebrew «התקדמות לפי ארון») — the per-rack progress sheet in the same file.

**Management folder** (code: `project.managers`, `src/app/views/managersfolder.js`; UI: «📁 Папка для руководства») — a view-only Google Drive folder shared by link: the management sheets marked «В папке», the rack and labels table, the **problem list** of all open problems when its box is on (`project.managers.problems`, `src/domain/problemfolder.js`, made anew every night while problems are open) and the **management drawings** — copies of «PDF с номерами» with their own names and a Hebrew legend (`project.managers.drawings`). In a management drawing the marks are drawn into the page, not annotations as in the owner's own «PDF с номерами». Both show the **cameras** of the drawing, and each camera leads to its photos on pages at the end of the same file and back (ADR 0032; `src/domain/drawingphotos.js`, `src/tohnit/photopages.js`): the owner's own file always, a management drawing only with the box «Фото на чертежах» (`project.managers.photos`).

**Row link** (code: `src/domain/rowlinks.js`) — a click on a point's frame, circle or tag in a management drawing opens the point's row in the main management sheet: the main sheet only, by point id, and only while that sheet is in the management folder and refreshed every night.

**Live page** (stage 14, ADR 0026, 0034; code: `src/live/`, built by `vite.live.config.js`, the card in the app `src/app/views/livecard.js`; UI: «Живая страница») — a view-only page of a project for management at `/live/`, opened by a secret link, usable without a network. Only on the NAS copy. It has «План» with the search of points, the legend as a filter, the cards of the points and the cameras, «Проблемы» and «Готовность». A phone keeps every link it has opened; with no key in the address and several of them it lists the projects. _Avoid_: site, management folder.

**Extract** (stage 14; code: `src/domain/liveextract.js`, `scripts/live-job.mjs`, the collection `live_pages`) — the only data the live page gets: built field by field from a list of what is allowed, by the command `live` of the job runner every 5 minutes when something changed. Its **fingerprint** (`tag`) says whether it changed. _Avoid_: export (that is the JSON copy of the data).

**Live link** (stage 14, ADR 0036; code: the collection `live_links`, `pb/pb_hooks/pm/live.js`, `src/app/pb/livelink.js`; UI: «Ссылка», «🔁 Сменить ссылку») — the address of a live page with its **key** after «#»; kept on the server only, never in the project, its history or the backups outside the NAS. One per project. _Avoid_: connect link.

**Drawing pack** (stage 14, ADR 0035; code: `src/tohnit/livepack.js`, read by `src/live/pack.js`, the collection `live_files`) — one sheet of a drawing cut into ready pictures of three sizes, in one file, for the live page; made by the job `live` once per version of the drawing. _Avoid_: tile (that is one picture of it).

**Update stamp** (code: `stamp`) — «עודכן: …» in E2, the time of the last refresh, written even when the data is unchanged.

**Delta read** (code: `updatedAtServer`, `src/domain/sync.js`; on PocketBase the `updated` field) — reading only changes since the last load; a full read on Saturdays.

**NAS copy** — the owner's copy of the app on the home NAS: the site and PocketBase behind a Cloudflare Tunnel (ADR 0013, 0014). _Avoid_: server, home server (the UI says «домашний сервер» to people; docs and code say NAS copy).

**NAS project** — the owner's separate private project that sets up the home NAS and does the move of the NAS copy: setup, the data move, running jobs and backups, the switch-over. All code stays in this repo (ADR 0019).

**NAS document** (code: `docs/nas-requirements.md`) — what the app requires from the NAS: requirements `R-…` and acceptance checks A1–A16.

**NAS check** (code: `tools/nas-check.mjs`) — the automated acceptance checks of the NAS copy.

**NAS build** (code: `npm run build:nas` → `dist-nas/`, `VITE_BACKEND=pocketbase`, `isPocketBase()`; release by `scripts/nas-pack.mjs`) — the app built for the NAS copy: base `/`, PocketBase storage, no setup wizard or Firebase; published with the migrations, hooks and job scripts to the GitHub release `nas-build` on every push to `main` (stage 4; after the sign-in the real app on the local copy and the write queue).

**Write route** (code: `POST /api/pm/save` in `pb/pb_hooks/pm.pb.js`, logic in `src/domain/pbwrite.js`, the PocketBase store in `pb/pb_hooks/pm/pbstore.js`) — the one way a user writes to PocketBase: ops merged like Firestore and checked against a copy of the Firestore rules in one transaction (ADR 0020).

**Local copy** (code: IndexedDB `pm-pb` with the stores `docs`, `queue`, `meta`, `history`; `src/app/pb/localcopy.js`, backend `src/app/pb/backend.js`) — the NAS copy's data on the phone: every project the user is a member of, the pool, settings and invitations; screens read only it (ADR 0021). _Avoid_: cache (that is Firestore's).

**Write queue** (code: the `queue` store of `pm-pb`; rules in `src/domain/pbqueue.js`, sending in `src/app/pb/sender.js`) — changes waiting on the phone to be sent to PocketBase, counted by «⬆ N»; sent in chunks one after another, kept across restarts. One item per write call; a refused item goes to «⚠»; the items of another account that signed in on the phone wait for it.

**Schema version** (code: `PB_SCHEMA` in `src/domain/pbwrite.js`, `PM_SCHEMA` in the hook, `schema` in `nas-site.json`, `GET /api/pm/info`) — the version of the PocketBase database description (migrations and hooks); goes up by one when the app needs a migration or hook change. The write route answers 409 `schema_old` to an app with a higher one («server older»: the app shows a banner and holds the write queue, ticket 08) and 426 `app_old` to one below `MIN_CLIENT_SCHEMA`.

**Restore tool** (code: `scripts/pb-restore.mjs`, rules in `src/domain/pbrestore.js`) — loads a full server backup (Firebase or PocketBase export) into an empty PocketBase: users by e-mail, ids mapped, a count check and a full compare; `--resume` continues a cut run. The way back, a PocketBase export into Firebase, `scripts/server-restore.mjs` (users mapped by e-mail), is an untested last resort that needs the paid Firebase plan for the day (ADR 0023). How to run them: `ВОССТАНОВЛЕНИЕ.md` § 6.

**Build info** (code: `build.json`, written by `vite.config.js` next to `index.html`) — what a build is: version, build time (the one the menu line «🔄 Обновить приложение» shows), commit and backend. Not precached.

**NAS live check** (code: `tools/nas-live.mjs`) — the wait after a push until the NAS copy serves the build: its build info carries the commit and `/api/pm/info` the schema (ADR 0022). The NAS address is read from the git-ignored `.nas-host` and never printed. _Avoid_: NAS check (that is the acceptance checks).

**Copy check** (code: `scripts/backup-check.mjs`, rules and texts in `src/domain/backupcheck.js`; UI «Проверка копий») — the weekly restore-and-compare of the off-site copies: every Sunday GitHub Actions of `polevoy-backups` (the caller `tools/check-copies.yml`, the steps `.github/workflows/backup-check.yml` of this repo) restores the newest folder into a throwaway PocketBase and runs seven checks (the last one: the photo copy); a red or failed run e-mails the owner. _Avoid_: backup test, NAS check.

**Memo** (code: `ВОССТАНОВЛЕНИЕ.md`; Russian) — the one file for an emergency: what is stored where, whom to ask, «что делать, если…» for each problem (how to notice it, what to do, whom to ask), the monthly look, the account steps and the developer commands. Not the move instructions (`ПЕРЕЕЗД.md`). _Avoid_: recovery guide, runbook.

**Job runner** (code: `scripts/nas-jobs.mjs`) — the NAS copy's server jobs (`backup`, `tables`, `live`, `catch-up`), run by the NAS project's agent; each job's last result is in `state.json`.

**Job source** (code: `scripts/job-source.mjs`, `fs-source.mjs`, `pb-source.mjs`; `PM_SOURCE=pocketbase|firestore`) — where the server jobs (backup, cleanup, night sheets) read and write: Firestore in GitHub Actions, PocketBase on the NAS. The backup folder format is the same either way; a PocketBase full copy carries `"source": "pocketbase"`.

**Rehearsal of the move** (code: `docs/nas-move-rehearsal.md`) — the move done once on the PC with a copy of the owner's backup; its steps, times and checks go to the NAS project.

## Development

**Header comment** — the leading comment of a module (`//` lines or one `/* … */` block); its first sentence says what the module holds and is the module's line in the code map.

**Code map** (code: `docs/code-map.md`) — what lives where; its module list is built from the header comments by `tools/code-map.mjs`, never edited by hand.

**Same-code check** (code: `tools/same-code.mjs`) — proof that a change touched only comments: the code of every changed file is the same without comments, and the built site is byte-identical.

## Trade words

| Word | Meaning |
|---|---|
| бакар (בקר) | controller; double `FC/B05-06` — 2 cables, single `FC/B29` — 1 |
| галай (גלאי) | detector |
| авизар (אביזר) | door accessory |
| хивут (חיווט) | termination: «хивут кистона на шетахе» at the point, «хивут в шкафу» in the rack — two different works |
| кистон | keystone jack |
| кецер (קצר) | short circuit between wires |
| текен (תקן) | standard; «текен хивута» is the wiring standard A or B |
| гид (גיד) | one wire of a cable |
| шетах (שטח) | the field / point side |
| шилют (שילוט) | port labels on panels |
| метаэм пас-дин (מתאם פס דין) | DIN-rail adapter |
| орэх (אורך) | length |
| cat7 | any data cable, whatever its category (no separate cat6) |
| 6005 | multi-core signal cable for doors and detectors |
| Fluke | cable test with a tester |
| эсек (עסק) | own business |
