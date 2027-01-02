# Project Manager (Менеджер проектов)

Offline-first PWA for low-voltage installers in Israel: project points, drawings, cable pulls, racks and labels, daily reports in Russian and Hebrew, Google Sheets for management.

## Rules

- Talk to the owner in Russian. Everything new in the repo — docs, code comments, commit messages — is English. Old Russian comments are translated when a session edits that code. App UI: Russian (source), English, Hebrew (RTL).
- **Golden rule (ADR 0011):** code reaches `main` only after the full self-check (`docs/workflow.md`); every push to `main` deploys the GitHub site and, about a minute later, the owner's NAS copy; the owner checks on the NAS copy (ADR 0022). Stage docs (description, spec, tickets, review) reach `main` only after the owner's «Коммит».
- **FIRST ACTION of every session, before reading any file: rename the session** to the step's title («Тикет 1.7», «Описание 2», «Правка: <slug>»; `docs/workflow.md`, "Start of a session"). Desktop app: `ToolSearch` "select:mcp__ccd_session_mgmt__set_session_title", then `set_session_title` with `session_id: "self"`. The owner renames by hand when you skip it: never skip it, and say «Сессия переименована: …» in your first message.
- The owner starts a session with «дальше» (do the Next step of `PROJECT_CONTEXT.md`) or «Правка: …» (quick fix, `docs/workflow.md`). Read `docs/workflow.md` first in every session.
- Never print secrets (service account JSON, tokens, Firebase configs of users) — in replies, logs or commands.
- Never commit work data, customer drawings, the owner's backups or keys: the repo is public (ADR 0005). Keep such files in the scratchpad.
- Never delete anything on the owner's Google Drive or in Firebase yourself; give the owner a list.
- Before a risky change (data migration, mass edit of points, drawing versions) tell the owner how to back up (☰ → Данные → Резервная копия на Диск) and offer a rollback branch (`docs/rollback.md`).
- Every bug or rare failure not fixed now goes to `KNOWN_ISSUES.md` in the same session.
- Code, docs and messages use the words of `CONTEXT.md`.

## Run

Owner's shell: PowerShell, in the project folder. Node.js 22+.

- Install dependencies: `npm ci`
- Tests: `npm test` (node:test)
- Build: `npm run build` (output `dist/`); NAS build: `npm run build:nas` (output `dist-nas/`); release files: `node scripts/nas-pack.mjs out/`
- Start locally: `npx vite preview --port 4176` after a build, open `http://localhost:4176/project-manager-app/?mem=1` (test mode, `docs/workflow.md`); stop: Ctrl+C in that window
- Dev server with reload: `npm run dev`
- Translations after adding UI strings: `node scripts/i18n-build.mjs`
- Code map: `node tools/code-map.mjs` (check only: `--check`)
- Only comments changed: `node tools/same-code.mjs`
- NAS check: `node tools/nas-check.mjs https://<host>`
- Local PocketBase (NAS tickets): `node tools/pb-dev.mjs fetch` once, then `node tools/pb-dev.mjs up [--empty] [--serve dist-nas]`; sign in as a restored user: `node tools/pb-dev.mjs password <e-mail>`; stop: `node tools/pb-dev.mjs down`
- Live page data on the local PocketBase (the NAS job `live`, once): `node tools/live-dev.mjs [--drawings <folder>]`
- Deploy: push to `main`; watch it: `gh run list --workflow pages.yml --limit 1`
- NAS live check (after a push): `node tools/nas-live.mjs`; the address is in `.nas-host` (git-ignored, never print it)

## Agent skills

- Issue tracker: local markdown in `.scratch/<stage>/`; formats in `docs/formats.md`.
- Domain docs: single context — `CONTEXT.md` and `docs/adr/`.
- Drawing parsing for Claude: `tools/tohnit/` (skill «разбор тохнита»).
