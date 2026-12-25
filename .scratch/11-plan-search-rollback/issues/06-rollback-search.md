Status: in review
Complexity: complex
Blocked by: 03

# 06. «Изменения» with the search, what changed, «Показать ещё»

«Откат записей» gets a field: a point name shows everything that ever happened to the point, a word finds records by their text. Every row of a change says what changed. The switch «Изменения» / «Удалённое» comes with ticket 07.

## Spec sections

§ 0 (D8–D11), § 7.1–7.4, § 7.7 without the return of a deletion (ticket 07), § 8 (a point renamed twice), § 9, § 10 (`historysearch`, `findHistory`). Mockup `mockups/rollback-screen.html`.

## What to do

1. New `src/domain/historysearch.js` (pure): `changedFields(coll, before, after)` (§ 7.2), which events belong to a point (§ 7.3 rule 2, pulls by D10, journal rows made by an entry left out), the words of rules 3–5, old names from the label changes.
2. `repo.findHistory(pid, query)` → `backend.findHistory?.()`; a backend without it filters `loadHistory(pid, 0, HIST_MAX)` on the phone; returns `{ rows, from, cut }`. On PocketBase (`pb/backend.js`, `pb/reader.js`) the GET filters of § 7.4: ten ids at a time, one request after another, values through `pb.filter`, 6 s a request, the phone answer when one fails, the answer of an older search dropped; every row is checked again on the phone. No migration, no hook.
3. On Firestore the search runs on Enter, and the loaded events are kept until the screen closes (rule 6).
4. `history.js`: the field «Точка или слово из записи»; «Показать ещё 300»; with a search the period, the member and the undo of a member's changes are hidden, with «С поиском показано всё время, а не выбранный период»; more than 40 points → the message of § 7.3; the source texts of § 7.3.
5. § 7.7: the second sentence of the undo question when the record was changed later.
6. Time ten ids on the NAS; if a request takes longer than 3 s there, lower the number of ids in a request.
7. Guide, translations, header comments, `node tools/code-map.mjs`.
8. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- On a local PocketBase with a copy of the owner's data: the events of a point match what the backup holds, a renamed point is found by each of its names, more than 40 points asks to narrow, the server down → the phone answer with its text.
- A member of another project gets nothing.

## Tests to add

`tests/historysearch.test.js`: the events of a point in every collection, a pull that did and did not change for it, an old name, words, the changed fields. `tests/pb-read.test.js` and `pb-server.test.js`: `findHistory` against a fake and a real PocketBase, a member of another project gets nothing, the fallback to the phone.

## Owner check

On the NAS copy, ☰ → Проект → «Откат записей»:
1. Type the name of a point: its changes over all time, newest first, each saying what changed («длина: 38 → 41»).
2. A point you once renamed: found by the old name too.
3. A word from a record, such as a work name: the records with it.
4. Tap «↩» on an old change of a point changed later: the question warns that later changes will be lost. Press «Отмена».
5. Say how long the search took.

Wrong: a change you know about is missing, or other points' records appear for one point.
