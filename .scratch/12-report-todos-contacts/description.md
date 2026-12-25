Status: accepted

# Stage 12. Report, to-dos and contacts — description

## Goal

What the owner sends, must not forget and whom they call. Today «➡️ Отправить» works only through an iPhone command made by hand and sends a report with a gap without a word; a to-do with a deadline looks like any other line; the people and the address of a site are looked for in the phone every time.

The behaviour, edge cases, tests and owner checks are in three ideas, which this description takes in as written, **except where the decisions below change them** (marked «changed» or «new»):

| Idea | What |
|---|---|
| `docs/ideas/021-send-report-with-check.md` | sending the daily report, the check before it |
| `docs/ideas/022-urgent-todos-and-reminders.md` | urgent to-dos, the morning window, reminders |
| `docs/ideas/023-site-contacts.md` | contacts and the address of a site |

## What the owner will see at the end

Mockups in `mockups/`, phone width, texts close to the final ones, everything in them made up; look and colours are rough, the buttons work:

| File | Screen |
|---|---|
| `report-send.html` | the day, «Проверьте отчёт», fixing from the window, the phone's share window |
| `urgent-todos.html` | «Срочные дела», the form, the morning window, a notification, the circle on the tab, the two times |
| `contacts.html` | the row in «Ещё», the address with Waze, the people, the form, the list of roles, copying from another project |

1. **The report.** «➡️ Отправить» on a good day opens the phone's share window at once. With a gap the window «Проверьте отчёт» lists what is missing; a tap on a line opens the field to fill (the length, the time); after «Сохранить» the window is back without that finding, and the last button turns from «Отправить всё равно» into «➡️ Отправить».
2. **Urgent to-dos** on top of «Дела и заметки»: a circle from green to red, the deadline in words, the tick. Once a morning a window with all of them; all day the circle on the tab. With 🔔 the phone reminds although the app is closed. A red number on the app's icon.
3. **Contacts:** «Ещё» → «👤 Контакты»: the address with «Waze», people with «📞» and «💬», each with a role from the owner's own list.

## In scope

- Ideas 021–023 with the decisions below.
- KI-39: the report line «undefined 2 undefined» of a work deleted from the list.
- The shared list of roles, which stage 13 uses for «Кому решать».
- A message to the NAS project about the schedule of reminders.
- The in-app guide and the tour name the new places (rule 8); English and Hebrew of every new string (rule 12).

## Out of scope

- Everything the three ideas list: sending with no tap, repeating to-dos, an own hour per reminder, a calendar, reading the phone's address book, contacts common to all projects.
- A mark «отправлен» on a day (owner).
- «Кому решать» itself and its link to a contact: stage 13.
- A warning about Russian words in the Hebrew report: a Hebrew field for own text was declined on 2026-12-24.

## Pulled-in known issues and review wishes

- **KI-39** (found while preparing this description).
- **KI-34** touches the stage: names, notes, roles and texts of to-dos are the owner's own, so new elements with them are marked `data-notr`; the entry stays open.
- **KI-7** stays a rule for every ticket: `tr()` on each part of a sentence built from parts («просрочено на 2 дня»).
- No other open entry fits. The one wish of review 11 (the time of a history search on the NAS) is about the event log, not this stage.

## What the owner's data says

The backup of 2026-12-25, 36 working days in two projects, the real domain code (the text of to-dos and notes was not read):

- The time is missing in one entry (2026-12-23, a termination counted in minutes).
- No pull in meters had a point without a length on the evening of its day (13 entries of the current project, lengths taken from the history). In the older project one such entry shows 0 m now.
- One line reads «undefined 2 undefined» (2026-11-08, KI-39).
- «0 точек» and «0 шт» stand on 2026-10-22 and 2026-11-11: the points were deleted later.

## Decisions taken with the owner (2026-12-25)

1. **The check looks for gaps only (changed):** a pull in meters with points without a length; a work in time or a delay without a time (also the zero time of «Шилют»); a day without entries. Entries with changed data and lines with zero points are **not** findings: the owner deleted those points on purpose. The red «⚠ данные изменились … (было: …)» on the day stays as it is and shows both numbers.
2. **A work deleted from the list keeps its name in the report (KI-39),** and the day still says that something changed.
3. **Fixing from the window (changed):** idea 021 sent the owner back to the day to tap again. Nothing is marked by hand: a finding goes away because the gap is filled.
4. **«📋 Копировать» asks nothing.** On a computer «➡️ Отправить» copies the text.
5. **No mark «отправлен»:** the phone cannot know whether the message left WhatsApp.
6. **Reminders come the day before and on the day itself,** at the one set hour. Overdue ones are shown by the morning window only.
7. **A deadline without an hour means the end of the working day (new):** 14:00, the owner's working week is Sunday to Thursday. The time is a setting next to the reminder hour.
8. **The morning begins at 4:00:** an opening at night does not use up the morning window.
9. **An ordinary to-do becomes urgent by one button in its form (new).**
10. **The number on the app's icon (new):** urgent to-dos that are overdue or due today. It changes only when the app is opened or a reminder comes; the guide says so.
11. **Roles are the owner's own list (changed):** no ready set of six. It starts with two examples that can be deleted, «Менеджер проекта» and «Электрик»; an entry has a Russian and a Hebrew name. The same list serves «Кому решать» of stage 13.
12. **The order of contacts** is changed by «⬆ Поднять в списке» in the form.
13. **The link between a contact and «Кому решать»** is decided in stage 13. Everybody in the project sees the contacts; they go into the backups.

Proposed by the agent, accepted by the owner with this description:

14. **«The day before» is the last working day before the deadline:** for a Sunday it is Thursday, not Saturday.
15. **The list of roles is one for all projects, the people belong to a project.** A role deleted from the list stays written on the contacts that have it.
16. **Roles never go into the public starter pool:** the owner may type a person's name there, and the repo is public (ADR 0005).

## Open questions for the spec

- **Who sends the reminders.** The job runner on the NAS (Node has the cryptography, but the NAS project must add a schedule) or a cron in PocketBase's hooks (no request to the NAS project, if they can sign and encrypt a Web Push message). Try both on the local PocketBase. Then: where the key pair lives, how a job that missed its hour behaves, how a second sending after a restart is avoided.
- **Where a phone's subscription is kept.** The user's own record `prefs` needs no migration, but it goes into the backups and a subscription is an address anyone with the key could write to: keep it out of the export or not. Several phones of one person; a subscription that is no longer valid.
- **The time zone** of a deadline and of the hour: the phone's or Israel's; the change to summer time.
- **The notification itself:** the service worker is generated by the build, so its handler needs a place there; a tap opens the list; the iPhone wants a visible notification for every message.
- **The share window on the real iPhone** from the home-screen icon, with a long text and with Hebrew; which device counts as a computer. This comes early in its ticket.
- **The list of roles** is a new kind of the shared pool: what it changes in the write route and its schema version, in the Firestore rules, and what a database with old rules shows (KI-8).
- **The new subcollection of contacts** in every list of subcollections: backup, import, history, «Удалённое», the restore tool, the copy check.
- **On the Firebase and on-device copies** 🔔 is not offered; on Firebase the window, the circle and the number count the open project only.
- **Ticket split**, about 5: (1) sending, the check, KI-39; (2) urgent to-dos, the circle, the morning window; (3) reminders and the number on the icon, with the message to the NAS project; (4) roles and contacts; (5) the address, Waze, copying from another project. The guide goes with each ticket.

Sources: Web Push on the iPhone — https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados; the number on the icon — https://webkit.org/blog/14112/badging-for-home-screen-web-apps/; Waze links — https://developers.google.com/waze/deeplinks; the share window — https://web.dev/articles/web-share.
