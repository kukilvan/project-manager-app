Status: in review

# Stage 10. Checks and labels — review

## What was reviewed

- Commits `a36e597..8dd17ec` (from the last commit before idea 014 to «✅ Checked by owner: Ticket 10.7»): all eight tickets of `.scratch/10-checks-and-labels/issues/`.
- Code: everything the stage changed in `src/` and `scripts/`, the translations and the tests; docs: the spec, ADR 0025, `CONTEXT.md`, `KNOWN_ISSUES.md`, the code map.
- Against `spec.md`, idea 015 (ticket 08), the tickets and `docs/coding-standards.md` (rules 1–16). Two passes: standards, then spec; plus the code-review skill at effort high.

## Tests

- Start: 761/761 (Windows, Node 24).
- End: 765/765 (four tests added: F1–F5). `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` and `node tools/ru-comments.mjs` pass.

## Verified by running

- **Random rounds.** A scratchpad script over the real domain code: 600 series of up to 25 taps, forms, deletions and undos on four points. After every step: an undo restores exactly what was there, an open fault keeps its cable faulty, every faulty cable has a row in the list, the report counts each cable once a day and shows no result. It found F2; after the fix no cable has two open faults.
- **Point merges.** 1,200 random merges with window records: the state, the labels and the faults of every cable move to the right place.
- **The owner's data.** The newest backup (2026-12-23, 1,016 points of both projects), the code before the stage against the code of the stage: the same statuses, plan colours, works left and offered, 117 report texts in three languages, Excel files and four management sheets. There are no faults or window records in it yet. Repeated after the fixes: the same.
- **The app**, fresh builds at 420 px, `?mem=1&memPlan=1`: a double point, a fault with every kind of marks, both orders, the end of a rack and of a type, points without a drawing, a record of an earlier day, the day and the time of «Шилют», the report, the list, a fault of a cable the point no longer has, the question of both forms with every answer, the point card; Hebrew with the light theme. No console errors.
- **The fixes** in the app: F1 (the morning entry changed to «Работает» clears the cable), F2 (only the newer fault opens again), F5 (undo of «ОК» in «Откат записей» when it had revived a record). F3, F4 and the undo that returns «Не работает» are covered by tests only.
- **Not verified here:** the iPhone, the real Google Sheet with faults, two real phones offline (the owner and ticket 04 checked these before the fixes).

## Findings

- **F1** — An entry of the day changed from «Не работает» to «Работает», with the answer «Да, исправлены», closed the fault but left the cable red and listed as «без подробностей»: the entry kept the time it was created, so the failed check recorded later that day in the checks window still decided. `entryForm` in `src/app/views/doh.js`. **Fix now:** a changed result or work counts as a check made at that moment (`editedCheckTime` in `src/domain/checkrecord.js`); a test.
- **F2** — A fault already fixed opened again next to a newer one: fault, «ОК», a new fault, «ОК» on one cable in one day, then the record taken back. The list and the management sheet would show the cable twice, with the old marks. `reopenFaults` in `src/domain/checkrecord.js`. **Fix now:** a fault stays closed when another one was marked on its cable after it was solved; a test.
- **F3** — «Текен хивута» was not in the project's backup file, so a project restored from it got standard B and the wrong wire colours. `src/app/backup.js`. **Fix now:** written when it is chosen; a test.
- **F4** — «Работает» written into an earlier day asked about a fault marked later and closed it, while the cable stayed red by the later failed check. `faultsAsked` in `src/domain/checkrecord.js`. **Fix now:** such a fault is not asked about and stays open; a test.
- **F5** — Undoing «ОК» in «Откат записей» returned the check to «Не работает» but left its fault closed, so its marks were gone from the list. `src/app/views/history.js`. **Fix now:** the fault opens again, as it does after the same change in the entry form (`entriesUndone` in `src/domain/checkrecord.js`); a test.

No fix-round finding and no deferral. Spec §§ 2.5 and 7 have the rules of F1, F2, F4 and F5.

## Wishes for later stages

- KI-26 (the flaky history test) stopped a deploy for the second time, that of ticket 10.7: worth a quick fix.
