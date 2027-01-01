# Idea 036: Small fixes from the list of 2027-01-01

Status: done — tickets 13.15 and 13.17; sliced into `.scratch/13-problems-pdf-photos/issues/15-drawings-pulls-problems-button.md`, `17-quantity-and-capitals.md`
Added: 2027-01-01

## Why

Small things that get in the way every day. The drawing squeezed out of shape, from the same list, is a bug: KI-44, fixed in ticket 15.

## Scenario

1. «Проект»: under the bars of the racks a red button «⚠ Открытые проблемы … 33 ›» instead of an underlined line.
2. «План» → «☑ Выбрать на плане»: the buttons appear above the drawing and push it down, the drawing keeps its height, and the screen scrolls to it.
3. A third pull planned in a row: the points already in the two others are not on the plan.
4. «Добавить работу» → «Установка шкафа»: «Количество» says 1; «+» makes it 2. For 40 the owner taps the number and types.
5. A note, a name of a contact, «Приписка»: the keyboard begins with a capital letter.

## Behaviour

- **The button of problems:** full width, red outline on a pale red background, «⚠ Открытые проблемы» on the left, the number and «›» on the right. When the points are fewer than the problems, a small line under the text: «точек: N». No open problems — no button, as today.
- **«☑ Выбрать на плане»:** the height of the drawing is counted without the panel of the choice. Switching the mode on scrolls so that the drawing takes the screen; the panel is reached by two fingers or beside the drawing. Switching it off does not scroll. The strips of the tools («➕ Точка на плане» and others) stay as they are.
- **Pulls, step 1:** the box «Скрыть точки из других протяжек» in the funnel «▽», ticked from the start, beside «Только не протянутые»; it is not counted in the number on the funnel. Hidden are points chosen in another pull of the project and not pulled yet. Points of this pull are always shown. Under the search a small line «Скрыто, уже в других протяжках: N» when N > 0. «Все видимые» and the frame take only what is seen.
- **The search of step 1** («Найти точку и добавить») finds such a point and asks: «C-12 уже в протяжке «Коридор B». Добавить и сюда?» — «Добавить» / «Отмена». Several points at once: one question, with their number.
- **Quantity:** «−», the number, «+», 1 from the start, never below 1 by «−». A tap on the number opens the app's own keypad, as «Дополнительные часы»; a fraction can be typed there. It is for pieces: «Количество» of a work, «Сколько кабелей / точек» of a pull, the numbers in the composition of points, devices and types, «Работы на точках».
- **Meters and minutes stay as they are:** «Метры», «Длина», «До шкафа», and «Количество» of a work whose unit is the meter (meriron, taala, cobra, sharshur) — an empty field. Ports, U, floors and the numbers of labels are not quantities and stay too.
- **«Работы на точках»:** «−» and «+» start from the number the point has now; an empty field there means «as the composition says» and stays possible.
- **Capital letters:** names, titles, notes, comments, «Приписка», sections, roles, descriptions of problems begin with a capital (`autocapitalize` «sentences»). Left alone: search fields, labels of points and racks (they have their own rule), numbers, phones, e-mails, links, keys, regular expressions, Hebrew fields.

## What changes in existing behaviour

- An empty «Количество» used to stop the saving; now a forgotten one is saved as 1. The owner knows it.
- The keyboard's capital is a suggestion: a small letter can still be typed, and texts already written do not change.

## Data and external services

none

## Edge cases

- Points are chosen in the form: «Количество» is hidden, and its 1 must not be saved.
- An entry opened for editing shows its own quantity, also a fraction or none.
- The work is changed from pieces to meters: the 1 nobody typed disappears; a typed number stays.
- A pull deleted or finished: its points that were not pulled are on the plan again. A pull «Завершена частично» hides only the points still to be pulled.
- A point already in two pulls: shown in both.
- A pull of another drawing holds the point too: hidden all the same.
- On a computer the system setting of capitals does nothing.

## Out of scope

- Compact icons or a menu instead of the buttons of the choice (the owner: leave them as they are).
- Showing on the plan which pull a hidden point is in.

## Decisions

- The panel pushes the drawing down, the screen scrolls by itself — owner.
- «−» and «+» only for pieces — owner.
- The search asks about a point of another pull — owner.
- «Работы на точках» start from the present number, not from 1 — agent, told to the owner.

## Owner check

In the two tickets.

## Tests

In the two tickets.

## Open questions for the stage

none
