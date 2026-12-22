# Idea 013: Readiness by rack counts the same works as the plan colour

Status: done (2026-12-22) — quick fix «Правка: готовность по шкафам как на плане» (no stage)
Added: 2026-12-22

## Why

The owner unticks works that do not matter for a point's colour (idea 008), for example the checks: the point is dark green on the plan without them. The bars per rack on the «Проект» tab («Шкаф FA — 2 из 171») ignore the box and wait for every work, so they stay almost empty and red while the plan already shows many finished points. The owner wants the overall progress of the project to follow the same choice of works as the plan.

## Scenario

1. The owner opens «📋 Справочники» → «Каталог работ» → a check work. The box is now called «Учитывать в готовности точки»; it is unticked, as they left it before.
2. On «🗺 План» a point with all the ticked works done is dark green, as today.
3. On «Проект» the bar of its rack counts this point as done: the number on the bar is the number of the rack's points that are dark green by the plan's rule.
4. The owner ticks the box again: the plan and the bars both go back to waiting for the work.
5. The table by point type under the bars still shows how many points are really pulled, installed and checked.

## Behaviour

**The bars.** A point is done when the plan's rule for the point itself gives dark green, that is `planColor(point, ctx, infoFn).full` is true (`src/domain/plan.js`):
- the works with the box unticked are left out; a «Протяжка» work always counts;
- an open problem or «Неисправна» — not done;
- a point with no works to count — not done (grey or blue on the plan);
- a legacy point — by its type's stages, as on the plan; the box has no effect on it.

Total, order of the racks, «Без шкафа», the texts «Шкаф FA» and «2 из 171», the width and the colour of a bar: unchanged.

**The box** (`src/app/views/settings.js`), one for the plan and the bars, the stored field stays `planColour`:

| Where | Russian | English | Hebrew |
|---|---|---|---|
| label | Учитывать в готовности точки | Count in the point's readiness | לכלול במוכנות הנקודה |
| hint | Снимите для работ, которые делаются отдельным этапом (например, подключение в шкафу): без них точка станет зелёной на плане и войдёт в готовые на вкладке «Проект». В отчёте и таблицах работа остаётся. | by the fix | by the fix |
| mark in the list of works | · не в готовности | · not in readiness | · לא במוכנות |

**The in-app guide** (`src/app/views/guide.js`): the line about the box gets the new name and says that the bars on «Проект» follow it too; the line «Проект — главная: готовность по шкафам…» stays.

## What changes in existing behaviour

- The bars usually grow: points that wait only for unticked works become done.
- They can also go down: a finished point with an open problem no longer counts, and neither does a point without any works (today it counts as done).
- With no work unticked, no open problems and no points without works, the numbers are the same as today.
- The box, its hint and the mark in the list are renamed.
- Unchanged: the plan colours and «PDF с номерами», the table by type, «⚠ Открытых проблем», «Что осталось», the point card, reports, the management sheets with «Итоги по шкафам».

## Data and external services

None new: no new field, no migration, nothing for the shared pool (ADR 0018 holds). The boxes already unticked keep working.

## Edge cases

- All the works after the pull are unticked: the point is done once it is pulled.
- Every work of a point is unticked and it has no pull: not done, grey or blue as on the plan.
- A point that is not placed on any drawing: counted by the same rule.
- Points sharing one mark (a pair, a triple): the plan paints the mark by the least finished one; the bar counts each point by itself, so a rack can have more done points than dark-green marks.
- A check with the result «Не работает»: red on the plan, not done, even when the checks are unticked.
- The box changed on another phone: the bars recount when the change arrives, like the plan.
- No network: everything is computed on the phone.

## Out of scope

- The table by type (Всего, Протянуто, Установлено, Проверено): no new column, no dashes.
- A separate box for «Проект».
- «Итоги по шкафам» and the rest of the management sheets, reports.
- Partial progress in a bar (shares of works): a bar still counts whole points.

## Decisions

- Done = dark green on the plan, open problems included in the rule — owner.
- The table by type stays as it is — owner: it shows what is really done.
- One box with a new name, not two — owner.
- One quick fix instead of a stage, the very next one — owner, on the agent's advice: one calculation and a few texts, no new data, every choice is made here.
- A point without works is not done — agent, confirmed by the owner: the same as on the plan.
- The field name `planColour` stays — agent: renaming it would need a migration and would break older builds.
- The bars ask `planColor` instead of repeating its rule — agent: the two can never disagree again.

## Owner check

On the NAS copy («Проекты дом»), after the build check:
1. «📋 Справочники» → «Каталог работ» → a check work: the box is called «Учитывать в готовности точки» and is unticked, as you left it. In the list the work has «· не в готовности».
2. «Проект»: the bars show more done points than before for the racks where the plan has dark-green points.
3. Take a rack with few dark-green points and count them on the plan (filter by the rack): the bar shows the same number, not counting pairs on one mark and points not placed on a drawing.
4. The table by type has the same numbers as before.

## Tests

- `readinessByCabinet`: a point with everything done except an unticked work — done; the same work ticked — not done; only the pull done and the rest unticked — done.
- An open problem, a solved problem, «Не работает» with the checks unticked.
- A point without works; a point whose works are all unticked.
- A legacy point: the same result as today, whatever the box.
- For every point of the test drawing (`src/domain/testplan.js`): done in the bars exactly when `planColor(...).full`.
- The existing test «готовность по шкафам» passes; its `isFinished` part follows wherever the rule lives.
- Translation coverage for the renamed strings.

## Open questions for the stage

None for the owner. For the fix session:
- `src/domain/plan.js` already imports `src/domain/remaining.js`, so `readinessByCabinet` calling `planColor` from there would make an import circle: move it (for example into `plan.js`). `isFinished` has no other caller in `src/` or `scripts/`: drop it or make it the same rule.
- Pass the app's cached `infoOf` as `infoFn` from `src/app/views/project.js`; today every point is computed again for the bars.
- Rename in `src/i18n/src/08-settings.json` and `12-guide-1.json`, then `node scripts/i18n-build.mjs`; update the comment above `planColourPatch` and the entries **Readiness** and **Not in the plan colour** of `CONTEXT.md`.
- Check in `?mem=1&memPlan=1`: every box is ticked there at the start, and FA/C-06 has everything done except «HIV_DEV»; untick that work and FA/C-06 must turn dark green and add one to the bar of rack FA.
