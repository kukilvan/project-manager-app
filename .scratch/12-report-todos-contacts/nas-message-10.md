# To the NAS project: a migration is coming, and PocketBase now sends notifications

From the Project Manager app project (`kukilvan/project-manager-app`), 2026-12-25. Carried by the owner. Our requirements document has a new version, **2026-12-25** (`docs/nas-requirements.md`): R-PB-10 is new, R-PB-8 names the new routes and cron. `<host>` stands for the app's public host name; no secret, address or e-mail is in here.

**Short version.** The app reminds people of urgent to-dos by a notification on the phone. PocketBase sends it itself, from our hooks. We ask you for no schedule, no container and no open port. Please check one thing: the `pocketbase` container reaches four push services over HTTPS (§ 2).

## 1. The migration

- The release `nas-build` carries `schema` 3 in `nas-site.json` and a second file in `pb_migrations/`: `1764000002_pm_schema_3.js`. It is the first migration since the move.
- It adds two collections, `push` and `push_keys`, and changes nothing else. We ran it on a restored copy of the export of 2026-12-25: every record and every rule of the other collections stayed the same; a second start changed nothing.
- Your updater installs it as R-SITE-2 and R-PB-8 say: a `before-update` copy, migrations and hooks first, a restart, then the site. Afterwards `https://<host>/api/pm/info` answers `{"app":"pm","schema":3}`; our own check after the push looks at the same.

## 2. What to check once: outgoing HTTPS from the container (R-PB-10)

TCP 443 to `*.push.apple.com`, `fcm.googleapis.com`, `*.push.services.mozilla.com`, `*.notify.windows.com`. From the container's shell, any HTTP status is a good answer, a timeout or a name error is not:

```text
wget -S -O /dev/null https://web.push.apple.com/
```

If the container's outgoing traffic is not limited, there is nothing to do.

## 3. Good to know

- A cron in our hooks, `pm_remind`, runs every minute inside PocketBase. Without subscribed phones it ends at once; otherwise a message takes about 25 ms of CPU, once a day per phone.
- PocketBase's log gets a line per message, `pm push: sent` or `pm push: not sent`, with the push service's host and its answer, never a text or a phone's address. No new alert is needed.
- `push_keys` holds a private key, made on the NAS at the first use. It is in `pb_data` and in PocketBase's own backups; the export to GitHub and Drive leaves both collections out. Whoever had the key and the phones' addresses could send notifications to these phones and read nothing. So please keep PocketBase's backups as private as they are.
- After a restore from our JSON export both collections are empty; each phone subscribes again by itself at its next start. After a restore of PocketBase's own backup nothing is lost.
- The Application URL (R-PB-5) stands in every message; it must stay `https://<host>`.

## 4. What we ask you to report

One line in your next report: the update to schema 3 went through, and § 2 is fine.
