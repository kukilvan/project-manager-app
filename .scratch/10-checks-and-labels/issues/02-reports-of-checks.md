Status: in review
Complexity: medium
Blocked by: 01

# 02. Reports count checks by cable and show no result

The reports and the Excel export get ready for a day of many small entries: a report never says «(не работает)», checks are counted by cable, the time of «Шилют» recorded by the window is reported even when it is zero. The window that writes such entries comes in ticket 04; the grouped row of the day screen and the field for the time are there too.

## Spec sections

§ 0 (D3, D4, D5), § 2.1 (the shape of a window entry and of the time entry), § 6.1, § 6.2, § 6.3 (the report and month part), § 6.5, § 10 (the rows on a deleted point, the same cable on two phones, the written time with no labels left), § 12.

## What to do

1. `src/domain/doh.js`: `entryLine` stays the text in the app and in `snap`; new `reportLine` without the result; `doh`, `dohLines` and the group line use it in Russian, Hebrew and English; `mergeKey` loses `result` (§ 6.1).
2. `checkUnits(entry, ctx)` and the day count by different units (§ 6.2): entries with a note, minutes, culprit or delay keep their own line.
3. `src/domain/month.js`: `monthSummary` adds the same day counts.
4. The time of a label work measured in minutes (§ 6.3): a line with window entries always prints the sum of the minutes, zero too, the day's time entry and ordinary entries of the day included; lines without window entries are as today. A label work measured in pieces prints the number of ports.
5. `src/domain/export.js` (§ 6.5): «Дни и работы» — one row per work and result for the window entries of a day; «История по точкам» — the work name with the cable.
6. UI strings translated, `node scripts/i18n-build.mjs`; header comments; `node tools/code-map.mjs`.
7. Self-check and the push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- On a copy of the owner's backup the check counts of every day are the same as before (§ 11: 14 = 14, 36 = 36), and the report text of days without «Не работает» is unchanged.
- The day and month reports, and their copy and send buttons, show no result in three languages; an old failed entry does not show «⚠ данные изменились после записи».

## Tests to add

`tests/checkreport.test.js` (new), from § 12: no result in three languages; the day count, a cable failed and checked again on one day counted once, on two days twice; a line of its own for a note; «Шилют» of the window with zero and with written time, next to an ordinary entry; an old «Шилют» entry without minutes unchanged; the month; `snap` of an old failed entry; the two Excel sheets.

## Owner check

On the NAS copy, after the new build shows in «Проекты дом»:
1. Open the report of two or three old days with checks and «Отчёт за месяц»: the lines and numbers are as before.
2. Record a check with the result «Не работает» into today. The row of the day says «(не работает)», the report text (copy it and paste anywhere) does not.
3. Delete that entry.

Wrong: the numbers of an old day changed, or «(не работает)» is in the report text.
