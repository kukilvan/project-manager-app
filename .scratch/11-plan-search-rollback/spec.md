Status: accepted

# Stage 11. Plan, search and rollback — spec

Built from `.scratch/11-plan-search-rollback/description.md` (accepted 2026-12-24), which takes in ideas 017–020 (`docs/ideas/`). Where this spec, the description, the mockups and the ideas differ, this spec wins; the differences are in § 0. Mockups: `mockups/plan-screen.html`, `points-screen.html`, `rollback-screen.html`.

Words: **found** points are what the search gives; **bright** points are drawn in their colour, the others pale and without a tag. A **piece** is one word of the search text, a **part** is the text between two commas. An **event** is one entry of the history.

## 0. Decisions of this spec

| # | Decision | Why |
|---|---|---|
| D1 | «Этапы» loses its section «Проблемы»: problems become a filter of their own on the plan, as on «Точки», and both filters are shared by the two screens. | One set of values and one window on both screens. On the plan a stage and a problem now narrow each other; before they added up. |
| D2 | A ticked stage or problem that no point of this drawing has stays ticked and is shown greyed, as racks are (spec 7 D2). Today the plan drops it silently. Only «Точки» drops values, against the whole project. | A shared filter must not change because another drawing was opened. |
| D3 | On lists a point hidden by a filter stays hidden, and the line says how many are; on the plan a found point is shown through the filters. | A list with foreign rows looks like a broken filter; on the plan the owner is looking for that very point. This is what the two mockups show; idea 018 said two things at once. |
| D4 | An exact name wins inside its rack: with `FC/B06` and `FC/B05-06` in one rack «B06» finds the single; a double of another rack is found too. | «The same name in two racks: both are found» (idea 018). |
| D5 | Nothing jumps and no point is framed while several are found; the first «›» goes to the first, the first «‹» to the last. New against the mockup, which frames the first at once. | The frame would stand on a point the screen does not show. |
| D6 | Found points without a place on any drawing are named on the plan too. | Otherwise «Найдено: 7» for eight names in a message has no explanation. |
| D7 | Words also look at the cables of a point («6005», «cat7»). | A number like 6005 is a cable to the owner, not a point. |
| D8 | In «Откат записей» only names find points; words look at the texts of the events. | «камера» would mean the history of 200 points. |
| D9 | The history of points is asked from the server for at most 40 found points. | Measured: § 9. |
| D10 | A pull is listed for a point only when the point was put into it, taken out, or finished. | A pull is saved at every step: one point of the owner's data has 416 such events, 6 of which concern it. |
| D11 | The question before an undo says when the record was changed later. | An undo puts the whole record back. With the whole time on the screen the owner could undo a month-old change and lose everything after it. |
| D12 | Returning an entry of a deleted day says how many other entries come back with the day. | Deleting a day marks only the day; its entries are not marked and all come back with it. |
| D13 | A returned day whose date is taken gives its entries to the day that is there. | One day per date is a rule of the app. |
| D14 | The point merge marks the removed points with `mergedInto`. Older merges are recognised by the rule of § 7.5. | Nothing in the data says today that a point was merged. |
| D15 | Returning a label entry puts the port labels back as stuck; the undo of a deletion in «Изменения» does the same. | Today the undo returns the entry but leaves the ports free. |
| D16 | «➕ Добавить работу на эту точку» leaves the card open under the form, like the pressable rows. | Two ways to record a work from one card must not behave differently. |

## 1. The drawing: two fingers, no buttons

### 1.1 The gesture — `src/domain/gesture.js` (new, pure)

One finger moves the drawing, draws the frame of «▭ Рамкой», or taps, as today. With the second finger down the viewer keeps the distance `d` between the fingers and their middle `x, y`, and decides once:

| Condition, measured from the second finger down | Mode |
|---|---|
| the distance changed by more than 14 px and by at least as much as the middle moved up or down | `zoom` |
| the middle moved up or down by more than 14 px, by more than 1.5 × the change of the distance and by more than it moved sideways | `scroll` |
| the middle moved sideways by more than 14 px and by more than up or down | `zoom` |
| none of these | undecided: nothing moves |

`twoFingerMode(start, now)` returns the mode or `''`. The mode holds until every finger is lifted, also when one stays down. At the decision the start values are taken anew, so nothing jumps. A third finger changes nothing.

- `zoom` — as today: the zoom follows the distance and the drawing follows the middle.
- `scroll` — the page follows the middle; the drawing does not move or change its zoom.
- A second finger during «▭ Рамкой» drops the unfinished frame. Today it stays on the screen.
- `pointercancel` ends the gesture without a tap.

### 1.2 What scrolls

The nearest ancestor of the drawing that can scroll (`overflow` auto or scroll, and higher inside than outside), otherwise the page. Every drawing of the app is in a window today, so this is `.sheet-body`.

After the fingers are lifted the page glides on with the speed of the last 100 ms and slows down with a time constant of 325 ms; below 0.02 px/ms it stops. A finger put down on the drawing, the wheel or the end of the page stops it at once. There is no bounce at the ends, and the page behind the window does not move.

**On the owner's phone first.** Thresholds, glide and speed are constants at the top of `gesture.js`. The ticket goes live with these values and asks the owner four things: does scrolling ever zoom, does zooming ever scroll, is the glide right, do the ends of the page feel right. Changes of the numbers belong to the same ticket.

### 1.3 Where

The gesture is in `createViewer`, so it works on the plan, in «Протяжки», in the checks window and in the windows for parsing, assigning and a new version. On a computer nothing changes: the mouse drags, the wheel over the drawing zooms, the wheel beside it scrolls.

«＋», «－», «⤢ Весь лист» leave the plan and both steps of «Протяжки» (`selectScreen`, `measureScreen`). `zoomBtns()` stays for `planpick.js`, `planassign.js`, `planversion.js`.

## 2. The plan screen

### 2.1 From top to bottom

| Row | Content |
|---|---|
| 1 | the drop-down of drawings, or the name when there is one drawing; «🔧» at the end of the row |
| 2 | the search field; the funnel at the end (§ 5) |
| — | the answer of the search (§ 4), only while there is a text in the field |
| — | «⚠ Проверить после новой версии (N)», «🔀 Одинаковые точки: N», each only when N > 0 |
| — | «Точек на чертеже: N · не размеченных: N», small; the second half only when N > 0. In its place while a drawing opens: «Открываю чертёж…» and its errors, as today |
| — | «Под фильтры на этом чертеже точек нет», when it is so |
| 3 | «➕ Точка на плане», «☑ Выбрать на плане», half of the row each |
| — | the strip of a switched-on tool (§ 2.3) |
| — | the panel of the choice (§ 2.4) |
| — | the drawing |
| — | the panel of «🚪 Двери», when it is on |
| — | the legend (§ 2.5) |
| 4 | «⚙️ Инструменты», «☁️ PDF и Диск», half of the row each |

The buttons «🔧» and the funnel are 48 × 48 px and carry `aria-label` «Чертежи проекта» and «Фильтры». At 375 px and in Hebrew the texts wrap; a button is never narrower than its longest word.

**No drawings:** the empty text, «➕ Чертёж (PDF)» and «📐 Добавить точки из чертежа», as today; no other row.

### 2.2 The three windows

Each line is a button with a small explanation under its name. A tap closes the window and does what the button did before.

**«🔧 Чертежи проекта»**

| Line | Explanation |
|---|---|
| ➕ Чертёж (PDF) | Добавить в проект ещё один чертёж заказчика |
| 📐 Добавить точки из чертежа | Приложение само найдёт на чертеже подписи точек |
| ✏️ Названия и порядок | Свои названия чертежей и порядок в списке |

**«⚙️ Инструменты чертежа»**

| Line | Explanation |
|---|---|
| 🚪 Двери | Отметить конфигурации дверей одну за другой |
| 📌 Значки типов | Выбрать значок, которым рисуются новые точки этого типа |
| 🌗 Чертёж бледнее / 🌕 Чертёж ярче | Чтобы цвет точек был заметнее / Вернуть обычную яркость |
| 🗂 Слои чертежа | Скрыть лишнее: мебель, размеры, другие системы |
| 🔗 Связать точки | Найти на чертеже места точек, которых на нём ещё нет |
| ✏️ Редактировать | Исправить точки, найденные на этом чертеже |
| 🔄 Новая версия чертежа | Прислали обновлённый чертёж — точки переедут на него |
| 🔎 Значки без номеров | Найти значки без подписи и сделать из них точки |
| 🗑 Убрать чертёж | Точки и файл на Диске останутся |

The last line stands apart, in the colour of danger; its question stays.

**«☁️ PDF и Диск»**

| Line | Explanation |
|---|---|
| 📄 Скачать PDF с номерами | Чертёж с цветными точками — в телефон |
| ☁️ PDF с номерами на Диск, or ☁️ Обновить на Диске сейчас when it is there | Положить чертёж с цветными точками на Google Диск / «На Диске с <дата, время>» |
| ⬆ На Диск (only while the drawing has no `fileId`) | Чертёж есть только на этом устройстве |

### 2.3 Tools: message and switching off

| Tool | What is on the screen | Off |
|---|---|---|
| ➕ Точка на плане | the button is filled and says «✔ Нажмите место»; the strip holds today's hint | the same button |
| 📍 a place for a point (`placeFor`) | the strip: «📍 Где точка «…»?…», as today | «Отмена» |
| 📌 Значки типов | the strip: today's panel with the type and the saved icons | «Выключить» in the strip |
| 🚪 Двери | the strip: «🚪 Двери: панель под чертежом»; the panel under the drawing, as today | «Выключить» in the strip, «Готово» in the panel |

One tool at a time; switching one on ends the choice of points, and starting the choice ends the tool, as today. After a tool is chosen in «⚙️» the window scrolls so that row 3 is at its top.

### 2.4 Choosing points

«☑ Выбрать на плане» becomes «✔ Выбор». The panel: the first line «Выбрано: N», «▭ Рамкой», «Снять»; then the buttons of today in the same order: «➕ Работа на выбранные (N)», «✔ Работы: сделано / не сделано (N)», «✏️ Изменить», «🏷 Переименовать», «⚠ Проблема», «✔ Решено». Their behaviour does not change.

### 2.5 The legend

The heading «Цвет — протяжка и работы после неё:» on its own line, then the seven items of `PLAN_LEGEND` in a grid of two equal columns, the swatch and the text of a cell on one line. From 700 px of width — as many columns of 220 px as fit.

### 2.6 The height of the drawing

`visible height of the window's scrolling part − row 3 − the strip − the panel of the choice − 24 px`, at least 260 px. Computed when the drawing opens, when the strip or the panel appears, changes or goes, and when the window changes its size.

- While the on-screen keyboard is open (`:root.kb`) the height does not change; it is computed again when the keyboard closes.
- `createViewer` gets `setHeight(px)`: the middle of the view and the zoom stay (`centreOf`, `cornerOf`).
- The other screens keep their heights.

## 3. The search rule — `src/domain/pointsearch.js` (new, pure)

`buildPointIndex(points, { fieldsOf, namesOf })` once per context; `searchPoints(index, text)` → `{ points, similar, missed, empty }`. `similar` — only similar names were found; `missed` — the pieces that found nothing, in the order typed; `empty` — there was nothing to look for.

### 3.1 Names

A name is cut into numbers and runs of letters: `FC/B05-06` → `fc, b, 5, 6`. Case, look-alike Russian letters (`latinKey`), separators and leading zeros do not matter. A point answers to:

- its whole label, and its label without the rack;
- the name on the plan (`planName`);
- for a label that ends in a range of 2 to 8 numbers — each single number of it (`FC/B05`, `FC/B06`). The same reading as `RANGE` of the point merge.

**The rack in the label** is the beginning of the label equal to the point's rack, or what stands before «/».

### 3.2 From text to points

The text is split into parts by commas, semicolons and new lines; the results of the parts add up. « - » between a number and a number or a short prefix with a number becomes «-» («C20 - C25»). A paste with several lines is put into the field with «, » in place of the line breaks: a one-line field would glue the names together.

A part is tried in this order, and the first that finds something ends it:

1. The part is a rack of the project («FB», «1A») → the points of the rack.
2. The part is a port, «U38-05» → `matchesPanelQuery`. A whole panel, «U38», finds the points with a port in it, after the names (review 11, F1).
3. The part as a whole is a name (levels 1 and 2 of § 3.3), also with spaces inside: «C 12», «INT DOOR».
4. The part has a space and a digit and stands as it is in some field («этаж 2») → a phrase.
5. Piece by piece, by spaces. Signs around a piece are cut off. A piece is a rack; or, with a digit, a name (§ 3.3), then a port without «U» («38-05»), then a word, then a similar name; or, without a digit, a word.

**Several pieces of one part:** names add up, words narrow. «камера FA просверлен» — all three must fit; «C12 C15» — both are found.

**Noise.** In a part with a name, a word that no point of the project has does not narrow: it goes to `missed`. In a part of words only, such a word means that nothing was found. A single letter that is not a name is skipped. So «Привет, проверь C12 и C15 завтра» finds two points and reports «Привет, проверь, завтра».

### 3.3 Levels of a name

The first level with a result is taken:

1. The text is exactly a label that has its rack in it → only this point (`1A/01-02` and `1A-1.2` have the same numbers).
2. The whole name, with or without the rack. In a rack where no point has the name itself, a double that holds it (D4).
3. A range, «C20-25», «C20–C25»: every number by level 2. At most 200 numbers.
4. The end of a name: «19.1» finds `FC/D-19.1`, «12» — every point that ends in 12.
5. The numbers of a range by level 4.

When no piece of the whole text has a result by levels 1–5, or as a word, the **similar** names are shown: those that contain the text without separators («C1» → C-10 … C-19). When something was found, a piece with similar names only goes to `missed`.

A range is missed only when none of its numbers is found.

### 3.4 Words

A word looks for itself inside: the type and its name in the interface language, the floor («этаж 1»), the door configuration, the cables, the name on the plan, the note, the open problems — name, description and own text, in Russian and Hebrew. Compared without case, «ё» = «е». **Letters are not folded to Latin here:** with folding «AP» finds every «Бакар» (§ 9). In labels, racks and names on the plan they are folded. A word equal to a rack means only the rack.

### 3.5 Where it works

| Place | Behaviour |
|---|---|
| «План» | § 4 |
| «Точки», «Что осталось», `pointsPicker`, `choosePoint` | the list keeps the found points, at every keystroke; the line of § 4.4. `choosePoint` («Какая это точка?») keeps «Только точки без места на чертеже» as a filter |
| «Протяжки», the list | the pulls that hold a found point; the found points are named under the pull, as today |
| «Протяжки», «Найти точку и добавить» | on Enter: one found point is added and shown, as today. Several: a question «Добавить точек: 8?» with their names; «Добавить» adds all. None on this drawing: «Такой точки на этом чертеже нет». Similar names are never added without the question |

The field: `type="search"`, `enterkeyhint="search"`, placeholder «Точки, слова или порт U38-05», its own «✖» when there is a text. The texts are not remembered beyond what is kept today («Точки» — while the app is open).

`src/app/views/searchfield.js` (new) holds the field, the paste rule, the pause and the line of § 4.4; no screen compares names by itself any more.

## 4. The search on the plan

### 4.1 While typing

The search runs 300 ms after the last letter; Enter runs it at once and closes the keyboard. The text stays when another drawing is opened and goes when the plan closes.

- **One found point, and it is on this drawing:** the drawing goes to it as today (zoom 2.5, the frame), without a tap.
- **Several here:** they are bright, all others pale; the drawing does not move (D5).
- Found points are drawn and can be tapped also when a filter hides or pales them (D3). While the search has found points here, brightness follows the search and not the stage and problem filters.
- An empty field, or nothing found: the picture as without a search.
- «❔ Не размеченные» and «🙈 Скрытые» show captions, not points: a search with found points switches this mode off.

### 4.2 The answer under the field

| Situation | Text |
|---|---|
| found here | «Найдено: **8**», «‹», «›», «☑ Выбрать» |
| after a step | «Найдено: **8** · 3 из 8» |
| one | «Найдено: **1** · FC/C-12», «☑ Выбрать» |
| only similar | «Точного названия нет. Похожие: **8**», the same buttons |
| on one other drawing, one point | «FC/D-04 — на чертеже «Этаж 2»», «Открыть» |
| on other drawings, several | a line per drawing in the order of the list: «На чертеже «Этаж 2»: 3», «Открыть» |
| without a place (D6) | up to three names: «Нет на чертежах: FC/C-31, FC/C-32»; more: «Нет на чертежах: 7» |
| a filter hides some of the found | «Скрыты фильтрами, но показаны: 2» |
| missed | «Не нашлись: C99, C100»; after ten: «и ещё 5» |
| nothing at all | «Ничего не нашлось» |

«‹» and «›» go round in the order of `comparePoints`, move the drawing to the point with the zoom kept but at least 1.2, and frame it. «☑ Выбрать» starts the choice, adds the found points of this drawing to what is chosen, and leaves the search as it is. «Открыть» opens the drawing; with one found point there the drawing goes to it.

A name taken from the project is a text element of its own with `data-notr` (KI-34), and the parts of a sentence are translated one by one (KI-7).

### 4.3 Data that changes

The search runs again when the context changes; the number of the step is kept by the point, not by its place in the list. A found point that was deleted leaves the list.

### 4.4 The line on lists

«Найдено: N» (the ones shown); «Ещё N скрыто фильтрами» with a button «Сбросить фильтры»; «Точного названия нет. Похожие: N»; «Не нашлись: …»; «Ничего не нашлось». All found points hidden: «Найдено: 3, все скрыты фильтрами» and the button. Without a text in the field there is no line.

## 5. The funnel and the filters

### 5.1 The button and the window

`src/app/views/funnel.js` (new): `funnel({ filters, reset })`. The button «▽», the number of switched-on filters in its corner, filled when the number is not zero; `aria-label` «Фильтры: 2».

The window «Фильтры»: the filters one under another, each with its caption and its `multiFilter` button over the whole width; «✖ Сбросить фильтры» while something is on; «Готово». A choice is applied when the window of that filter closes, as today; the screen behind changes at once. A new rule 13 text allows filters inside the funnel only through `multiFilter`; «План: …» stays a drop-down of two values.

| Filter | «План» | «Точки» | Shared |
|---|---|---|---|
| Шкафы, Типы, Конфигурации дверей | hide | hide | yes, as now |
| Этапы | the others go pale | hide | yes, new |
| Проблемы | the others go pale | hide | yes, new (D1) |
| «❔ Не размеченные», «🙈 Скрытые» | in «Типы», as now | — | no |
| Этаж | — | hide | no |
| План: все / нет на плане / на плане | — | hide | no |

A filter without options (no door configurations, no problems, no floors) is not shown, unless it is on. A switched-on filter counts as one, whatever the number of its values; the modes count with «Типы».

### 5.2 «Этапы» and «Проблемы»

- Options of «Этапы»: the sections «Осталось» and «Работа» of `stageOptions`; the section «Проблемы» goes out of it. On «Точки» the counts are of the whole project.
- «Проблемы»: the options of «Точки» today; `problemMatch` on both screens.
- `SHARED_KEYS` becomes `cab, type, cfg, stage, prob`. Kept in memory while the app is open, per project; not stored on the device.
- «⚠ Открытых проблем … — показать» on «Проект» (`showProblemPoints`) clears the other filters, as today; the plan opened next shows the same problems bright.
- Greyed values on the plan: «Осталось: хивут — нет на этом чертеже», as for racks.
- Marking the last work done makes a ticked work disappear from the project: «Точки» drops it at its next drawing; until then the plan shows «Под фильтры на этом чертеже точек нет».

### 5.3 «Этаж»

The values of `point.floor` in natural order, «Этаж 1», then «Без этажа», with counts; every value ticked means off. Kept while the app is open, for this project. `floorOptions`, `floorMatch` in `src/domain/filters.js`.

### 5.4 «✖ Сбросить фильтры»

Clears the filters of the window and the shared sets, and leaves the search text on both screens: the field has its own «✖». Today «Точки» clears the search too. On the plan the choice of points is cleared, as today.

### 5.5 «Точки» from top to bottom

The buttons of today; «Точек: N · с длиной: N» with «☑ Выбрать»; the field and the funnel; the line of § 4.4; the panel of the choice; the list. The filter row goes away.

## 6. Works from «Точки» and from the card

### 6.1 The panel of the choice on «Точки»

The first line: «Выбрано: N», «Все в списке», «Снять», «Готово». Then «➕ Работа на выбранные (N)» (`addWorksForPoints`), «✔ Работы: сделано / не сделано (N)» (`editForm` of `journal.js`), «✏️ Изменить», «🏷 Переименовать», «⚠ Проблема», «✔ Решено», «🗑 Удалить». After the first two the choice stays; after the others as today.

A chosen point hidden by a filter or a search stays chosen, as today.

### 6.2 The rows of the card

Every «осталось» row is a button with «осталось ›». A tap: `remainingPreset(new Set([t.key]), [p.id], ctx)`:

| `mode` | What opens |
|---|---|
| `one` | «Добавить работу» with this work; a pull — with this cable only |
| `none` (a legacy stage, no pull work in the catalog) | «Несколько работ» for the point |

The form opens over the card, and the card stays under it and shows the new row when the data comes (D16). Today is a day off → `todayBlocked`, no form.

### 6.3 KI-36

`pointCard` leaves the empty blocks out before `replaceChildren` (rule 9). The ticket looks through the other calls of `replaceChildren` with a block that may be `null`.

## 7. «Откат записей»

### 7.1 The screen

The field «Точка или слово из записи»; the switch «Изменения» / «Удалённое»; below it the view. The text stays when the view is switched.

### 7.2 «Изменения» without a search

As today: the member, the dates, the undo of one event, the undo of all changes of a member. More than 300 events: 300 rows and «Показать ещё 300» instead of the silent cut.

**What changed.** A row of an update says what: «Точка — FC/C-12 · длина: 38 → 41», «Точка — FC/C-12 · название: FC/C-112 → FC/C-12», «Проблема на точке — … · решена». `changedFields(coll, before, after)` in `src/domain/historysearch.js` (new, pure) gives up to three fields and «и ещё N»; long texts (a note) only by the name of the field. A place on the drawing is «место на чертеже». Fields without a name in the table of the module are not shown; when only such changed, the row is as today.

### 7.3 «Изменения» with a search

The period and the member are hidden: «С поиском показано всё время, а не выбранный период». The undo of all changes of a member is hidden too.

1. **Names.** The rule of § 3 on names only (D8): levels 1–5 over the living points, the deleted ones and the old names. An old name comes from the events that changed a label.
2. **Points found:** their events. An event belongs to a point when it is the point's own, or an entry whose `pointIds` has it before or after, or its problem mark, cable fault, or edit row in the journal; a pull by D10. A journal row made by an entry is left out: the entry stands for it, and undoing the row alone would part the two.
3. **Words** in the same part narrow the events by their text, as the row shows it, and by the member's name.
4. **No name in the text:** events whose text has every word, among everything except points, journal rows and pulls. The text is made on the phone (`describe`), so names of works and problems are found though the event holds only their ids.
5. Several parts add up. Newest first, 300 and «Показать ещё 300».

More than 40 points found (D9): «Найдено точек: 120. Уточните поиск — история показывается, когда точек не больше 40».

**The source is named when it is not the whole history:**

| Situation | Text |
|---|---|
| no network, or no answer | «Нет связи с сервером: показано то, что есть на телефоне, — последние 60 дней» |
| cut at 2,000 | «Показаны последние 2000 событий» |
| Firebase, on-device mode | the search looks at the last 2,000 events of the project; when there are more: «Поиск — среди последних 2000 событий» |

### 7.4 Reading from the server — `findHistory(pid, query)`

`repo.findHistory` → `backend.findHistory?.()`; a backend without it filters `loadHistory(pid, 0, HIST_MAX)` on the phone. Returns `{ rows, from: 'server' | 'phone' | 'recent', cut }`. On PocketBase (`reader.js`), by GET on `history`, the project always in the filter:

| Query | Filter |
|---|---|
| old names, once per opening of the screen | `data.coll = "points" && data.action = "update" && data.before.label != data.after.label`, only the fields `at`, `docId`, both labels |
| points, ten ids at a time, one request after another | `data.coll != "pulls" && data.coll != "journal" && (data ~ "<id>" \|\| …)`; edit rows of the journal: `data.coll = "journal" && data.after.entryId = null && (…)` |
| pulls of the same ids | `data.coll = "pulls" && (data ~ …) && (data.action != "update" \|\| data.before.finished != data.after.finished \|\| data.before.pointIds != data.after.pointIds)` |
| words | `data.coll != "points" && data.coll != "journal" && data.coll != "pulls"`, once per opening of the screen |

- `~` looks for the text anywhere in the record, so the phone checks every row again by rule 2 of § 7.3.
- Each request waits at most 6 s, as today. A failed one: the whole answer comes from the phone, and the text of § 7.3 says so. An answer of an older search is dropped.
- Values go through `pb.filter`; nothing typed by the owner is put into a filter as text.
- No migration, no change of the hooks, no new schema version.
- On Firestore the search costs up to 2,000 reads (rule 6): it runs on Enter there, and the loaded events are kept until the screen closes.

### 7.5 «Удалённое»

Built from `state.data`, without the history: works offline. `deletedList(data, now)` in `src/domain/deletedlist.js` (new, pure).

**Listed:** points, days, entries, to-dos, notes, pulls, problem marks, cable faults, and the reference lists of the project (works, types, devices, cables, door configurations, units, rack settings). **Not listed:** journal rows (they follow their entry or are put back by «✔ Работы»), the old project lists of delay reasons and culprits (ADR 0016), records without `deletedAt`, and records past the year (`isExpiredDeleted`).

The row: «Точка — FC/C-13», under it «удалено 03.12.2026 10:10 · <кто>»; the last 30 days: «· сотрётся 05.01.2027». A day: «День — 12.11.2026 · записей: 5». An entry: its line and its day. Newest first; filters «Что» and «Кто удалил»; 300 and «Показать ещё 300». On top: «Удалённое хранится год, потом стирается совсем». Empty: «Удалённого нет».

The search: names find points as in § 7.3, and the list keeps the records of these points; words look at the text of the row.

### 7.6 «↩ Вернуть» — `returnPlan(record, data, ctx)` in `deletedlist.js`

The record is written whole without its deletion marks, action `restore`, so that it is complete even when the server erased it meanwhile. The stored line of an entry (`snap`) stays as it was: `repo.save` leaves it alone for `restore` with a whole record, as it does for `rollback`. No question when nothing is in the way; then «Возвращено: FC/C-13».

| Record | Situation | What happens |
|---|---|---|
| point | its name is taken in its rack | «В шкафу FC уже есть точка FC/C-13. Вернуть эту с названием «FC/C-13 (2)»?» — the first free number |
| point | merged into another | «FC/B05 объединена с FC/B05-06, её работы теперь у FC/B05-06. Вернётся только сама точка, без работ». `mergedInto` → `null` |
| point | its panel ports belong to another point now | added to the question: «Её порты в панели заняты — точка вернётся без портов» |
| point | otherwise | it returns with its works: journal rows and entries were not touched by the deletion |
| entry | its day is there | the entry, its journal rows (`syncJournal`), the stuck ports (D15) |
| entry | its day is deleted, the date is free | «День 19.12.2026 тоже удалён. Вернуть его вместе с записью?»; when the day holds others: «Вместе с ним вернутся и другие записи этого дня: 4» |
| entry | its day is deleted, the date has another day | the entry goes into that day: «Запись вернётся в день 19.12.2026, который есть сейчас» |
| day | the date is free | the day with its entries; the stuck ports of its label entries. A day off of another project on this date → the message of the day form, nothing is written |
| day | the date has a day | «На 12.12.2026 уже есть день. Вернуть записи удалённого дня (5) в него?»; the deleted day stays deleted and leaves the list. Without entries: «На эту дату уже есть день» |
| day or entry | the day that is there is a day off | «12.12.2026 — выходной. Сначала снимите «🌴 Выходной»», nothing is written |
| problem mark, cable fault | its point is deleted | «Сначала верните точку FC/C-13» |
| cable fault | the cable has an open fault now | «У кабеля B19 уже есть открытая ошибка», nothing is written: one open fault on a cable (review 11, F2) |
| cable fault | otherwise | only the fault; the check deleted with it is a record of its own in the list |
| others | — | the record |

**A fault an entry had closed** stays open: the deletion opened it and nothing remembers the link. When such a cable has an open fault, the message after the return says «У кабеля B19 есть открытая ошибка».

**A merged point** is one with `mergedInto` (D14). For older merges all of these: a living point of the same rack covers its name or is covered by it (§ 3.1), the point has no living journal row, and it has a journal row deleted at the same millisecond.

Several questions about one record are one window. The writes of one return go in one `repo.save`, except the journal rows of `syncJournal`.

### 7.7 The undo of one event

The question gets a second sentence when the record was changed after this event (`updatedAt` of the record is later than the event by more than a second): «Позже эту запись меняли ещё — эти изменения тоже пропадут». The undo of a deletion goes through `returnPlan`, with the same questions. All other undos work as today.

## 8. Edge cases

| Case | Behaviour |
|---|---|
| A name that is also a word («TV») | A rack first, then a name, then a word; «TV» finds the points with TV in the label or the type |
| «12» in a project that has a point named `11-12` | Level 2 finds it and the search stops there: C-12 is found by «C12» |
| A search that finds hundreds on the plan | Bright and pale only; no jump |
| The drawing cannot be opened | The rows 1 and 2 work; the search offers other drawings; row 3 and what is under it are not shown |
| The plan opened with «📍 На чертеже» | The point is framed as today; the search is empty |
| A search text and «📍 Отметить на плане» | The place mode ignores the search for taps |
| The phone is turned while points are chosen | The height is computed again, the choice stays |
| Two fingers when the page has nothing to scroll | Nothing moves; it does not turn into zooming |
| A finger of the other hand resting on the screen edge outside the drawing | Not counted: only fingers that came down on the drawing |
| A paste of several hundred lines | The first 200 parts are looked for; «Не нашлись» is cut after ten |
| A point renamed twice | Found by each of its names |
| A record deleted, returned and deleted again | Listed once, with the last deletion |
| Returning offline | Written on the phone and sent later, as any change |
| Two phones return the same record | The second write is the same record; nothing doubles |
| Hebrew interface | Rows mirror; «‹» «›» swap sides and keep their meaning; names of points keep their direction (`dir="ltr"`) |

## 9. Checked for this spec (2026-12-24)

On a copy of the owner's backup of 2026-12-24, both projects, with a draft of the rule and a separate local PocketBase 0.42.3 on the PC, signed in as a member:

| What | Result |
|---|---|
| Shapes of names | 20 in project 1, 11 in project 2, among them `9A-99.9`, `9A/99-99`, `AA/99.Aa-99`, `99-99`, letters only; a third of project 1 has no rack in the label |
| Every living point found by its own name | project 2: 360 of 360 tried, each alone; project 1: 149 of 149, 140 alone. The other nine share a name with a point of another rack («05-06») |
| The second number of a double | 174 of 174 |
| `1A/01-02` and `1A-1.2` | the same numbers, different points → level 1 of § 3.3 |
| «AP» with letters folded to Latin | finds every «Бакар» → § 3.4; without folding only the AP points |
| A message with other words around two names | the two points, the rest in «Не нашлись» |
| Time of a search | below 1 ms on 719 points |
| History | 6,098 and 7,407 events since October |
| One point by `data ~ id` | 35–66 ms; the number of rows equals the count in the backup (22 = 22, 5 = 5) |
| 10 points without pulls and journal | 230 and 360 ms, about 100 KB |
| 30 points in one request with everything | 0.8 and 1.4 s, 4.6 MB in project 2 because of pulls → D9, D10 |
| Pulls of the worst point | 416 events, 3.4 MB; by the filter of § 7.4 55 events, 317 KB; 6 of them concern the point |
| Edit rows of the journal by `data.after.entryId = null` | 16 = 16 and 8 = 8, whether the field is `null` or absent; 36–46 ms. Their keys do not always begin with `edit_`, so the key is not used |
| Events that changed a label | 248 and 47; 30 and 7 KB; 61–79 ms |
| Everything except points, journal, pulls | 460 and 606 events, about 0.5 MB, 53–111 ms |
| `~` and Russian letters | sees the difference between «Протяжка» and «протяжка» → words are compared on the phone |
| Deleted records | 96 and 684 points; 544 names of deleted points are taken now; 22 living entries belong to deleted days → D12; two deleted days have another day on their date → D13 |

**Not checked:** the gesture on a real iPhone (ticket 01 begins with it); the speed of the NAS itself — if ten points take longer than 3 s there, ticket 06 lowers the number of ids in a request; the Firestore side, by reading the code only.

## 10. Tests

**Automated:**

- `tests/gesture.test.js`: each line of § 1.1, both sides of every threshold, the mode kept with one finger left, the glide and its stop.
- `tests/pointsearch.test.js`: every level; separators, layout, zeros, dots; doubles, triples, a range of nine that is not one; ranges with a letter on both sides; lists by commas, lines, spaces; noise; words in every field, Hebrew; racks that look like names («1A»); ports; the same name in two racks; an own name against a double in the same and in another rack; similar names; made-up points of all shapes of § 9.
- `tests/filters.test.js`, `planfilters.test.js`, `sharedfilters.test.js`: floors; stages without problems; five shared sets; greyed values. The stage and floor filters give the same points on «Точки» and on the plan.
- `tests/remaining-record.test.js`: a work, a pull of one cable, a legacy stage.
- `tests/historysearch.test.js`: the events of a point in every collection, a pull that did and did not change for it, an old name, words, the changed fields.
- `tests/deletedlist.test.js`: kinds, order, the last 30 days, a record past the year; every row of § 7.6; a merged point by the mark and by the older rule, and an import that deleted everything at once, which is not a merge.
- `tests/merge.test.js`: `mergedInto`. `tests/pb-read.test.js` and `pb-server.test.js`: `findHistory` against a fake and a real PocketBase, a member of another project gets nothing, the fallback to the phone.
- `filter-control`, `i18n-coverage`, `code-docs` as always.

**In the browser**, `?mem=1&memPlan=1`, at 375 and 420 px and on a wide window, Russian and Hebrew, dark and light: every line of § 2.1 and § 2.2; the drawing starts above the middle of a 420 × 880 screen; the search with one, several, other drawings, no place; the funnel; works from the card. The second drawing and the points without a place that this needs are added to the test drawing in ticket 03.

**The owner**, on the NAS copy: the check of each ticket; the gesture on the iPhone.

## 11. Documents

- `CONTEXT.md`: «Point search», «Deleted list» lose «planned» in their tickets; the two entries «Funnel» become one; «Shared filters» gets stages and problems.
- `docs/coding-standards.md`: rule 13 names the funnel; a new rule 17 «Points are found by `pointsearch.js`»: no `latinKey(…).includes` over point labels in `src/app/views/`, checked by a test (ticket 04, when the last screen has moved).
- `KNOWN_ISSUES.md`: KI-36 → fixed (ticket 05).
- The guide and the tour with each ticket (rule 8); English and Hebrew of new texts (rule 12). The guide line about «⤢ Весь лист» goes in ticket 01.
- No ADR: no decision here is hard to reverse, and no data changes but one mark.

## 12. Proposed tickets

| # | Ticket | Complexity | Blocked by |
|---|---|---|---|
| 01 | The drawing: two fingers, no zoom buttons on the plan and in «Протяжки» (§ 1) | complex | — |
| 02 | The order of the plan screen: rows, three windows, tools, legend, height (§ 2). The filters stand in row 2 as they are until ticket 04 | medium | 01 |
| 03 | The search rule and the search on the plan (§ 3, § 4.1–4.3) | complex | 02 |
| 04 | The funnel, «Этапы», «Проблемы», «Этаж»; the search on «Точки», «Что осталось», in the pickers and «Протяжки» (§ 3.5, § 4.4, § 5) | complex | 03 |
| 05 | Works from «Точки» and the card, KI-36 (§ 6) | medium | 04 |
| 06 | «Изменения» with the search, what changed, «Показать ещё» (§ 7.1–7.4, § 7.7 without the return of a deletion) | complex | 03 |
| 07 | «Удалённое» and «Вернуть», `mergedInto` (§ 7.5, § 7.6, the return of a deletion in § 7.7) | complex | 06 |

Seven instead of the six of the description: «Удалённое» with its eleven ways back is a ticket of its own. With the review that is nine sessions after this one.
