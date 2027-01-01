# Idea 034: Favourite contacts and their order

Status: done — ticket 13.16, checked by the owner 2027-01-01; sliced into `.scratch/13-problems-pdf-photos/issues/16-favourite-contacts.md`
Added: 2027-01-01

## Why

The list «Контакты» has grown: the few people called every day stand among everybody else, and moving one up takes opening the card for every step.

## Scenario

1. «Контакты»: a tap on «☆», the third button of a card, and the person goes up to the favourites, the star is filled «★».
2. Under the favourites one closed row «Остальные: 12». A tap opens it, another closes it.
3. At the bottom, beside «➕ Добавить», the button «↕ Порядок». A tap: «▲» and «▼» appear on every card. The owner moves people, taps «✔ Готово», the arrows are gone.

## Behaviour

- **The star** stands after «📞» and «💬», also on a contact without a phone. `aria-label` «В избранное» / «Убрать из избранного». A new favourite goes to the end of the favourites; a star taken off puts the person at the end of the others.
- **Favourites** are on top, open. The others are in the closed row «Остальные: N», closed every time the screen is opened. Everybody a favourite: no such row.
- **No favourites:** the whole list is open, as today, without the row.
- **«↕ Порядок»** switches the arrows on for all cards, favourites and others, and opens the closed row; the button turns into «✔ Готово». A person moves within their own part. The first has no «▲», the last no «▼» (shown pale, the cards do not jump). Every press is saved at once. Leaving the screen switches the mode off. One contact: no button.
- While the mode is on, a tap on the name does not open the card.

## What changes in existing behaviour

«⬆ Поднять в списке» and «Место в списке» leave the contact's form.

## Data and external services

An optional field `fav` on the contact (the project subcollection `contacts`), no migration. `order` stays as it is. The star belongs to the project: every member and every device sees it, as the order.

## Edge cases

- No network: as every change, it goes out later.
- Two phones move people at once: equal `order` numbers are numbered anew, as `moveUp` does today.
- «Взять из другого проекта»: people come without the star, at the end.
- A favourite is deleted and returned from «Удалённое»: still a favourite.
- «Кому решать» (the choice of a contact for a problem) lists the favourites first, in the same order, without a closed row.

## Out of scope

Favourites of one's own for every member; favourites common to all projects; dragging by a finger.

## Decisions

- «↕ Порядок» at the bottom beside «➕ Добавить», not arrows always on the cards — owner.
- The star is common to the project — owner.
- The others are closed at every opening; no favourites — everything open — agent.
- The old button in the form goes — agent: two ways for one thing.

## Owner check

In the ticket.

## Tests

In the ticket.

## Open questions for the stage

none
