Status: in review
Complexity: medium
Blocked by: 01

# 02. The order of the plan screen: rows, three windows, tools, legend, height

The plan is put in order: a few rows above the drawing, the rare buttons behind «🔧», «⚙️ Инструменты» and «☁️ PDF и Диск», a two-column legend, a drawing as high as the screen allows. Nothing behind the buttons changes. The filters stand in row 2 as they are until ticket 04; the search field comes in ticket 03.

## Spec sections

§ 2 (all), § 8 (the rows on a turned phone and on a drawing that cannot be opened). Mockup `mockups/plan-screen.html`.

## What to do

1. `src/app/views/planmodal.js`: the rows of § 2.1 from top to bottom, the empty state without drawings, «Открываю чертёж…» in the place of the count line. A drawing that cannot be opened keeps rows 1 and 2 and hides row 3 and what is under it.
2. The three windows of § 2.2 with their texts; a tap closes the window and does what the button did, under the same conditions. «🗑 Убрать чертёж» stands apart in the colour of danger and keeps its question.
3. Tools (§ 2.3): the filled «✔ Нажмите место», the strip with «Выключить» or «Отмена», one tool at a time, a tool ends the choice and the choice ends the tool; after a choice in «⚙️» the window scrolls so that row 3 is at its top.
4. «✔ Выбор» and its panel (§ 2.4), the legend (§ 2.5).
5. The height (§ 2.6): the rule as a pure function, `setHeight(px)` in `planview.js` keeping the middle and the zoom; no change while `:root.kb`; other screens keep their heights.
6. `aria-label` «Чертежи проекта» (and «Фильтры» on the funnel, ticket 04); 48 × 48 px; texts wrap at 375 px and in Hebrew.
7. Guide, the tour steps that point at plan buttons, translations (rule 12), header comments, `node tools/code-map.mjs`.
8. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 375 and 420 px and on a wide window, Russian and Hebrew, dark and light: every line of § 2.1 and § 2.2 is there and does what it did; no button is narrower than its longest word.
- The drawing starts above the middle of a 420 × 880 screen. If only the filter buttons still standing in row 2 prevent this, ticket 04 checks it.
- With points chosen, a change of the window size recomputes the height and the choice stays.

## Tests to add

The height rule of § 2.6; i18n coverage.

## Owner check

On the NAS copy:
1. «🗺 План»: at the top the drawing list and «🔧», then the filters, then «➕ Точка на плане» and «☑ Выбрать на плане», then the drawing, the legend, «⚙️ Инструменты» and «☁️ PDF и Диск».
2. Open each of the three windows and try one line in each.
3. «⚙️» → «🚪 Двери»: the strip appears, «Выключить» ends it.
4. «☑ Выбрать на плане» → choose two points: «Выбрано: 2», the panel above the drawing, «Снять».

Wrong: a button that was on the plan before is missing, or the drawing jumps or becomes very small.
