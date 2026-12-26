Status: in review
Complexity: medium
Blocked by: 01

# 02. The screen «Открытые проблемы»

One list of every open problem, newest on top, with the date and days, who has to solve it, a search, the funnel «▽» and ticks to set «Кому решать» or «Решено» for many at once. All copies.

## Spec sections

§ 0 (D4, D5, D7), § 2 without «📄 PDF» and without photos, § 11 (the Hebrew interface), § 13 (the list texts). Mockup `mockups/problems.html`.

## What to do

1. The rules of the list, pure, in `src/domain/` with tests: one row per problem of one point, the order, the days, the funnel's filters, a tick of a hidden row taken off.
2. New `src/app/views/problemlist.js`: a wide window like «Проверки с ошибками», opened from «⚠ Открытых проблем: N — показать» on «Проект»; `showProblemPoints` goes away, the filter «Проблемы» of «Точки» and «План» stays. It follows the data while open.
3. The search (`searchField`, rule 17) with «▽»: «Кому решать», «Проблемы», «Шкафы», «Типы»; the list's own filters, per project, while the app is open (rule 13).
4. Rows of § 2 with «📞», «💬»; a tap opens the point card over the list; the user's own texts are `data-notr`.
5. The bar: nothing is shown with no tick (the PDF button comes with ticket 03); ticked: «Выбрано: N», «👤 Кому решать», «✔ Решено» (two and more ask first); «☑ Все показанные».
6. Not in this ticket: the small photo and the filter «Фото» (07).
7. `KNOWN_ISSUES.md`: KI-34 and KI-41 stay open; note in the entries that the new screen shows the same. Guide, the tour topic of problems if there is one, translations, header comments, `node tools/code-map.mjs`.
8. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 375 and 420 px, Russian and Hebrew, dark and light: the list of `mockups/problems.html` walked through; «Решено» for two ticked rows takes them out of the list; nothing left reads «Открытых проблем нет».

## Tests to add

New `tests/problemlist.test.js`: order and ties, days and «сегодня», filters, the search, ticks of hidden rows. `filter-control.test.js`: rules 13 and 17 cover the new screen.

## Owner check

On the NAS copy, on the iPhone from the icon:
1. «Проект» → «⚠ Открытых проблем: N — показать»: the new list, the newest on top, with dates and days.
2. «▽» → «Кому решать» → «Не указано»; «☑ Все показанные» → «👤 Кому решать» → a person: all of them get the person at once.
3. Search by a point's number; tap the row: the point card opens over the list and closes back to it.
4. Tick one problem that really is solved → «✔ Решено»: it leaves the list and the count goes down.

Wrong: a hidden row stays ticked, or the list does not change after «Решено».
