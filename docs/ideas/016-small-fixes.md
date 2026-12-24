# Idea 016: Small fixes from the list of 2026-12-24

Status: accepted 2026-12-24 — quick fix «Правка: мелочи» (no stage); this file is its spec
Added: 2026-12-24

## Why

The agent walked the app on 2026-12-24 and listed small things that are wrong or untidy. The owner agreed to fix all of them. Each takes minutes; together they are one quick fix.

## Scenario

1. A person who has no project yet opens ☰ → «Руководства» → «📖 Как пользоваться приложением» and reads the guide.
2. Somebody creates a project: the helper is not filled in with a name of a person they do not know.
3. A project has no contractor and no object: the Russian daily report still says where the day was.
4. The owner sees one spelling, «шилют», on every screen, and no technical line on the plan.

## Behaviour

1. **The guide without a project (KI-21).** `content()` in `src/app/shell.js` answers the `guide` screen before the no-project check. The general part and «Словарик» need no project; «Шпаргалка» shows what the pool has, or its usual empty text.
2. **The default helper.** `src/app/views/wizard.js` (`data.helper`, `data.helperHe`) and `src/app/views/projects.js` (`values`) prefill one fixed name for every user of the app. Instead: the helper of the project that is open now, both names; no open project — empty fields. An empty helper already means «сам» / «לבד».
3. **The place line of the daily report.** `headerParts` in `src/domain/doh.js`: without contractor and object the Russian and English line is only « сам», with a space in front. It falls back to the project's name, as the Hebrew line does. The same for a one-off project whose day has no object.
4. **One spelling «шилют»** (`CONTEXT.md`), in every form: «Шкафы и шилют», «В шилюте», «Настройки шилюта». Today about half of the lines say «шильют». Screens, toasts, the guide, the tour; the dictionary keys in `src/i18n/src/*.json` change with them. Hebrew file and sheet names on Drive do not change.
5. **«Не размеченные»** with two «н», in the plan filter and every text around it (today «Не размеченые», «не размеченых»).
6. **No technical line on the plan.** «Открытие плана: … · файл чертежа с … · модуль PDF …» goes only to «Журнал событий» (`info(line)` stays).
7. **The guide line about notes** (section «Дела и заметки») names no passwords: «Заметки удобны для того, что нужно помнить по проекту: адреса, контакты, договорённости.» (Today: «пароли шкафов, адреса, контакты».) Idea 023 changes the line again when «Контакты» appears.

## What changes in existing behaviour

- New projects get the current project's helper instead of a fixed name. Existing projects and days keep theirs.
- A report without contractor and object shows the project's name. Reports that have either look as today.

## Data and external services

None.

## Edge cases

- «Отчёт за месяц» and the Excel export build the place through the same `headerParts`: they change together.
- A stored text with the old spelling (a note, a work name typed by the owner) is never rewritten.
- The plan is opened for the first time and the drawing is being downloaded: the status line «Чертёж скачан с Google Диска…» stays.

## Out of scope

- The Hebrew name of a helper typed only in Russian, and a Hebrew field for the owner's own text in the report (owner, 2026-12-24: not needed).

## Decisions

- Fix everything on the list — owner.
- Remove the advice about passwords from the guide; the owner keeps none in notes — owner.
- Prefill the helper from the open project instead of leaving it empty — agent: the owner usually keeps the same helper on the next site.
- «шилют», not «шильют» — agent: the glossary has it, and so do the newer screens.

## Owner check

1. «Ещё»: the line reads «Шкафы и шилют». Open the plan: no line «Открытие плана…», the filter says «Не размеченные».
2. ☰ → Проект → «Новый проект»: the helper is the one of the current project. Close the window without creating.
3. ☰ → Руководства → «📖 Как пользоваться приложением» → «Дела и заметки»: no word about passwords.

The guide without a project and the place line are checked by the session in test mode.

## Tests

- `headerParts`: contractor and object, only one of them, none (the project's name), a one-off project with and without the day's object; no leading space.
- The coverage test of translations passes with the new spellings; a search finds no «шильют» and no «размечены[йхе]» with one «н» in `src/`.

## Open questions for the stage

None.
