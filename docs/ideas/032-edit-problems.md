# Idea 032: Edit a problem, several of one kind on a point, a new problem from the form

Status: taken in — `.scratch/13-problems-pdf-photos/issues/10-edit-problems.md`
Added: 2026-12-26

## Why

The owner's remarks at the check of ticket 13.2:
- In the point card only the line «Кому: …» can be tapped, and nothing shows that it can; the problem and its description cannot be changed at all.
- A point should hold several problems. Problems of different kinds already stand side by side; a second one of the same kind silently replaces the description of the first.
- A problem that is missing from the drop-down list has to be added under «Ещё» → «Выпадающие списки», and then the way back to the point.

## Behaviour

- A tap on a problem in the point card opens the same window as marking, filled with what the problem has: the problem, the description, «Кому решать». «Сохранить» changes that problem. The card shows that the problem can be tapped.
- «⚠ Проблема» with a kind the point already has open adds a second problem when the description differs.
- The drop-down «Проблема» of the marking window has a line «➕ Новая проблема»: the form of the shared list opens with all its fields, and after «Сохранить» the new problem is chosen.

## Decisions

- Two problems of one kind with different descriptions, each on its own — owner.
- Where in the plan — left to the agent: a ticket of stage 13, done before the pieces of the plan, the PDF and the photos, which all attach to a problem.
