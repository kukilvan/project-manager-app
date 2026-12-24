# Idea 019: Recording works from «Точки» and from the point card

Status: taken in — `.scratch/11-plan-search-rollback/description.md`, which changes it in places
Added: 2026-12-24

## Why

On the plan and in a rack the owner selects points and records a work on them. On «Точки» the same selection offers to change, rename, mark a problem or delete, but not to record a work. In the point card the works still left are listed, and a tap on one does nothing.

## Scenario

1. «Точки» → «☑ Выбрать» → several points → «➕ Работа на выбранные (5)»: the window «Несколько работ» with these points, as from the plan.
2. In a point card the owner taps «Хивут кистона · осталось»: the entry form opens with this work and this point, they save, the row turns green.

## Behaviour

- The selection bar of «Точки» has the plan's two buttons, first in the row: «➕ Работа на выбранные (N)» (`addWorksForPoints`) and «✔ Работы: сделано / не сделано (N)» (`editForm` of `src/app/views/journal.js`). Order, texts and behaviour are the plan's (owner: «вся логика и функционал должен быть такой же, как при выборе точек с плана»). The selection stays after saving, as on the plan.
- In the card every «осталось» row is a button. A tap does what «Что осталось» does with one ticked work and one point (`remainingPreset` in `src/domain/remaining.js`): a work → the entry form with it; a pull → the pull form for that cable. The rows look pressable.
- Everything goes to today's day, as from the plan.

## What changes in existing behaviour

Nothing is removed; two buttons and a tap are added.

## Data and external services

None.

## Edge cases

- Today is a day off: the usual message (`todayBlocked`).
- A legacy point without composition («осталось: Хивут» without a work): the tap opens «Несколько работ» for the point.
- Selected points that need different works: «Несколько работ» already shows for how many of them each work fits.
- The card opened over the plan, the checks window or a list: the form opens over it and returns to it.

## Out of scope

- Choosing another day than today (owner, 2026-12-24: not needed).

## Decisions

- The same logic as on the plan — owner.
- Both works buttons, not only «➕ Работа» — agent: the plan has both.

## Owner check

On the NAS copy: select two points on «Точки», record one work, see it in today's day and in both cards; tap an «осталось» row in a card and save; delete the test entries.

## Tests

- The preset for one task of one point: a work, a pull of one cable, a legacy stage.
- In the browser: the selection stays after saving; the card shows the new row at once.

## Open questions for the stage

None.
