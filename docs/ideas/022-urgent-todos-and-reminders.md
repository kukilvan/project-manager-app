# Idea 022: Urgent to-dos with a deadline, a morning window and phone reminders

Status: taken in — `.scratch/12-report-todos-contacts/description.md`, which changes it in places
Added: 2026-12-24

## Why

«Дела и заметки» is a plain list: a thing to do by the day after tomorrow at noon looks like any other line and is easy to miss.

## Scenario

1. «Дела и заметки» → «Срочные дела» → «Добавить»: «Спросить про двери второго этажа», deadline «послезавтра, 12:00».
2. Next morning the first opening of the app shows a window «Срочные дела»: this one yellow, another red. «Понятно» closes it, and it does not come back that day.
3. All day a small circle burns on the icon of the tab «Дела и заметки»: green, yellow or red, by the most urgent one.
4. For an important one the owner turns on «🔔 Напомнить». At 07:30, the hour set for all reminders, the phone shows a notification although the app is closed.
5. Done — the tick; the circle changes or goes out.

## Behaviour

- A list of its own, «Срочные дела», on top of the tab. A row: a colored circle, the text, the deadline in words («сегодня до 12:00», «послезавтра до 12:00», «просрочено на 2 дня»), the tick. Sorted by deadline.
- The form: the text, the date (quick choices «Сегодня», «Завтра», «Послезавтра»), the time, «🔔 Напомнить», «Удалить».
- The color runs smoothly from green through yellow to red as the deadline comes nearer; past it — red. Proposed ends of the scale: green from four days, red from the last twelve hours.
- The morning window: once a day on this device, at the first opening, when at least one urgent to-do is open; urgent to-dos of every project, with the project's name. A tap on a row opens it.
- The circle on the tab: the color of the most urgent open one of every project; none — no circle.
- Reminders: a setting «Время напоминаний», one hour for all. A to-do with «🔔 Напомнить» gives a notification at that hour; a tap on it opens the app on the list. The phone asks for permission once, when the first «🔔» is turned on.
- Everybody in the project sees its urgent to-dos, as the ordinary ones. A reminder goes to the person who turned it on.

## What changes in existing behaviour

The ordinary to-dos and notes stay as they are, below.

## Data and external services

- To-do records get optional fields: urgent, the deadline, who wants a reminder. No migration.
- The device remembers the day the morning window was shown.
- Notifications are Web Push. The iPhone allows it for an app added to the home screen, from iOS 16.4, and asks for permission only after a tap (WebKit: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados). They need a sender: the NAS keeps a key pair and sends at the set hour. The job runner on the NAS (Node) has the cryptography for it, PocketBase's hooks most likely do not (the spec checks); the runner works at night today, so reminders need one more line in its schedule — a request to the NAS project.
- Reminders therefore work on the NAS copy only. The rest works everywhere, offline too.

## Edge cases

- Permission refused: «🔔» explains where to allow it in the phone's settings; the morning window works without it.
- The NAS or the phone is offline at the set hour: the notification comes later or not at all. The morning window is the safety net, and the guide says so.
- A deadline moved or a to-do ticked on another phone: nothing is sent for the old one.
- Several reminders at the same hour: one notification, «Срочных дел: 3», with the first line.
- The app stays open overnight: the window comes on the first return to it in the morning.
- A project in the archive: its to-dos do not count.

## Out of scope

- Repeating to-dos, an own hour for each reminder (the owner asked for one setting; the description may offer it).
- A calendar.

## Decisions

- A separate list with a text and a deadline; the color by urgency; the morning window once a day; the circle on the tab — owner.
- A reminder is switched on for a certain to-do, the hour is a setting — owner.
- Every project counts in the window and the circle — agent, confirmed by the owner.

## Owner check

On the iPhone, NAS copy: a to-do for tomorrow with «🔔», the permission question, the notification at the set hour with the app closed; the morning window once; the circle changes after the tick.

## Tests

- The color by the time left; the words of the deadline in three languages; the most urgent of several projects; the window once a day.
- What the reminder job sends: only open ones, only to those who asked, not twice after a restart.

## Open questions for the stage

- On which mornings a reminder comes: on the day of the deadline only, the day before too, or every morning until it is done. Proposed: the day before and the day itself.
- On Firebase only the open project is on the phone: the window and the circle count that one there.
- The number on the app's own icon (the phone allows it with the same permission): offer it.
