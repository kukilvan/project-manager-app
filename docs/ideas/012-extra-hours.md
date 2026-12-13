# Idea 012: Extra hours of a day, in the daily and month reports

Status: done — quick fix «Правка: дополнительные часы» (no stage), checked by the owner 2026-12-13
Added: 2026-12-13

## Why

The owner sometimes works longer than the normal day and bills it as overtime («шаот носафот», שעות נוספות). Today there is no place for these hours: the owner has to remember them and add them to the month report by hand. They want to record them on the day with a few taps and find them in «Отчёт за месяц» by themselves.

## Scenario

1. «Отчёты» → today's day → «✏️ Изменить день».
2. The field «Дополнительные часы» shows `[−] 0 часов [+]`. The owner taps «+» three times: `1.5 часа`.
3. Another way: a tap on the number opens the app's own number keypad; the owner types `1.5` and taps «✓ Ввод».
4. «Сохранить». The day screen's report texts now have the hours at the end of the line with the place: «Мегасон Модиин сам — +1.5 часа шаот носафот».
5. In the list of days the line under the date reads «записей: 5 · доп. часы: +1.5».
6. At the end of the month: «📅 Отчёт за месяц». Each day with extra hours has the same addition, the text ends with «Всего: +12.5 часа шаот носафот», the card on top reads «Дней: 20 · доп. часы: +12.5». The owner copies or sends the text as today.

## Behaviour

**The field in the day form** (`dayForm` in `src/app/views/doh.js`; the same form for «Новый день» and «День»), after the helper and object fields, before the comment:

```text
Дополнительные часы
[ − ]   [ 1.5 часа ]   [ + ]
```

- «−» and «+» change the number by 0.5, from 0 to 24; at 0 «−» is disabled, at 24 «+» is disabled. The buttons are big enough for a thumb; fast taps do not zoom the page.
- The middle is one button: the number and its word. A tap opens the keypad.
- The word follows the number by the usual Russian rule, also for a month's total: 1, 21, 31 — «час»; 2–4, 22–24, 32–34 and every fraction — «часа»; 0, 5–20, 25–30, 111 — «часов».
- The number is written with a dot, without «.0»: `1`, `1.5`, `5`.
- The value is saved with the day by «Сохранить»; closing the form saves nothing.

**The keypad** — a window «Дополнительные часы» over the form, the look of the meters keypad of «Протяжки» (`numpad` in `src/app/views/pullview.js`): a big number on top, keys 1–9, then `.` `0` `⌫`, and «✓ Ввод» over the full width. The system keyboard does not pop up.

- It opens showing the current number; the first digit replaces it, «⌫» edits it.
- One dot at most; at most two digits before the dot and two after. On a computer the physical keys work too: digits, dot or comma, Backspace, Enter.
- «✓ Ввод» rounds to the nearest 0.5, halves up (1.2 → 1, 1.25 → 1.5, 1.3 → 1.5, 0.2 → 0), puts the number into the field and closes the keypad. An empty number is 0.
- More than 24: the toast «Не больше 24 часов», the keypad stays open.
- ✕ closes the keypad without changing the field.

**The addition in the report texts** — at the end of the line with the place, only on a working day with more than 0 hours:

| Language | Text | Word |
|---|---|---|
| Russian | ` — +1.5 часа шаот носафот` | час / часа / часов as above |
| Hebrew | ` — +1.5 שעות נוספות` | up to 1 hour — `שעה נוספת`, more — `שעות נוספות` |
| English | ` — +1.5 overtime hours` | exactly 1 — `overtime hour`, else `overtime hours` |

In the Hebrew text a left-to-right mark (U+200E) stands before «+»: without it the right-to-left line shows `1.5+`.

Where it appears: the daily report in all three languages (`doh`), the month's list of working days (`dohTop`) and the one-line header (`dohHeader`) — one place in the code, `headerParts`.

**«Отчёт за месяц»** (all projects together, text in Russian as today):

```text
Рабочие дни за декабрь 2026

10.12.2026
Мегасон Модиин сам

11.12.2026
Мегасон Модиин сам — +1.5 часа шаот носафот

Всего: +1.5 часа шаот носафот
```

- The last line is the sum of the days in the text; with no extra hours in the month it is not there.
- The card on top: «Дней: 20 · доп. часы: +12.5», with days off «Дней: 20 · выходных: 1 · доп. часы: +12.5»; without extra hours as today.

**List of days in «Отчёты»**: « · доп. часы: +1.5» after the count of entries («пока без записей · доп. часы: +1.5» for a day without entries), before the author's name.

**Excel export**, sheet «Дни и работы»: a last column «Доп. часы», filled on the first row of the day only, so the column can be summed.

## What changes in existing behaviour

- The day form has one more field.
- Report texts of days with extra hours get the addition; every text without extra hours stays exactly as it is today, character for character.
- «Отчёты» and «Отчёт за месяц» show the hours as above; the export has one more column.

## Data and external services

- `days` documents get `extraHours`: a number, a multiple of 0.5, above 0 up to 24; 0 is saved as `null`. Missing or `null` — no extra hours. No migration.
- No external service, no new collection, no Firestore rules, nothing new for PocketBase: a day is stored, backed up and restored as a whole document. History and rollback work as for every field of the day.

## Edge cases

- A day off has no field: it is hidden while «🌴 Выходной» is on. A working day with hours turned into a day off keeps `extraHours` untouched, like the helper fields; it is not shown and not counted until the day is a working day again.
- A day without entries but with extra hours: its report has the addition, the month counts it.
- Two projects with a working day on one date: each day has its own hours, the month sums both.
- A day moved to another date or month takes its hours along.
- Deleted days and days of archived or deleted projects are left out of the sum, as they are left out of the text.
- «Новый день» on a date that already has a day opens that day; what was typed in the form is not saved, as today.
- The sum is rounded like the other figures (`round2`), so fractions never show a long tail.
- No network: saved on the phone and sent later, like every change of a day.
- A wrong value in the data (text, negative): treated as no extra hours.

## Out of scope

- Start and end times of the day, automatic counting of overtime, overtime rates (125 %, 150 %), money.
- Separate hours for the helper.
- The management sheet, «⏱ Простои по виновникам», works measured in time («Время»): extra hours are not added to their minutes.
- A quick way to enter the hours outside the day form.

## Decisions

- Whole numbers without «.0», the word by the number — owner.
- The month's total both on the screen and in the text — owner.
- The addition also in the daily report texts, in the line with the place — owner.
- The app's own keypad, as for the meters, with a dot key — owner.
- Typed numbers are rounded to 0.5 — owner.
- The hours in the list of days — owner.
- One quick fix instead of a stage, the very next one — owner, on the agent's advice: one field of the day and its texts, no migration, every choice is made here.
- Hidden, not erased, on a day off — agent: the same as the helper fields, so a wrong tap loses nothing.
- At most 24 hours — agent: more is a typo.
- One number per day, not per person — agent: the report is the owner's, one per day.
- The rules (word, rounding, texts, sum) are pure functions in `src/domain/`, the keypad is a window of its own — agent: the meters keypad is tied to points and the drawing and has no dot, so it is not rebuilt; only its look is repeated.

## Owner check

On the NAS copy («Проекты дом»), after the build check:
1. «Отчёты» → any working day → «✏️ Изменить день». «Дополнительные часы» shows «0 часов». Tap «+» three times: «1.5 часа». «−» once: «1 час». «+» once: «1.5 часа».
2. Tap the number: the keypad opens. Type `2.3`, «✓ Ввод»: the field shows «2.5 часа». «Сохранить».
3. The day's Russian report has «— +2.5 часа шаот носафот» at the end of the second line, the Hebrew one «— +2.5 שעות נוספות» with the plus before the number.
4. «← Все дни»: the day's line has «доп. часы: +2.5».
5. «📅 Отчёт за месяц»: the same addition on that day, «Всего: …» at the end of the text, the sum on top. Days without extra hours look as before.
6. Set the hours back to 0 if they were a test: the additions disappear everywhere.

## Tests

- The word for 0, 0.5, 1, 1.5, 2, 5, 11, 21, 22, 24, 31, 111; the Hebrew and English forms for 0.5, 1, 1.5.
- Rounding of typed values: 1.2, 1.25, 1.3, 0.2, empty, comma instead of a dot, more than 24.
- `doh` in three languages, `dohTop` and `dohHeader` with extra hours; with 0, `null`, missing and wrong values the texts equal today's.
- A day off with `extraHours`: no addition, not in the sum.
- `workdaysReport`: the addition, the total of several projects, no total line without extra hours, deleted days and other months left out.
- The export: the column, filled once per day.
- The existing tests of `tests/dayoff.test.js` and `tests/domain.test.js` pass unchanged, except the export header if a test lists it.
- Translation coverage: the new UI strings in English and Hebrew; the report words go to `src/i18n/not-ui.json` (`docs/coding-standards.md`, rule 12).

## Open questions for the stage

None for the owner. For the fix session: the in-app guide (`src/app/views/guide.js`) — the line about «✏️ Изменить день» and the section «Отчёт за месяц» get the extra hours; the custom form field follows rule 9 of `docs/coding-standards.md`; Enter in the keypad must not press the focused key or submit the form under it.
