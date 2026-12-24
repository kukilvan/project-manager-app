# Idea 028: Meters of cable — the exact sums, and an estimate for points not measured yet

Status: planned — stage 15, taken in by its description. The estimate is built only if it passes the check below.
Added: 2026-12-24

## Why

The owner has to tell their manager how much cable to order for the next part of the building. A ruler on the drawing does not help: turns, risers, loops at both ends. But the lengths the owner has already written for about a quarter of the building hold all of that, and the app knows where every point stands on the drawing.

Today the app shows one total of meters for all kinds of cable together («Проект»), and a pull shows the meters of each point without a sum.

## Scenario

1. «Ведомость» (idea 027) → the owner marks the next wing on the plan. «cat7: ≈ 1 850 м; 6005: ≈ 920 м. Померяно 12 точек из 58, остальное — прикидка, ошибка обычно до 15 %».
2. They round it up and tell the manager what to order.
3. In «🧵 Протяжки» the checklist says what this pull needs: «Всего: cat7 — 412 м, 6005 — 96 м».

## Behaviour

**The exact part** (needs no check):
- by kind of cable and by rack: pulled; measured but not pulled; how many points have no length;
- the sum of one pull by kind of cable. Meters are the length of the point times its cables of that kind.

**The estimate**, for points without a length:
- it learns from the points of the project that have a length and a place on the drawing;
- near measured points: from the neighbours of the same rack, corrected by the distance between them;
- far from them: many parts of the building repeat others in a mirror (the owner's remark; often, not always), so the app looks for a measured part with the same pattern of points, turned or mirrored, and takes its lengths;
- otherwise: the project's own relation between the distance on the drawing and the length;
- the screen always says how many points were measured, how many estimated, and the usual error found by the check. Estimated meters are never written into points, reports or tables.

**The check, before anything of the estimate is built** (the first thing the description does; the owner agreed on 2026-12-24):
1. Take a copy of the owner's data (the night copy; ask before taking it), in the scratchpad only.
2. Hide the lengths of a part of the measured points: whole areas and whole racks, not only single points, because the real use is a part of the building not measured yet. Mirrored parts are checked apart.
3. Estimate them from the rest, compare with the real lengths: the error of the sum for an area, and of a single cable.
4. The owner's limit: the sum is wrong by less than 20 %. Tell the owner the result in numbers, for typical and for the worst areas. Over the limit — only the exact part is built.

## What changes in existing behaviour

- The line «Метраж по точкам с длиной» on «Проект» is split by kinds of cable.
- The checklist of a pull gets the line with the sum.

## Data and external services

None. Everything is calculated from lengths, places and composition.

## Edge cases

- No measured points in the project or in the rack: no estimate, «Нет померянных точек — прикинуть не по чему».
- A measured point with a mistyped length (4 instead of 40): the estimate must not follow one odd number; the check shows such points, and the owner may correct them.
- Two drawings of different scale: points of one drawing are compared with each other; between drawings through the scale, if it is known.
- A point on another floor than its rack: the riser is in the measured lengths of that floor only.
- Points without a place on the drawing: counted as «без места», not estimated.
- A point of several cables of different kinds: each kind has its own meters, one length per point as today.

## Out of scope

- Routes, lengths and racks drawn on the plan (owner's «never»).
- The length of a single cable as a promise: the estimate is for sums.
- Which points of a pull the rest of a reel is enough for (owner, 2026-12-24: not needed).

## Decisions

- Try it on the owner's data first; under 20 % it is worth having — owner.
- Joined with the statement of devices: one area on the plan gives both — owner.
- Mirrored parts are used — owner's idea.
- Hiding whole areas in the check — agent: single points among measured ones are too easy and would flatter the result.

## Owner check

For a part that was measured later: compare the estimate with the lengths written down. The sums of a rack and of one pull against a calculator.

## Tests

- The sums: several cables, own cables of a point, points without a length.
- The estimate on made-up buildings: neighbours, a mirrored wing, a turned wing, one odd length, no data.
- Nothing estimated gets into a point, a report or a sheet.

## Open questions for the stage

- What reserve to add for an order, and whether to round to reels and boxes (their lengths).
- Whether a stock of cable is kept (idea 027).
