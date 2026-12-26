Status: in review
Complexity: medium
Blocked by: —

# 01. «Кому решать»: the field, the window, the Hebrew name, the sheet

A problem says who has to solve it: a contact of the project, or only a role. It is chosen when the problem is marked and in the point card, a contact gets a Hebrew name, and the management sheet shows the solver beside the problem. All copies of the app; no migration.

## Spec sections

§ 0 (D3), § 1 (all), § 11 (the Hebrew interface, the newer app), § 13 (the solver and contact texts).

## What to do

1. New `src/domain/solver.js` (pure): `solverOf`, `solverText`, `pdfName`, `solverOps`, `addedAt`, `sameText` (§ 1.2). `markedAt` does not change when only the solver changes.
2. Data (§ 1.1): `solverId`, `solverRoleId`, `solverRole`, `solverRoleHe` on a mark; `addedAt` only on a copy made by a point merge; `nameHe` on a contact.
3. The window «Кому решать» (§ 1.3), and the field «Кому решать» in «⚠ Проблема»: one point with an open problem shows its solver; several points write it only when it was touched.
4. The point card: «Кому: …» under an open problem with «📞» and «💬», «👤 Кому решать» when empty.
5. Contacts: «Имя на иврите (для PDF)», right to left, Cyrillic refused; «Взять из другого проекта» copies it; the added question on deleting a contact who has open problems.
6. The management sheet, column «Проблема» / «בעיה»: ` · кому: …` without the number; the night job reads `contacts` and the pool's `roles` too.
7. History (`FIELDS.problemMarks`, `FIELDS.contacts`) and the point merge (the copy of a mark carries the solver and `addedAt`).
8. `CONTEXT.md`: **Solver** loses «planned». Guide, translations (§ 13), header comments, `node tools/code-map.mjs`.
9. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 375 and 420 px, Russian and Hebrew, dark and light: the window, both forms and the card as in `mockups/problems.html`; a role without a person; a deleted contact reads «Электрик (человека нет в контактах)».
- A sheet without any solver is the same as before the change.

## Tests to add

New `tests/solver.test.js`: the table of § 1.2; a role renamed and deleted; `pdfName`; `addedAt` after a changed description, a merge and a second marking; `sameText` with direction marks. `merge.test.js`: the copy keeps solver and day. `report.test.js` (or `problemsheet.test.js`): the column in both languages, unchanged without a solver.

## Owner check

On the NAS copy, on the iPhone from the icon:
1. A point with an open problem: «👤 Кому решать», choose a person. The card shows «Кому: …»; «📞» calls, «💬» opens WhatsApp.
2. «Только роль» for another point; «Не указано» takes it off again.
3. «⚠ Проблема» for two points at once with «Кому решать»: both have it.
4. «Контакты»: give a person «Имя на иврите»; Russian letters there are refused.
5. «🔄 Обновить всё сейчас» in the folder «Для руководства»: the column «בעיה» ends with «לטיפול: …» without a telephone number.

Wrong: the date under «отмечено» changes after choosing a person, or the solver is gone after the app is restarted.
