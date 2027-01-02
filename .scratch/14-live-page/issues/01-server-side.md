Status: in review
Complexity: complex
Blocked by: —

# 01. The server side: schema 7, the routes, the job with the extract

The NAS gets everything a page needs except the drawing pictures: three new collections, the link routes and the public routes, and the job `live` that makes the extract. Nothing new is seen in the app. It goes first because the page has no data until the NAS project runs the job, so its message has to go out first.

This is one of the two largest tickets of the stage. Order of work: the extract (pure, with tests), the migration, the routes (real PocketBase), the job (fakes), the documents and the message, then the migration on a copy of the real data and the push.

## Spec sections

§ 2, § 3, § 4, § 5 without § 5.1, § 10, § 13 (`liveextract`, `live-job`, `pb-live`), § 14 (the rows of this ticket). ADR 0036, ADR 0035. Tried code: `trial/live.pb.js`, `trial/migration.js`.

## What to do

1. **Backup and rollback first** (`CLAUDE.md`, `docs/rollback.md`): tell the owner how to back up, make a rollback branch.
2. New `src/domain/liveextract.js` (pure): `liveExtract(ctx, project, { packs, dict })` → `{ extract, names }`, the whole of § 2.1 and § 2.2, built field by field; the fingerprint of § 2.3. With `packs` empty every page of a drawing has `pack: null`. `managerName` moves from `views/managersfolder.js` into `src/domain/managers.js`. A Russian string in it that is not UI (a stored work type) goes to `src/i18n/not-ui.json`.
3. Migration `pb/pb_migrations/1764000004_pm_schema_7.js`: `live_links`, `live_pages`, `live_files` (§ 3.1), every API rule `null`, rows erased with their project. `PB_SCHEMA` and `PM_SCHEMA` 7, `npm run pb:hooks`, `MIN_CLIENT_SCHEMA` stays 1.
4. New `pb/pb_hooks/pm/live.js`, registered in `pm.pb.js`: every row of § 4.1 and § 4.2, with `?small=1`.
5. New `scripts/live-job.mjs`, the command `live` in `scripts/nas-jobs.mjs`, the methods of the three collections in `scripts/pb-source.mjs`: § 5 steps 1–4 and 7 (its own lock `live.lock`, what counts as a change, `state.json`). Packs come in ticket 03: until then no page is made anew because a pack is missing. The release already carries `src/i18n/*.json` for `dict`; check it.
6. New `tools/live-dev.mjs`: the job against the local PocketBase (`tools/pb-dev.mjs`). The test drawings instead of Drive come with ticket 03.
7. `tools/nas-check.mjs`: check A16, its API part (`GET /api/pm/live` without a key answers 404 `no_page` with `no-store`). The `/live/` page is added to the check by ticket 02.
8. Documents: `docs/nas-requirements.md` (a version line, schema 7 in R-PB-8, `live` in R-JOB-1, R-SITE-1 `/live/`, R-SITE-3, A16); `nas-message-13.md` in this folder with the numbers of § 10 and what message 12 still owes (60 minutes for `backup` are enough; a separate result of the photos in `state.json` is left for now, KI-45); `docs/coding-standards.md` rule 19 (the extract is built field by field, the page never touches the app's data); `docs/workflow.md` (`tools/live-dev.mjs`); `CLAUDE.md`, Run, one line; `CONTEXT.md` **Extract** and **Live link** as far as built; ADR 0036 loses «planned». Header comments, `node tools/code-map.mjs`.
9. The migration runs on a copy of the real data first (`docs/workflow.md`, "A change with new migrations"), then the job on that data: compare the size and the time with § 12 (725 points, 118 KB). Self-check, push to `main`. The owner's message names the migration and the `before-update` copy.

## Done when

- `npm test` (with the server tests after `node tools/pb-dev.mjs fetch`), `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- The migration ran on a copy of the real data and the data is unchanged.
- On the local PocketBase: a link switched on by a route, the job run once, `GET /api/pm/live` with the key gives the extract; the old key is dead after «new».
- The key is in no log of PocketBase or of the job.
- After the push `node tools/nas-live.mjs` confirms the build and the schema.
- `nas-message-13.md` is handed to the owner.

## Tests to add

New `tests/liveextract.test.js`, `tests/live-job.test.js` (fakes), `tests/pb-live.test.js` (a real PocketBase), all as listed in § 13; of `live-job` the pack cases come with ticket 03. `nas-check.test.js`: A16.

## Owner check

On the NAS copy, on the iPhone from the icon:
1. The build line shows the new build.
2. The project opens; change something small (a note on a point) and see it saved, with no banner about the server.
3. Give the file `nas-message-13.md` to the NAS project. It adds the job to its schedule and updates itself.

Nothing new is seen in the app yet. Wrong: a banner «сервер…», or the change stays «ждёт отправки».

## Not verified before the owner

The job on the NAS itself (its time and memory), and Cloudflare in front of the new public address.

## Done differently

- `cabinetSettings` is read and watched (spec § 5 left it out): on an old point it says how many cables are to be pulled. `units` is left out instead.
- `live_pages` and `live_files` have `created` and `updated` beside the fields of § 3.1: the job's reader goes page by page in that order.
- «🔁 Сменить ссылку» sets `opened` to 0: nobody has opened the new link yet. `off` and `new` before the first «Включить» change nothing.
- The methods of `live_files` in `scripts/pb-source.mjs` come with ticket 03, where the packs are; so does step 6 of § 5.
- The extract of the current project on a copy of the real data: 725 points, 33 problems, 85 ready, 199 KB, 24 KB packed (§ 12 counted 118 KB, which is the points alone, without the marks on the sheets); the job 0.5 s for both projects, 117 MB at most.
