# Idea 020: «Откат записей» with a search and a list of what was deleted

Status: taken in — `.scratch/11-plan-search-rollback/description.md`, which changes it in places
Added: 2026-12-24

## Why

«Откат записей» shows changes as one long list for a period, the first 300 on the screen, without a search. To find what happened to one point, or to bring back something deleted a month ago, the owner has to guess the dates and scroll.

## Scenario

1. ☰ → Проект → «Откат записей». In the search: «C12». The list keeps the changes of that point: created, renamed, the length changed, a work recorded, a problem marked and solved, with who and when.
2. The owner taps «Удалённое»: points, day entries, to-dos, notes, pulls that were deleted, newest first. «↩ Вернуть» brings one back.

## Behaviour

- **Search field** on top, with the rule of idea 018. It keeps the events of the found points: the point itself, day entries and journal rows with it, problem marks, cable faults, pulls. Text without a point name looks at the texts of the events (a to-do, a note's title, a work's name).
- With a search the period is «всё время»: the history kept for the project, not the last seven days. Without a search the period is as today.
- More than 300 events: «Показать ещё» instead of the silent cut.
- **Two views**: «Изменения» (today's list) and «Удалённое».
- **«Удалённое»**: every record with a deletion mark: its kind and name as in the history («Точка — FC/C-12»), who deleted it and when, «↩ Вернуть». Filters by kind and by member. Deleted records are kept for a year, then removed for good; the screen says so.
- Returning works as an undo of that record today, with the same follow-ups (journal rows, ports, cable faults).

## What changes in existing behaviour

- The undo of one change and «↩ Откатить все правки участника за период» stay as they are. With a search on, the mass undo is hidden, so it cannot undo less or more than the person sees.

## Data and external services

- No new fields: deleted records already carry `deletedAt`, `deletedBy`, `deletedByName` and are in the phone's copy, so «Удалённое» works offline and reads no history.
- The history of a point: on the NAS copy it comes from the server (the phone keeps 60 days); without a network the screen shows those 60 days and says so. On Firebase the read limit stays (`HIST_MAX`), and the search looks only at what was loaded.

## Edge cases

- A deleted point whose name now belongs to another point: returning asks first and names the clash.
- A deleted entry of a deleted day: the day comes back with it, after a question.
- A point that was renamed: the search finds it by the old name too (the names in `before` and `after`).
- Points merged into one: the removed ones are in «Удалённое»; returning one says that its works have moved to the kept point.

## Out of scope

- A history button or a longer history in the point card: the card already lists the works with dates and names, and that is enough (owner, 2026-12-24).
- An «Undo» button right after an action (owner: not needed).

## Decisions

- Only the search and the deleted list; the point card stays — owner.
- «Удалённое» is built from the records, not from the history — agent: complete for the whole year, and offline.

## Owner check

On the NAS copy: delete a test to-do and a test entry, find both in «Удалённое», bring them back; search a real point and see its changes older than a week.

## Tests

- Events of a point: by its id in every kind of record, by an old name.
- The deleted list: kinds, order, a record past the year is not offered.
- Returning a point with a name clash, an entry of a deleted day.

## Open questions for the stage

- How the server filters the history by point (more than ten thousand entries): measured on a copy of the data in the spec.
