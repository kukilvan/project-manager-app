# Idea 011: Several works at once from the plan, grouped by work type

Status: done — quick fix «Правка: несколько работ с плана» (commit `9dcfae6`), checked by the owner 2026-12-12; this file was its spec
Added: 2026-12-12

## Why

On the plan the owner selects points and presses «➕ Работа на выбранные». The form that opens («Добавить работу») takes one work type and one work. When cameras, Wi-Fi and detectors were installed on the selected points, the owner has to go through the same form three times, and again for each termination (хивут). The form «Несколько работ» already records several works in one save, but it opens only from a day of «Отчёты» and from «Что осталось», and its works are one flat list: «all installs» cannot be ticked at once.

The owner's words (voice note of 2026-12-11, transcribed): when points are chosen on the plan and «Работа на выбранные» is pressed, it should be possible to choose all the installs at once, several different terminations at once, and so on, by type.

## Scenario

1. The owner opens «🗺 План», presses «☑ Выбрать на плане» and selects 12 points (taps or the frame).
2. They press «➕ Работа на выбранные (12)». The window «Несколько работ» opens: «Выбрано точек: 12 — изменить», and under it the works these points wait for, grouped by work type. Nothing is ticked.
3. They tick the heading «Установка». All installs under it are ticked: «Установка камеры», «Установка вайфая», «Установка галая». The heading reads «3 из 3».
4. Under «Хивут» they tick only «Хивут кистона на шетахе». The heading reads «1 из 2» and its box is half-ticked.
5. They press «Сохранить всё». The toast says «Записей добавлено: 4»; today's report has four entries, each only on the points that waited for that work. The points stay selected on the plan.
6. Another time one work needs a delay or a note: in the same window they press «Одна работа с подробностями». The old form «Добавить работу» opens with the same points.

## Behaviour

**The window «Несколько работ»** (`batchForm` in `src/app/views/doh.js`):

```text
Несколько работ
Точки:  Выбрано точек: 12 — изменить

[x] Установка            3 из 3
    [x] Установка камеры          точек: 5
    [x] Установка вайфая          точек: 4
    [x] Установка галая           точек: 3
[-] Хивут                1 из 2
    [x] Хивут кистона на шетахе   точек: 9
    [ ] Хивут в шкафа бакары      точек: 3
[ ] Проверка             0 из 1
    [ ] Проверка кабеля Fluke     точек: 9
Перенос
    [ ] Перенос точки             точек: 12

[Сохранить всё]   [Одна работа с подробностями]
```

- Groups in the order of `WORK_TYPES`: Протяжка, Хивут, Установка, Проверка, Шилют, Перетяжка, Перенос, Доп. работа. A group without works is not shown. «Время» and «Своя строка (текст)» are not here, as today.
- The heading of a group has a box: a tap ticks every work of the group; when all are ticked, a tap unticks them; with some ticked it is half-ticked (`indeterminate`) and a tap ticks the rest. Next to it «N из M».
- «Перетяжка», «Перенос» and «Доп. работа» have a heading without a box: these works are always available, never «done», so «all» would record works nobody did. Their works are ticked one by one.
- A work's line shows how many chosen points wait for it («точек: 5»). With one chosen point the count is not shown.
- The lists of works and the rules of saving stay as they are: only works at least one chosen point waits for (`workApplicable`); on saving each work gets its own entry, only on the points that wait for it; a pull gets one entry per cable kind, only what is not pulled; a check is recorded as «Работает».
- When the points are changed in the window, the ticks of works still in the list stay, the counts and headings are counted again.
- Nothing is ticked when the window opens, except the works «Что осталось» passes.

**Where it opens from:**

| Place | Today | After |
|---|---|---|
| plan, «➕ Работа на выбранные (N)» (`planmodal.js`) | «Добавить работу» | «Несколько работ» |
| rack, «➕ Работа (N)» (`racks.js`) | «Добавить работу» | «Несколько работ» |
| point card, «➕ Добавить работу на эту точку» (`points.js`) | «Добавить работу» | «Несколько работ» with this point |
| day of «Отчёты», «Несколько работ» | flat list | groups |
| «Что осталось», two or more ticked works | flat list, works ticked | groups, works ticked |
| «Что осталось», one ticked work | «Добавить работу» | the same |
| day of «Отчёты», «➕ Добавить работу» | «Добавить работу» | the same |
| «Протяжки», finishing a pull | «Добавить работу», pull only | the same |

**«Одна работа с подробностями»** — a secondary button of the window. It closes the window and opens «Добавить работу» of the same day with the points chosen at that moment; the ticked works are not carried over. The old form has what several works do not: delay, note, devices, quantity, «Не работает», «Время», own text. The button is not shown when the window came from «Что осталось»: there one ticked work already opens that form, and a pull limited to some cables would lose its limit.

After «Сохранить всё» the points stay selected on the plan and in the rack, as today.

## What changes in existing behaviour

- The three buttons on the plan, in the rack and in the point card open another window; the old one is one tap further.
- The order of works in «Несколько работ»: by work type, inside a type in the catalog's order as today.
- The small work-type label on each line goes: the heading says it.

## Data and external services

None. Entries, journal rows and a day created by the form have the same shape as today. No migration, no Google requests, nothing new for PocketBase.

## Edge cases

- No chosen point waits for any work: «Для этих точек нет доступных работ», as today; «Одна работа с подробностями» still works.
- «Сохранить всё» with nothing ticked: the form's usual message about a required field; nothing is written.
- The points of one type wait for a work another phone has just recorded: that point is skipped on saving; nothing left to write — «Записей добавлено: 0», no day is created.
- Today is a day off: the same message as today (`todayBlocked`), the window does not open.
- Today has no day yet: it is created in the same save as the entries; closing the window creates nothing. This also holds when «Одна работа с подробностями» takes over.
- A door with several accessories: «Установка — все» ticks every accessory, each is its own entry; a work on only some devices of a point goes through «Одна работа с подробностями».
- A point whose check failed («Не работает») waits for the check again; ticking «Проверка» records «Работает».
- The same works pressed twice: after the first save they are done and leave the list.
- No network: as every entry, saved on the phone and sent later.
- Many works (20 and more): the list scrolls inside the window at phone width.

## Out of scope

- Delay, note, devices and «Не работает» for several works at once.
- Carrying the ticked works into «Одна работа с подробностями».
- «✔ Работы: сделано / не сделано» on the plan (editing the history): stays as it is.
- Remembering the last ticked works; favourite work sets (owner's «never», `docs/project-spec.md`).

## Decisions

- All types in one list, a box on each type — owner (against «choose the type first, then tick»).
- The same window from the plan, the rack, the point card, «Отчёты» and «Что осталось» — owner.
- The old form stays behind the button «Одна работа с подробностями» — owner.
- The selection on the plan stays after saving — owner.
- One quick fix instead of a stage — owner, on the agent's advice: one window and the buttons that open it, no data change, and every choice is made here.
- `batchForm` is extended, no new form — agent: it already writes several works in one save with the right rules.
- No «all» box for «Перетяжка», «Перенос», «Доп. работа» — agent: always available, so «all» would be wrong almost every time.
- The count of waiting points on each line — agent: the owner sees that «all installs» does not put a camera install on a Wi-Fi point.

## Owner check

On the NAS copy («Проекты дом»), after the build check:
1. «🗺 План» → «☑ Выбрать на плане», select several points of different types that are not installed yet → «➕ Работа на выбранные». «Несколько работ» opens with these points and works grouped by type, nothing ticked.
2. Tick «Установка»: all installs are ticked. Untick one: the heading shows one less and a half-ticked box.
3. Tick one хивут too, «Сохранить всё». «Отчёты» → today: an entry per work, each with the right points only. The points on the plan are still selected and have changed colour.
4. Again «➕ Работа на выбранные» → «Одна работа с подробностями»: the old form with the same points, with delay and note.
5. The same window opens from a rack («➕ Работа») and from a point card («➕ Добавить работу на эту точку»).
6. «Что осталось» with two ticked works: the window opens with both ticked.
7. Delete the test entries in «Отчёты».

## Tests

- Grouping (a pure function in `src/domain/`): the order of types, empty groups left out, the count of waiting points per work, groups without an «all» box, works of points of mixed types.
- The state of a heading: none, some, all ticked; a tap on each state; after the points change, ticks of works that left the list are dropped.
- What is written for «all installs» on points of mixed types: one entry per work, only the waiting points, done ones left out.
- The existing tests of «Несколько работ» and «Что осталось» (`tests/remaining-record.test.js`) pass unchanged.
- Translation coverage: the new strings in English and Hebrew.

## Open questions for the stage

None for the owner. For the fix session: the in-app guide (`src/app/views/guide.js`) says «Несколько работ» opens from a day — add the plan, the rack and the card, and the group box; the list is redrawn today only when the set of works changes (`lastKey` in `batchForm`), while the counts change with every change of points.
