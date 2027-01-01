Status: in review
Complexity: medium
Blocked by: —

# 17. «− 1 +» for quantities, capital letters in the fields

One control for every number of pieces; the keyboard begins names and notes with a capital. Idea 036.

## Spec sections

Idea `docs/ideas/036-small-fixes-2.md` (quantity, capital letters).

## What to do

1. One control for a quantity, made from `views/hourspad.js` (which uses it too, its look and limits unchanged): «−», the number that opens the keypad, «+». Rules in `src/domain/` beside `extrahours.js`.
2. A field type of `formModal` for it. In `entryForm` (`views/doh.js`): `quantity` when the unit of the work is a piece, `pullCount`. **The 1 is not a typed value:** not saved while the field is hidden, dropped when the work changes to one in meters. The check «Выберите точки или укажите количество» stays for meters.
3. What counts as pieces: every unit except meters and minutes; «по кабелю» and «точка» are pieces. Look at the units of the owner's shared list in the newest backup (scratchpad only), and write the rule down here.
4. `qtyList` (`src/app/ui.js`), the own composition of a point (`views/points.js`), `views/ownworks.js` (from the present number; empty stays possible; down to 0, which removes the work).
5. **Capitals:** `formModal` switches them off for every text field today. The default becomes «sentences»; `latin`, `tel`, number, `dir: 'rtl'`, and fields marked as an address, a link or a key stay off. Then every `h('input')` and `h('textarea')` of `src/app/` one by one: notes, to-dos, comments, names — on; the list of exceptions is in the idea.
6. A coding standard for both: a quantity uses the control, a new text field says its capitals when it differs from the default.
7. Guide, translations, header comments, `node tools/code-map.mjs`. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1`: an entry with points has no quantity saved; one without points has 1; an old entry shows its own number.
- At 375 px the rows of the composition (name, «−», number, «+», «✕») fit.

## Tests to add

The rules of the control: the lower edge, a fraction, an empty field. Which units are pieces. The entry: a hidden quantity is not written.

## Owner check

On the NAS copy, on the iPhone:
1. «Добавить работу» → «Доп. работа» → «Установка шкафа»: «Количество» is 1; «+» twice → 3; a tap on the number → type 12.
2. The same with «Установка таалы»: an empty field, as before.
3. «Заметки» → a new one: the first letter is a capital. The search of points: a small one.
4. A point → «Изменить» → its devices: «−» and «+».

Wrong: a work on points got a quantity of its own in the report.
