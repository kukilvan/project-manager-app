Status: in review

# Stage 12. Report, to-dos and contacts — review

## What was reviewed

- Commits `c4238ba..4c2e8c5` (from «Accepted by owner: Slicing 12» to «✅ Checked by owner: ticket 12.8»): all eight tickets of `.scratch/12-report-todos-contacts/issues/`.
- Code: what the stage changed in `src/`, `pb/`, `scripts/`, the translations and the tests; docs: the spec, ideas 030 and 031, `CONTEXT.md`, `KNOWN_ISSUES.md`, the guide.
- Against `spec.md`, the tickets and `docs/coding-standards.md` (rules 1–17). The code-review skill at effort high, two looks.

## Tests

- Start: 956/956 (Windows, Node 24).
- End: 957/957 (one test added, three extended: F1). `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check`, `node tools/ru-comments.mjs` and `node scripts/pb-hooks-build.mjs --check` pass.

## Verified by running

- **A real PocketBase with a fake push service** (the server tests): F1 shown before the fix and gone after it; the rest of the reminders as before.
- **The app**, `?mem=1&memPlan=1`, 420 px, dark: «Проверьте отчёт» with lengths, meters, a time and a delay filled one after another to «Всё исправлено», the day not red after it, the text given to a stand-in of the share window; a deleted work keeps its name, its line goes with «✔ Принять новые данные»; urgent to-dos with both refusals tried (no text, a passed hour), the circle, another project's to-do; contacts, their links, copying and «уже есть»; «➕ Добавить точки»; the search and «▽» in the checks window (one, several, «ОК» and a data change do not move the choice), in «Что осталось» and on steps 1 and 3 of a pull.
- **Hebrew**: to-dos, the form, contacts, the address, the count line of «Точки» — no Russian text but the typed one.
- **The NAS build on the local PocketBase**: sign-in, a project, «Время напоминаний».
- **Not verified here:** the iPhone (the share window, a notification with the app closed), a real push service, «Поставить точки в панель», the points picker of the report and «Какая это точка?» with the funnel (read only), the morning window, the geolocation, light theme, the Firebase copy (read only).

## Findings

- **F1** — The form promised «🔔 Напомнить: … в 16:00» for today, and nothing came: when the hour went by with nothing to send (or the phone subscribed after it), the server closed the whole day, so a later hour set the same day was skipped. `takeTurn` and `savePhone` in `pb/pb_hooks/pm/push.js`, `remindMoment` in `src/domain/urgent.js`. **Fix now:** only the hour is over (`passed`), the day is closed by a sent reminder only; a phone with a changed address keeps its marks. No migration. Tests; spec § 3.3.

No fix-round finding.

## Wishes for later stages

- None.
