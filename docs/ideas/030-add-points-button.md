# Idea 030: One button «➕ Добавить точки» on «Точки»

Status: planned — stage 12, taken in by its spec (the description of stage 12 was already being written when the idea came)
Added: 2026-12-25

## Why

«Точки» begins with two buttons for adding points, «➕ Группа новых точек» and «Новая точка». They take the first row of the tab, and adding from a drawing is not among them: it is found only inside «🗺 План». The owner wants one button for adding, next to the count of points.

## Scenario

1. The owner opens «Точки». On top: «🗺 План» and «🧵 Протяжки», under them «🧾 Что осталось» and «Проверки/Шилют».
2. The next line: «Точек: 719», then «➕ Добавить точки», then «☑ Выбрать».
3. They tap «➕ Добавить точки». A window opens with three lines, each with a short explanation.
4. They tap a line: the window closes and the form they know opens.
5. On «Проект», under the table of points, they read how many points have a length.

## Behaviour

**The line of the count on «Точки»**, from left to right:
- «Точек: N». The part « · с длиной: N» goes away.
- «➕ Добавить точки», the main (filled) button, as high as «☑ Выбрать».
- «☑ Выбрать», as today: hidden while the choice is on.

When the three do not fit (a very narrow phone, a longer translation), the buttons wrap to the next line; captions are not squeezed or cut.

**The window «➕ Добавить точки»** looks and works like «⚙️ Инструменты» of the plan (`menuWindow`: a button with an explanation per line; a tap closes the window, then acts):

| Line | Explanation | Opens |
|---|---|---|
| Группа новых точек | Сразу много, например 1A-01 … 1A-24 | `generatorForm()` |
| Новая точка | Одна: обозначение, шкаф, тип, длина | `pointForm(null)` |
| 📐 Из чертежа | Приложение само найдёт на чертеже подписи точек | `drawingsHub()`, the window that «🗺 План» → «🔧» → «📐 Добавить точки из чертежа» opens |

**The upper buttons**: two rows of two — «🗺 План», «🧵 Протяжки»; «🧾 Что осталось», «Проверки/Шилют». The warning buttons under them («🔌 Кабели не по номеру точки…», «🔀 Одинаковые точки в разном виде…», «❓ Точки без типа…») stay.

**The line under the table on «Проект»**: «Точек с длиной: 142 из 719 · метраж: 5230 м» instead of «Метраж по точкам с длиной: 5230 м». The metres are counted as today. Without metres the second half is left out: «Точек с длиной: 0 из 719».

**Texts that name the old buttons:**
- the empty list on «Точки»: «Точек пока нет. Нажмите «➕ Добавить точки»: группой, по одной или из чертежа. Нажмите точку: откроется её карточка с историей работ, там же кнопка «📏 Длина».»
- the empty «Проект»: «… вкладка «Точки» → «➕ Добавить точки» → «Группа новых точек» создаёт их (например, 1A-01 … 1A-24).»
- the guide, «Шаг 1. Добавить точки» (`src/app/views/guide.js`): the short text and the way to the drawing, which now has two entrances;
- the tour, topic «Добавить точки» (`src/app/tour/topics.js`): its steps point at the old buttons on the tab; they go through the new button and its window.

## What changes in existing behaviour

- Adding a group or one point takes one tap more than today (the owner's wish: one button).
- Adding from a drawing gets a second entrance; the one on the plan stays.
- The number of points with a length moves from «Точки» to «Проект».
- Spec 11 § 5.5 («Точки» from top to bottom) no longer describes the two add buttons and the count line. No ADR is touched.

## Data and external services

None.

## Edge cases

- No points yet: «Точек: 0», the button works; «☑ Выбрать» as today.
- No drawings in the project: «📐 Из чертежа» opens the same window with its own text «В проекте пока нет тохнитов» and «➕ Другой тохнит».
- The choice is on: «➕ Добавить точки» stays on the screen, the chosen points stay chosen.
- The window is closed without a choice: nothing happens. A fast second tap opens no second form.
- Offline: the forms work as today; a drawing that is not on the device gives the message it gives today.
- The project has no points at all: «Проект» shows its hint, not the line with lengths.

## Out of scope

- The forms themselves, «🗺 План», the search and the filters.
- «➕ Новая точка» and «➕ Точка на плане» inside the plan.

## Decisions

- One button in the place of «с длиной», «☑ Выбрать» right of it — owner.
- A window with explanations, not a drop-down list — owner; the app already has such windows.
- «📐 Из чертежа» as the third line — owner.
- The number of points with a length goes to «Проект» — owner.
- The upper buttons two in a row, in today's order — owner.
- Stage 12, not a quick fix — owner (the agent proposed a quick fix). It shares nothing with the other work of the stage, so it is a ticket of its own, and a simple one.
- The button stays while the choice is on; «0 из 719» is shown; the buttons wrap on a narrow screen — agent.
- `menuWindow` moves out of `views/planmodal.js` to a shared place instead of a copy — agent.

## Owner check

On the NAS copy, on the phone:
1. «Точки»: two rows of two buttons, then «Точек: 719», «➕ Добавить точки», «☑ Выбрать» in one line; no «с длиной».
2. «➕ Добавить точки» → each of the three lines opens its form; close each without saving.
3. «☑ Выбрать»: the add button is still there.
4. «Проект»: «Точек с длиной: … из … · метраж: … м».

## Tests

- The line of «Проект»: some lengths, none, all; a length of 0 counts as entered, as today.
- The translation coverage test passes with the new strings in English and Hebrew; the unused strings go away.
- By hand in test mode at 420 px and at 320 px, in Russian, English and Hebrew: the count line, the window, the tour topic «Добавить точки» from its first step to its last.

## Open questions for the stage

- English and Hebrew texts (the spec writes them).
- Another idea about the filters of the points was being discussed on the same day; if it is filed for the same screen, the spec lays out both together.
