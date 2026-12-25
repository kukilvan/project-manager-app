Status: in review
Complexity: complex
Blocked by: 06

# 07. «Удалённое» and «Вернуть»; `mergedInto`

A second view of «Откат записей»: everything deleted in the project within the year, each with «↩ Вернуть», which puts it back with what belongs to it and asks when something is in the way.

## Spec sections

§ 0 (D12–D15), § 7.1 (the switch), § 7.5, § 7.6, § 7.7 (the undo of a deletion), § 8 (deleted twice, offline, two phones), § 10 (`deletedlist`, `merge`). Mockup `mockups/rollback-screen.html`.

## What to do

1. New `src/domain/deletedlist.js` (pure): `deletedList(data, now)` with the kinds, rows, order and limits of § 7.5; `returnPlan(record, data, ctx)` with every row of the table of § 7.6, the older merges by the rule of § 7.6.
2. The point merge marks removed points with `mergedInto` (D14, `src/domain/merge.js` and its dialog).
3. The writes of one return in one `repo.save` with action `restore`, the whole record without its deletion marks, the stored line of an entry (`snap`) left as it was; `syncJournal` and the stuck ports for entries and days (D15). Several questions about one record are one window.
4. The open fault an entry had closed stays open, with the message «У кабеля B19 есть открытая ошибка».
5. `history.js`: the switch «Изменения» / «Удалённое», the text kept when switching; filters «Что» and «Кто удалил»; 300 and «Показать ещё 300»; the line «Удалённое хранится год, потом стирается совсем»; «Удалённого нет»; the search of § 7.5. Works offline (built from `state.data`).
6. § 7.7: the undo of a deletion in «Изменения» goes through `returnPlan` with the same questions.
7. `CONTEXT.md` — **Deleted list** loses «planned»; guide (rule 8, the lines that tell how to get deleted things back), translations, header comments, `node tools/code-map.mjs`.
8. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 420 px: a point returned with its works; a point whose name is taken and one whose ports are taken; an entry of a deleted day; a day whose date is taken; a day off refuses; a problem mark of a deleted point refuses; the same through the undo in «Изменения».
- On a local PocketBase with a copy of the owner's data the list opens, and returning a record there leaves it complete.

## Tests to add

`tests/deletedlist.test.js`: kinds, order, the last 30 days, a record past the year; every row of § 7.6; a merged point by the mark and by the older rule, and an import that deleted everything at once, which is not a merge. `tests/merge.test.js`: `mergedInto`.

## Owner check

On the NAS copy. Before the check, make a backup: ☰ → Данные → «Резервная копия на Диск».
1. Make a test point «ZZ-1» with a work, delete it.
2. «Откат записей» → «Удалённое»: it is on top, with who deleted it and when. «↩ Вернуть»: the point is back with its work.
3. Delete a test entry of today and return it: it is back in the report.
4. Delete «ZZ-1» again, make a new «ZZ-1», then return the old one: the app offers «ZZ-1 (2)».
5. Delete the test points after.

Wrong: something comes back without what belonged to it, or a return changes other records.

## Decided while building

- `mergedInto` is a list of ids: the merge into singles keeps several points. A later ordinary deletion of the point drops the mark (`repo.remove`). A deleted day whose entries went into another day gets `mergedInto` too: this takes it out of the list.
- An older merge is told from an import by the other records deleted at the same millisecond: a merge deletes only points and journal rows.
- «Удалённое» knows no old names of points: they are in the history only, and the list is built without it. A row of an entry names its points, up to three.
- After the question the plan is made again; if the data has changed meanwhile, the new question is asked.
- Two more refusals: the day of an entry, or the point of a problem or a fault, is already erased for good.
- The undo of all changes of a member works as before, without the questions.
- `repo.save` leaves `snap` alone for every `restore`, not only for a whole record: the entries that go into another day are saved by one field.
- Found and not fixed: KI-37, KI-38.
- Checked on a local PocketBase with the data of 2026-12-25: 159 and 713 rows, each has a plan (86 older merges found, 546 taken names); after returns online and offline only the returned records differ, and the port of a returned label. The list opens in about 16 ms.
