# Idea 017: Order on the plan screen

Status: taken in — `.scratch/11-plan-search-rollback/description.md`, which changes it in places
Added: 2026-12-24

## Why

On the phone the drawing starts almost at the bottom of the screen (at 792 px of 880 in the test mode, 2026-12-24), and the window «🗺 План» has 36 buttons. The owner uses a few of them every day and wants those at hand; the rest should be one tap away, sorted and explained. The search and the filters look as if they were poured in at random.

The owner does not want a full-screen mode or a sliding panel: they scroll the page until the drawing fills the screen.

## Scenario

1. «🗺 План». On top: the list of drawings and a small button «🔧». Under it: the search field and the funnel. Under it: «➕ Точка на плане» on the left, «☑ Выбрать на плане» on the right. Then the drawing.
2. The owner scrolls a little: the drawing fills the screen.
3. They tap «☑ Выбрать на плане», choose points, and get the same buttons as today.
4. Under the drawing: the legend in even rows, and two buttons with captions, a gear and a cloud.
5. The gear opens the tools of the drawing, each with a line that says what it does. The cloud opens the PDF actions.

## Behaviour

From top to bottom:

| Place | What |
|---|---|
| Row 1 | the drop-down of drawings (a little narrower than today); «🔧» on its right |
| Row 2 | the search field, wider; the funnel with all filters on its right (idea 018) |
| Row 3, right above the drawing | «➕ Точка на плане» on the left, «☑ Выбрать на плане» on the right |
| The drawing | as today, no «＋», «－», «⤢ Весь лист» |
| Under it | the legend, aligned; then «⚙️» and «☁️» with captions |

**«🔧»** (the drawings of the project): «➕ Чертёж (PDF)», «📐 Добавить точки из чертежа», «✏️ Названия и порядок».

**«⚙️»** (tools of this drawing), each with a short explanation: «📌 Значки типов», «🚪 Двери», «🌗 Чертёж бледнее», «🗂 Слои чертежа», «🔗 Связать точки», «✏️ Редактировать», «🔄 Новая версия чертежа», «🔎 Значки без номеров», «🗑 Убрать чертёж» (last, apart from the others).

**«☁️»**: «📄 Скачать PDF с номерами», «☁️ Обновить на Диске сейчас» (or «PDF с номерами на Диск» the first time), and «⬆ На Диск» while the drawing itself is not on Drive.

**Shown only when there is something to do**, above the drawing: «⚠ Проверить после новой версии (N)» and «🔀 Одинаковые точки: N».

«☑ Выбрать на плане» keeps everything it opens today: «▭ Рамкой», «➕ Работа на выбранные», «✔ Работы: сделано / не сделано», «✏️ Изменить», «🏷 Переименовать», «⚠ Проблема», «✔ Решено», «Снять».

A tool chosen in the gear closes the window and brings the drawing into view, with the tool's own panel where it is today («🚪 Двери» under the drawing, «📌 Значки типов» above it) and a way to switch it off.

The legend: a swatch and its text per cell, the same width of cells, two columns on the phone; «Цвет — протяжка и работы после неё:» is a heading on a line of its own.

## What changes in existing behaviour

- The zoom buttons go away; zooming with two fingers, a double tap or the wheel stays. «Протяжки» and the checks window have the same buttons: the description decides whether they go there too.
- The buttons listed above move into three windows. Nothing else is lost.
- The line with the drawing's name, file and floor repeats the drop-down: only «точек на чертеже: N · не размеченных: N» stays, small.

## Data and external services

None.

## Edge cases

- One drawing in the project: no drop-down, its name stands there; «🔧» stays.
- No drawings: the empty text and «➕ Чертёж (PDF)» as today.
- The plan opened to place a point («📍 Отметить на плане»): its message stays right above the drawing.
- A narrow phone (375 px) and long Hebrew captions: rows wrap without squeezing the text.
- On a computer the same order; the drawing uses the height of the window.

## Out of scope

- A full-screen plan and a sliding panel (owner).
- Any change of the drawing itself, its colours and marks (owner: no complaints).

## Decisions

- The layout above, button by button — owner.
- «⚠ Проверить после новой версии» and «🔀 Одинаковые точки» stay above the drawing, «⬆ На Диск» goes under the cloud — agent, confirmed by the owner.
- The number of switched-on filters stands on the funnel, so a forgotten filter is seen — agent.

## Owner check

On the NAS copy, on the phone: the drawing starts in the upper half of the screen; after a small scroll it fills the screen; every tool of the old plan is found under «🔧», «⚙️» or «☁️» and works; the selection does what it did.

## Tests

- A list of the plan's actions and their place, checked in the browser at 375, 420 px and on a wide window, in Russian and Hebrew.
- The guide and the tour name the new places (rule 8).

## Open questions for the stage

- The height of the drawing: today 62 % of the screen; proposed: the visible height minus row 3.
- The names under «⚙️» and «☁️»; proposed «Инструменты чертежа» and «PDF и Диск».
- A mockup of the whole screen with real texts comes first.
