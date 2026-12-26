Status: in review
Complexity: medium
Blocked by: 07

# 08. The search on «Метраж», the checks window and «Поставить точки в панель»

Three screens get a search and the funnel «▽»; on a drawing the found point is shown.

## Spec sections

§ 0 (D18), § 7 (`stepLine`, the three screens), § 8. `docs/ideas/030-funnel-everywhere.md`, «Behaviour» to «Tests», is part of this spec.

## What to do

1. `stepLine` in `views/searchfield.js`: «Найдено: N», «‹», «›», «скрыто фильтрами» with the button, «Нет в этом списке», «Не нашлись»; uses `listAnswer` and `stepPoint`. The plan keeps `plananswer.js`.
2. The checks window (`views/checkswindow.js`): 300 ms after the last letter one found point is chosen and its drawing opens, several are stepped through; the row of the search replaces the filter row, the line under it only with a text; a point is chosen only while typing, never because data changed (D18).
3. «Метраж» (`measureScreen`, `views/pullview.js`): one found point is framed, its keypad does not open; a pulled point is found too.
4. «Поставить точки в панель» (`placeModal`, `views/racks.js`): the panel and the port in one row, the search and the funnel in the next; a ticked point hidden by the search or a filter stays ticked and counted.
5. `filter-control.test.js` rule 13 now covers these screens; guide, translations, header comments, `node tools/code-map.mjs`.
6. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 420 px: each screen as in the idea; the checks window is as high as before; after «ОК» on a found point the save does not move the choice back.
- Every search finds by `pointsearch.js` (rule 17).

## Tests to add

`stepLine`: the answers of one, several, none, hidden by filters, not in this list. Rule 13 without the exception of ticket 07.

## Owner check

On the NAS copy:
1. «Проверки/Шилют»: type «C12» — the drawing goes to the point, it is chosen, ready for «ОК».
2. «Протяжки», step 3 «Метраж»: type a point — the drawing frames it; its keypad opens by a tap.
3. «Поставить точки в панель»: type a part of a name — the list is shorter; a ticked point stays in «Поставить (N)».

Wrong: the choice jumps by itself after a save, or a ticked point is lost.
