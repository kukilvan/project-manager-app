# Idea 014: «Проверки/Шилют» — checking cables and labels point by point on the plan, with an RJ45 fault window

Status: taken in — `.scratch/10-checks-and-labels/description.md`, which changes it in places
Added: 2026-12-22

## Why

The owner checks cat7 cables with a tester and sticks the port labels (шилют) point after point, walking with the drawing. Today each check is a report entry: open a form, choose the work, choose the points. What is wrong with a failed cable (which wire, which end) has nowhere to go: the app keeps only «Не работает». The owner wants to stand on the plan, tap a point, press one button, be taken to the next point, and mark a fault on a picture of the connector so that they know later where to go and what to fix.

## Scenario

1. «Точки» → «Проверки/Шилют» (right of «🧾 Что осталось»). A window opens: the type filter on top, the drawing under it.
2. The owner ticks «Камера». The drawing shows only cameras that are ready for checking, in the colours of the check.
3. They tap C51. Under the plan: the point's name and «ОК», «Ошибка», «Шилют», «Дальше»; under them the order: «По названиям одного типа» or «По ближайшим».
4. The tester is green: «ОК». The label is stuck: «Шилют». Both are done, so the app goes to C52 by itself.
5. B19-20 has two cables: the buttons «B19» and «B20» appear, B19 chosen. «ОК» — B19 is done and B20 is chosen. B20 fails: «Ошибка».
6. The fault window opens on B20. The owner presses «В шкафу», the project's wiring standard B is already on. «Порезан» → taps wire 3, it is drawn cut. «Кецер» → taps 1, then 6: a red line with dots on 1 and 6. «Далее».
7. «Шилют» of this point is already done and the other cable is checked, so the app goes to the next point. Otherwise it returns to the checks window on the same point.
8. The last camera of rack FA is done: «Камеры шкафа FA проверены. Осталось в FC: 40», with «Перейти в FC» and «Выбрать точку на плане».
9. Another day: «Что осталось» → «Проверки с ошибками: 3». A row: B20 · rack FA · в шкафу · порезан, кецер. A tap opens the same connector with the marks. The owner fixes the cable and presses «Решено»: the fault is closed and the cable is checked as «Работает».

## Behaviour

### Checks window «Проверки/Шилют»

- Opened by a button on «Точки», right of «🧾 Что осталось» (which is now a full-width button: the two share the row).
- Type filter: the app's several-value filter button («Все типы», `multiFilter`). A point of another type is hidden, as on the plan.
- A point is shown when it has at least one cat7 cable (`isPortCable`), every cat7 of it is pulled, and every «Хивут» work that comes from its cat7 cable is done (in the owner's project: on the shetah and in the rack). Other cables of the point (6005 of an intercom or a door) do not matter. The rule reads the composition; it never names work ids.
- Colours, this window only: gray — nothing done; yellow — part done (one of check and labels, or one of two cables); green — every cable checked and working, labels stuck; red — an open cable fault or a failed check. A small legend. The ordinary plan keeps its colours. Finished points stay visible and can be tapped.
- Points that are ready but have no place on any drawing: a line «Нет на чертеже: N» that opens a list; a tap on a point there opens the same buttons.
- Buttons for the chosen point:
  - «ОК» — the chosen cable is checked with the result «Работает», in today's day.
  - «Ошибка» — the fault window for the chosen cable.
  - «Шилют» — the work «Шилют» for the whole point, all its cat7 ports at once, as «Поклеил» on the rack panel does.
  - «Дальше» — the next point, nothing is recorded.
  - A done «ОК» or «Шилют» is shown pressed; a second press takes the record back. Automatic moving makes a wrong tap likely, so taking back must also be easy just after the move (for example a toast with «Отменить»).
- A point with several cat7 cables: a button per cable with its port label («B19», «B20») and its state. After «ОК» or a fault on one, the next unchecked cable is chosen.
- Automatic move: when every cable of the point is checked and working and the labels are stuck. After the fault window: when every other cable is checked and the labels are stuck.
- Order, a drop-down under the buttons, remembered on the device:
  - «По названиям одного типа» — the same type and rack, by label in natural order (C51 → C52 → C53), then the ones left earlier in that rack. When the rack's points of the type are finished: a message naming what is done and how many are left in other racks, with a button to go there and one to choose a point on the plan. When the whole type is done: «Камеры проверены» and back to the general view.
  - «По ближайшим» — the nearest shown point on the drawing.
- «Next» skips green points and points with a fault whose labels are stuck (they are dealt with on this round). A point skipped with «Дальше» is not offered again while others are left, so that two neighbours do not alternate.
- The drawing is never changed by the app: «next» looks only at the open drawing. When nothing is left on it, the message says on which other drawings points are left.
- Tapping the point's name opens its card.

### Fault window «Ошибка»

- From the top: the cable drop-down (only for a point with several cat7 cables); «В шкафу» | «На шетахе» (one of two, nothing chosen at first); «A» | «B» (one of two, from the project setting); the connector; «Порезан» | «Перепутан» | «Кецер» (icon and caption, one of three); the field «Примечание»; «Далее».
- The connector is the RJ45 picture the owner sent: eight wires numbered 1–8 and a ninth, gray, marked «S» (the shield). Colours by standard: B — 1 white-orange, 2 orange, 3 white-green, 4 blue, 5 white-blue, 6 green, 7 white-brown, 8 brown; A — 1 white-green, 2 green, 3 white-orange, 6 orange, the rest the same.
- «Порезан»: a tap cuts a wire (a gap with torn ends), a second tap restores it. S can be cut.
- «Перепутан»: a tap selects the first wire (highlighted), a tap on the second swaps them, and they are drawn crossing. The same pair again swaps back. Any permutation can be made by several swaps. S cannot be swapped.
- «Кецер»: a tap selects the first wire, a tap on the second shorts them. A short is a red horizontal line over the wires with a dot on each shorted wire; wires it only passes have no dot. A wire shorted to several others makes one line with several dots; separate shorts are drawn at different heights. S can be shorted. The same pair again removes the second wire from the short.
- All three kinds can be on one cable together. A line of text under the connector says the same in words.
- Mockup approved by the owner on 2026-12-22: `.scratch/10-checks-and-labels/mockups/fault-window.html`.
- «Далее» saves: the cable's check is «Не работает», the fault with its side, standard, marks and note. Without a side: «Укажите, где ошибка: в шкафу или на шетахе». Without marks it can be saved; the list then shows the note, or «без подробностей». Closing the window with ✕ saves nothing.
- One fault per cable and one side per fault. Opening a cable that has a fault shows it for editing.

### List «Проверки с ошибками»

- A button «Проверки с ошибками: N» in «Что осталось», shown when N > 0.
- One row per faulty cable, grouped by rack like the window around it: the port label, the rack, the side, the kinds («порезан», «перепутан», «кецер», several with commas), the note.
- A tap opens the fault window with the marks, editable, with three more buttons: «Карточка точки», «Показать на плане» (the ordinary plan with the point in focus) and «Решено».
- «Решено» closes the fault and records today's check of that cable as «Работает». The closed fault stays in the history: who marked it, who solved it and when.
- Failed checks recorded elsewhere (a report entry «Не работает») are listed too, «без подробностей»; the window lets the owner add the details.
- The point card shows the open faults of the point and opens the same window.

### Project setting

- «Редактировать проект» → «Текен хивута»: a drop-down «A» / «B», «B» by default. A fault keeps the standard it was marked with; changing the setting does not repaint old faults.

## What changes in existing behaviour

- **Daily report (дох):** a check never shows its result, wherever it was recorded. «(не работает)», «(לא תקין)» and «(not working)» go away; working and failed checks of a day are one line with one count. The count is of all checked cables, failed ones too. A cable checked again on the same day after a fix counts once; on another day it counts again. The month report follows. In the app itself (day entry, card, plan) the result stays visible.
- **Management sheets:** a point with a cable fault stays red with the status «תקלה» and gets the details in Hebrew in the column «בעיה»: the cable, the side, the kinds with wire numbers. The owner's note is not sent to the sheet. A change of look or columns needs `STYLE_V` +1.
- **Plan, rack bars, «PDF с номерами»:** no new rule; a point with an open fault is «Неисправна» and so red.
- **Status of a point:** today the latest row of any «Проверка» work decides, so the camera aiming «Кивун камер» recorded after a failed cable check hides the failure (KI-30). An open cable fault must keep the point «Неисправна», and the checks window looks only at the checks that come from the cat7 cable.

## Data and external services

- New per-cable data of a point: the check result of each cat7 cable and the fault (side, standard, cut wires, pin order, groups of shorted wires, note, who and when marked and solved). Proposed: a project subcollection of its own with an id per point and cable, like `problemMarks` (ADR 0017). The spec decides the shape and writes the ADR.
- A new field on the project for the wiring standard; absent means B.
- Checks and labels go to today's day as ordinary entries with journal rows. The window adds to one entry per work and result of the day instead of making an entry per tap. A point checked in part counts the checked cables only, as «Шилют» by ports does (`portQty`).
- PocketBase stores any project subcollection in `records`, so no migration is expected; the spec confirms it. Places that list the subcollections: `src/app/repo.js`, `src/app/backup.js`, `src/app/views/import.js`, `src/app/views/history.js`, `scripts/server-tables-lib.mjs` (`NEED`), `src/domain/merge.js` (a merge of points carries the faults to the right cable).
- No new external service, no cost.

## Edge cases

- No network: everything works, as every other record.
- Today is a day off: nothing is recorded, the usual message (`todayBlocked`).
- No drawing in the project: the window offers the list of ready points instead of the plan.
- No point is ready: «Нет точек, готовых к проверке» and what a point needs to appear here.
- Two or three points on one mark: the tap asks which one, as on the plan.
- The point's composition has no check or no «Шилют» work (removed by own works): its button is off and it does not hold back the automatic move.
- «ОК» on a cable with an open fault: ask whether it is fixed; «yes» does the same as «Решено».
- The number of cables or the label changes after faults were marked: a fault never disappears silently.
- Two members check the same point offline: the later record wins for that cable, other cables are untouched.
- Deleting the day or the entry of a check: the cable is unchecked again, as «Шилют» releases its ports.

## Out of scope

- Reading results from the tester, photos.
- Checking 6005, optics and phone cables in this window.
- A different standard on each end of a cable as a separate fault kind (the owner swaps the wires on the connector).
- Faults on both ends of one cable at once (the owner's choice: one side).

## Decisions

With the owner, 2026-12-22:
- A short is one line per group of shorted wires with dots, as on the mockup; the kind buttons have an icon and a caption.
- Checking per cable; one side per cable.
- The window's own colours; finished points stay, green.
- By names: the whole rack first, then a message with a choice.
- The app never changes the drawing by itself.
- The daily report has the count of all checked cables and no results, wherever the check was recorded: the results are for the owner, to know where to fix.
- The management sheet shows the fault with details.
- A note field for what the connector cannot show.
- A new stage 10, all parts together.

By the agent:
- A fault is separate from a problem mark («Проблемы»): it belongs to a cable, has a structure and is the detail of a failed check, while problems come from a shared list. Both make the point red.
- «Шилют» for the whole point: the labels of a double point are stuck together, and the rack panel already marks single ports.
- A second press takes a record back; skipped points wait; a faulty point with labels counts as passed. Reason: the automatic move.
- The side has no default: a wrong side costs a walk to the other end.
- The note stays out of the management sheet: it is written in Russian for the owner.

## Owner check

On the NAS copy, on the phone, with the real project: open «Проверки/Шилют», choose cameras, check a few points in both orders, take one record back; mark a fault of each kind on one cable of a double point; find it in «Проверки с ошибками», correct it, press «Решено»; look at the day's report (one line, no results) and, after a refresh, at the management sheet.

## Tests

- Pure logic in `src/domain`: which points are ready; the colour of a point; next by names and by nearest, skipped points, end of a rack and of a type; the fault marks (cut, swap and swap back, shorts joined and split, S); the text of a fault in Russian, English and Hebrew; the state of a point with several cables.
- Daily and month report: no results, one line, a cable counted once a day.
- Management sheet: the fault text; the camera aiming does not hide a fault (KI-30).
- Merge of points, backup and import carry the faults.
- In the browser: `?mem=1&memPlan=1` with points ready for checking added to the test drawing.

## Open questions for the stage

- Does the entry form of «Проверка» (day, «Несколько работ») get the choice of a cable, or does it stay for the whole point? Proposed: the whole point; «Работает» there closes the open faults of the point after a question.
- The rack panel marks a check on all ports of a point: show it per cable? Proposed: yes, small.
- Does the button «Проверки/Шилют» also belong on «Проект» next to «Что осталось»?
- The exact Hebrew wording of the fault for the management sheet, to be checked by the owner.
