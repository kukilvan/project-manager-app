Status: in review
Complexity: complex
Blocked by: —

# 01. A cable has its own state: the data for faults, the statuses, KI-30

The data side of the stage, with no new screen: the subcollection `cableFaults`, the state of every cat7 cable, statuses computed per check work. A failed cable check is no longer hidden by a later check of another work (KI-30).

## Spec sections

§ 1 (all), § 2.2, § 2.4, § 10 (the rows on a renamed point, a point that gets or loses a cable, a deleted point, «Откат записей», points merge), § 11 (the PocketBase row), § 12, § 13 (`KNOWN_ISSUES.md`, `CONTEXT.md`), ADR 0025.

## What to do

1. New pure module `src/domain/cablefaults.js`: `cableStates(rows, faults, n)` (§ 1.2) and the rule that finds the cable check work and the label work of a point (§ 1.1), if it fits there without imports from `compose.js` or `status.js`; else a place next to them. No work id is named. Export from `src/domain/index.js`.
2. `buildContext`: journal rows get `idx`, `at`, `entryId`; the context gets `faultsByPoint` (§ 1.2).
3. `composedInfo` and `pointInfo` (§ 1.3): the cable check task is done when every cable has a state; `badWorks`, the latest row per work, legacy points too; `checkResult`; `cables7` cached by `infoOf`; `workApplicable` and `isDoneFor` offer «Проверка» again only for a work in `badWorks`.
4. Every list of § 2.4: `COLLECTIONS`, `IMPORTABLE`, `COLLS`, `COLL_NAMES` («Ошибка кабеля») and `describe`, `NEED`, the context. No migration, no schema step, no change of the Firestore rules.
5. Merge of points (§ 10, row «Points are merged»): `portIdx`, `portQty`, `shStuck` and faults move by cable in `src/domain/merge.js` and `src/app/views/pointmerge.js`, for «Поклеил» entries too; two open faults on the kept cable: the newer stays open.
6. UI strings translated into English and Hebrew, `node scripts/i18n-build.mjs`.
7. Docs: `KNOWN_ISSUES.md` — KI-30 fixed; `CONTEXT.md` — **Cable index** loses «planned»; header comments; `node tools/code-map.mjs`.
8. Self-check and the push to `main` as the workflow says.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- On a real local PocketBase a `cableFaults` record is written through `POST /api/pm/save`, read back after a reload and seen by a second member (spec § 11 left this to this ticket). The walk of two phones offline with taps is in ticket 04: there is nothing to tap before it.
- A camera with a failed cable check and a later good aiming is «Неисправна», and the reverse; the statuses of points without a failed check are the same as before.
- A backup made before the stage imports as before; one with faults exports and imports them.

## Tests to add

From § 12:
- `tests/cablefaults.test.js` (new): every rule of § 1.2; same-day order by time; a failed whole-point row with a fault of one cable.
- KI-30 both ways, composite and legacy points.
- `merge`: singles into a double and a double into singles move `portIdx`, `portQty`, `shStuck` and faults by cable; the two-open-faults case.
- Backup and import with `cableFaults`; the PocketBase server test with a `cableFaults` record; i18n coverage.

## Owner check

On the NAS copy, after the new build shows in «Проекты дом»:
1. The plan colours and the numbers on «Проект» are the same as before.
2. Take a camera whose cable check is not recorded yet. Record «Проверка кабеля Fluke» with the result «Не работает», then «Кивун камер» with «Работает». The point stays «Неисправна» and red on the plan.
3. Delete both entries from today: the point looks as before.

Wrong: the point turns «Проверена» after step 2, or other points changed their colour.
