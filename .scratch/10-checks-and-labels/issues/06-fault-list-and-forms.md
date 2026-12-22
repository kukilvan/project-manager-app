Status: in review
Complexity: medium
Blocked by: 05

# 06. The list «Проверки с ошибками», the point card, the rack panel, the ordinary forms

Faults are seen outside the checks window: a list in «Что осталось», a block in the point card, the state of each port on the rack panel. The ordinary forms ask before they record «Работает» over an open fault.

## Spec sections

§ 4 (saving from the list or the card, «Показать на плане», «Карточка точки», `coversEntry`), § 5 (all), § 7 (all), § 10 (a point that loses a cable with a fault). Mockup `mockups/fault-list.html`.

## What to do

1. `faultRows(ctx)` in `src/domain/checkround.js` with the four kinds of rows (§ 5).
2. «Что осталось»: «✖ Проверки с ошибками: N» above the filters and the window of the list, live while open; the fault window from a row, with its two buttons of § 4 point 9; for a failed whole-point record the saved fault gets `coversEntry`.
3. The point card: the block «Ошибки кабелей», the cable in the names of works that belong to one cable.
4. The rack panel: `checkMark` shows the state of the port's own cable.
5. «Добавить работу», «Несколько работ» and the change of an entry to «Работает»: the question of § 7, closing by `solvedEntry`, the skipped points.
6. All new strings in English and Hebrew, `node scripts/i18n-build.mjs`; header comments; `node tools/code-map.mjs`.
7. Self-check and the push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 420 px: each kind of row opens what § 5 says; the card and the panel show the fault of B-05; both forms ask, both answers do what § 7 says; dark theme and Hebrew.

## Tests to add

In `tests/checkround.test.js`: every kind of row, the order, a fault of a cable the point no longer has. The choice «which points are skipped and which faults close» for the ordinary forms, as a pure function with its test; i18n coverage.

## Owner check

On the NAS copy, after the new build shows in «Проекты дом». Use one point and remove the fault at the end.
1. Mark a fault from «Проверки/Шилют». «Что осталось» shows «✖ Проверки с ошибками: 1»; tap it and the row: the same marks.
2. «Показать на плане» and «Карточка точки» open; the card has «Ошибки кабелей».
3. Record «Проверка кабеля Fluke» «Работает» for this point through «Добавить работу»: the app asks whether the fault is fixed. «Нет» records nothing for it.
4. «Решено» in the fault window: the list is empty. Delete today's entry of the check.

Wrong: the list misses the fault, the form records without asking, or the rack panel marks the neighbouring port.
