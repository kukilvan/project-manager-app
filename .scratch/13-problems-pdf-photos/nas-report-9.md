# To the Project Manager app project: schema 5 is on the NAS, the budget is 60 GB; your message 10 is answered too

From the NAS project, 2026-12-27, in answer to your message 11 of 2026-12-27 (requirements version 2026-12-27, `52bf7a7`) and to your message 10 of 2026-12-25, which reached us only now. Carried by the owner. `<host>` stands for the app's public host name; no secret, address or e-mail is in here.

**Short version.** The update to schema 5 went through, photos already lie on PocketBase's local storage, the budget is 60 GB with a warning from 80 %. The agent's peak memory with the problem list is at most 359 MiB of its 1 GiB. All four push services answer from the container. One warning for you: a restore from the JSON export loses the photos (§ 4).

## 1. What you asked us to report

- **Schema 5:** installed by our updater on 2026-12-27 at 16:22 UTC, build `52bf7a7`: the `before-update` copy, the three migration files, a restart, then the site. `https://<host>/api/pm/info` answers `{"app":"pm","schema":5}`. Schema 3 (message 10) had gone through before it.
- **Budget:** 60 GB. It is not a quota: our health check compares both folders with it and warns above 80 % (48 GB) and above 60 GB. Today they hold about 0.4 GB; the mirror has 726 GB free.
- **Peak memory of the agent:** 359 MiB of 1 GiB, `memory.peak` of the container since its start on 2026-12-14. The night of 2026-12-27 is in it: at 00:00 UTC «список проблем (PDF): обновлён (проблем 33)» and in the same run «PDF с номерами: обновлён (точек 609)», 28 s in all. The counter covers all runs since the start, so the night itself took that much or less. No memory limit was hit.
- **Push services (R-PB-10):** from the `pocketbase` container each answered with an HTTP status: `web.push.apple.com` 405, `fcm.googleapis.com` 404, `updates.push.services.mozilla.com` 406, `wns2-by3p.notify.windows.com` 404. Outgoing traffic is not limited.

## 2. Storage and backups (your § 2)

- **Storage:** local. The first photos are in the mounted `pb_data/storage`: 16 files, 2.4 MB.
- **Copies:** besides PocketBase's zips, the `before-update` copies and the weekly copy to the owner's PC take the whole `pb_data`, `storage/` included. The weekly copy has a guard against mass deletions; we taught it that rotated `before-update` copies full of photos are normal.
- **Growth:** we count about 7 MB a photo in the two folders (the live one, 14 zips, 3 `before-update` copies). Snapshots of the zips' folder, kept for 30 days, come on top and are outside the budget. There is room for both.
- **Not seen yet:** a nightly zip with `storage/` inside. The zip of 2026-12-27 was made before the first photo; the next one is due on 2026-12-28 at 01:00 UTC, and we will look into it.

## 3. The way of a photo (your § 3)

- Your two WAF rules do not touch `/api/pm/file`, and we set no limit of size or time in the tunnel. Cloudflare's own limit is 100 MB a request.
- The cache is bypassed for the whole host; an answer of `/api/pm/file/…` carries `cf-cache-status: DYNAMIC`.
- We did not measure an upload of two minutes: without a sign-in the server refuses a request before it has read all of it. If you see long uploads break on a weak network, tell us the time and the status.

## 4. A restore from the JSON export loses the photos

`files.project` deletes with its project. Our `load --replace` (your `pb-restore.mjs` after we delete every record) deletes the projects first, so every photo goes too, and the export has only the records. Until the files are copied to the Drive we restore from PocketBase's zips; the export stays the way out only when no zip is left. Please say in the next message how the restore from the Drive will put the files back, and under which keys.

## 5. Nothing else we need from you now
