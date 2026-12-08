Status: in review
Complexity: medium
Blocked by: —

# 01. Checks on the NAS copy

From this ticket on the owner checks every change where they work: on the NAS copy. Each build says what it is (`build.json`), and the session sees that the NAS serves the pushed build before it asks for a check.

## Spec sections

§ 1 (all), § 9 (ADR 0022, terms, code map), § 10 (the `nas-live` cases), § 11 (`tests/nas-live.test.js`, build info).

## What to do

1. **`build.json`** (§ 1.2), written next to `index.html` by both builds. `vite.config.js` computes the build stamp once and uses it for `__BUILD__` and for the file. `PM_BUILD_STAMP` and `PM_BUILD_COMMIT` override stamp and commit. The file is not precached.
2. `tools/same-code.mjs` sets both variables to fixed values for its two builds. Its `define` of `__BUILD__` stays: a base from before this ticket ignores the variables.
3. **`tools/nas-live.mjs`** (§ 1.3): host from `--host`, `PM_NAS_HOST` or `.nas-host` of the main checkout; the 15 s loop; every row of the results table with its exit code; the host never printed. Pure parts exported.
4. `.nas-host` into `.gitignore` **before** the file is written.
5. **ADR 0022** (§ 1.4); the status line of ADR 0011.
6. Docs of § 1.5: `CLAUDE.md` (within its budget of 60 lines and 6,000 bytes), `docs/workflow.md`, the State line of `PROJECT_CONTEXT.md`, `CONTEXT.md` («Build info», «NAS live check»), `docs/code-map.md` with its "Not code" list, `node tools/code-map.mjs`.
7. Ask the owner for the address once, in the Russian words of § 1.3, write `.nas-host`, then use the new route for this ticket's own push. The first run may wait while the NAS still serves the old build (§ 10).

## Done when

- `npm run build` and `npm run build:nas` write `build.json` with the five fields; `backend` differs; the built `sw.js` does not name `build.json`.
- `node tools/nas-live.mjs` against the real NAS exits 0 after the push and prints version, build, commit and schema, with `<host>` wherever the address would appear.
- `git status` and `git log -p` of the branch hold no address of the NAS.
- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.

## Tests to add

`tests/nas-live.test.js` and the build-info tests of § 11.

## Owner check

On the iPhone, icon «Проекты дом»: close it fully, open it again, ☰ → «Настройки» → the line «🔄 Обновить приложение (… сборка …)» shows exactly the build the session names (the first two steps of § 1.1). Wrong: another time even after pressing the line.
