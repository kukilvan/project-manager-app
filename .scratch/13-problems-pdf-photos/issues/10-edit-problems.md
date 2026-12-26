Status: in review
Complexity: complex
Blocked by: 02

# 10. Edit a problem, several of one kind on a point, a new problem from the form

The tenth ticket of the stage, added at the check of ticket 02 (idea 032). **It is done before ticket 03:** the cards of the PDF and the photos attach to a problem.

## Spec sections

§ 1.3 (the marking window and the point card), § 2 (a row is one problem of one point). Idea `docs/ideas/032-edit-problems.md`. ADR 0017, which this ticket changes: one open mark per problem of a point is no longer the rule.

## What to do

1. A new ADR in place of that part of ADR 0017: a point holds any number of open problems, several of one kind too. «⚠ Проблема» with the same kind **and** the same description (the ready one, or own text by `sameText`) updates the open mark, so that marking many points twice does not double anything; any other description makes a new mark.
2. `src/domain/problems.js`: `openProblemsOf` hides only true duplicates (same kind and description, marked offline by two members); «✔ Решено» of one problem closes it with its duplicates, not the others of its kind. «✔ Решено» for several points still closes every problem of the chosen kind.
3. Everything that counts or names problems: a row of «Открытые проблемы» and its tick belong to one problem, not to a kind; counts by kind count points; «Точки» names a kind once; the plan, the search, the management sheet (a line per problem), the point merge (`src/domain/merge.js`).
4. The point card: a tap on a problem opens the marking window filled with it; «Сохранить» changes that mark, keeps its day of adding (spec 13, D7). Something on the problem shows that it can be tapped.
5. The marking window: the line «➕ Новая проблема» in the drop-down opens `problemForm` and chooses the saved problem. A new problem whose types leave out the chosen points would not be listed: decide in the ticket (preset the types of the points).
6. Guide, translations, header comments, `node tools/code-map.mjs`. Self-check, push to `main`.

## Decided in this ticket

- ADR 0031. An edit keeps who marked the problem and when; one that would make two equal problems on the point is refused with «Такая проблема на этой точке уже есть».
- «➕ Новая проблема»: the types of the chosen points are ticked from the start and stand on top of the list of types; the new problem is chosen even when these ticks were taken off.
- The window «⚠ Проблема» opens with an empty shared list too: the way out is in its own drop-down.
- In the funnel of «Открытые проблемы» a kind counts its rows, as every filter there does; everywhere else a kind counts points.

- Added at the owner's check: «➕ Новое описание» in the drop-down «Описание» — a ready description added to the chosen problem for good (`withDesc`); «Своё описание» stays for a case that happens once.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 375 and 420 px: two problems of one kind on a point, each solved and edited on its own; a new problem added from the marking window.

## Tests to add

`problems.test.js`: the same and another description, duplicates, solving one of two. `problemlist.test.js`: two rows of one kind. `merge.test.js`, `report.test.js`: two problems of one kind.

## Owner check

On the NAS copy, on the iPhone from the icon:
1. A point with an open problem → «⚠ Проблема» → the same kind with another description: the card shows both.
2. Tap the first one: the window with its values; change the description → «Сохранить».
3. «✔ Решено» on one: the other stays.
4. «⚠ Проблема» → «➕ Новая проблема» → fill the form: it is chosen at once.

Wrong: a description replaced without being asked, or «✔ Решено» closing both.
