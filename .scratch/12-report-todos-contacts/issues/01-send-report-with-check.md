Status: in review
Complexity: medium
Blocked by: —

# 01. Sending the report: the share window, the check, filling gaps; KI-39

«➡️ Отправить» opens the phone's share window with no command made by hand, a report with a gap is shown first and the gap is filled on the spot, and a work deleted from the list keeps its name.

## Spec sections

§ 0 (D11–D13), § 1 (all), § 8 (the first two rows), § 10 (the report and KI-39 texts). Mockup `mockups/report-send.html`.

## What to do

1. **Try the share window first** (§ 9, not checked): a long Russian and a Hebrew text from the icon on the owner's iPhone can only be checked by the owner, so it is the first step of the owner check.
2. New `src/app/share.js`: `shareText(text)`, the table of § 1.1, called inside the tap with nothing awaited before it. «➡️ Отправить» of the day (three languages) and of «Отчёт за месяц» become buttons that make the text at the tap. `shortcutUrl` and the link to «Doh» go away, the module header of `views/doh.js` with them.
3. New `src/domain/reportcheck.js` (pure): `reportGaps(day, ctx)`, the kinds, lines and order of § 1.2.
4. New `src/app/views/reportcheck.js`: the window «Проверьте отчёт» of § 1.3, recounting from the data, green lines, «Всё исправлено».
5. Filling gaps (§ 1.4): the window «Длина кабеля, м»; D12; the time window of `timeField` for `time` and `delay`; `dayTimeOps` for «Шилют» of the checks window; `meters` opens the entry form.
6. KI-39 (§ 1.5): `ctx.goneWorks`, `workOf(ctx, id)` in `src/domain/context.js` in every place listed there (`views/doh.js` has a local `workOf`: rename or replace it); an erased work; `changedSince(e, ctx)` → `''`, `'data'`, `'gone'`; `goneSeen` and «⚠ работа удалена из каталога».
7. `KNOWN_ISSUES.md`: KI-39 fixed. `CONTEXT.md`: **Report check** loses «planned». Guide: «Отправить» without «Doh», the check. Translations, header comments, `node tools/code-map.mjs`.
8. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 375 and 420 px, Russian and Hebrew, dark and light: `mockups/report-send.html` walked through — each kind of finding, its fix, the green line, «Всё исправлено», «Отправить всё равно», «✕».
- A day with a deleted work shows its name and the red line; «✔ Принять новые данные» removes the line.
- No `shortcuts://` link is left in `src/`.

## Tests to add

New `tests/reportcheck.test.js`: every line of § 1.2, both sides; several cables, a cable counted by points, a deleted point, length 0, a point in two entries, a day off, «Шилют» with and without the day's time. `domain.test.js`: a deleted and an erased work in three languages, `changedSince` with `gone`, accepting it, a returned work.

## Owner check

On the NAS copy, on the iPhone from the icon:
1. A day without gaps: «➡️ Отправить» opens the phone's share window at once; the text arrives in WhatsApp as it is on the screen. Then «Отчёт на иврите» and «Отчёт за месяц» the same way.
2. A pull with a point without a length: «➡️ Отправить» shows «Проверьте отчёт»; tap the line, write the metres, «Сохранить»: the line turns green, the day does not turn red.
3. «Отправить всё равно» with a gap still sends; «✕» sends nothing.
4. In the older project, the report of 2026-11-08 has the name of the work instead of «undefined 2 undefined».

Wrong: the share window does not open, the report is empty or cut, or a fixed gap comes back.
