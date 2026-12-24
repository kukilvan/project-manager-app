Status: in review
Complexity: medium
Blocked by: 04

# 05. Works from «Точки» and from the point card; KI-36

Works can be recorded without going to the reports: for the points chosen on «Точки», and by a tap on an «осталось» row of a point card. The stray «null» under a card goes away.

## Spec sections

§ 0 (D16), § 6 (all), § 10 (`remaining-record.test.js`). Mockup `mockups/points-screen.html`.

## What to do

1. The panel of the choice on «Точки» (`points.js`): «Выбрано: N», «Все в списке», «Снять», «Готово», then the buttons of § 6.1 in their order, with «➕ Работа на выбранные (N)» (`addWorksForPoints`) and «✔ Работы: сделано / не сделано (N)» (`editForm` of `journal.js`). After these two the choice stays.
2. A chosen point hidden by a filter or a search stays chosen.
3. The rows of the card (§ 6.2): every «осталось» row is a button «осталось ›»; `remainingPreset` decides «Добавить работу» (`one`; a pull with this cable only) or «Несколько работ» (`none`); the form over the card, the card stays and shows the new row when the data comes; a day off → `todayBlocked`, no form.
4. «➕ Добавить работу на эту точку» leaves the card open under the form too.
5. KI-36: `pointCard` leaves the empty blocks out before `replaceChildren` (rule 9); look through the other calls of `replaceChildren` with a block that may be `null`. `KNOWN_ISSUES.md`: KI-36 fixed.
6. Guide, tour, translations, header comments, `node tools/code-map.mjs`.
7. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 420 px: a work and a pull of one cable recorded from the card, several works for chosen points, «сделано / не сделано» from the panel, a day off refuses, no «null» under any card.

## Tests to add

`tests/remaining-record.test.js`: a work, a pull of one cable, a legacy stage.

## Owner check

On the NAS copy. These write real records into today's report: try on one or two points and remove the records after.
1. Open a point card with an «осталось» row and tap it: the form opens with that work; after saving, the card shows the work done.
2. «Точки» → «☑ Выбрать», choose two points, «➕ Работа на выбранные (2)».
3. «✔ Работы: сделано / не сделано (2)» on the same two points.
4. Look at the cards: no word «null» anywhere.

Wrong: the card closes after saving, or the form opens with other works than the row.
