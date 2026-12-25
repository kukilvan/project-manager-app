Status: in review
Complexity: complex
Blocked by: 02

# 03. Reminders and the number on the icon

With «🔔 Напомнить» the phone shows a notification although the app is closed, on the last working day before the deadline and on the day itself, and the app's icon carries a red number. NAS copy only. The first migration since the move.

This is the largest ticket of the stage. Order of work: the server (migration, `webpush.js`, routes), the phone with «Проверить уведомление» (the whole way works), then «🔔», the cron and the number.

## Spec sections

§ 0 (D1–D8), § 2.1 (`remind`, `remindAt`), § 2.2, § 2.3 (« · 🔔», the button), § 2.5 (the number on the icon), § 3 (all), § 8, § 9, § 10 (the notification texts), § 11 (documents). ADR 0028.

## What to do

1. **Backup and rollback first** (CLAUDE.md, `docs/rollback.md`): tell the owner how to back up, make a rollback branch.
2. Migration `<number>_pm_schema_3.js` (collections `push`, `push_keys`, every API rule `null`); `PB_SCHEMA` and `PM_SCHEMA` 3, `MIN_CLIENT_SCHEMA` stays 1. The export (`pb-source.mjs`) does not carry them.
3. `pb/pb_hooks/pm/webpush.js`, hand-written: VAPID and the encryption of RFC 8291; `$http.send` gets a `Uint8Array` (§ 9).
4. Routes `GET`/`POST /api/pm/push`, `/off`, `/test` (§ 3.3): the four push hosts only, 10 phones a person, `PM_PUSH_TEST` for the fake push service.
5. `scripts/pb-hooks-build.mjs` also builds `pb/pb_hooks/pm/urgent.js`; the cron `pm_remind` (§ 3.3) and the message of § 3.4.
6. New `src/app/pb/push.js` (§ 3.2): subscribing, the repair at every start, sign-out, `pz.push`; D5 in «🔄 Обновить приложение».
7. `push-sw.js` through `workbox.importScripts` in the NAS build only (§ 3.2); `?open=urgent` in `pbstart.js`.
8. «🔔 Напомнить» in the form (§ 3.1) with the permission table and «На этом телефоне уведомления не включены»; « · 🔔» in the rows; the window «Время напоминаний» in full (§ 3.5), the button «🔔 Время напоминаний: 07:30».
9. The number on the icon (§ 2.5, `setAppBadge`).
10. Documents (§ 11): `docs/nas-requirements.md` (a version line, R-PB-10, schema 3), `nas-message-10.md` in this folder; `docs/coding-standards.md` rule 15 names the second generated module; `KNOWN_ISSUES.md` — the summer-time rule in the code; ADR 0028 accepted; `CONTEXT.md` terms lose «planned»; `PROJECT_CONTEXT.md` `pz.push`; guide, translations, header comments, `node tools/code-map.mjs`.
11. The migration runs on a copy of the real data first (`docs/workflow.md`, "A change with new migrations"), then self-check and push to `main`. The owner's message names the migration and the `before-update` copy.

## Done when

- `npm test` (with the server tests after `node tools/pb-dev.mjs fetch`), `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- The migration ran on a copy of the real data and the data is unchanged; a signed-in user gets 403 on both collections.
- On the local PocketBase with the fake push service: subscribe, test message, a reminder sent once, not again after a restart.
- After the push `node tools/nas-live.mjs` confirms the build and the schema. The Pages build holds no push code that calls PocketBase.

## Tests to add

`tests/webpush.test.js` (the example of RFC 8291, signatures and messages checked with `node:crypto`, a wrong point refused); `tests/pb-push.test.js` as in § 11; `urgent.test.js`: the hook's copy equals the built one, rule 15's syntax guard covers it, what a reminder holds. `pb-restore`: ids in `remind` are mapped.

## Owner check

On the NAS copy on the iPhone from the icon:
1. «🔔 Время напоминаний: 07:30» → «Включить», allow notifications → «Проверить уведомление»: a notification comes within seconds; a tap opens «Дела и заметки».
2. An urgent to-do for tomorrow with «🔔 Напомнить»: the line names the days. Close the app fully.
3. Next morning at the set hour: exactly one notification; the icon carries the number of today's and overdue to-dos.
4. «🔄 Обновить приложение», then «Проверить уведомление» again: it still comes.
5. Tick the to-do: the number goes away when the app is opened.

Wrong: no notification, two of them, or they stop after an update.

## Not verified before the owner

A notification with the app closed, exactly one of it, and subscribing again without a tap — only the real iPhone shows these (§ 9).
