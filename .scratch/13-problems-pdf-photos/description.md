Status: accepted

# Stage 13. Problems: PDF and photos — description

## Goal

A problem that explains itself to whoever must solve it. Today an open problem reaches other people as a column of a table and a red frame on a big drawing; who must solve it is written nowhere, and a photo has no place.

The behaviour, edge cases, tests and owner checks are in two ideas, which this description takes in as written, **except where the decisions below change them** (marked «changed» or «new»):

| Idea | What |
|---|---|
| `docs/ideas/024-problem-list-pdf.md` | the Hebrew PDF of problems, «Кому решать» |
| `docs/ideas/025-photos.md` | photos with arrows, «Фото проекта» |

## What the owner will see at the end

Mockups in `mockups/`, everything in them made up; look and colours are rough, the buttons work:

| File | What |
|---|---|
| `problems.html` | the screen «Проблемы», the filter, «Кому решать», the form with a photo, the preview, the frame moved by a finger |
| `photos.html` | photos in the point card, the arrow, «Фото проекта», deleting and returning |
| `problem-cards-beside.pdf`, `problem-cards-under.pdf` | the PDF in two layouts: the text beside the picture and under it (`make-cards.mjs` builds both) |

1. **«Проблемы»** opens from the line «⚠ Открытых проблем: N — показать» on «Проект»: open problems, the newest on top, with the date and the days, who must solve it, «📞» and «💬», a small photo. A search, the funnel «▽», ticks.
2. **«👤 Кому решать»** for one problem in its form, or for all ticked ones at once.
3. **«📄 PDF»** of the shown or of the ticked problems: a preview, then «➡️ Отправить» into a chat. On «План» the same button works on selected points.
4. **The PDF**: a card per place with numbered red frames; the full plan with the same numbers; links there and back; a tap on a phone number calls.
5. **Photos**: «📷 Фото» on a problem and on a point; an arrow that is stretched and turned; without a network the photo waits and goes out by itself. «Фото проекта» shows the size and deletes.
6. **The folder «Для руководства»** has a fresh PDF of all open problems every morning.

## In scope

- Ideas 024 and 025 with the decisions below.
- KI-35 (two numbers in a Hebrew line change places) and KI-42 (an invisible direction mark is drawn as a gap or a box).
- A Hebrew name of a contact.
- The guide and the tour name the new places (rule 8); English and Hebrew of every new string (rule 12).
- A message to the NAS project: schema version, space for files, the Drive archive of photos.

## Out of scope

- Everything the two ideas list; a PDF in Russian or English; faults of cat7 cables from «Проверки с ошибками» (the owner's own work); problems in the daily report.
- A mark that a list was sent, and to whom.
- Photos and names on the live page: stage 14.
- The name of a room in the PDF: only its number (see "The owner's drawing").

## Pulled-in known issues and review wishes

- **KI-35**, **KI-42**: above.
- **KI-34** touches the stage: names of people and own descriptions are the owner's own text, marked `data-notr`; the entry stays open.
- **KI-7**: `tr()` on each part of a sentence built from parts.
- **KI-41**: a renamed and deleted role shows its former name on contacts; the same will hold for problems. Stays open.
- «Ревью 12» left no wishes.

## What the owner's data says (backup of 2026-12-26, current project)

- 29 open problems on 29 points, all on one drawing; 17 of the points are doors. 14 marks were made four times, for several points at once.
- 12 marks have an own description, 2 have none. 9 own descriptions begin with an invisible direction mark (U+200F), and so do some names of problems.
- 9 contacts, all with a phone, in 3 roles (4, 4 and 1). All names are in Russian letters.
- The older project has 5 more open problems and no drawing.

## The owner's drawing, tried in this session

The real drawing «0» (one page, 1 MB) was read outside the repo; nothing of it is kept here. A rough search for rooms by their walls, on the 29 points:

- 14 points got their right room; 7 got no room or a small piece where the point is still easy to find; 8 got a wrong or a far too big piece.
- **Why wrong:** the block of a door is drawn over the wall, so the wall is broken there and two rooms run together; a point in a corridor or on the other side of the wall took the room next door.
- **What helps:** a door's caption usually stands inside the room it leads to, so the room of the caption goes first; wall gaps are closed only along the wall; a region that is too long or too big is refused, and the fixed piece is taken.
- Room numbers («FA-03») are plain text and can be read: 125 different ones. Room names are not reliable: a part of them comes out as wrong letters.
- It took under a second on the PC; not measured on the iPhone.

So the frame moved by a finger is not a rare extra but a needed part, and a wrong room must turn into the fixed piece, never into a misleading picture.

## Decisions taken with the owner (2026-12-26)

1. **A card per place, not per point (changed):** points of one room with problems share one picture. **Each point has its number** on its red frame, and the text says under every problem which numbers it is about. The same numbers are on the full plan. No lines on the picture.
2. **«Кому решать» is a person or a role (changed):** a contact of the project, or only a role when there is no person. The PDF shows the role, the name and the phone, never the contact's note.
3. **Photos of a point without a problem (new):** «📷 Фото» in the point card too. They stay in the app and in «Фото проекта», not in the PDF.

Proposed by the agent, accepted by the owner with this description:

4. **The text stands beside the picture**, as in `problem-cards-beside.pdf`: more cards on a page (the owner chose it too).
5. **The new screen «Проблемы»** replaces the jump to the filtered «Точки»; the filter by problems on «Точки» and «План» stays.
6. **«Кому решать» for several problems at once,** because the 29 of today have it empty.
7. **A Hebrew name of a contact,** an optional field. Without it the PDF shows the role and the phone; the preview says so and lets it be typed on the spot.
8. **The number of the room** in the head of a card, when the room is recognised and has one.
9. **A preview before sending:** a PDF takes seconds to make, and the iPhone opens the share window only right after a tap.
10. **The size of the fixed piece is counted in caption heights,** not in meters: the app does not know the scale of a drawing. About 35 × 27 heights looked right on the owner's drawing.
11. **The column «בעיה»** of the management sheet gets the role and the name, without the phone.
12. **The PDF in the folder has photos, names and phones** like the one that is sent: everyone with the link of the folder sees them (the owner knows and agrees). The contacts are only in this PDF: **no separate file of contacts** in the folder.
13. **A deleted photo can be returned for 30 days.**
14. **The order of cards:** by the newest problem of the card; numbers go from the first card to the last.

## Open questions for the spec

- **Rooms:** the rules above tried on both drawings of the owner, the share of right rooms counted again; the time on the iPhone; where the piece chosen by a finger is kept and what a new drawing version does to it.
- **Which points share a card:** the same recognised room; with the fixed piece — points close to each other; the most points on one card.
- **A person who was deleted from the contacts** or whose role changed after the problem was marked: what the problem shows.
- **Where a mark's solver is stored** and what an older app version does with the field; the merge of points.
- **The file store:** the collection, its rules, the queue of files next to the write queue, sending again without doubles, small pictures, the schema version; the first run on a copy of the real data.
- **Space:** photos of about 0.4 MB are held once in the data and again in each of the 14 nightly zips; count it against the 20 GB of R-DATA-1.
- **The nightly copy on Drive:** one archive or parts by month; what «Проверка копий» checks of it.
- **The size of the PDF** with 30 cards and photos, so that a chat takes it; the full plan stays vector.
- **The night job:** contacts and photos as its new inputs, and when the file counts as changed (the days grow every night).
- **Firebase and on-device copies:** the list, the PDF and «Кому решать» work, photo buttons are not shown.
- **Ticket split,** about 8: (1) «Кому решать», the Hebrew name, the screen «Проблемы»; (2) rooms and pieces of the plan; (3) the PDF with links, KI-35, KI-42; (4) the preview, the frame, sending, the button on «План»; (5) the folder and the night job; (6) the file store on the NAS with the queue; (7) photos and arrows on the screen and in the PDF; (8) «Фото проекта», returning, the Drive copy. The guide goes with each ticket.
