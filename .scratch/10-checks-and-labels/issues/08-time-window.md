Status: in review
Complexity: medium
Blocked by: —

# 08. Time is entered in hours and minutes

Done before ticket 04, although its number is later: it was added after the slicing (idea 015). «Время» and «⏱ Задержка: время» of the entry form open the app's own window with the boxes «часы» and «минуты» instead of the phone's keyboard. Ticket 04 uses the same field for the day's time of «Шилют».

## Spec sections

`docs/ideas/015-time-in-hours-and-minutes.md` is the spec of this ticket (all of it, except the field of the checks window). In the stage spec only § 6.3 is touched, by ticket 04.

## What to do

1. New pure module in `src/domain/` with its test: minutes → the two boxes, one key applied to the boxes (replacing, the move to the minutes, «▸», «⌫»), the boxes → minutes with folding, 0 → no time.
2. New view in `src/app/views/`: the field (a button with «Не указано» or the text of `dur()`) and its window, for `formModal` as a custom field and usable outside a form; the look of `hourspad.js` (`.padnum`, `.padgrid`), computer keys, no focus on a text field (`docs/coding-standards.md`, rule 9). Shared code with `hourspad.js` only if it makes both simpler; «Дополнительные часы» behaves as before.
3. `src/app/views/doh.js`: `minutes` and `delayMinutes` use the field, labels without «мин», the toast «Укажите время», the checks on save adjusted. When the fields are visible does not change.
4. The guide line about the type «Время» (`src/app/views/guide.js`); the comment of `dur()` in `src/domain/doh.js` («still entered in minutes»).
5. All new strings in English and Hebrew (rule 12), `node scripts/i18n-build.mjs`; `CONTEXT.md` — **Time window** loses «planned»; header comments; `node tools/code-map.mjs`.
6. Self-check and the push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 420 px: the owner check below; an old entry with 1500 minutes opened and confirmed without typing keeps 1500; time cleared with 0; «✕» changes nothing; a new entry split by cable kind keeps the delay time on its first entry only; Enter on a computer does not submit the form; dark theme and Hebrew.

## Tests to add

The list «Tests» of the idea: splitting, keys, «✓ Ввод», unchanged reports, month and export, translation coverage.

## Owner check

On the NAS copy, after the new build shows in «Проекты дом»:
1. «Отчёты» → «Сегодня» → «➕ Добавить работу» → «Время» → «Ожидание». The line «Время» says «Не указано». Tap «Сохранить»: «Укажите время».
2. Tap the line: the window with «часы» and «минуты». Tap `2`: «минуты» is framed by itself. `3`, `0`, «✓ Ввод»: «2 ч 30 мин».
3. Tap the line again, tap «минуты», `9`, `0`, «✓ Ввод»: «3 ч 30 мин».
4. «⏱ Задержка: время»: tap, «▸», `4`, `5`, «✓ Ввод»: «45 мин». «Сохранить».
5. The day's report shows «3 ч 30 мин» at the work and «45 мин» at the delay. Delete the test entry.
6. «✏️ Изменить день» → «Дополнительные часы» works as before.

Wrong: the phone's keyboard appears, or the report shows another time than the line.
