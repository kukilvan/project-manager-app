# Idea 021: Sending the daily report without the «Doh» command, with a check before it

Status: taken in — `.scratch/12-report-todos-contacts/description.md`, which changes it in places
Added: 2026-12-24

## Why

«➡️ Отправить» under the daily report runs the iPhone Shortcuts command «Doh» that the owner made by hand. The command does one thing: it opens Apple's share window with the text of the report, and the owner picks the same WhatsApp group every time. Without the command (a helper's phone, a computer) the button does nothing. A web app can open that window by itself.

The report can also go out wrong without a word. Tried on sample points, 2026-12-24: three 6005 cables pulled, a length on one of them only — the report says «Протяжка 6005: 3 каб., 30 м».

## Scenario

1. The owner opens the day and taps «➡️ Отправить».
2. Everything is in order: the phone's share window opens with the text, recent chats on top. The owner taps the group, WhatsApp opens with the text, they send it.
3. Something is missing: the window «Проверьте отчёт» lists it: «Протяжка 6005: нет длины у 2 точек из 3 (D-02, D-03) — в отчёте 30 м», «Ожидание: не указано время». A tap on a line opens the place to fix.
4. «Отправить всё равно» opens the share window; «Исправить» goes back to the day.

## Behaviour

- «➡️ Отправить» of the day (Russian, Hebrew, English) and of «Отчёт за месяц» opens the system share window with the text (`navigator.share({ text })`). Nothing has to be set up on the phone.
- Where the browser has no share window: the text is copied, the toast says «Скопировано — вставьте в чат».
- The check runs by itself when the owner taps «➡️ Отправить» on a day; no findings — no window. Proposed findings:
  1. a pull of a cable that is counted in meters, with points without a length: the cable, how many, which, and the meters the report shows;
  2. a work measured in time, or a delay, without a time;
  3. the day has no entries;
  4. the day has entries marked «⚠ данные изменились» and not accepted yet.
- A line opens its entry; a missing length opens the length window of that point. After fixing, «➡️ Отправить» is tapped again.

## What changes in existing behaviour

- The link `shortcuts://run-shortcut?name=Doh…` (`shortcutUrl` in `src/app/views/doh.js`, used by `month.js` too) goes away. The owner's command stays on their phone and is not needed.
- The guide line about the command is rewritten.

## Data and external services

None. The text goes to the app the person picks; the app itself sends nothing.

## Edge cases

- The share window closed without choosing: no message, nothing is recorded.
- iPhone opens the share window only from a tap: the tap on «Отправить всё равно» counts.
- A day off: its one line is sent without a check.
- A long report: the share window has no limit that matters here (a `wa.me` link would, and it cannot open a group).

## Out of scope

- Sending to the group with no tap at all: WhatsApp lets a link open a chat with a person and a ready text, not a group.
- Reminders about an unsent or unfilled report (owner's «never»).

## Decisions

- The same window «Doh» opens, without the command — owner.
- The check before sending gives the choice to fix or to send anyway — owner.
- No question when nothing is found — agent: the daily way stays two taps.

## Owner check

On the iPhone, NAS copy: «➡️ Отправить» on a good day opens the share window, the group is there, the text is right. A test entry «Ожидание» without a time: the window names it; send anyway to oneself; delete the entry.

## Tests

- The findings: a pull with and without lengths, a cable counted by points (no finding), several cables, time works, delays, an empty day, a day off.
- The texts in three languages; «Месяц» has no check.

## Open questions for the stage

- Whether «📋 Копировать» asks too; proposed: no.
- Whether a sent day keeps a mark «отправлен» with the time and the text, so that a later change is seen (offered on 2026-12-24, the owner did not answer).
- More findings the owner wants, from real mistakes in past reports.
