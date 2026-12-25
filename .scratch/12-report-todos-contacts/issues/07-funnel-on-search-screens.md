Status: in review
Complexity: medium
Blocked by: —

# 07. The funnel «▽» on the four screens that have a search

«Что осталось», the points of a work in the report, the point for a mark on the plan and «Протяжки» step 1 show the search with «▽» beside it instead of rows of filter buttons.

## Spec sections

§ 0 (D18), § 7 (the first screens), § 10 (the hint of «Что осталось»). `docs/ideas/030-funnel-everywhere.md`, «Behaviour» to «Tests», is part of this spec.

## What to do

1. `funnel({ filters, boxes, onReset })` in `views/funnel.js`: a box is `{ text, on(), set(v), start }`, rows with a checkbox under the filters, never counted; the reset shows on a filter or a changed box; no options and no box — no button.
2. `remainingModal` (`views/points.js`): «Все работы» stays under the search; the two resets of the idea.
3. `pointsPicker` (`views/doh.js`), `choosePoint` (`views/pointchooser.js`, «1» on the funnel when opened with a type; «Только точки без места на чертеже» as a box).
4. «Протяжки» step 1 (`views/pullview.js`): the field, the filters (`lazy`, options as functions) and the funnel made once in `openPull`, «Только не протянутые» as a box; the screen is not rebuilt while the field has the focus.
5. `docs/coding-standards.md` rule 13; `tests/filter-control.test.js`; `CONTEXT.md` **Funnel** and **Point filter**; guide, tour if it shows these filters, translations, header comments, `node tools/code-map.mjs`.
6. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 420 px, Russian and Hebrew: each of the four screens — no filter rows, the funnel counts, the window follows data changes while open, the cursor and the text in «Протяжки» survive a change of a filter.
- `resetButton` and rows of `multiFilter` outside the funnel are gone from `src/app/views/`, apart from «Работы» of «Что осталось» and the screens of ticket 08.

## Tests to add

The funnel: a box does not count, the reset appears after a change of a box alone and brings it back, no funnel without options. «Что осталось»: the reset of the funnel leaves the works, the one of the search line clears them. Rule 13 in `filter-control.test.js` (screens of ticket 08 excluded until then).

## Owner check

On the NAS copy:
1. «Что осталось»: the search and «▽» on top, «Все работы» under them. Two filters — «2» on the funnel. Choose a work, tick points, record.
2. «✖ Сбросить фильтры» in the funnel: the racks and types are cleared, the work stays chosen.
3. «Добавить работу» → the points; a mark on the plan → «Какая это точка?»; «Протяжки», step 1: no rows of filters, the funnel is right of the search, no number at opening.
4. «Протяжки», step 1: untick «Только не протянутые» — pulled points can be chosen, still no number.

Wrong: a row of filter buttons is left, or a filter changes and the typed text is lost.
