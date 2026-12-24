# Idea 027: «Ведомость» — how many devices are still needed, and what is in stock

Status: planned — stage 15, taken in by its description
Added: 2026-12-24

## Why

The app knows of what devices every point is made, yet the owner counts readers, locks and magnets by hand before asking for material. They want the number at once: for the whole project, for the points already pulled, for a part of the plan they are going to work on.

## Scenario

1. «Ещё» → «🧮 Ведомость», right under «👔 Для руководства».
2. The table: «Коре картисим — нужно 40, есть 12, не хватает 28», and so on by device.
3. The owner switches «Только протянутые точки»: what is needed now, not for the whole building.
4. «▭ Область на плане»: they draw a frame around the next wing, add two points with a tap, «Готово». The table counts only these.
5. Material arrived: they tap «есть 12» and write 40. From then on the number goes down by itself with every recorded installation.
6. Before calling the storekeeper they look at «не хватает».

## Behaviour

- **What is counted:** devices of the points' composition (own composition, door configuration, type) whose installation is not recorded yet. «Нужно» is what is still to be installed, not the total; a tap on a row opens the points by rack.
- **Which points:** «Все точки» or «Только протянутые»; filters by rack, type, floor, door configuration (the funnel of idea 018); an area on the plan.
- **An area on the plan** is chosen with the plan's own selection: the frame and taps, several frames add up; the filters of the plan work too. The table says «Область: 34 точки» and offers to change or drop it.
- **«Есть»:** one number per device for the project, the count as of now. From that moment every recorded installation of the device takes one away; a removed record gives it back. Below zero: «есть 0» and a hint that more was installed than was written down. After a delivery the owner corrects the number to the present one.
- **«Не хватает»** = needed − in stock, never below zero.
- Cable rows with meters come from idea 028 and stand in the same table.

## What changes in existing behaviour

Nothing. A row on «Ещё» is added.

## Data and external services

- One small record per device: the number and the moment it was counted. What was used since then is calculated from the journal, so nothing is written at each installation and two phones cannot disagree.
- No external service.

## Edge cases

- A device without an installation work in the catalog (a data outlet): counted as needed until the point's last work is done; the description decides whether such devices are shown at all.
- An installation recorded today for a past day: it counts from the moment it was written, not from its day.
- An installation recorded in part («Установлено 1/3»): only the devices still open are needed.
- A door without a configuration, a point of a type without composition: a line «Без состава: 14 точек — посчитать нельзя», a tap opens them.
- Points without a place on the plan never fall into an area; the table says how many are left out.
- The number is corrected on two phones offline: the later one wins.
- A device renamed or removed from the project: its stock stays under the old name until it is deleted.

## Out of scope

- Marks «заказано» and «получено», a list for the storekeeper (owner, 2026-12-24: seeing what is needed is enough).
- Small parts such as keystones and boxes, and a record of what was spent (owner: not needed).
- Prices.

## Decisions

- The button under «Для руководства»; all points, only the pulled ones, or an area on the plan — owner.
- The list of what is there goes down by itself and is corrected by hand after a delivery — owner.
- «Нужно» counts what is left, with what is there next to it — agent.

## Owner check

On the NAS copy: the number of one device against a count by hand in one rack; the same for an area; write a stock, record one installation, see it go down, delete the record, see it back.

## Tests

- Counting: a type, a door configuration, an own composition, partly installed points, the filter «протянутые».
- The stock: used since the count, removed and edited records, a past day, below zero.
- An area: several frames, taps, filters.

## Open questions for the stage

- Whether the whole table can be sent as text through the share window (the owner did not ask for it).
- Whether cable has a stock too (meters on the reels): the same rule would work.
