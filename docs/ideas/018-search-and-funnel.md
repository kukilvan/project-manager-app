# Idea 018: One search for points, and all filters behind a funnel

Status: taken in — `.scratch/11-plan-search-rollback/description.md`, which changes it in places
Added: 2026-12-24

## Why

The search compares a piece of the name letter by letter (`latinKey(label).includes(...)`). Tried on sample names, 2026-12-24: «C12» does not find `FC/C-12` (the hyphen), «B06» does not find the double `FC/B05-06`, a list of names finds nothing, «камера» finds nothing. On the plan the search sees only the open drawing and jumps to the first match. «Что осталось» has no search at all. The filters take several rows on «План» and «Точки».

## Scenario

1. The owner gets a list of points in a chat: «C12, C15, C20-25». They copy it, paste it into the search on the plan: the found points stay bright, the line says «Найдено: 8», «☑ Выбрать» selects them all.
2. They type «B06» and get to `FC/B05-06`.
3. They type «камера FA просверлен»: cameras of rack FA with a problem or a note about drilling.
4. They type a point of another floor: «FC/D-04 на чертеже «Этаж 2»», «Открыть».
5. The funnel next to the field shows «2»: two filters are on. A tap opens all filters in one window with «✖ Сбросить фильтры».

## Behaviour

**One rule for every search field** (new pure module in `src/domain`), used by «План», «Точки», «Что осталось»:
- A name is compared without case, keyboard layout, slashes, hyphens, dots and spaces; the rack part may be left out.
- A name that is one single of a double or triple point finds that point (`B06` → `FC/B05-06`).
- Several names, separated by commas, semicolons or new lines, and ranges («C20-25», «C20–C25»). Names that were not found are listed: «Не нашлись: C99».
- Words look at the type, rack, floor, door configuration, the name on the plan, the note, and the open problems with their descriptions, in Russian and Hebrew. All words must fit.
- A panel port («U38-05») works as today.

**What a search does:**
- «Точки» and «Что осталось»: the list keeps only the found points.
- «План», one point: the drawing goes to it, as today. Several: they stay bright, the others go pale; the line «Найдено: N» with «‹», «›» to walk through them and «☑ Выбрать» to select them all.
- «План», a point on another drawing: its name, the drawing and «Открыть»; found on several drawings — the drawings with their counts.
- «✖» in the field clears the search.

**The funnel** stands right of the field on «План» and «Точки»: an icon and the number of switched-on filters. Its window holds the screen's filters as they are now (`multiFilter`, rule 13) and «✖ Сбросить фильтры». On «Точки» two more: «Этапы», the plan's own list («Осталось: протяжка», «Осталось: хивут»… and works), and «Этаж» with several values.

## What changes in existing behaviour

- «Точки» gets the same row as the plan: the field and the funnel; its filter buttons leave the screen.
- The racks, types and door configurations stay shared by «Точки» and «План» (idea 007). «Этапы» on «Точки»: shared or its own — the description decides.
- The filters keep their rules and are still forgotten when the app closes (owner, idea 007).

## Data and external services

None. The search runs on the data already in memory (about 1,000 points).

## Edge cases

- Text pasted from a chat with other words, dates, smiles: only what matches a point name counts; the rest is in «Не нашлись», cut after ten.
- The same name in two racks: both are found, the rack is shown.
- «05-06» or «12» alone: many matches; no jump, only the brightening and the count.
- A found point hidden by a filter: it is shown, and the line says that the filter hides N more.
- Nothing found: «Ничего не нашлось» and, when filters are on, «Сбросить фильтры».

## Out of scope

- Search by MAC and serial number (owner: not interested).
- Search by date or by who did the work (owner, 2026-12-24: no progress over time).
- Remembering searches.

## Decisions

- All six extensions together: names without separators and singles of a double, several names, words, other drawings, the row with the funnel and the two filters on «Точки», the search in «Что осталось» — owner.
- One pure rule for all screens — agent: today each screen compares in its own way.

## Owner check

On the NAS copy: a name without the hyphen; the second number of a double point; three names with commas; a word of a problem; a point of another floor from the plan; the same in «Точки» and «Что осталось»; two filters on, the funnel shows «2», reset.

## Tests

- The rule: separators, layout, doubles and triples, ranges, lists with noise, words in every field, ports, names in two racks.
- The «Точки» filters by stage and floor give the same points as the plan's filter.

## Open questions for the stage

- Search while typing or by Enter on the plan (today by Enter); proposed: while typing, after a short pause.
- Whether «Протяжки», the point pickers and the checks window take the same field in this stage or later.
