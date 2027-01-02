Status: in review

# Stage 14. Live page for management — description

## Goal

Management looks at the plan itself: opens a link on any phone, taps a point, sees what is done and what is in the way. Nothing to install, nothing to spoil, no sign-in. Today they get sheets and PDF drawings that are up to a day old and hard to read on a phone.

The scenario, edge cases and tests are in `docs/ideas/026-live-page.md`, which this description takes in as written, **except where the decisions below change it** (marked «changed» or «new»). Reasons: ADR 0026, ADR 0034.

## What the owner will see at the end

Mockups in `mockups/`, everything in them made up; look and colours are rough, the buttons work:

| File | What |
|---|---|
| `live-page.html` | the page of a manager in three languages; the yellow line on top switches the states: first opening, network, no network, link off, server silent |
| `live-card.html` | the card «🌐 Живая страница» in «Ещё → Для руководства» |

1. **The card.** A switch turns the page on; then the link, «➡️ Отправить», «📋 Скопировать ссылку», «🔗 Открыть», the time of the data, «Последний раз открывали: …», «🔁 Сменить ссылку». The card says that photos, names and phones are seen by everyone with the link.
2. **The first opening:** the choice of עברית, Русский, English; then the plan at once, while the rest is loaded («Скачано: 1 из 2 чертежей»).
3. **«План»:** the drawings as tabs, the points in the colours of the app's plan, a search by the name of a point, cameras, the legend. A tap on a colour of the legend leaves only those points bright.
4. **The card of a point:** name, type, rack, floor, status in words; its open problems with the description, who solves them, «📞», since when, photos; works done and left; photos of the point.
5. **«Проблемы»:** every open problem, newest on top; a tap shows the place on the plan.
6. **«Готовность»:** how many points are ready, bars by rack and by type.
7. **Without a network** the page opens with what it had: «Нет связи. Данные на 14:10».
8. **The link is off or changed:** «Ссылка больше не действует. Попросите новую.» in the three languages.

## In scope

- Idea 026 with the decisions below, on the NAS copy.
- The guide names the new card (rule 8); English and Hebrew of every new string (rule 12).
- A message to the NAS project and a new version of `docs/nas-requirements.md`: the schedule of the extract, the first public address that answers without a sign-in, its limits.

## Out of scope

- Answers, comments or marks by management; accounts, a password, a link per person; who opened the page.
- Solved problems and their photos; progress over time; a history of changes.
- Lengths, MAC and serial numbers, switch and panel ports, notes, to-dos, the list of contacts, reports, delays and who caused them, who did what, names and e-mails of the team.
- Links to the page from the management sheets and PDF files.
- The Firebase and on-device copies.

## Pulled-in known issues and review wishes

- **KI-34** touches the stage: the owner's own text (descriptions of problems, names of drawings and people) is shown as typed, never run through the dictionary. The entry stays open for the app.
- **KI-7**: sentences built from parts are checked in all three languages.
- **KI-41**: a role renamed and deleted may show its former name here too. Stays open.
- «Ревью 13» left no wishes.

## What the owner's data says (backup of 2027-01-02, counted outside the repo)

- The current project: 725 points, 724 with a place, on two drawings (615 and 109 points); 5 racks, 10 types. The older one: 297 points on 5 drawings.
- A trial extract of names, types, racks, places, colours, statuses and works of the 725 points: 164 KB, 19 KB packed, made in 37 ms on the PC. So the points cost nothing; **the drawings are the weight**: 1.1 and 3.6 MB as PDF.
- The PDF reader of the app is 10.4 MB, 3.6 MB packed.
- 33 open problems, all with someone to solve them (31 a person, 2 a role); 13 have an own description, all in Hebrew. All 13 contacts have a Hebrew name and a phone.
- 4 photos not deleted: of a point, of a problem, of a free place.

## Decisions taken with the owner (2027-01-02)

1. **The phone of who solves a problem is shown (changed),** with a button that calls: as in the PDF list of problems in the management folder. Only of the person who stands on an open problem; the list of contacts and their notes stay private (ADR 0034).
2. **All photos always (changed):** of open problems, of points and of places on the plan, without a box of its own. «Фото на чертежах» goes on ruling only the PDF of the folder.
3. **One link per project.** Access can be closed only for everyone at once.

Proposed by the agent, accepted by the owner with the mockup («Пожеланий нет»):

4. **Three tabs:** «План», «Проблемы», «Готовность».
5. **The search** over the plan, and **the legend as a filter (new).**
6. **The drawings and their names** are those ticked in «Тохниты в папке»; names are shown as typed, in every language.
7. **A faulty cable:** the point is red and «неисправна», without the wires.
8. **«Последний раз открывали»:** the time only, without names.
9. **Off and on again keeps the link;** only «Сменить ссылку» makes a new one.
10. **The page offers to put itself on the home screen,** because an iPhone erases the data of a site nobody opened for a week.

The owner knows: a switched-off link erases what was loaded at the next opening with a network; until then a phone without a network still shows it.

## Open questions for the spec

- **Who makes the extract:** a command of the job runner on the NAS every few minutes, run only when something changed (proposed), or PocketBase's hooks. Memory and time on the NAS; what stands on the card when the job is late.
- **How a drawing is shown:** the PDF with the app's reader, or pictures made ready in several sizes. Measure the download, the sharpness and the memory on an iPhone and on a weak Android phone.
- **How a drawing reaches the NAS,** and when it is replaced. The night cleaning erases files no photo record names after 60 days: drawings must not fall under it.
- **The public routes:** how the key is checked and kept; only photos that are in the extract are given out; limits; a wrong key answers the same as an old one; nothing is cached by Cloudflare.
- **The key after «#»:** opening from WhatsApp; the preview of the link in a chat must not show the name of the project; the icon on the home screen has a store of its own on the iPhone and must keep the key.
- **The app and the page on one address:** the app's service worker must not answer for `/live/`, and the page must never touch the app's data or sign-in of a person who has both.
- **The list of allowed fields,** with a test that a new field stays private.
- **Names in the three languages:** types, works, problems and roles from the shared lists; a person without a Hebrew name on the Hebrew page.
- **«Последний раз открывали»:** whether the owner's own openings count; it must not fill the history of the project.
- **An archived or deleted project.** Proposed: archived — the page stays with the last data until it is switched off; deleted — the link is dead.
- **Points without a place on a shown drawing:** proposed — found by the search and counted in «Готовность», the card says there is no place on the plan.
- **Ticket split,** about 6: (1) the extract with its list of fields, the card, the link and the public route; (2) the drawings on the NAS and the plan on the page; (3) the point card, «Проблемы», photos, phones; (4) the search, the legend, «Готовность», three languages; (5) everything offline, the home screen, the link off; (6) the schedule on the NAS, limits, the message to the NAS project. The guide goes with each ticket.
