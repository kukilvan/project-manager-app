Status: in review

# Stage 11. Plan, search and rollback — description

## Goal

The two screens the owner uses every day, «План» and «Точки», get in order, and any point is found at once. Today, in the test mode at 420 × 880, the drawing starts at 754 px, below 12 buttons and four filters; the search does not find «C12» in `FC/C-12`; a work cannot be recorded from «Точки»; and «Откат записей» is one long list without a search.

The full behaviour, edge cases, tests and owner checks are in four ideas, which this description takes in as written, **except where the decisions below change them** (marked «changed» or «new»):

| Idea | What |
|---|---|
| `docs/ideas/017-plan-screen-order.md` | the order of the plan screen |
| `docs/ideas/018-search-and-funnel.md` | one search, the funnel |
| `docs/ideas/019-works-from-points-list.md` | works from «Точки» and from the point card |
| `docs/ideas/020-rollback-search-and-deleted.md` | «Откат записей»: search, «Удалённое» |

## What the owner will see at the end

Mockups in `mockups/`, phone width, texts close to the final ones, made-up points; look and colours are rough, the buttons work:

| File | Screen |
|---|---|
| `plan-screen.html` | «План»: the three rows, «🔧», «⚙️», «☁️», the search, the funnel, choosing points, two fingers on the drawing |
| `points-screen.html` | «Точки»: the search and the funnel, works on chosen points, the pressable rows of the card, the search in «Что осталось» |
| `rollback-screen.html` | «Откат записей»: the search, «Изменения» and «Удалённое», the questions before a return |

1. **The plan.** On top the list of drawings and «🔧»; the search and the funnel; «➕ Точка на плане» and «☑ Выбрать на плане»; then the drawing, starting in the upper half of the screen. Under it the legend in two even columns, then «⚙️ Инструменты» and «☁️ PDF и Диск». Every rare tool is in one of the three windows, with a line saying what it does.
2. **Two fingers scroll the page (new).** One finger moves the drawing, as today. Two fingers going up or down together scroll the page; two fingers going apart or together change the zoom. So the buttons under a drawing that fills the screen are reached from anywhere.
3. **The search.** «C12, C15, C20-25» pasted from a chat: the found points stay bright, «Найдено: 8», «‹» «›» walk through them, «☑ Выбрать» selects them. «B06» finds `FC/B05-06`. «камера FA просверлен» finds cameras of rack FA with such a problem or note. A point of another floor is offered with «Открыть».
4. **The funnel** next to the search on «План» and «Точки», with the number of switched-on filters; all filters in one window. «Точки» gets «Этапы» and «Этаж».
5. **Works from «Точки» and from the card.** The two works buttons of the plan in the selection bar; a tap on an «осталось» row of the card opens the form with that work.
6. **«Откат записей».** The search finds everything that happened to a point, over all time. «Удалённое» lists what was deleted within a year, with «↩ Вернуть».

## In scope

- Ideas 017–020 with the decisions below.
- KI-36: the word «null» in the point card.
- The in-app guide and the tour name the new places (rule 8); English and Hebrew of every new string (rule 12).

## Out of scope

- Everything the four ideas list: a full-screen plan and a sliding panel, any change of the drawing's look, search by MAC, serial number, date or person, remembered searches, another day than today, a history button in the point card, «Отменить» right after an action.
- A double tap that shows the whole sheet, and any «Весь лист» button on the plan or in «Протяжки» (owner: two fingers are enough).
- The funnel in «Что осталось», «Протяжки», the pickers and the checks window: they keep their filters.
- The buttons «＋», «－», «⤢ Весь лист» in the windows for parsing a drawing and for a new drawing version (`planpick.js`, `planassign.js`, `planversion.js`): they stay.

## Pulled-in known issues and review wishes

- **KI-36** (found while preparing this description): the point card shows the word «null» above «➕ Добавить работу на эту точку» when the point has no cable faults. Fixed with idea 019, which changes the same card.
- **KI-34** (the English and Hebrew screens may change the owner's own text) touches this stage: search results, «Удалённое» and the history show the owner's texts. New elements with such text are marked `data-notr`; the entry itself stays open.
- **KI-7** stays a rule for every ticket: `tr()` on each part of a sentence built from parts («Найдено: 8 · 1 из 8», «FC/D-04 — на чертеже «Этаж 2»»).
- No other open entry fits: KI-32 and KI-33 are about checks after a point merge; the rest are sign-in, server jobs, the management sheets and offline races.
- Review 10 left one wish, KI-26, already fixed.

## Decisions taken with the owner (2026-12-24)

1. **«⚙️» and «☁️» stay under the legend**, as in idea 017. The agent offered them right under the drawing, because a drawing that fills the screen catches the finger; the owner has met this and chose a better cure, the next decision.
2. **Two fingers scroll the page (new, the owner's idea), and this must not happen while zooming.** The first clear movement of the two fingers decides for the whole gesture, until they are lifted: either scrolling or zooming, never both. It works wherever the shared viewer is used.
3. **No double tap (changed).** Idea 017 says that zooming by a double tap «stays», but the drawing never had one. The owner does not need a quick way to the whole sheet.
4. **«Протяжки» lose «＋», «－» and «⤢ Весь лист» too.** The checks window never had them.
5. **«Этапы» is shared by «Точки» and «План»**, like racks, types and door configurations.
6. **The new search rule works everywhere a point is looked for:** also «Протяжки» (both fields), the choice of points in a day entry and «Какая это точка?».
7. **No other wishes.**

Proposed by the agent and shown to the owner before the last answer, no objections:

8. **The drawing gets lower while points are being chosen**, so that the buttons of the choice and the drawing fit on the screen together. The buttons are the same as today; «Выбрано», «▭ Рамкой» and «Снять» share a line.
9. **An exact name wins.** «C12» finds C-12 and not C-120; leading zeros do not matter («B6» = «B06»). Only when nothing is exact are similar names shown.
10. **The plan searches while typing**, after a short pause; with one found point the drawing goes to it.

Proposed by the agent; the owner accepts them with this description:

11. **Several names may be separated by spaces only** («C12 C15»): names add up, words narrow the result.
12. **The height of the drawing** is the visible height minus the row «➕ Точка на плане · ☑ Выбрать на плане».
13. **The names of the windows:** «🔧 Чертежи проекта», «⚙️ Инструменты чертежа», «☁️ PDF и Диск».
14. **The questions before a return** in «Удалённое», as in the mockup: a name that is taken, an entry of a deleted day, a point merged into another.

## Open questions for the spec

- **The gesture on the iPhone.** On the mockup it was checked only with simulated touches. The thresholds, whether the page glides on after the fingers are lifted, and what happens at the ends of the page are to be tried on the owner's phone, so this comes early in its ticket. The screens where the drawing is inside a window that scrolls and where the page itself scrolls both have to work.
- **«Этапы» shared.** On the plan this filter also holds problems and is forgotten when the plan closes; on «Точки» «Проблемы» is a filter of its own, and filters hide points instead of paling them. Decide one set of values, what happens to a ticked work that has no points on this drawing (today it is dropped silently), and when the filter is forgotten.
- **The search rule in full.** How a name is told from a word («U38-05» is a port, «05-06» a range or a double point, «FA» a rack, «6005» a cable); names of the owner's projects that do not look like `FC/B05-06` (`1A-C154`, `RA/D-09.1`): check the rule on every point name of a copy of the owner's backup.
- **A search and a filter together** on «Точки»: idea 018 shows a found point hidden by a filter and names the number; the mockup of «Точки» only counts them. Decide for a list and for the plan.
- **The history of a point on the server.** More than ten thousand entries, 6 s of waiting at most: measure on a copy of the data how to filter by point. An answer that is cut or came from the phone only must say so.
- **«Удалённое» in detail.** Which kinds of records are listed and which only follow another record (journal rows, the entries of a deleted day); how returning differs from undoing today (`revertTo`, `releaseChecks`, `syncJournal`); how a merged point is recognised; the last days before the server deletes a record for good.
- **«➕ Чертёж» without drawings, the plan opened to place a point, tools that are on:** where each message and the way to switch a tool off stand in the new order.
- **Ticket split**, about 6: (1) the viewer: two fingers, the buttons away, also in «Протяжки»; (2) the order of the plan screen, the three windows, the legend; (3) the search rule and the search on «План»; (4) the funnel on both screens, «Этапы» and «Этаж», the search on «Точки», in «Что осталось» and the pickers; (5) works from «Точки» and the card, KI-36; (6) «Откат записей». The guide goes with each ticket.
