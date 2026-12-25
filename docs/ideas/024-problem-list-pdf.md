# Idea 024: The list of problems as a Hebrew PDF, with pieces of the plan and who must solve each

Status: planned — stage 13, taken in by its description
Added: 2026-12-24

## Why

Problems on points (idea 003) reach management as a column of a table and as red frames on a drawing. For many people a table with a drawing next to it is hard to read. The owner wants a document that explains itself: a picture of the place, the name of the point and the problem in plain Hebrew, sent from the phone to a chat in a minute.

## Scenario

1. The owner opens the list of open problems, leaves «Кому решать: электрик» in the filter and taps «📄 PDF». The phone's share window opens; they pick the electrician's chat.
2. The electrician opens the file. Each problem is a card: the piece of the plan with the room, a red frame on the point, the rack, the type, the name, the problem. Under the card is the link «הצג בתוכנית המלאה».
3. A tap on the link: the same file jumps to the full plan, to the red frame of this problem. «חזרה לרשימה» goes back.
4. Another day the owner stands at the plan, selects four red points and makes a PDF of just these for one person.
5. The folder «Для руководства» always has the fresh list of all open problems.

## Behaviour

**Who must solve it.** A problem mark gets a field «Кому решать»: a choice from a list with Russian and Hebrew names (electrician, aluminum, main contractor, customer…), extended on the spot like the other lists; may be empty. It is shown in the card of the point, in the list and in the PDF («לטיפול: חשמלאי»).

**Which problems go in:**
- all open ones of the project (the common list);
- by filters: rack, type, problem, «Кому решать»;
- chosen by hand: ticks in the list, or points selected on the plan.

**The PDF**, in Hebrew, right to left:
1. Heading: the number of open problems, the project, the date; for a chosen person — for whom.
2. A card per point: the piece of the plan with the point in a red frame; under it the rack, the type, the name, the problem and its description, who must solve it, the date it was added with the days since then («נוסף: 12.12.2026, לפני 12 ימים»); the link to the full plan. Several problems of one point are several lines of one card, each with its own date. Photos (idea 025) stand next to the picture.
   **The order: by the date added, the newest on top.** A card of several problems stands by its newest one. The list on the screen has the same order and the same dates.
3. The full plan: every drawing that has a listed point, without the app's marks, statuses and colors; only red frames on the listed points, with the number of the card. A tap on a frame goes back to its card.

**The piece of the plan.** A point in a room, or a door of a room: the whole room with a little around it. A point elsewhere (a corridor, a hall): a piece of a fixed size around it. Before sending, a preview shows the pieces; a frame can be moved and resized with a finger, and the app remembers it for this point.

**Texts.** Names and ready descriptions of problems already have Hebrew; an own description is typed in Hebrew (idea 003).

**The folder «Для руководства».** A tick «Список проблем (PDF)»: the common list of all open problems, one file, made by «🔄 Обновить всё сейчас» and refreshed every night when something changed.

## What changes in existing behaviour

- The form «⚠ Проблема» gets one more field. Old marks have it empty.
- The line «⚠ Открытых проблем: N — показать» on «Проект» leads to the new list. «Точки» keeps its filter by problems.
- The management sheet: whether «Кому решать» goes into the column «בעיה» — the description decides.

## Data and external services

- `problemMarks` get the field; the list is a shared one in the pool (ADR 0016). No migration for the field. Since 2026-12-25 it is the list of roles that stage 12 makes for the contacts (owner; `.scratch/12-report-todos-contacts/description.md`, decision 11): the description of this stage takes it as it is and decides how a role leads to a contact.
- The PDF is made on the phone, offline, by the same MuPDF as «PDF с номерами», with the Hebrew font already in the app; the night job uses the same code.
- WhatsApp receives a file through the phone's share window.

**Checked by the agent on 2026-12-24, on made-up drawings only:**
- Links inside a PDF: MuPDF writes them as plain «go to page and place» actions (`formatLinkURI` + `createLink`), with a zoom on the point. The sample `.scratch/13-problems-pdf-photos/mockups/problem-list-sample.pdf` (rebuilt by `make-sample.mjs` next to it) was tried by the owner on the iPhone the same day: the links work, in WhatsApp's own reader too.
- Hebrew lines with two numbers: the date followed by the days in brackets came out in a wrong order (KI-35); a Hebrew word between the numbers keeps them in place. The stage fixes the function or keeps to that rule.
- A room by its walls: the page is rendered, openings up to 1.1 m count as closed, the area around the point is filled. Right for four points of five, a point in a door opening too; a camera in the corridor took the room next door. So only a door may take a room it does not stand in.

## Edge cases

- A point without a place on a drawing: a card without a picture, «אין מיקום בתוכנית».
- The drawing is not on this device and there is no network: the card has no picture, the preview says which drawing is missing.
- A room that cannot be recognised (glass walls, dense hatching, a drawing that is a scan): the fixed piece.
- Fifty problems: the file must stay light enough for a chat; the spec sets the size of the pictures and of the full plan.
- A problem solved after the file was sent: the old file stays as it was; the date on top says when it was made.
- No open problems: «Открытых проблем нет», no file; the file in the folder says the same in Hebrew.
- Two people of the team choose different «Кому решать»: the later one wins.
- A description of an open problem is changed: `markOps` (`src/domain/problems.js`) writes a new `markedAt` into the same mark, so that field is the last change, not the day the problem appeared. The date added is the earlier of `createdAt` and `markedAt` (a merge of points copies marks with their old `markedAt` and a new `createdAt`).
- A problem solved and marked again is a new mark: it goes on top with the new date.

## Out of scope

- A PDF in Russian or English (the description may offer it: the app has the names).
- Faults of cat7 cables from «Проверки с ошибками»: they are the owner's own work. The description asks.
- Problems in the daily report (owner, idea 003).

## Decisions

- A PDF of cards with a piece of the plan, all in Hebrew, sent from the phone and kept fresh in the management folder — owner.
- The room when the point is in a room or is its door, else a fixed piece — owner.
- «Кому решать» with a list that can be extended — owner.
- The common list, a list by person, and a list picked on the plan — owner.
- The full plan inside, with red frames only on the listed points and links to it; without links the plan is there all the same — owner.
- To be tried on the owner's own drawings and points — owner.
- New problems on top, by the date added, and the date written on the card, so that everyone sees how long it waits — owner, 2026-12-24, instead of marking what is new since the last sending.
- The days after the date — agent.

## Owner check

On the iPhone, NAS copy: a PDF of all problems, of one person, of three points picked on the plan; send it to oneself in WhatsApp, open it there, go to the plan and back by the links; check that rooms are cut right on the real drawing; the file in the management folder the next morning.

## Tests

- Which problems get into the list; order and numbers of the cards; texts in Hebrew with numbers (rule 16).
- The links: every card leads to its frame, every frame to its card (read back from the made PDF).
- Rooms: a door opening, a door point, a corridor, a hall, an open drawing edge, furniture inside.
- The night job makes the file only when the list changed.

## Open questions for the stage

- The layout: the owner asked for the text under the picture, the sample has it beside. Show both on the phone.
- The size of the fixed piece in meters, and how the app learns the scale of a drawing.
- Where the list of problems opens from (today the line on «Проект»).
