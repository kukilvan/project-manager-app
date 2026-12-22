Status: in review
Complexity: medium
Blocked by: 06

# 07. Faults in the management sheet, the night job, the guide

The management sees each fault in Hebrew in the column «בעיה». The guide in the app describes the whole round.

## Spec sections

§ 0 (D9, D10), § 8 (all), § 9 (the guide), § 10 (Hebrew), § 11 (the Hebrew row: not checked in Google Sheets itself), § 12, § 13.

## What to do

1. `faultLine(fault, lang)` for every row of § 8, Hebrew and Russian; the column «Проблема» gets the open problems, then the open faults in cable order, then the failed checks without details; «Результат проверки» says «не работает» for any faulty point. Row colour and status do not change; `STYLE_V` stays 9.
2. The night job: the sheet text and the change check see `cableFaults` (`scripts/server-tables-lib.mjs`, `scripts/nas-jobs.mjs`); a new fault alone rebuilds the sheet.
3. The guide (§ 9): «Шаг 6. Проверка», «Шаг 7. Шилют», «Что осталось», «Отчёт за день», «Статусы точки», in Russian, English and Hebrew. The tour does not change.
4. ADR 0025: status `accepted`; `CONTEXT.md` has no «planned» left for this stage; header comments; `node tools/code-map.mjs`.
5. Self-check and the push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- On the test data the sheet rows carry the fault lines in order; a project without faults gives the same sheet as before; a second night run with nothing changed writes nothing, a new fault writes.
- Unverified by the session: the text in the owner's real Google Sheet (`?mem=1` cannot drive it); it is the owner check.

## Tests to add

Every row of § 8 in both languages (`tests/cablefaults.test.js`); the report sheet with faults and «не работает»; `server-jobs`: the sheet text and the change check.

## Owner check

The full round, on the NAS copy, after the new build shows in «Проекты дом»:
1. «Проверки/Шилют»: a few points in the order «По названиям одного типа», a few «По ближайшим».
2. A fault on one cable of a double point; later «✔ Решено».
3. The report of the day: the checks as one number per work, without results.
4. Before «Решено», press «🔄 Обновить всё сейчас» in ☰ «Ещё» → «Для руководства» and open the sheet: in the column «בעיה» the fault of this cable, the numbers in the right order («1-6», not «6-1»). Refresh again after «Решено»: the line is gone.

Wrong: no line in the column, reversed numbers, or other rows changed.
