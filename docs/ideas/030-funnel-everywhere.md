# Idea 030: The search and the funnel «▽» on every screen with point filters

Status: planned — stage 12, taken in by its description (already on its way when this was filed: if it closes without the idea, by its spec)
Added: 2026-12-25

## Why

Stage 11 put the filters of «План» and «Точки» behind the funnel «▽», right of the search. «Что осталось» and the other screens still have rows of filter buttons that take the upper part of the phone screen, and three of them have no search. The owner wants the same everywhere: the search on the left, the funnel on the right.

## Scenario

1. «Точки» → «🧾 Что осталось». On top the search and «▽», under them one button «Все работы».
2. A tap on «▽» opens the window «Фильтры»: «Шкафы», «Типы», «Конфигурации дверей», «Протяжка». The owner ticks rack FA and the type «Камера», «Готово». The funnel shows «2», the list is shorter.
3. «Все работы» → «Хивут»; they tick points and press «✅ Записать «Хивут» (5)», as today.
4. «Добавить работу» → the points: the same search and funnel.
5. «Проверки/Шилют»: they type «C12», the drawing goes to the point and it is chosen, ready for «ОК».

## Behaviour

**One top row on every screen below**: `searchField` and `funnel` side by side (`.plan-row`), as on «Точки». The rows of filter buttons and «✖ Сбросить фильтры» under them leave the screens; the reset is in the funnel's window.

| Screen | Code | In the funnel | Stays on the screen | Search |
|---|---|---|---|---|
| «Что осталось» | `remainingModal`, `views/points.js` | racks, types, door configurations, «Протяжка: все / Только протянутые / Ещё не протянутые» | «Все работы» under the search | as today |
| Points of a work in the report («Добавить работу», «Несколько работ») | `pointsPicker`, `views/doh.js` | racks, types, door configurations | — | as today |
| A point for a mark on the plan | `choosePoint`, `views/pointchooser.js` | types, racks, «Только точки без места на чертеже» | the renaming and several-points boxes (actions, not filters) | as today |
| «Протяжки», step 1 | `selectScreen`, `views/pullview.js` | types, door configurations, racks, «Только не протянутые» | — | as today: «Найти точку и добавить», on Enter |
| «Протяжки», step 3 «Метраж» | `measureScreen`, `views/pullview.js` | types | — | new |
| «Проверки/Шилют» | `views/checkswindow.js` | types, racks | the choice of the drawing, the order | new |
| «➕ Поставить точки в панель» | `placeModal`, `views/racks.js` | types | the panel and the port | new |

**The number on the funnel** counts the switched-on filters, as on «Точки». Only the number is shown, no line with the chosen values. «Работы» of «Что осталось» is not counted: it stands on the screen with its own text.

**The two boxes that are ticked from the start** («Только не протянутые», «Только точки без места на чертеже») go into the funnel, still ticked when the screen opens. They never count in the number, ticked or not. In the window they are rows with a checkbox under the other filters. «✖ Сбросить фильтры» of the window also appears when only a box was changed, and ticks it again.

**«✖ Сбросить фильтры»** in the funnel of «Что осталось» clears the funnel's filters and leaves «Работы». «Сбросить фильтры» in the line under the search switches off everything that hides found points, «Работы» and the boxes too, as today.

**The new searches** use the rule of every search (`findPoints`, coding standard 17):
- «Проверки/Шилют», among the points ready for checking. One found: it is chosen and shown, on its own drawing if that is another one. Several: «Найдено: N» with «‹» and «›», each step chooses the point. The buttons «ОК», «Ошибка», «Шилют», «Дальше» work as today; «✖» in the field changes nothing in the choice.
- «Метраж», among the points of this pull. One found: the drawing goes to it and frames it; its keypad opens by a tap on the point, as today, so that it does not cover the field while typing. Several: «‹» and «›».
- «Поставить точки в панель»: the list keeps the found points. «Отметить все» ticks the shown ones; a ticked point hidden by the search or a filter stays ticked and is counted in «Поставить (N)».
- Found, but hidden by a filter: «Найдено: N, все скрыты фильтрами» and «Сбросить фильтры». Found in the project but not in this list: «Нет в этом списке: …». Nothing: «Ничего не нашлось». These texts exist.

## What changes in existing behaviour

- Overturns the line of stage 11 «The funnel in «Что осталось», «Протяжки», the pickers and the checks window: they keep their filters» (`.scratch/11-plan-search-rollback/description.md`, out of scope).
- Choosing a rack or a type takes one tap more; the screens get shorter.
- The hint of «Что осталось» («Выберите работу, шкаф или тип…») is reworded: the work under the search, racks and types behind «▽».
- «План» and «Точки» do not change. The filters keep their rules, their own sets per screen and their life: empty at opening, or kept while the app is open in the checks window.

## Data and external services

None: no new data, no migration, no cost. Everything works offline.

## Edge cases

- A screen where no filter has anything to choose (a pull with one type): no funnel, the search takes the whole width.
- A filter without options is not shown in the window unless it is on, as today.
- The data changes while the window «Фильтры» is open: the values follow it, as on «Точки».
- A box hides a point the owner looks for: the line under the search says so; without a search the empty list says «Ничего не найдено», and the funnel's window shows the ticked box.
- «Что осталось»: a tick goes when a filter hides its row and stays when the search does, as today.
- Hebrew: the funnel is on the left of the search.

## Out of scope

- Sharing the filters of these screens with «Точки» and «План» (owner: each its own).
- A line with the chosen values under the search (owner: only the number).
- Screens without point filters: «Отчёты», «Откат записей» with its own choices, the search over old pulls, the catalog of types in the setup wizard.

## Decisions

- All screens alike, the funnel right of the search — owner.
- «Работы» of «Что осталось» stays on the screen: it decides what the record button records — owner.
- The search is added where there was none — owner.
- The two boxes go into the funnel and do not count in its number — owner.
- They do not count when unticked either — agent: an unticked box hides nothing.
- The funnel's reset leaves «Работы» — agent: the work is chosen for recording and is seen on the screen.
- A found point of «Метраж» is framed, its keypad does not open by itself — agent: it would cover the field.
- Stage 12, not a quick fix — owner (the agent proposed a quick fix).

## Owner check

On the NAS copy, on the phone:
1. «Что осталось»: the search and «▽» on top, «Все работы» under them. Two filters on — «2» on the funnel. Choose a work, tick points, record.
2. «✖ Сбросить фильтры» in the funnel: the racks and types are cleared, the work is still chosen.
3. «Добавить работу» → the points; a mark on the plan → «Какая это точка?»; «Протяжки», step 1: no rows of filters, the funnel is right of the search, no number at opening.
4. «Протяжки», step 1: untick «Только не протянутые» in the funnel — pulled points can be chosen, still no number.
5. «Метраж» and «Проверки/Шилют»: type the name of a point — the drawing shows it.
6. «Поставить точки в панель»: type a part of a name — the list is shorter.

## Tests

- The funnel: a box does not count, the reset appears after a change of a box alone and brings it back; no funnel without options.
- «Что осталось»: the reset of the funnel leaves the works, the reset of the search line clears them.
- `tests/filter-control.test.js`, rule 13: `resetButton` and rows of `multiFilter` outside the funnel are not allowed in `src/app/views/`, apart from «Работы» of «Что осталось».
- The translation coverage test passes with the new strings.

## Open questions for the stage

- One ticket or two. Proposed: (1) the four screens that have a search, with the boxes in `funnel.js`; (2) the three new searches.
- `pullview.js` builds its screen anew after every change of a filter: the open window «Фильтры» must stay tied to the funnel on the screen.
- Whether «‹» and «›» of the plan's search (`views/plananswer.js`, `stepPoint`) can serve the checks window and «Метраж».
- The height of the checks window at 420 px with the search, the choice of the drawing and the drawing itself.
- In the tickets: rule 13 of `docs/coding-standards.md`, «Funnel» and «Point filter» in `CONTEXT.md`, the guide (`views/guide.js`: «Точки», «Что осталось», «Протяжки», the checks), the tour if it shows the filters.
