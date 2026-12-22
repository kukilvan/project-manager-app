# Idea 015: Time is entered in hours and minutes on the app's own keypad

Status: planned — stage 10, taken in by its slicing
Added: 2026-12-22

## Why

Time is entered as one number of minutes on the phone's keyboard, while the report prints hours and minutes. The owner has to turn «two and a half hours» into 150 in their head. They want to tap the line, get a keypad inside the app, like the meters in «Протяжки», and type the hours and the minutes as they are.

## Scenario

1. «Отчёты» → «Сегодня» → «➕ Добавить работу» → type «Время», work «Ожидание». The line «Время» says «Не указано».
2. The owner taps the line. The window «Время» opens: two boxes, «часы» (chosen) and «минуты», and the digits under them. The phone's keyboard does not appear.
3. They tap `2`: the minutes are chosen by themselves. They tap `3`, `0`, «✓ Ввод». The line says «2 ч 30 мин».
4. For one hour and a half: `1`, then «▸» or a tap on «минуты» (the window waits after 1, it may be 10–19), `3`, `0`, «✓ Ввод».
5. Another way: «▸», `9`, `0`, «✓ Ввод» gives «1 ч 30 мин».
6. The delay of any work is entered the same way in «⏱ Задержка: время».
7. «Сохранить». The report reads as today: «Ожидание 2 ч 30 мин».

## Behaviour

**Where.** Every place where time is entered in minutes:

| Place | Label today | Label after |
|---|---|---|
| Entry form (`entryForm` fields in `src/app/views/doh.js`), `minutes` | «Время, мин» | «Время» |
| The same form, `delayMinutes` | «⏱ Задержка: время, мин» | «⏱ Задержка: время» |
| Checks window's time of «Шилют» (stage 10 spec § 6.3), not built yet | «Время за день, минут» | «Время за день» |

When each field is visible does not change.

**The line** is a button over the full width. Without time: «Не указано» in the muted colour. With time: the text of `dur()` in the UI language («45 мин», «2 ч», «1 ч 30 мин»). A tap opens the window.

**The window.** Its title is the field's name without the sign: «Время», «Задержка: время», «Время за день».

```text
Время                       ✕
  ┏━━━━━━━━━┓   ┌─────────┐
  ┃    1    ┃ : │   30    │
  ┗━━━━━━━━━┛   └─────────┘
     часы          минуты
   [  1  ] [  2  ] [  3  ]
   [  4  ] [  5  ] [  6  ]
   [  7  ] [  8  ] [  9  ]
   [  ▸  ] [  0  ] [  ⌫  ]
   [       ✓ Ввод        ]
```

- It opens with the current time split into the boxes (150 → 2 and 30), both empty without time. «Часы» is chosen; the chosen box has the accent border.
- The first digit typed into a box after it becomes chosen replaces its number. A box holds two digits; a third is ignored.
- Hours: after 0 or 2–9 typed as the first digit the minutes become chosen by themselves. After 1 the window waits: a second digit makes 10–19 and then the minutes become chosen; for exactly 1 hour the owner taps «▸» or «минуты».
- «▸» chooses the other box; a tap on a box chooses it.
- «⌫» removes the last digit of the chosen box; in empty minutes it goes back to the hours without removing anything.
- «✓ Ввод»: hours × 60 + minutes, an empty box counts as 0. Minutes over 59 are folded into hours: 0 and 90 → «1 ч 30 мин», 1 and 90 → «2 ч 30 мин». A sum of 0 clears the time: «Не указано».
- «✓ Ввод» with no key pressed since the window opened leaves the stored value exactly as it was.
- «✕» closes without changing the field.
- On a computer: digits, Backspace, Tab for «▸», Enter for «✓ Ввод». Enter must not press the focused button or submit the form underneath (as in `hourspad.js`).
- Hebrew: the boxes and the digits stay left to right, hours on the left; captions are translated.

**Saving.** A work measured in time saved without time: the toast «Укажите время» instead of «Укажите время в минутах»; the form stays open.

## What changes in existing behaviour

- The two number fields of the entry form become buttons with a window; the phone's keyboard no longer opens for them.
- 0 means «no time» instead of the error «нужно число больше нуля».
- Fractions of a minute can no longer be typed.
- 20 hours and more can no longer be typed in the hours box, because 2 already chooses the minutes. Accepted: one entry never lasts that long.
- Stage 10 spec § 6.3: the field of the day's time gets this window and the label «Время за день»; the rest of § 6.3 stays (empty or 0 removes the time entry).
- The guide (`src/app/views/guide.js`): «тип «Время»: укажите минуты» becomes «укажите часы и минуты».
- Not changed: report texts in three languages, «Отчёт за месяц», «⏱ Простои по виновникам», Excel (its columns stay in minutes), «Дополнительные часы», the meters keypad.

## Data and external services

No new data and no migration: `entry.minutes` and `entry.delayMinutes` stay whole numbers of minutes, empty when there is no time. No external services.

## Edge cases

- An old entry with 20 hours or more, or with a fraction of a minute: the line shows it as the report does; the window shows whole numbers; «✓ Ввод» without typing keeps the stored value.
- An old entry whose work is not measured in time but has minutes: the line is visible, as today, and can be cleared.
- Window opened and closed with «✕» many times, or a fast double tap on the line: one window, no change of the value.
- A text field was focused: its system keyboard closes when the window opens.
- Offline: no difference, nothing is sent until «Сохранить».
- Changing the work type after the time was entered: the time stays in the form, as today.

## Out of scope

- «Дополнительные часы» (idea 012): their own field with «−», «+» and steps of 0.5 stays.
- Quick buttons «+15 мин», «+30 мин», «+1 ч».
- Start and end times, a stopwatch.
- The unit «мин» of catalog works and the Excel columns.
- Other number fields (quantity, meters, length, ports).

## Decisions

- Two boxes, «часы» and «минуты», over the digits — owner (offered: digits in a row as on a microwave, ready numbers).
- Hours are chosen first — owner.
- The minutes become chosen by themselves after the hour's digit — owner (the agent advised a tap only).
- 90 minutes are folded into hours — owner.
- No quick buttons — owner.
- «Не указано» for an empty time — owner.
- «Дополнительные часы» stay as they are — owner.
- In stage 10, a ticket of its own before the checks window — owner (offered: the next quick fix, the first ticket, the last ticket).
- After 0 the minutes are chosen too — agent: no hour begins with 0.
- 0 clears the time — agent: otherwise there is no way to erase it.
- Minutes stay the stored unit — agent: reports, the month and Excel need no change and old entries stay right.
- The splitting, folding and key rules are pure functions in `src/domain/`, the field and its window a view of their own, reused by the checks window — agent: the same split as `extrahours.js` and `hourspad.js`; whether the two keypads share code is for the ticket.

## Owner check

On the NAS copy («Проекты дом»), after the build check:
1. «Отчёты» → «Сегодня» → «➕ Добавить работу» → «Время» → «Ожидание». The line «Время» says «Не указано». Tap «Сохранить»: «Укажите время».
2. Tap the line: the window with «часы» and «минуты», no phone keyboard. Tap `2`: «минуты» is framed. `3`, `0`, «✓ Ввод»: «2 ч 30 мин».
3. Tap the line again: 2 and 30 are there. Tap «минуты», `9`, `0`, «✓ Ввод»: «3 ч 30 мин».
4. Tap the line, `1`, `2`: 12 hours, «минуты» is framed. «✕»: the line still says «3 ч 30 мин».
5. «⏱ Задержка: время»: tap, «▸», `4`, `5`, «✓ Ввод»: «45 мин». «Сохранить».
6. The day's report shows «3 ч 30 мин» at the work and «45 мин» at the delay. Delete the test entry.
7. Open an old entry with time: its line shows the same time as the report.

## Tests

- Splitting: empty, 45, 60, 150, 1500, 12.5.
- Keys: the first digit replaces; 0 and 2–9 move to the minutes; 1 waits; 10–19 move; a third digit is ignored; «⌫» in full, one-digit and empty boxes; «▸» both ways.
- «✓ Ввод»: 0:90 → 90, 1:90 → 150, both empty and 0:00 → no time, only one box filled; nothing typed keeps 1500 and 12.5.
- Report, month and export tests pass unchanged.
- Translation coverage: the new strings in English and Hebrew (`docs/coding-standards.md`, rule 12).

## Open questions for the stage

None for the owner. For the slicing of stage 10:
- one ticket of its own (medium, blocked by nothing) that stands before the ticket of the checks window (04 in the spec's § 14), which becomes blocked by it; the numbers after it shift;
- the ticket of the checks window uses this field for «Время за день» instead of a plain number field.
