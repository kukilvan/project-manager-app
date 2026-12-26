Status: in review
Complexity: medium
Blocked by: 04

# 05. The PDF in the folder «Для руководства», made every night

A tick «Список проблем (PDF)» keeps `תקלות פתוחות.pdf` with all open problems in the management folder; «🔄 Обновить всё сейчас» makes it, and the night job makes it anew.

## Spec sections

§ 0 (D14), § 3.2 (rooms in the night job), § 3.4 (the job uses the pieces set by hand), § 4.2, § 6 (all), § 11 (the Firebase copy), § 13.

## What to do

1. The box «Список проблем (PDF)» on the folder's card with its line of state and the sentence about who sees it; `project.managers.problems = { on, fileId, hash, at, error, server }`.
2. «🔄 Обновить всё сейчас»: `putNumbered` (kind `managers`), shared with the server for writing, every drawing used for reading.
3. `updateProjectProblems` in `scripts/server-tables-lib.mjs`: a project with the box on is read every night; the fingerprint of § 6 with Israel's day while problems are open; «без изменений»; the result by `setProject`; an error of this file does not stop the others.
4. `nas-jobs.zip` carries what the job now needs (rooms, the PDF, the Hebrew font): `scripts/nas-pack.mjs` and its test.
5. Guide, translations, header comments, `node tools/code-map.mjs`. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- The job's code, run in a test with a fake Drive, makes a file from a project with a drawing, then says «без изменений» the same day and makes it anew the next day.
- After the push `node tools/nas-live.mjs` is green.

## Tests to add

The tables tests: the box off, the same day twice, the next day, a solved problem, a moved piece, no open problems, an error of this file alone.

## Owner check

On the NAS copy:
1. «Проект» → the folder «Для руководства»: tick «Список проблем (PDF)», «🔄 Обновить всё сейчас».
2. «Открыть папку»: the file `תקלות פתוחות.pdf` is there, with every open problem.
3. The next morning: the line under the box shows the night's time, and the file says «עודכן» with today's date.

Wrong: no file, yesterday's date in the morning, or the sheets and drawings of the folder stop updating.

## Not verified before the owner

The real Drive and the first night run on the NAS.
