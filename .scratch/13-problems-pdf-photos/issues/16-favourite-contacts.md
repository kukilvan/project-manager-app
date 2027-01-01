Status: in review
Complexity: simple
Blocked by: —

# 16. Favourite contacts and «↕ Порядок»

A star on a contact, the favourites on top, the others in a closed row, arrows for the order. Idea 034.

## Spec sections

Idea `docs/ideas/034-favourite-contacts.md`. Spec 12 § 4.3 (the screen «Контакты»).

## What to do

1. `src/domain/contacts.js`: `contactList` puts favourites first; `moveUp` becomes a move up or down inside one part, numbering anew as today; the place of a contact whose star changed.
2. `views/contacts.js`: the star, the row «Остальные: N», «↕ Порядок» / «✔ Готово»; `placeField` goes. The mode and the open row survive a redraw when data comes.
3. Every other user of `contactList` looked through: «Кому решать», copying from another project (the star is not copied).
4. Three buttons and a long name at 375 px: the name wraps, the buttons do not. Hebrew: mirrored.
5. Guide, translations, header comments, `CONTEXT.md` (**Contact**: without «planned»), `node tools/code-map.mjs`. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1` at 375 px: no favourites, some, all; a contact without a phone; one contact.

## Tests to add

`contacts.test.js`: the order with favourites, a move inside a part and at its edges, equal numbers, a star put on and taken off.

## Owner check

On the NAS copy:
1. «Контакты» → «☆» on two people: they are on top, under them «Остальные: N».
2. «↕ Порядок» → «▼» on the first one: the two change places → «✔ Готово»: the arrows are gone.
3. Close the app and open it again: the same order.
