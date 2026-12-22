Status: in review

# Stage 10. Checks and labels — description

## Goal

The owner walks the site with a tester and the drawing, checks cat7 cables and sticks the port labels (шилют). Today every check is a report entry (open a form, choose the work, choose the points), and what is wrong with a failed cable has nowhere to go: the app keeps only «Не работает» for the whole point.

After this stage the owner stands on the drawing, taps a point, presses one button and is taken to the next point. A failed cable gets a picture of its connector with the fault marked on it, and all failed cables are in one list to go and fix.

The full behaviour, edge cases, tests and owner check are in idea 014, `docs/ideas/014-checks-and-labels.md`. This description takes it in as written, **except where the decisions below change it** (marked «changed» or «new»).

## What the owner will see at the end

Mockups in `mockups/`, phone width, real texts, made-up points; layout and colours are rough:

| File | Screen |
|---|---|
| `checks-window.html` | the window «Проверки/Шилют»; the buttons, the cables of a double point, both orders, the end of a rack and «Отменить» work |
| `fault-window.html` | the window «Ошибка» (approved by the owner on 2026-12-22); the link at the bottom shows the same window as opened from the list, with «Карточка точки», «Показать на плане» and «Решено» |
| `fault-list.html` | the button in «Что осталось» and the list «Проверки с ошибками» |

1. **The checks window.** «Точки» → «Проверки/Шилют», right of «🧾 Что осталось». At the top the filters «Все типы» and **«Все шкафы» (new, owner's decision 1)**, under them the drawing with only the points whose cat7 is pulled and terminated at both ends. Gray — nothing done, yellow — a part, green — done, red — a fault.
2. **One point.** A tap on a point shows its name, type and rack, **the mark «📦 есть шилют» when its label is printed (new, owner's decision 1)**, and «ОК», «Ошибка», «Шилют», «Дальше». A double point has a button per cable, «B19» and «B20», with its state.
3. **Moving on.** When the point is dealt with, the app goes to the next one: by names within the same type and rack, or to the nearest on the drawing. At the end of a rack it says what is finished and how many are left in the other racks, and lets the owner choose where to go.
4. **Undo (changed).** The last record stays in a line under the buttons, «C51: готово · ↩ Отменить», until the next record.
5. **A fault.** «Ошибка» opens the connector: the side (rack or shetah), the standard A or B, wires cut, swapped or shorted, a note. «Далее» saves it and returns to the point or goes to the next one.
6. **The list of faults.** «Что осталось» → «✖ Проверки с ошибками: N»: the faulty cables by rack, with the side, the kinds and the note. A tap opens the connector. «Решено» closes the fault and records today's check «Работает».
7. **The project setting** «Текен хивута» (A or B, B by default) in «Редактировать проект».
8. **The daily and month report** have one line with the count of all checked cables and never a result. **The management sheet** shows the fault in Hebrew in the column «בעיה».
9. **The rack panel** marks a check per port: B19 a green tick, B20 a red cross. Today both ports carry one mark.

## In scope

- Idea 014 as written, with the decisions below.
- KI-30: an open cable fault keeps the point «Неисправна» whatever check work is recorded after it.
- The in-app guide: the checks window, the fault window, the list, and the report without results. English and Hebrew of every new string (rule 12).
- Points ready for checking on the test drawing (`?mem=1&memPlan=1`): a single and a double one, in two racks.

## Out of scope

- Everything idea 014 lists: reading the tester, photos, checking 6005, optics and phone cables here, a different standard on each end as its own fault kind, faults on both ends of one cable.
- A button on «Проект» (owner's decision 2).
- Choosing one cable in the ordinary «Проверка» form and in «Несколько работ» (owner's decision 3).
- Keeping the screen on while the window is open, and a «⚠» mark for open problems of the list «Проблемы» (offered, not chosen by the owner).

## Pulled-in known issues and review wishes

- **KI-30** (a later «Кивун камер» hides a failed cable check) is fixed in this stage. An open fault of a cable decides «Неисправна» by itself, and the result of one check work no longer overwrites the result of another. The spec covers records made before this stage too.
- **KI-7** stays a rule for every ticket: `tr()` on each part of a sentence built from parts. This stage has many: the kinds of a fault, the end-of-rack message.
- **KI-19** (a request sent again after a lost answer can put back an older value) stays open, but touches the design: see "One entry per day" in the questions for the spec.
- No other open entry fits. KI-3 is tooling; KI-4 and KI-27 are about rows of the management sheet; KI-5, KI-6, KI-18 and KI-20 are offline races elsewhere; KI-11 to KI-13 are Google sign-in; KI-14 is the retired Firebase night job; KI-17 and KI-26 are rare test failures; KI-21 is the guide without a project; KI-24 is restore; KI-25 is the pool names.
- Review wishes: stage 8's («move the choice of the plan view into a pure function if it grows») applies in spirit. The rules of the new window (what is ready, the colour, what is next) are pure functions in `src/domain` from the start. Stage 9's is about the management folder and does not fit.

## Decisions taken with the owner

Idea 014 holds the owner's decisions of 2026-12-22 made with it; they stand. New ones, the same day:

1. **A rack filter and the mark «есть шилют» are added** to the checks window. The filter keeps «По ближайшим» from leading to a point of another rack when a drawing has several. The mark reads the existing «📦 Есть шилют» of the rack panel (`point.shHave`) and is not changed from here.
2. **The button is on «Точки» only.**
3. **The ordinary «Проверка» entry stays for the whole point.** «Работает» there, on a point with an open cable fault, asks whether the fault is fixed and only then closes it. «Не работает» there puts the point into the list «без подробностей», and the owner chooses the cable when adding the details.
4. **No other wishes** for the stage.

Proposed by the agent; the owner accepts them with this description:

5. **The rack panel shows the check per port** (an open question of the idea).
6. **The undo is a line, not a pop-up (changed).** On the mockup a pop-up message covered the buttons just when the next point needs them.
7. **One rule for moving on (changed).** A point is dealt with when every cat7 cable has a result, good or bad, and the labels are stuck; a work the point does not have does not count. The app moves on after whichever button completes this. The idea named only «ОК» and the fault window, so «Шилют» pressed last after a fault would have left the owner on the point.
8. **Taking back a record of an earlier day asks first:** its report has probably been sent. A record of today is taken back at once.
9. **Messages use the type's own name** («Шкаф FA, Камера: всё проверено»), not a plural («Камеры шкафа FA»): types are the owner's own list and have no plural form. Faults left behind are counted there: «С ошибками: 1».
10. **Old reports lose «(не работает)» too** when they are opened or copied again; messages already sent do not change.

## Open questions for the spec

- **The shape of the per-cable data** (an ADR). A project subcollection with an id per point and cable, like `problemMarks` (ADR 0017), as the idea proposes. How a cable is named so that a changed label or cable count never loses a fault silently. How checks made before this stage, and whole-point entries, read per cable. Confirm that PocketBase needs no migration.
- **One entry per day and lost records.** The idea adds every tap to one entry per work and result of the day. An entry's `pointIds` is written whole, so two members (or the owner's phone and PC) adding to the same entry offline would lose one side's points, and the journal rows with them. Decide: an entry per device or user and day, or a check that the merge is safe. The report adds the entries up either way.
- **The count in the report.** A cable counts once a day whether it was checked once, or failed, was fixed and checked again: this needs counting by cable, not adding up entries (`dohLines`, `itogShtuk`, the month report, the Excel export). Entries with a note or minutes stay lines of their own today; decide how they join the count.
- **The mark «changed since saved» in a day.** `changedSince` (`src/app/views/doh.js`) compares the stored line of an entry (`snap`) with today's text. Without «(не работает)» in the text every old failed check would turn red as if its data had changed. The day screen must also still show the result, while the report does not: two texts from one function today.
- **The unit of «Шилют».** The starter catalog has it in minutes («мин»), so such a work gives no pieces in the report. Look at the owner's project (a copy of the backup) for what a label entry of this window will print, before promising a line in the report.
- **What «ready» reads.** «Подключение в шкафу» may come from the cat7 and from the 6005 of one device (an intercom): it is one task in the composition, done for both at once. Confirm that the rule of the idea holds on the owner's types, on own works (`ownWorks`) and on old non-composite types.
- **«Шилют» by ports.** The whole-point button must agree with ports already stuck from the rack panel (`shStuck`, `portIdx`, `portQty`), including taking back only what this window recorded.
- **The plan viewer.** The window needs the drawing, tap and focus of `planmodal.js` with its own colours and buttons. Decide what to share (`planview.js`) so that the plan window is not copied.
- **The Hebrew of a fault for the management sheet**, to be checked by the owner. Draft: «כבל B20: תקלה בארון – גיד 3 חתוך, קצר 1–6»; on the field side «תקלה בשטח»; swapped wires «גידים מוצלבים 1–2»; the shield «סיכוך»; without details «כבל B20: לא תקין». Check that numbers keep their order in a right-to-left cell.
- **Ticket split**, about 7: (1) the data per cable, statuses, KI-30, backup, import, merge; (2) the report without results and the count by cable; (3) the rules of the window: ready, colour, next, with the test drawing; (4) the checks window; (5) the fault window and the project setting; (6) the list of faults, «Решено», the point card, the rack panel; (7) the management sheet and the guide.
