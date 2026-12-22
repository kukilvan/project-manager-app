Status: in review
Complexity: complex
Blocked by: 01

# 03. The rules of the round, the operations of a tap, the shared drawing module

Everything the checks window needs that is not a screen: which points it shows and in what colour, which point comes next, what one tap writes and how it is taken back, and the drawing code taken out of the plan window so that both can use it. The test drawing gets points ready for checking.

## Spec sections

§ 0 (D1, D2, D8, D12, D13), § 2.1, § 2.5, § 2.6, § 3.2, § 3.3, § 3.5 (what each tap and each take-back writes), § 3.6 (the undo), § 3.7, § 5 (row «a fault of a cable the point no longer has»: solving records no check), § 9 (`testplan.js`), § 10 (the rows on two phones, midnight, a deleted day, ports already stuck, a removed or inactive work), § 12, ADR 0025.

## What to do

1. New pure module `src/domain/checkround.js`: `readyForCheck` (§ 3.2), `checkItem` with the colours and `dealt` (§ 3.3), `nextPoint` in both orders with skipped points, and what is left for the messages of § 3.7.
2. New pure module `src/domain/checkrecord.js` (§ 2.6): `okOps`, `faultOps`, `labelOps`, `solveOps`, `takeBackOps`, `removeFaultOps`, each returning `{ ops, undo }`; the fixed ids of § 2.1, the day id `d<date>` (D8) and a random one when that day was deleted; the time entry `<dayId>_<workId>_time`. `takeBackOps` removes only window records and says why it cannot otherwise (§ 3.5). Undo refuses a record changed by someone else (§ 3.6).
3. `releaseChecks(entries, onlyPoints)` (§ 2.5) at every place that calls `releasePorts` today and in «Откат записей» when it undoes the creation of an entry.
4. Move the drawing, tap and drawing-opening code from `src/app/views/planmodal.js` into a shared module (D13). The plan looks and works as before; `pullview.js` and other users keep working.
5. `src/domain/testplan.js`: the five points of § 9, with their pull, terminations, `shHave` and the fault on B-05; fix the caption count in its test and the point count in the `PROJECT_CONTEXT.md` gotcha.
6. Header comments; the architecture section of `docs/code-map.md` gets the new modules; `node tools/code-map.mjs`.
7. Self-check and the push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 420 px the plan opens, zooms, keeps its place, opens a point, asks on a shared mark, toggles layers, «📍 На чертеже», «🚪 Двери» and point assignment work; «Протяжки» still shows its drawing.
- Deleting an entry, a day or a point out of an entry reopens the faults that entry had closed; deleting a failed check closes nothing.

## Tests to add

- `tests/checkround.test.js` (new): `readyForCheck` (composed, intercom with a missing 6005, legacy, open fault of a point not ready), `checkItem` colours and shared marks, `nextPoint` in both orders, skipped points, the end of a rack, of a type and of a drawing, points without a rack.
- `tests/checkrecord.test.js` (new): every operation and its undo; two offline orders of writes give the same state; taking back only the window's records; a fault reopened with its record; the day id and a deleted day.
- `testplan` caption count 16 → 21.

## Owner check

Nothing new is visible. On the NAS copy, after the new build shows in «Проекты дом»: use «🗺 План» as usual — open it, zoom, tap a point, a mark with two points, switch the drawing and the layers, «📍 На чертеже» from a point card.

Wrong: the plan opens differently, forgets the place, or a tap does nothing.
