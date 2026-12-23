Status: in review
Complexity: complex
Blocked by: 02, 03, 08

# 04. The window «Проверки/Шилют» and its one row in the day

The round itself: the window with the drawing of ready points, «ОК», «Шилют», «Дальше», undo and taking back; in the day the taps show as one line per work and result, with the field for the time of «Шилют». The fault window comes in ticket 05: until then «Ошибка» records a failed check without details.

## Spec sections

§ 0 (D3, D5, D8, D11), § 3 (all), § 6.3 (the day screen part), § 6.4, § 10 (the rows on no network, two phones, midnight, a new cable, ports already stuck, a removed or inactive work, the written time, the double tap, Hebrew), § 12. Mockup `mockups/checks-window.html`.

## What to do

1. «Точки»: «🧾 Что осталось» and «Проверки/Шилют» side by side (§ 3.1).
2. New `src/app/views/checkswindow.js` (§ 3.1–3.4, 3.8): filters, drawing choice with counts, the drawing, legend, the list of points without a drawing, the chosen point, «Порядок» (`pz.checksOrder`), redraw on data changes, all empty states. It uses the shared drawing module of ticket 03 and only calls `repo.save` with the ops of `checkrecord.js`.
3. The buttons, the line with «↩ Отменить», the move to the next point and its messages (§ 3.5–3.7); a day off; the 400 ms guard. «Ошибка» records «Не работает» and follows § 3.6.
4. The day screen (§ 6.4): one row per work and result for window entries, the list of cables with ✕, «⚠ данные изменились после записи», deleting the day; «Шилют 0 мин» with «Время не указано — нажмите, чтобы вписать» and the field (§ 6.3): labelled «Время за день», with the time window of ticket 08 (idea 015) instead of a number of minutes.
5. All new strings in English and Hebrew (rule 12), `node scripts/i18n-build.mjs`; `CONTEXT.md` — **Checks window** and **Window entry** lose «planned»; header comments; `node tools/code-map.mjs`.
6. Self-check and the push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 420 px: a round in both orders, a double point, undo, taking back of today's and of an earlier day's record, the refusal for a record not from the window, the end of a rack and of a type, the day's row and time, the report; dark theme and Hebrew.
- On a local PocketBase two browsers offline tap different cables of one point and then the same cable: both records stay, the same cable counts once (§ 10).

## Tests to add

The grouping of window entries into day rows, as a pure function with its test; i18n coverage. The rest of the rules are tested in tickets 02 and 03.

## Owner check

On the NAS copy, after the new build shows in «Проекты дом». The window writes real records into today's report: try on two or three points and take them back.
1. «Точки» → «Проверки/Шилют»: the drawing shows only the points ready for checking.
2. Tap a point, «ОК», then «Шилют»: the point turns green and the window moves to the next one. «↩ Отменить» brings it back.
3. A double point: each cable is pressed on its own.
4. «Отчёты» → today: one row for the checks and one «Шилют 0 мин»; tap it, enter 30 minutes («▸», `3`, `0`, «✓ Ввод»), «Сохранить», the report says «Шилют 30 мин».
5. Take the records back: press the pressed «ОК» and «Шилют» in the window.

Wrong: a point without both terminations is shown, the window jumps to a strange point, or the day lists every tap as its own line.
