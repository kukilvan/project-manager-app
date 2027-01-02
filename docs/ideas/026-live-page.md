# Idea 026: A live page for management — the plan to look at, by a link

Status: planned — taken in by `.scratch/14-live-page/description.md` (stage 14), which changes two points: the phone of who solves a problem and all photos are shown
Added: 2026-12-24

## Why

Management sees sheets and PDF drawings that are refreshed at night or by a button. The owner wants to give them the plan itself: open a link, tap a point, see what is done and what is wrong, nothing to install and nothing to spoil.

## Scenario

1. «Ещё» → «Для руководства» → «Живая страница» → «Включить». The app gives a link; the owner sends it to a chat.
2. A manager taps it. First a choice of the language: עברית, Русский, English. Then the plan with colors and a short legend.
3. They tap a red point: its name, type, rack, how far it is, the problem in words, the photo.
4. «Проблемы» shows the list; a tap on a line shows the place on the plan.
5. In the basement there is no signal. The page still opens and shows what it had: «Обновлено в 14:10, нет связи».
6. The link got to the wrong person: the owner taps «Сменить ссылку», the old one stops working.

## Behaviour

- **View only.** No editing, no sign-in, no password: whoever has the link sees the page, as with the management folder today.
- **The language** is asked at the first opening and remembered on that device; it can be changed on the page.
- **What is shown:** the drawings of the project, the points in their progress colors, a card of a point (name, type, rack, floor, status in words, works done and left by name, open problems with description, who must solve them, for how long, photos), the list of open problems, the time of the data.
- **What is never sent:** cable lengths, MAC and serial numbers, notes, to-dos, contacts, daily reports, delays and who caused them, names and e-mails of the team, the history, switch ports.
- **Everything at once.** When there is a network the page loads all drawings and all cards, with a line «Скачано: 3 из 4 чертежей», so that it works later without one.
- **Fresh.** With a network the data is at most about ten minutes old; the page looks for newer data by itself while it is open.
- **The owner's side:** «Для руководства» → the card «Живая страница»: on / off, «📋 Скопировать ссылку», «Поделиться», «Сменить ссылку», which drawings are shown (the same ticks and names as in the management folder).

## What changes in existing behaviour

- The decision that management sees only Google files (ADR 0009) is widened by ADR 0026. The sheets, the drawings and the folder stay as they are.

## Data and external services

- NAS copy only. The page is a small separate build next to the app, with its own offline store, so it never mixes with the app of a person who has both.
- The server gives out only a ready extract with the fields listed above, made by one tested function (a list of what is allowed, not of what is forbidden). Proposed: the job runner on the NAS makes the extract every few minutes when something changed, and the public address serves only that file; nothing public touches the database. Needs one more line in the runner's schedule — a request to the NAS project, with the limits for the new address.
- The drawings are on Google Drive today, where a visitor cannot read them. A copy goes to the NAS into the same file store as photos (idea 025), so this stage comes after stage 13.
- The key of the link is long and random, and stands after «#» in the address, so it does not get into logs. The page asks search engines not to list it.

## Edge cases

- The link is off or changed: «Ссылка больше не действует. Попросите новую.» in the three languages; what was loaded before is erased at the next opening with a network.
- The NAS is off: the page opens from the phone's memory and says so; a first visitor sees «Сервер не отвечает, попробуйте позже».
- An iPhone removes the data of a site nobody opened for a week: then the network is needed again. The page offers to put it on the home screen.
- A heavy drawing on a weak phone: a prepared picture instead of the whole PDF — the spec measures.
- A point changes while its card is open: the card stays, the time on top changes.

## Out of scope

- Answers, comments or marks by management on the page (owner, 2026-12-24: not needed).
- An account per manager, and who sees which project.

## Decisions

- View only, by a secret link without a password; the link can be switched off and changed — owner.
- A choice of the language at the entrance — owner.
- The plan, the cards, the problems; everything downloaded at once, usable without a network — owner.
- No lengths, MAC, serial numbers, notes, reports — agent, confirmed by the owner.
- A ready extract instead of access to the database — agent: a mistake in a rule cannot open more than the extract holds.

## Owner check

Open the link on another phone without the app: the language, the plan, a red point with its photo, the list; airplane mode, close and open again; change the link, the old one says it does not work.

## Tests

- The extract: only allowed fields, for every kind of record; a new field added to a point does not get out by itself.
- The address: without a key, with a wrong, an old and a switched-off one; against a real PocketBase.
- The page offline, after a change of the link, in three languages and right to left.

## Open questions for the stage

- One link per project or one per person, so that one can be switched off alone. Proposed: one per project.
- Whether the owner sees when the page was last opened.
- Whether the readiness bars by rack stand on the page too. Proposed: yes.
- Cat7 faults (RJ45): shown as «неисправна» without details? Proposed: yes.
