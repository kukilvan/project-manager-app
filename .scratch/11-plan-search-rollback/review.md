Status: in review

# Stage 11. Plan, search and rollback — review

## What was reviewed

- Commits `16701bf..b05df8f` (from the last commit before the description of stage 11 to «✅ Checked by owner: Ticket 11.7»): all seven tickets of `.scratch/11-plan-search-rollback/issues/`.
- Code: what the stage changed in `src/`, the translations and the tests; docs: the spec, `CONTEXT.md`, `KNOWN_ISSUES.md`, the code map.
- Against `spec.md`, the tickets with their «Decided while building», and `docs/coding-standards.md` (rules 1–17). The code-review skill at effort high, two looks.

## Tests

- Start: 860/860 (Windows, Node 24).
- End: 862/862 (two tests added, one extended: F1–F3). `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` and `node tools/ru-comments.mjs` pass.

## Verified by running

- **The owner's data.** The backup of 2026-12-25 (297 and 719 living points), the real domain code: every point is found by its own name; 4,094 beginnings of names and ports compared with the old search (this found F1). All 159 and 713 deleted records returned one after another: every one came back or was refused with a reason, no two points of a rack with one name, no two days of one date. One of the three deleted cable faults there was a case of F2.
- **A local PocketBase with that backup**, NAS build, 420 px: «Откат записей» by a name, by a word, by a name with a word; two requests per search of a point.
- **The app**, `?mem=1&memPlan=1`, 420 px: the search on the plan (one point, several, another drawing, no place, missed, similar), «‹» «›», the height of the drawing; «Удалённое»: a taken name, an entry and a day into another day, the stuck port back; Hebrew: the funnel, the choice, the plan with its three windows, «Откат записей» — no Russian text left except the name of a door configuration.
- **The fixes** in a new build: F1 and F2 in the app; F3 by a test only.
- **Not verified here:** the iPhone, the speed of the search on the NAS itself, the Firebase copy (read only), light theme and 375 px (looked at in the tickets).

## Findings

- **F1** — «U38» on «Точки» found nothing; before the stage it showed every point of the panel. `readPart` in `src/domain/pointsearch.js`. **Fix now:** a whole panel is found, after racks and names; on every screen with the search; a test; spec § 3.2.
- **F2** — A deleted cable fault could be returned next to a newer open one, so the cable stood twice in «Проверки с ошибками» and in the management sheet. `returnPlan` in `src/domain/deletedlist.js`. **Fix now:** «У кабеля B19 уже есть открытая ошибка», nothing is written; a test; spec § 7.6.
- **F3** — «Импорт данных (замена всего…)» deleted records without clearing an old `mergedInto`: such a day would be missing from «Удалённое», such a point called merged. `runImport` in `src/app/views/import.js`. **Fix now:** the mark is cleared, as `repo.remove` does; a test.
- **F4** — An entry deleted before a point merge comes back on the removed points. **Defer KI-37:** needs the mapping by cable of `mergeOps`; three rare steps in one order; the work is easily added by hand.
- **F5** — «Время за день» of «Шилют» is empty after a return into another day of the date. Confirmed by running. **Defer KI-38:** very rare, and the report adds up rightly until a time is typed again.

No fix-round finding.

## Wishes for later stages

- After some days of use look in «Журнал событий» for «Поиск в истории (PocketBase): …»: when ten points take longer than 3 s on the NAS, lower `SEARCH_IDS` in `src/app/pb/reader.js` (spec § 9).
