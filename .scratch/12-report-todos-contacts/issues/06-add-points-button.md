Status: in review
Complexity: simple
Blocked by: —

# 06. «➕ Добавить точки»

One button on «Точки» for the three ways of adding points, next to the count; the number of points with a length moves to «Проект».

## Spec sections

§ 6, § 10 (the add-points texts). `docs/ideas/031-add-points-button.md`, «Behaviour» to «Tests», is part of this spec.

## What to do

1. `menuWindow` moves from `views/planmodal.js` to `src/app/views/menuwindow.js`, unchanged.
2. The line of the count on «Точки»: «Точек: N», «➕ Добавить точки», «☑ Выбрать»; wrapping on a narrow screen. The upper buttons in two rows of two.
3. The window with «Группа новых точек», «Новая точка», «📐 Из чертежа» (`generatorForm()`, `pointForm(null)`, `drawingsHub()`).
4. `lengthTotals(points, metersOf)` in `src/domain/points.js` and the line under the table of «Проект».
5. The texts that name the old buttons (the empty lists, the guide «Шаг 1. Добавить точки», the tour topic «Добавить точки»). Unused strings go away.
6. Translations, header comments, `node tools/code-map.mjs`.
7. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1` at 320 and 420 px, Russian, English and Hebrew: the count line, the window, the tour topic from its first step to its last.
- A second tap on a line of the window opens no second form.

## Tests to add

`tests/domain.test.js` or `points`: `lengthTotals` with some lengths, none, all; a length of 0 counts as entered.

## Owner check

On the NAS copy:
1. «Точки»: two rows of two buttons, then «Точек: N», «➕ Добавить точки», «☑ Выбрать» in one line; no «с длиной».
2. «➕ Добавить точки» → each of the three lines opens its form; close each without saving.
3. «☑ Выбрать»: the add button is still there.
4. «Проект»: «Точек с длиной: … из … · метраж: … м».

Wrong: a button is cut or a line of the window opens the wrong form.
