Status: in review
Complexity: complex
Blocked by: —

# 02. Urgent to-dos: the list, the form, the circle, the morning window

A to-do with a deadline stands on top of «Дела и заметки» with a color from green to red, a circle on the tab and one window each morning. No reminders and no number on the icon yet (ticket 03).

## Spec sections

§ 0 (D3, D9, D10), § 2 (all, except «🔔 Напомнить» and the number on the icon), § 3.5 (only «Конец рабочего дня»), § 4.2 (the history field «срок»), § 8, § 10 (the urgent texts). Mockup `mockups/urgent-todos.html`.

## What to do

1. New `src/domain/urgent.js` (pure): ES2019 without imports, as the hooks will run it in ticket 03 (rule 15). Israel's clock, the deadline, the color, the order, `dueText` in three languages, `remindDays`, the number for the icon, the morning day (§ 2.2).
2. Data (§ 2.1): `due`, `dueTime` on a to-do, `dayEnd` in `prefs`; no migration. Old records stay ordinary; editing the text keeps the deadline.
3. The tab (§ 2.3): the urgent list, «В других проектах: N — показать», the button «Конец рабочего дня: 14:00» on every copy (ticket 03 changes it on the NAS copy), repainting that keeps the focus.
4. The form (§ 2.4) with its refusals, «⏰ Сделать срочным» in the form of an ordinary to-do, «✔ Выполнено», «Удалить». No «🔔 Напомнить» yet.
5. New `src/app/urgent.js` (§ 2.5 without the number on the icon): every living project (the Firebase copy — the open one only), the listener to `todos` of all of them in `store.js`, the morning window and its conditions, `pz.urgentShown.<uid>`, the circle on the tab with its `aria-label`.
6. The window «Время напоминаний» in its form without push (§ 3.5): «Конец рабочего дня» only.
7. `FIELDS.todos` in `historysearch.js` gets «срок». `CONTEXT.md`: **Urgent to-do** loses «planned», the reminder part stays planned. Guide, tour «Дела и заметки», translations, header comments, `node tools/code-map.mjs`. `PROJECT_CONTEXT.md`, Environment: `pz.urgentShown.<uid>`.
8. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 375 and 420 px, Russian and Hebrew, dark and light: the list, the form and the morning window of `mockups/urgent-todos.html`; a to-do of the second project appears in the circle and in «В других проектах».
- The morning window shows once a day, not over an open window or a focused field, and not during the tour.

## Tests to add

New `tests/urgent.test.js`: the clock against Node's time zone data over 2026–2040; the color at 96, 52, 12 and 0 hours; every row of the words, 1/2/5/11/21 days; `remindDays` for the seven days of a week; the morning day at 3:59 and 4:00; the number. `historysearch`, `backup`: the new fields of a to-do.

## Owner check

On the NAS copy:
1. «Дела и заметки» → «⏰ Срочные дела» → «➕ Добавить»: a to-do for today with an hour, one for Sunday. The colors, the words and the circle on the tab are right.
2. A deadline that has passed is refused with a message.
3. An ordinary to-do → «⏰ Сделать срочным»: it moves up. Tick one: it goes to «Выполнено», unticking brings it back with its deadline.
4. Open the app tomorrow morning: one window «Срочные дела»; close it and open again — it does not come.
5. «Конец рабочего дня: 14:00» → change it: the deadlines without an hour follow.

Wrong: a to-do disappears or changes its deadline after editing, or the window comes again the same day.
