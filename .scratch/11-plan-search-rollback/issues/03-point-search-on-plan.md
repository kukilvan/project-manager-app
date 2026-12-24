Status: in review
Complexity: complex
Blocked by: 02

# 03. The search rule and the search on the plan

One rule by which points are found (names, lists, ranges, a single of a double, words), and its first screen: a field on the plan, the found points bright, the answer under the field. The other search fields move to the rule in ticket 04.

## Spec sections

§ 0 (D3–D7), § 3.1–3.4, § 4.1–4.3, § 8 (the rows on a name that is a word, «12», hundreds found, a drawing that cannot be opened, «📍 На чертеже», the place mode, a long paste, Hebrew), § 10. § 3.5 only the field itself.

## What to do

1. New `src/domain/pointsearch.js` (pure): `buildPointIndex(points, { fieldsOf, namesOf })` once per context, `searchPoints(index, text)` → `{ points, similar, missed, empty }`, by § 3.1–3.4.
2. New `src/app/views/searchfield.js`: the field (`type="search"`, `enterkeyhint="search"`, placeholder «Точки, слова или порт U38-05», its own «✖»), the paste rule, the 300 ms pause, Enter. The line of § 4.4 comes with ticket 04.
3. `planmodal.js`: the field in row 2 (the filter buttons stay beside it until ticket 04); § 4.1 (the jump to the one point, no jump with several, «❔ Не размеченные» and «🙈 Скрытые» switched off, the text kept across drawings and dropped when the plan closes).
4. The answer of § 4.2: every line of the table, «‹» «›», «☑ Выбрать», «Открыть»; names as elements of their own with `data-notr` (KI-34), sentence parts translated one by one (KI-7).
5. § 4.3: the search runs again when the context changes, the step kept by the point.
6. `plandraw.js`: bright and pale by the search; found points are drawn and tappable also when a filter hides or pales them; taps in the place mode ignore the search.
7. The test drawing (`src/domain/testplan.js`, `src/app/testplan.js`): a second drawing and points without a place; the count of points in `PROJECT_CONTEXT.md` gotchas and `tests/testplan.test.js`.
8. `CONTEXT.md` — **Point search** loses «planned»; guide, tour; translations; header comments; `node tools/code-map.mjs`.
9. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- A search stays below a few milliseconds on several hundred points (§ 9: below 1 ms on 719).
- In `?mem=1&memPlan=1` at 420 px: one point, several, only similar, a point on the other drawing, several there, without a place, hidden by a filter, missed pieces, nothing; «‹» «›» go round; «☑ Выбрать» adds to the choice; Hebrew mirrors.

## Tests to add

`tests/pointsearch.test.js`, as listed in § 10: every level; separators, layout, zeros, dots; doubles, triples, a range of nine that is not one; ranges with a letter on both sides; lists by commas, lines, spaces; noise; words in every field, Hebrew; racks that look like names; ports; the same name in two racks; an own name against a double; similar names; made-up points of all shapes of § 9.

## Owner check

On the NAS copy, «🗺 План»:
1. Type the name of one point: the drawing goes to it by itself.
2. Type several names with commas («C12, C15»): they are bright, the others pale; «›» walks from one to the next.
3. Type a word, such as a type or a floor: «Найдено: N».
4. Paste a message with names in it: the names are found, the rest is listed in «Не нашлись».
5. «☑ Выбрать» adds the found points to the choice.

Wrong: a point you know is not found, or the drawing jumps while several are found.
