Status: accepted
Complexity: complex
Blocked by: 03

# 04. The funnel, «Этапы», «Проблемы», «Этаж»; the search on the lists

All filters of «План» and «Точки» go behind one button, problems become a filter of their own, «Точки» and «План» share stages and problems, and every search field of the app finds points by the same rule.

## Spec sections

§ 0 (D1–D3), § 3.5, § 4.4, § 5 (all), § 10 (`filters`, `planfilters`, shared filters). Mockups `mockups/plan-screen.html`, `points-screen.html`.

## What to do

1. New `src/app/views/funnel.js`: `funnel({ filters, reset })` — the button «▽» with the number, the window «Фильтры», each filter a `multiFilter` over the whole width, «✖ Сбросить фильтры», «Готово»; a filter without options is shown only when it is on (§ 5.1).
2. «Этапы» without the section «Проблемы»; «Проблемы» a filter on both screens with `problemMatch`; greyed values for what this drawing has no point of; «⚠ Открытых проблем … — показать» (`showProblemPoints`) clears the other filters (§ 5.2, D2).
3. `floorOptions`, `floorMatch` in `src/domain/filters.js`; «Этаж» on «Точки», kept while the app is open (§ 5.3).
4. `sharedfilters.js`: `SHARED_KEYS` `cab, type, cfg, stage, prob`; «✖ Сбросить фильтры» leaves the search text (§ 5.4).
5. «Точки» from top to bottom (§ 5.5); the filter row goes away. On the plan the funnel stands at the end of row 2.
6. The search on «Точки», «Что осталось», `pointsPicker`, `choosePoint` (with «Только точки без места на чертеже» kept), the «Протяжки» list and «Найти точку и добавить», all through `searchfield.js` (§ 3.5); the line of § 4.4 there.
7. `docs/coding-standards.md`: rule 13 names the funnel; new rule 17 «Points are found by `pointsearch.js`» — no `latinKey(…).includes` over point labels in `src/app/views/`, checked by a test.
8. `CONTEXT.md` — the two **Funnel** entries become one; **Shared filters** gets stages and problems. Guide, tour, translations, header comments, `node tools/code-map.mjs`.
9. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 375 and 420 px, Russian and Hebrew, dark and light: the funnel on both screens shows the same shared values; a stage or a floor filter gives the same points on «Точки» and the plan; every search field of § 3.5 finds by the new rule.
- The drawing starts above the middle of a 420 × 880 screen.
- No screen compares point names by itself.

## Tests to add

`tests/filters.test.js` (floors, stages without problems), `planfilters.test.js` (greyed values, the same points as on «Точки»), five shared sets in `filter-control.test.js` or a new `sharedfilters.test.js`; the rule 17 test.

## Owner check

On the NAS copy:
1. «Точки»: the field and «▽». In «▽» choose a floor or a stage, «Готово»: the list is shorter and the button shows «1».
2. «🗺 План»: «▽» shows the same stage, the other points are pale.
3. «✖ Сбросить фильтры» brings everything back and leaves the search text.
4. On «Точки» and in «Протяжки» type «C12, C15»: only these points.
5. In a day, add an entry and search a point in the list of points: found the same way.

Wrong: a filter on one screen is not on the other, or a search finds on one screen and not on the other.

## Decided while building

- The line of § 4.4 has one more part, «Нет в этом списке: …»: found points the list never holds (a finished point in «Что осталось», a point the work does not fit in the picker, a point of no pull). Without it «Найдено» would not add up.
- «✖ Сбросить фильтры» leaves the text of the search on every screen, not only on «План» and «Точки».
- In «Какая это точка?» the button of the line also unticks «Только точки без места на чертеже», else it could not show the found points; «✖ Сбросить фильтры» there ticks it again, as when the window opens.
- «Что осталось»: a tick stays when only the search hides its row; a filter still drops it, as before.
- «История» searches by the rule of names too (a word narrows by the work: «C-05 хивут»), so that no screen compares names by itself.
- The two fields of «Протяжки» keep their own placeholders: they say what the field does.
- «Этаж» is on «Точки» only (§ 5.1), so «Done when» of a floor on the plan does not apply.
