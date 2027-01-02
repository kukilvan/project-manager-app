Status: accepted
Complexity: medium
Blocked by: 04

# 05. The search and the legend as a filter

A manager finds a point by its name and leaves on the plan only the points of one state.

## Spec sections

§ 6.3 («The legend», «The search»), § 9 (tick taken off), § 11.2 (search rows). Mockup `mockups/live-page.html`.

## What to do

1. The field «Найти точку» on «План»: the rule of `src/domain/pointsearch.js` (`buildPointIndex`, `searchPoints`) over label, rack, type, floor and problems, the names in all three languages (coding standard 17: the page never compares names by itself). Up to 50 answers, «Ничего не найдено».
2. A tap on an answer: the sheet opens, the point comes into the upper part of the screen with a blue ring, its card opens. A point of a pale line switches the legend off. A point on no shown drawing: the card alone with «Места на плане нет».
3. The legend: a tap on a line leaves only its points bright, the others pale and without labels; the second tap gives all back. A mark of several points is bright when one of them is of that line.
4. Documents: guide. Header comments, `node tools/code-map.mjs`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- At 375 and 420 px, three languages: a single of a double point, a list «C12, C15», a rack, a word of a problem, an answer on another sheet; with the keyboard open the answers are reachable.

## Tests to add

`tests/live-search.test.js`: the index over an extract, what each kind of text finds, which marks stay bright.

## Owner check

On the iPhone, the icon of the page:
1. Type a point number: the answer, a tap shows its place with a blue ring.
2. Type the same in the app's «Точки»: the same points are found.
3. Tap a line of the legend: only those points stay bright; tap again.

Wrong: the keyboard covers the answers; a point found in the app is not found on the page.

## Not verified before the owner

The iPhone keyboard.


## Done differently

- The legend has a line under it that says its colors can be tapped, and another text while one is chosen (the owner's wish at the check).
- More than 50 answers: a last line «50 из N». After an answer is chosen the typed text stays, and a tap on the field brings the list back.
- The card is lower on a short screen (at least 260 px stay above it), and the found point stands in the middle of what is left of the sheet.
- The page looks for nothing it does not hold: notes, cables, panel ports and door configurations find in the app only.
- `seed.js` marks its two built lists as droppable, so they no longer get into the script of the page: 76 KB.

## Not verified before the owner

The iPhone keyboard.
