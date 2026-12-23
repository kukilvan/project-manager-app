Status: in review
Complexity: complex
Blocked by: 04

# 05. The fault window: what is wrong with a cable

«Ошибка» in the checks window opens the connector: the side, the standard, wires cut, swapped or shorted, a note. «✔ Решено» and «🗑 Удалить ошибку» close or remove a fault. The project gets «Текен хивута».

## Spec sections

§ 0 (D2, D6, D7, D9), § 2.2, § 2.3, § 4 (all), § 9 (the project setting), § 10 (the rows on two faults of one cable, one phone «Работает» and another a fault, Hebrew), § 12. Mockup `mockups/fault-window.html`.

## What to do

1. `src/domain/cablefaults.js`: `toggleCut`, `swapWires`, `toggleShort` (§ 4, «Marks») and the line in words in the three languages.
2. New `src/app/views/faultwindow.js` (§ 4, points 1–9): works over the checks window, and can be opened for a given point, cable or fault (ticket 06 opens it from the list and the card). The connector does not mirror in Hebrew.
3. Saving from the checks window (D7), saving without an entry, «✔ Решено», «🗑 Удалить ошибку», the questions on unsaved marks.
4. «Ошибка» of the checks window opens this window instead of recording a failed check at once.
5. «Редактировать проект»: «Текен хивута», «B» / «A», with its hint (§ 9).
6. A new rule in `docs/coding-standards.md`: Hebrew texts with wire or port numbers use a plain hyphen (D9).
7. All new strings in English and Hebrew, `node scripts/i18n-build.mjs`; `CONTEXT.md` — **Cable fault** and **Wiring standard** lose «planned»; header comments; `node tools/code-map.mjs`.
8. Self-check and the push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 420 px: a fault of each kind saved and reopened with the same marks, both standards, a double point, «Решено», «Удалить ошибку», dark theme; in Hebrew the numbers in the line read in the right order.

## Tests to add

In `tests/cablefaults.test.js`: cut, swap and swap back, a cycle of three, shorts joined and split, the shield; the line in words in three languages. The colours of the wires by standard as data, with its test.

## Owner check

On the NAS copy, after the new build shows in «Проекты дом». Use one point and remove the fault at the end.
1. «Проверки/Шилют» → a point → «Ошибка»: choose «В шкафу», cut wire 3, short 1 and 6, write a note, «Далее». The point is red.
2. Open the fault again («Ошибка»): the marks are as you left them.
3. «🗑 Удалить ошибку»: the point is as before.
4. «☰» → «Проект» → «Редактировать проект»: «Текен хивута» changes the wire colours.

Wrong: the marks are lost, the colours do not match your standard, or the point stays red after removal.
