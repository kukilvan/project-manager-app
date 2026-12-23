Status: accepted

# Stage 10. Checks and labels — spec

Built from `.scratch/10-checks-and-labels/description.md` (accepted 2026-12-22), which takes in idea 014 (`docs/ideas/014-checks-and-labels.md`). Where this spec, the description and the idea differ, this spec wins; the differences are in § 0. Mockups: `mockups/checks-window.html`, `fault-window.html`, `fault-list.html`.

Words: **cable** here is a cat7 cable of a point (`isPortCable`), named by its index `i` from 0; its name is `defaultPortLabels(label, n)[i]` («FA/B19-20» → «FA/B19», «FA/B20»), shown in the window without the rack prefix («B19»). **Window entry** is an entry recorded by the checks window (`src: 'checks'`).

## 0. Decisions of this spec

| # | Decision | Why |
|---|---|---|
| D1 | A tap in the window is an ordinary entry of its own, one point and one cable, with a fixed id; faults live in the new subcollection `cableFaults` (ADR 0025). Changes the idea's «one entry per work and result of the day». | An entry's `pointIds` is written whole: two phones adding to one entry offline would lose points. The day still shows one line (D3). |
| D2 | An open fault makes the cable faulty whatever is recorded later. Otherwise the latest record of that cable decides, by date, then by time. | Closes KI-30, and a check arriving late from another phone cannot hide a fault. |
| D3 | The day screen and the Excel export show window entries as one line per work and result; the report counts by cable (§ 6). | A day may hold a hundred taps. |
| D4 | The report text and the text in the app become two functions; the stored line of an entry (`snap`) keeps the result. | Otherwise every old «(не работает)» would turn red as «changed after saving». |
| D5 | **«Шилют» of the window is reported in time: «Шилют 0 мин» until the owner writes the time.** One tap on this line of the day opens a field for the whole day's minutes (§ 6.3). | Owner, 2026-12-22: «пиши Шилют 0 мин, я буду заходить в отчёт и изменять время в конце дня». Offered and not chosen: pieces («Шилют 14 шт»), no number, no line. |
| D6 | «Удалить ошибку» in the fault window, for a fault marked by mistake. New against the mockup. | After the undo line is gone, the only way out would be «Решено», which records a check nobody made. |
| D7 | Saving a fault from the checks window records today's check «Не работает», also for a fault marked on another day. Saving from the list or the point card records nothing, it only changes the details. | In the window the owner stands there with the tester; from the list they only write down what they know. |
| D8 | The window creates today's day with a fixed id (`d<date>`). | Two phones starting offline in the morning make one day, not two. The forms keep their random id: KI-31. |
| D9 | Hebrew texts write wire numbers with a plain hyphen («1-6»), never a dash or an arrow. | Checked in the browser: in a right-to-left cell «1–6» shows as «6–1» and «1→2» as «2→1»; «1-6» stays (§ 11). |
| D10 | `STYLE_V` stays 9. | The look of the sheets does not change; the texts are in the hash already, so a sheet with a new text is rewritten by itself. |
| D11 | The window has its own filters and drawing, kept while the app is open; the filters shared by «Точки» and «План» are not touched. | Moving through racks in the window must not change the list under it. |
| D12 | A point with an open fault is shown in the window even when it is not ready. | Otherwise correcting an old entry (a removed termination) would hide a fault from the round. |
| D13 | The drawing, tap and drawing-opening code moves from `planmodal.js` into a shared module. | The window needs the same; the plan window is not copied. |

## 1. The state of a cable and of a point

### 1.1 Which work is the cable check

The cable check of a point is the first work of the type «Проверка» among the works of its cat7 cable kind (`cables[…].workIds`, in their order) that is active and is among the point's tasks (own works applied). The label work is found the same way with the type «Шилют»; if the cable has none, the first «Шилют» task of the point. A legacy point (no composition) uses the active work of that type whose `forTypes` has its type. Nothing names a work id.

### 1.2 `cableStates(rows, faults, n)` — `src/domain/cablefaults.js` (new, pure, no imports from `compose.js` or `status.js`)

Returns for each cable `i < n`: `'ok' | 'bad' | null`. `rows` are the journal rows of the cable check work, `faults` the point's faults.

1. An open fault on `i` → `bad`.
2. Otherwise the latest row covering `i`: a row with `idx` covers the listed cables, a row without it covers all. Order: `date`, then `at`, then `order`. The result «Не работает» → `bad`, anything else (also an edit row without a result) → `ok`.
3. A failed whole-point row that has details (a fault, open or closed, with `coversEntry` = its entry) covers only the cables of those faults. So after details for B21 and its repair, B22 is unchecked, not faulty and not good.
4. No row → `null`.

`buildContext` gives every journal row three more fields: `idx` (from `entry.portIdx`, `undefined` when the entry has none), `at` (`entry.checkedAt ?? entry.createdAt`; for an edit row `row.createdAt`) and `entryId`; and the context gets `faultsByPoint` (a list per existing point: open first, newest marked first; then closed, newest closed first).

### 1.3 Statuses (`composedInfo`, `pointInfo`)

- The cable check task is done when every cable has a state other than `null`. Other check tasks: as today.
- `badWorks`: a set of check works whose latest row is «Не работает» (for the cable check: any cable is `bad`). The latest row is taken **per work**, for legacy points too.
- `checkResult` = «Не работает» when `badWorks` is not empty; otherwise the result of the latest check row, as today. Everything that reads `checkResult` or `status` (plan, racks, sheets, «Проект», «PDF с номерами») keeps working without a change.
- `cables7`: `{ workId, labelWorkId, states }`, so the views do not compute it again (`infoOf` caches it).
- `workApplicable` and `isDoneFor` offer «Проверка» again only for a work in `badWorks`, not for every check of a faulty point.

This fixes KI-30 also for records made before the stage: no migration, the statuses are computed.

## 2. Data

### 2.1 Window entry (`entries`)

| Field | Check | Label |
|---|---|---|
| id | `<dayId>_<workId>_<pointId>_<i>` | `<dayId>_<workId>_<pointId>` |
| `dayId`, `workType`, `workId`, `pointIds` | «Проверка», one point | «Шилют», one point |
| `portIdx` | `[{ id: pointId, i: [i] }]` | `[{ id: pointId, i: [the ports stuck by this tap] }]` |
| `portQty` | `[{ id: pointId, v: 1 }]` | `[{ id: pointId, v: number of those ports }]` |
| `result` | «Работает» / «Не работает» | — |
| `src`, `checkedAt` | `'checks'`, time of the tap (ms) | the same |
| `deleted`, `deletedAt` | `false`, `null` (a repeated tap revives a removed entry) | the same |

**The day's time of a label work in minutes** is one more window entry, `<dayId>_<workId>_time`: «Шилют», `workId`, `pointIds: []`, `minutes`, `src: 'checks'`, no journal row. It is not on any label entry, so taking a label back does not lose the time.

The journal row of a tap is `<entryId>_<pointId>`, as for any entry. A label tap also writes `point.shStuck`, as «Поклеил» does. Entry, row, fault, point and day of one tap go in **one** `repo.save`.

### 2.2 Fault (`cableFaults`, new project subcollection)

`{ pointId, i, name, side: 'rack' | 'field', std: 'A' | 'B', cut: [3], pin: [1,2,3,4,5,6,7,8], shorts: [{ w: [1, 6] }], note, markedAt, markedBy, markedByName, checkEntry, coversEntry, solvedAt, solvedBy, solvedByName, solvedEntry }`

- Wires are numbered 1–8, the shield is 9 (shown «S»). `cut` is sorted. `pin[k]` is the wire that sits at contact `k + 1`; no swap → `pin` is `null`. `w` is sorted, two wires or more.
- `name` — the full cable name at the time of marking. `checkEntry` — the window entry recorded with the fault. `coversEntry` — the failed whole-point entry the fault gives details for. `solvedEntry` — the entry whose saving closed it.
- Open: not deleted and no `solvedAt`. Editing keeps `markedAt`; who changed it last is in the usual `updatedBy`.

### 2.3 Project

`wiringStd: 'A' | 'B'`; absent means B.

### 2.4 Where the new subcollection is listed

`COLLECTIONS` (`src/app/repo.js`), `IMPORTABLE` (`src/app/backup.js`), `COLLS` (`src/app/views/import.js`), `COLL_NAMES` («Ошибка кабеля») and `describe` (`src/app/views/history.js`), `NEED` (`scripts/server-tables-lib.mjs`), `context.js`, `merge.js` and `pointmerge.js`. No migration, no schema step, no change of the Firestore rules (ADR 0025). A backup made before the stage imports as before.

### 2.5 Taking back — `releaseChecks(entries, onlyPoints)`

Every place that calls `releasePorts` today (deleting an entry, deleting a day, taking a point out of an entry), and «Откат записей» when it undoes the creation of an entry, also reopens the faults whose `solvedEntry` is among the removed entries: `solvedAt`, `solvedBy`, `solvedByName`, `solvedEntry` → `null`. Deleting a check that had failed never closes its fault. A fault stays closed when another one was marked on the same cable after it was solved; an undo that returns a check to «Не работает» reopens the faults it had closed (review 10).

### 2.6 Operations — `src/domain/checkrecord.js` (new, pure)

`okOps`, `faultOps`, `labelOps`, `solveOps`, `takeBackOps`, `removeFaultOps`: each takes the context, the point, the cable, `by`, `now` and the day, and returns `{ ops, undo }`, where `undo` is the ops that restore the state before the tap. The views only call `repo.save`.

## 3. The checks window

### 3.1 Opening

«Точки»: the full-width row «🧾 Что осталось» becomes two buttons of equal width, «🧾 Что осталось» and «Проверки/Шилют». Shown whenever the project has points.

`src/app/views/checkswindow.js` opens a wide window that a click outside does not close. From the top: title «Проверки/Шилют» and ✕; filters «Все типы», «Все шкафы» (`multiFilter`, rule 13, with `resetButton`); the drawing choice, only when the project has several drawings: «<название> · осталось 12»; the drawing, 46 % of the screen height; the legend «не начато · часть · готово · ошибка»; «Нет на чертеже: N», when N > 0; the chosen point; the line of the last record.

- The drawing: the one open in this window before (while the app is open), else the last one of «План» with its place and zoom, else the first. The window does not write the plan's memory.
- The window redraws on every change of the data (`subscribe` of `store.js`) and keeps the chosen point and cable. A chosen point that was deleted or stopped being ready is dropped.
- The filter values are the types and racks of the ready points. A filter that hides the chosen point drops it.

### 3.2 Which points are shown — `readyForCheck(point, ctx, info)` in `src/domain/checkround.js` (new, pure)

All of:

- the point has at least one cat7 cable and a cable check or a label work;
- every «Протяжка» task of its cat7 kinds is done;
- every «Хивут» task whose work comes from the cat7 cable is done. A legacy point: `info.hived`.

6005 and other cables do not matter. An intercom has separate tasks per cable, so a missing 6005 termination does not hide it. Checked on the owner's data: § 11.

A point that is not ready but has an open fault is shown too (D12).

### 3.3 Colours

`checkItem(point, ctx, info)` → `{ cables: [{ i, name, short, state }], hasCheck, hasLabel, label, dealt, colour }`.

| Colour | When |
|---|---|
| red `#ff1744` | any cable is `bad` |
| green `#2e9e45` | every cable is `ok` and the labels are stuck |
| yellow `#fdd835` | something of these is done |
| gray `#9e9e9e` | nothing |

A work the point does not have counts as done. `dealt`: every cable has a state, good or bad, and the labels are stuck. Points on one mark share the colour: red if any is red, else the least advanced (gray, yellow, green). The chosen point has a blue frame `#0ea5e9`.

### 3.4 The chosen point

Nothing chosen: «Нажмите на точку на чертеже». A tap on a mark with several points asks which one, as on the plan («Точки на этой отметке»). A tap on an empty place changes nothing.

- The name (a tap opens the point card), «<тип> · шкаф <FA>» («без шкафа»), and «📦 есть шилют» when every port not yet stuck is in `point.shHave`.
- Two or more cables: a button per cable, «✔ B19», «✖ B20», «B21». Chosen on opening: the first without a state, else the first.
- «ОК» · «Ошибка» · «Шилют» · «Дальше». «ОК» is pressed when the cable is `ok`, «Ошибка» when `bad`, «Шилют» when the labels are stuck. A button whose work the point does not have is off.
- «Порядок»: «По названиям одного типа» (default) / «По ближайшим», kept on the device in `pz.checksOrder`.

### 3.5 What the buttons do

Today is a day off → the usual message (`todayBlocked`), nothing is recorded.

**«ОК»**

| State of the cable | Action |
|---|---|
| none | records «Работает» |
| `bad` | asks «У кабеля B20 есть ошибка. Она исправлена?», «Да, кабель работает» / «Отмена». Yes: records «Работает» and closes every open fault of the cable |
| `ok` | takes the record back (below) |

**«Шилют»** records the ports not stuck yet, for the whole point. Pressed: takes back.

**«Ошибка»** opens the fault window (§ 4).

**«Дальше»** records nothing, marks the point as skipped and goes to the next one.

**Taking back** (a press on a pressed «ОК» or «Шилют») removes only what this window recorded:

- today's window entry → removed at once, the line says «B19: запись снята» or «Шилют: запись снята», with «↩ Отменить»;
- a window entry of an earlier day → asks «Проверка B19 записана 20.12.2026. Отчёт за этот день, возможно, уже отправлен. Снять запись?», «Снять» / «Отмена»; for labels «Шилют точки B19-20 записан 20.12.2026. …»;
- the latest record is not from this window → «Это записано в отчёте за 20.12.2026 сразу на всю точку. Изменить можно там.» («правкой истории» for an edit row), nothing changes.

An earlier record of the same cable shows again after the latest is taken back. A fault closed by the removed record is open again (§ 2.5).

### 3.6 After a record

1. The line under the buttons shows the last record and «↩ Отменить» until the next record: «C51: готово» or «C51: ошибка записана» when the point is dealt with; otherwise «B19: работает», «B20: ошибка записана», «B19-20: шилют поклеен».
2. The point is dealt with → the app moves on (§ 3.7), whichever button completed it.
3. Otherwise the next cable without a state is chosen, and the point stays.

«↩ Отменить» restores the state before the last record exactly (the earlier result of today, the fault, the ports) and returns to that point and cable. If the record was changed meanwhile by someone else (`updatedAt` or `updatedBy` differ) → «Запись уже изменена, отменить нельзя».

### 3.7 The next point — `nextPoint(items, from, { order, skipped })` in `checkround.js`

`items` are the shown points of the open drawing that pass the filters. A point is left when it is not dealt with.

**By names:** the same type and rack, natural order: the first left one after the current label, else the first left one from the start. **By nearest:** the left point with the smallest distance on the same page; other pages after that, in page order.

- Skipped points are offered only when no others are left in that set; then their skip marks are cleared. A record on a point clears its skip mark. Skip marks live until the window closes.
- The app centres the drawing on the next point and keeps the zoom, at least 1.2 (as «🚪 Двери»).
- It never changes the drawing.

**Nothing is left** → a message:

| Case | Text and buttons |
|---|---|
| By names, the rack is finished, others are left | «Шкаф FA, Камера: всё проверено.» «С ошибками: 1.» (when there are any) «Осталось: шкаф FC — 40, шкаф FB — 2.» Buttons «Перейти в FC», «Перейти в FB» (three at most, the largest first), «Выбрать точку на плане» |
| By names, the type is finished on the drawing | «Камера: всё проверено.» «С ошибками: 1.» «На других чертежах осталось: Этаж 2 — 12.» Button «Хорошо» |
| By nearest | «На этом чертеже всё проверено.» and the same two lines. «Хорошо» |

«С ошибками» counts points of that rack and type with a faulty cable. Points without a rack: «Без шкафа, Камера: …», button «Перейти к точкам без шкафа». After «Хорошо» or «Выбрать точку на плане» nothing is chosen and the drawing keeps its place. The counts obey the filters.

### 3.8 Points without a drawing, empty states

- «Нет на чертеже: N» opens a list of ready points with no place, by rack; a tap chooses the point in the window. «Next» then goes through this list, with the same rules by names; «По ближайшим» works as by names there.
- No drawing in the project: the list takes the place of the drawing.
- No ready point: «Нет точек, готовых к проверке. Здесь появляются точки, у которых протянут cat7 и записан хивут с обеих сторон.»
- Ready points exist, the filters hide them all: «По этим фильтрам точек нет».
- The drawing cannot be opened (no file on this phone and no network): the plan's own message, and the list of points under it.

## 4. The fault window

`src/app/views/faultwindow.js`, over the checks window, the list or the point card; layout by `mockups/fault-window.html`. Title «Ошибка — B19-20».

1. «Кабель B19» / «Кабель B20» — a drop-down, only for several cables. From the checks window the chosen cable is on. A cable with an open fault shows its marks; changing the cable with unsaved marks asks «Отметки не сохранены. Перейти к другому кабелю?».
2. «В шкафу» | «На шетахе», nothing on at first.
3. «A» | «B», from `wiringStd`; a saved fault shows its own.
4. The connector, wire colours by standard: B — 1 white-orange, 2 orange, 3 white-green, 4 blue, 5 white-blue, 6 green, 7 white-brown, 8 brown; A — 1 white-green, 2 green, 3 white-orange, 6 orange, the rest the same; S gray.
5. «Порезан» | «Перепутан» | «Кецер», icon and caption; «Порезан» is on at first.
6. The line in words: «порезан: 3 · перепутан: 1→2, 2→1 · кецер: 1–6»; empty: «Нажмите на провод»; a first wire chosen: «… — выбран 1, нажмите второй».
7. «Примечание» (placeholder «например: обрыв на 27 м»).
8. «Далее»; from the list or the card «Сохранить».
9. For an existing fault: «Карточка точки», «Показать на плане», «✔ Решено», «🗑 Удалить ошибку». In the checks window the first two are not shown.

Marks, pure functions in `cablefaults.js`:

- `toggleCut(f, wire)`: cuts or restores; S too.
- `swapWires(f, a, b)`: exchanges `pin` of the two; the same pair again restores; S refuses.
- `toggleShort(f, a, b)`: both in one group → `b` leaves it, a group under two wires disappears; otherwise the groups of `a` and `b` and the two wires become one group. S too.
- The same wire twice cancels the choice. Changing the kind drops a chosen first wire.
- A short is one red line over its wires with a dot on each shorted wire; a passed wire has no dot; groups are drawn at different heights.

**Saving.** No side → «Укажите, где ошибка: в шкафу или на шетахе», nothing is saved. Without marks it can be saved. An open fault of the cable is updated, else a new one is made. From the checks window today's window entry of the cable becomes «Не работает» (D7), the window closes and § 3.6 applies. From the list or the card no entry is made; for a failed whole-point record the fault gets `coversEntry`.

**✕** saves nothing. With unsaved marks it asks «Закрыть без сохранения?», «Закрыть» / «Отмена».

**«✔ Решено»** closes every open fault of the cable and records today's «Работает» (a window entry). A day off → `todayBlocked`. Message: «B20: ошибка закрыта, проверка записана в сегодня».

**«🗑 Удалить ошибку»** asks «Удалить ошибку кабеля B20? Её проверка «Не работает» тоже снимется.» Yes: the fault and its `checkEntry` are removed (softly, both come back from «Откат записей»). A whole-point failed record stays and shows again as «без подробностей».

## 5. The list «Проверки с ошибками»

- In «Что осталось», above its filters: «✖ Проверки с ошибками: N», when N > 0. It counts rows of the list, over the whole project, and does not depend on the filters.
- The window «Проверки с ошибками: N», «Нажмите на строку — откроется разъём с отметками.», grouped by rack («Шкаф FA», «Без шкафа»), natural order.

`faultRows(ctx)` in `checkround.js` gives the rows:

| Row | Text | Tap |
|---|---|---|
| an open fault | «B20» · «в шкафу» / «на шетахе»; the kinds «порезан, перепутан, кецер» or, without marks, «без подробностей»; the note | the fault window |
| a cable check failed for the whole point, no details yet | «B21-22» · «записано в отчёте 20.12»; «без подробностей — выберите кабель» (one cable: «без подробностей») | the fault window, nothing filled in |
| another failed check (door, camera aiming) | the point; the work's name; «записано в отчёте 20.12» | the point card |
| a fault of a cable the point no longer has | «B20» · «у точки B19 больше нет этого кабеля» | the fault window with only «✔ Решено» and «🗑 Удалить ошибку»; «Решено» only closes it, no check is recorded |

The list and N follow the data while the window is open. The last row is gone → «Ошибок нет».

**The point card**: a block «Ошибки кабелей» under the problems: one line per open fault, as in the list; a tap opens the fault window. Works of the card that belong to one cable show it: «✔ Проверка кабеля Fluke · B19».

**The rack panel**: `checkMark(pt, i)` shows the state of the port's own cable; a point whose cable check does not exist keeps today's mark for the point.

## 6. Reports

### 6.1 Text

- `entryLine` stays the text in the app and in `snap`: with «(не работает)».
- New `reportLine`: the same without the result. `doh`, `dohLines` and `workLine` for a group use it in Russian, Hebrew and English. So the daily and the month report, the copy and send buttons never show a result, for old days too.
- `mergeKey` has no `result`.

### 6.2 Counting checks

For every work of the type «Проверка» of a day:

- `checkUnits(entry, ctx)` gives the units of an entry: for the cable check, point + cable (`portIdx`, else all cables of the point; with `portQty` and no `portIdx`, the first `v`); for other checks, point + task + number (devices of the entry respected). An entry without points: its quantity, as it is.
- Entries without a note, minutes, culprit and delay make one line: the number of **different** units × the work's multiplier. So a cable that failed, was fixed and checked again on that day counts once; on another day, again.
- An entry with any of these stays a line of its own with its full count; its units are left out of the common line, and an empty common line is not printed.
- `monthSummary` adds the same day counts: different units over all entries of the work on the day.

On the owner's data this gives the same numbers as today for every day with checks (§ 11).

### 6.3 The time of «Шилют» (D5)

For a label work measured in minutes (both of the owner's projects):

- A line of the report that has window entries always prints the sum of the minutes, zero too: «Шилют 0 мин», `שילוט 0 דקות`, «0 min». Today a single entry without minutes prints «Шилют»; that stays for entries made elsewhere, so no old report changes.
- In the day, the row says «Шилют 0 мин» and under it «Время не указано — нажмите, чтобы вписать». A tap opens the list of § 6.4 with the field «Время за день, минут» on top and «Сохранить». It writes the day's time entry (§ 2.1); empty or 0 removes it. The report then says «Шилют 1 ч 30 мин».
- An ordinary «Шилют» entry of the same day without a note, culprit or delay adds its minutes to the same line, as today.
- The time counts in the hours of the month report, as any entry with minutes.

A label work measured in pieces prints the number of ports («Шилют 14 шт») and has no time field.

### 6.4 The day screen

- Window entries of one work and result are one row: «Проверка кабеля Fluke 34 шт», «Проверка кабеля Fluke 2 шт (не работает)», «Шилют 0 мин», with «из окна «Проверки/Шилют»» under it. They stand where the first of them would.
- A tap opens the list «Проверка кабеля Fluke · 22.12.2026»: the cables by rack, each with ✕. ✕ asks «Снять запись «B19»?»; for a failed one «Снять запись «B20 — не работает»? Ошибка останется в списке «Проверки с ошибками».» The entry form does not open for window entries.
- «⚠ данные изменились после записи» appears on the row when any of its entries changed; «✔ Принять новые данные» works as today.
- Deleting the day removes these checks with it, as any entry; faults stay open, faults closed by them open again.

### 6.5 Excel

«Дни и работы»: one row per work and result for the window entries of a day, with all their points, the summed «Итог, шт» and, for «Шилют», the day's minutes. «История по точкам»: the work's name gets the cable, «Проверка кабеля Fluke · B19».

## 7. Entries made outside the window

- «Добавить работу» and «Несколько работ» stay for whole points (owner's decision 3).
- Saving «Работает» of the cable check for points with open faults asks once: «Есть открытые ошибки кабелей: B20, C62. Они исправлены?», «Да, исправлены» / «Нет». Yes: the entry is saved and closes them (`solvedEntry`). No: those points are left out, «Пропущено, ошибка не исправлена: B19-20, C62»; when none is left, nothing is saved and the form stays open. The same when an entry is changed from «Не работает» to «Работает».
- «Не работает» there puts the point into the list «без подробностей».
- An entry changed to «Не работает» or to another work reopens the faults it had closed (added in ticket 10.6).
- An entry whose result or work is changed counts as a check made at that moment (`checkedAt`), so it clears a cable that failed later the same day. An entry of an earlier day than the failed check cannot clear it: it is saved without the question and the fault stays open (review 10).
- «Правка истории» does not touch faults. Removing the row of a window entry there unchecks the cable; the entry stays in the report, as today for every entry.

## 8. The management sheet

Column «Проблема» / «בעיה»: the open problems as today, then a line per open fault in cable order, then the failed checks without details. The row colour and the status «תקלה» do not change. The column «Результат проверки» says «не работает» for any faulty point: today it is empty until the check is finished, and a double point with one faulty and one unchecked cable is not finished.

`faultLine(fault, lang)`:

| Case | Hebrew | Russian |
|---|---|---|
| side rack / field | `כבל B20: תקלה בארון – …` / `כבל B20: תקלה בשטח – …` | «Кабель B20: ошибка в шкафу — …» / «… на шетахе — …» |
| cut | `גיד 3 חתוך`; `גידים 3, 5 חתוכים`; S: `סיכוך חתוך` | «порезан 3»; «порезаны 3, 5»; «порезан экран» |
| swapped | `גידים מוצלבים 1-2` | «перепутаны 1-2» |
| shorted | `קצר 1-6`; with S: `קצר 3-סיכוך` | «кецер 1-6»; «кецер 3-экран» |
| no marks | `כבל B20: תקלה בארון` | «Кабель B20: ошибка в шкафу» |
| failed, no details | `כבל B21-22: לא תקין`; another check: `<שם העבודה>: לא תקין` | «Кабель B21-22: не работает»; «<работа>: не работает» |

Kinds are joined with a comma, groups of one kind too («קצר 1-6, 3-4»). Swapped wires are given as groups (cycles) of `pin`: «1-2», «1-3-5»; which wire went where is seen in the app. The name is the full cable name («FA/B20»). The owner's note is not sent. The owner confirmed the Hebrew words on 2026-12-22.

The night job reads `cableFaults` (`NEED`), so a new fault also counts as a change that rebuilds the sheet.

## 9. The project setting, the guide, the test drawing

- «Редактировать проект»: «Текен хивута», a drop-down «B» / «A», hint «Цвета проводов в окне «Ошибка»».
- Guide: «Шаг 6. Проверка» — the window, the fault, the list, «Не работает» for the whole point; «Шаг 7. Шилют» — «Шилют» in the window; «Что осталось» — the list; «Отчёт за день» — checks are counted without results, a cable once a day; «Статусы точки» — «Неисправна» while a fault is open. The tour does not change.
- `src/domain/testplan.js`: five more points in the lower room, ready for checking: `FA/C-07`, `FA/C-08` (Камера), `FA/B-03-04` (Бакар, double), `FB/C-12` (Камера), `FB/B-05-06` (Бакар, double; B-05 has a fault: rack side, wire 3 cut, short 1-6). They have the pull and both terminations recorded. `FA/C-08` has `shHave`.

## 10. Edge cases

| Case | Behaviour |
|---|---|
| No network | Everything works; the taps wait in the write queue. |
| Two phones, different cables of one point, offline | Both records stay. |
| Two phones, the same cable and day, offline | One entry, the later write wins, counted once. |
| One phone marks a fault, the other «Работает», offline | The fault stays open and the cable red until someone closes it (D2). |
| Two faults on one cable from two phones | Both open; the newer is shown and edited; «Решено» closes both. |
| Two windows start the day offline | One day (D8). A window and a form: two days, KI-31. |
| Midnight passes with the window open | The next tap goes to the new day. |
| Today's day was deleted | A new day is made with a random id; the removed checks do not come back. |
| The point is renamed | Checks and faults stay with it by index; new texts use the new name. |
| A point gets one more cable | The new cable has no state; labels are not finished; the point is yellow again. An ordinary whole-point check covers the new cable too, as today. |
| A point loses a cable that has a fault | The fault stays in the list (§ 5) and the point stays «Неисправна» until it is closed. |
| Labels of one port already stuck on the rack panel | «Шилют» records only the others; taking back removes only those. |
| The check or the label work is removed from the point | Its button is off and it does not hold the point back. Both removed: the point is not in the window. |
| The work «Проверка кабеля» is made inactive in the catalog | As removed. |
| A point is deleted | Its faults are not shown; restored, they come back. Its window entries count 0 and the day marks the row as changed, as today. |
| The time of «Шилют» is written, then all labels of the day are taken back | The line stays with its time; the field can be emptied there. |
| Two phones write the time of «Шилют» of one day offline | One entry, the later write wins. |
| Points are merged | Singles into a double: cable `i` = the single's place in the range; a double into singles: cable `i` → the single number `i`. `portIdx`, `portQty`, `shStuck` and faults move this way, for «Поклеил» entries too. The kept cable already has an open fault: the newer stays, the other is closed by the merge. |
| «Откат записей» returns a removed entry | Its journal row returns, the cable is checked again. |
| An entry of the window in an old app version | Shown as an ordinary entry, one line each (ADR 0025). |
| A tap twice in a row on «ОК» | The second press of a button is ignored for 400 ms, so a double tap does not record and take back at once, or press «ОК» on the next point. |
| Hebrew interface | The window mirrors; the connector does not (wire 1 is on the left, as on the real plug). |

## 11. Checked for this spec (2026-12-22)

On a copy of the owner's backup of 2026-12-22, both projects:

| What | Result |
|---|---|
| Points with cat7 | 201 and 393; the number of cables equals the quantity of the check work on every one of them |
| Ready by § 3.2 | Project 1: 173 of 201: 139 finished, 25 with nothing done, 9 checked without labels. Project 2: 57 of 393: 28 checked without labels, 29 with nothing done |
| Pulled but not ready | Project 1: 22: only «Хивут кистона на шетахе» is not recorded. Project 2: 33: 27 lack only that, 6 lack the rack termination too |
| Counting by cable against today's sum | the same on every day with checks: 14 = 14 (2026-09-01), 36 = 36 (2026-11-12, 7 entries) |
| «Не работает» | none in either project, so no old report changes its text |
| «Шилют» | in minutes in both projects; one live entry, without minutes |
| Column «בעיה» | on in the Hebrew sheet of both projects |
| Legacy points | none; the legacy rules are covered by tests only |
| Hebrew with wire numbers, right-to-left cell | measured in the built-in browser: «1–6» shows as «6–1», «1→2» as «2→1»; «1-6», «1-3-5», «3-סיכוך» keep their order (D9). Not checked in Google Sheets itself |
| A new subcollection on PocketBase | read in the code: `COLL_RE`, the `records` table, keys up to 400 characters (point, day and work ids are up to 12 characters, so the longest id here is about 55). Ticket 01 runs it on a real one |

## 12. Tests

**Automated** (new files `tests/cablefaults.test.js`, `tests/checkround.test.js`, `tests/checkrecord.test.js`, `tests/checkreport.test.js`; the rest in the existing ones):

- `cableStates`: every rule of § 1.2; same-day order by time; KI-30 both ways, composite and legacy.
- Marks: cut, swap and swap back, a cycle of three, shorts joined and split, S.
- Fault texts: every row of § 8, both languages; the kinds in the three interface languages.
- `readyForCheck`, `checkItem`, `nextPoint`: both orders, skipped points, the end of a rack, of a type, of a drawing; points on one mark; points without a rack.
- `checkrecord`: every operation and its undo; two offline orders of writes give the same state; taking back only the window's records; a fault reopened with its record.
- Reports: no result in three languages; the day count; a line of its own for a note; «Шилют» of the window with zero and with written time, next to an ordinary entry, and an old entry without minutes unchanged; the month; `snap` of an old failed entry does not turn red.
- `merge`, backup and import, `server-jobs` (the sheet text, the change check), the test drawing (its caption count changes from 16 to 21), i18n coverage; the PocketBase tests with a `cableFaults` record.

**In the browser**, `?mem=1&memPlan=1`: both orders, undo, taking back, a fault of each kind, the list, the day; phone width, dark theme, Hebrew. On the local PocketBase: two browsers offline (ticket 01).

**The owner**, on the NAS copy: the check of each ticket, and at the end the owner check of the idea: a round in both orders, a fault on a double point, «Решено», the day's report, the management sheet after a refresh.

## 13. Documents

- ADR 0025 (written with this spec).
- `CONTEXT.md`: «Checks window», «Cable fault», «Wiring standard» lose «planned» in their tickets; new terms «Window entry», «Cable index».
- `KNOWN_ISSUES.md`: KI-30 → fixed (ticket 01); KI-31 added with this spec.
- `docs/code-map.md`: rebuilt; the architecture section gets the new modules.
- `docs/coding-standards.md`: a new rule: Hebrew texts with wire or port numbers use a plain hyphen (D9).

## 14. Proposed tickets

| # | Ticket | Complexity | Blocked by |
|---|---|---|---|
| 01 | Data: `cableFaults`, `idx` / `at` in the context, `cableStates`, statuses, KI-30, lists of § 2.4, history names, merge by cable | complex | — |
| 02 | Reports: the text without results, the count by cable, the time of «Шилют», the month, Excel, `snap` | medium | 01 |
| 03 | Rules of the round and the operations (`checkround.js`, `checkrecord.js`), the reopening on deletion, the test drawing | complex | 01 |
| 04 | The checks window with «ОК», «Шилют», «Дальше», undo; the shared drawing module; the grouped row of the day with the time field. «Ошибка» records a failed check without details | complex | 02, 03 |
| 05 | The fault window, «Текен хивута», «Решено», «Удалить ошибку» | complex | 04 |
| 06 | The list, the point card, the rack panel, the question in the ordinary forms | medium | 05 |
| 07 | The management sheet, the night job, the guide | medium | 06 |

01–03 show the owner little: after 01 a camera's aiming no longer hides a failed check; after 02 a report has no «(не работает)». Their owner check is that everything looks as before. The full round is checked from 04 on. Slicing may join 02 into 01 or 03 if it finds them too small.
