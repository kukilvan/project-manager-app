# A point holds any number of open problems, several of one kind too

Status: accepted

ADR 0017 allowed one open mark per problem of the list and point: marking the same kind again rewrote the description of the first. The owner found it at the check of ticket 13.2 (idea 032): a point often has two troubles of one kind, and the first was lost without a question. Decision: one problem of a point is a kind **and** a description (the ready one, or own text compared without invisible direction marks and double spaces; no description is a description of its own). «⚠ Проблема» with the same kind and description updates the open mark, so marking many points twice doubles nothing; any other description makes a new mark. An open problem is changed only by a tap on it in the point card. The rest of ADR 0017 stays.

Options considered. A question «replace or add?» at every second mark of a kind: rejected, one tap more on site, and with many points selected the answer differs per point. A new mark every time: rejected, marking a selection twice would double every problem.

## Consequences

- Two open marks of a point with the same kind and description are duplicates (two members offline): screens show the newest, «Решено», «Кому решать» and a change write both.
- «✔ Решено» of one problem closes that one; «✔ Решено» for selected points still closes every problem of the chosen kind.
- A change keeps `markedAt`, `markedBy` and so the day of the problem; the history says who changed it. A change that would make two equal problems on the point is refused.
- Numbers by kind count points, a point once; the number of open problems counts each of them.
- A point merge closes a mark only when the kept point has the same problem with the same description; before, a mark of the same kind was closed.
- No migration: old marks are read by the new rule as they are.
