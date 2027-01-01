Status: in review
Complexity: medium
Blocked by: 09

# 15. The squeezed drawing, the choice on the plan, points of other pulls, the button of problems

Four small things around the drawing and «Проект». Idea 036, KI-44. **Done before ticket 11:** the photos on the plan use the same viewer.

## Spec sections

Idea `docs/ideas/036-small-fixes-2.md` (the button of problems, «☑ Выбрать на плане», pulls). KI-44. Spec 11 § 2.6 (the height of the drawing), which this ticket changes.

## What to do

1. **KI-44, first reproduce it** (the entry lists the suspects). `views/planview.js` watches its own size with a `ResizeObserver` and measures again, in every window with a drawing; the centre and the zoom stay, as `remeasure` does. A size of 0 (the viewer is taken out of the page or hidden) is skipped and measured when it is back. The observer ends with the window, the `resize` listener is not lost while the viewer is out of the page.
2. **«☑ Выбрать на плане»:** `drawingHeight` (`src/domain/planlayout.js`) without `panel`; switching the mode on by the button or by «выбрать найденные» scrolls to the drawing. Mind `visibleMiddle`: a found point must still come into the seen part.
3. **Pulls, step 1:** a pure function in `src/domain/pull.js`: the points taken by other pulls (chosen, not finished, the pull not deleted). In `views/pullview.js` the box in the funnel, the line with the number, the question of the search. It is computed from `allPulls()`, so the copies on the phone count too, and again when another phone changes a pull.
4. **The button of problems** in `views/project.js` (`problemsLine`), a `button`, readable in both themes.
5. Guide (the line «⚠ Открытых проблем: N — показать» changes too), translations, header comments, `node tools/code-map.mjs`, KI-44 fixed. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 375 and 420 px: «План», «Проверки/Шилют», «Протяжки» steps 1 and 3, «Какое место показать» keep the shape of the drawing when a card opens over them, the window changes its size, the keyboard comes and goes: a circle on the drawing stays a circle.
- The choice on: the drawing is as high as without it.

## Tests to add

`planlayout`: the height does not depend on the panel. `pull`: taken points — a partly finished pull, a deleted one, this pull itself, a point in two pulls.

## Owner check

On the NAS copy, on the iPhone from the icon:
1. «План» → a tap on a point → close the card. «Проверки/Шилют» → a tap on a point. The drawing keeps its shape.
2. «План» → «☑ Выбрать на плане»: the drawing fills the screen; two fingers up show the buttons.
3. «Протяжки» → a new one, choose two points, leave it; one more new one on the same drawing: the two points are not there. Type one of them into the search: the app asks.
4. «Проект»: the red button opens «Открытые проблемы».

Wrong: letters on the drawing narrow or flat, or a point vanishes from the pull it was chosen in.
