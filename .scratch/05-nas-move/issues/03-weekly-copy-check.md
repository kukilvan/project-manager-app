Status: in review
Complexity: complex
Blocked by: 02

# 03. The weekly check of the copies

Every Sunday GitHub restores the newest export into a throwaway PocketBase, compares every document and e-mails the owner when something is wrong. It runs in the private repository of the copies; all its code lives here.

## Spec sections

§ 2 (all), § 9 (term «Copy check», code map), § 10 (the weekly-check cases), § 11 (`tests/backup-check.test.js`, workflows).

## What to do

1. `src/domain/backupcheck.js`: the pure rules of the six checks and the Russian summary (§ 2.2, § 2.3).
2. `scripts/backup-check.mjs`: files, the throwaway server, `PM_CHECK_SIMULATE`, `PM_REPO_SIZE_KB`, `GITHUB_STEP_SUMMARY`, exit codes 0 / 1 / 2. No npm package.
3. `.github/workflows/backup-check.yml` (`workflow_call` only) and `tools/check-copies.yml`, the caller (§ 2.1).
4. `CONTEXT.md` («Copy check»), header comments, `docs/code-map.md` with its "Not code" list.
5. Self-check on the PC, also on a copy of the newest real folder of `polevoy-backups` (cloned into the scratchpad; work data, never into this repo): green, and red with `broken`.
6. **Order matters:** first push to `main` here (the caller points to `backup-check.yml@main`), then add the caller to `polevoy-backups` as in § 2.1, then start it by hand (`gh workflow run`), once plain and once with `broken`. Nothing else in that repository is touched.

Notes from slicing:

- `runRestore` (`scripts/pb-restore.mjs`) returns only an exit code, not the differences, and does write and compare in one go. The exported `writeRestore` and `verifyRestore` (which returns the differences), or two `runRestore` calls, give the count, the 20 lines and the place to change one record for `broken`.
- `startPocketBase` (`tools/pb-dev.mjs`) creates test users unless `users: false`.
- The restore tool prints e-mails and, in a refused batch, the server's error text: that stays in the private log. The summary gets names, keys and counts only.
- Checked 2026-12-08: Actions of `polevoy-backups` are enabled with all actions and reusable workflows allowed.

## Done when

- The manual run in `polevoy-backups` is green and its page shows «✅ Копии в порядке» with the six lines.
- The `broken` run is red, with the trial line and one difference in check 4.
- A value planted in a test record never appears in the summary.
- `npm test`, `npm run build`, `node tools/code-map.mjs --check` pass.

## Tests to add

`tests/backup-check.test.js` and the workflow checks of § 11.

## Owner check

Nothing on the phone changes. On the PC or phone, github.com, signed in as the owner:

1. Repository `polevoy-backups` → «Actions» → «Проверка копий»: the plain run is green, its page reads «✅ Копии в порядке».
2. The e-mail «Run failed: Проверка копий» from the `broken` run arrived. No e-mail: GitHub → Settings → «Notifications» → «Actions», switch on e-mail for failed workflows, and the session runs `broken` again.

The first scheduled run (the following Sunday) is looked at in «Ревью 5», or by the owner if the review comes earlier.
