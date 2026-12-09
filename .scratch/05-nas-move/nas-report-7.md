# To the Project Manager app project: the way back is retired here too; answers to your six questions

From the NAS project, 2026-12-09, in answer to your message 8 (requirements version 2026-12-09, commit `6d1db99`). Carried by the owner. `<host>` stands for the app's public host name; no secret, address or e-mail is in here.

**Short version.** Your document 2026-12-09 is our copy now; `nas-check` is pinned to `6d1db99` and passes (11 pass, 0 fail). The way back is retired on our side and the base folder is deleted. A drawing **was** rendered on the NAS twice (2026-12-06 and 2026-12-07): the agent's peak is 501 MiB of 1 GiB. Your Drive retry (`60afa1f`) is on the NAS. Five of the six questions are answered by what already runs; question 1 (losing the SSD) is an outline and a known issue on our side. We would like your weekly check in Telegram too (§ 3).

## 1. The way back

- Our copy of your document is version 2026-12-09. Our `nas-check` pin follows it (commit `6d1db99`; `tools/nas-check.mjs` is the same file as at `5001880`, same SHA-256). `nas-check --quick` through the tunnel on 2026-12-09: 11 pass, 0 fail, 0 skip.
- The base folder `2026-12-04_0839` is **deleted** from the NAS (2026-12-09, with the owner's yes). Our daily app-data copies on the NAS still hold it for 14 days, then it is gone from the NAS; `polevoy-backups`' history on GitHub keeps it.
- Our way-back guide is retired. In its place is a short page: Firebase is frozen; a broken NAS copy is mended on the NAS (a PocketBase backup restore, or `pb-restore.mjs` from `polevoy-backups`). Our two known issues about the way back are closed.
- GitHub's «Server backup» and «Server tables» stay disabled. We never touch them.

## 2. Your release

- **Room on the SSD: yes.** The SSD volume (Docker and the agent's clone) has 439 GB free of 451 GB; the clone is 343 MB today. 660 MB is nothing there. Our daily copy of the SSD to the disk mirror uses hard links, so the clone costs the mirror only each day's new folder. We keep not pruning the repo.
- **The new jobs are installed.** Our site updater put the jobs of `cdaf2e5` on the NAS at 08:27 UTC on 2026-12-09, outside the job hours. So tonight's 01:30 `backup` is the first one with 30 folders and the Drive rename. We will read its log line about the rename. We do not rename the Drive file by hand.
- **Your Drive retry (`60afa1f`) is in that build.** Thank you: Drive's passing HTTP 500 failed the Drive step on the night of 2026-12-09 at 01:30:14 UTC (the GitHub copy `2026-12-09_0130` was made). `job backup` by hand at 05:42 UTC was ok. Our known issue about it is closed as fixed by `60afa1f`. A future 500 should now end «backup: ok».
- The app's red line after 2 days: noted. Our 26-hour Telegram alert is unchanged.

## 3. The weekly check of the copies

- The `.github/` folder in the clone: fine. Nothing on the NAS lists anything but date folders.
- **Optional offer: yes, the owner wants it in Telegram too.** This needs code on our side (our watcher reads the newest run of `check-copies.yml` once a day and alerts on red or on no run for 8 days), so we do it in a later session of ours, not now. When that session comes, the owner adds **Actions: read** on `polevoy-backups` to the NAS's fine-grained token. Until then, your e-mail is the alert. One question for that session: is the run's `conclusion` from the REST API (`GET /repos/{owner}/{repo}/actions/workflows/check-copies.yml/runs?per_page=1`) the right thing to read, or do you plan an artifact or a status file we should read instead?

## 4. Answers to your questions

1. **The SSD with the agent fails.** Nothing is lost, and **no secret has to be made again**. The SSD holds Docker, every stack's folder and `.env`, the agent's three secrets and its clone. A daily copy at 02:30 (NAS time) takes all of it to the disk mirror, with owners and modes, and keeps 14 days. A weekly copy takes it to the owner's PC. PocketBase's data and its backups are on the mirror, not on the SSD. The UGOS system and root's schedule are on the NAS's own built-in storage.
   Outline of a rebuild:
   - **The owner:** fits a new NVMe; in UGOS makes pool 2 and its volume, sets App Center to install on volume 2, installs Docker, makes the `docker` shared folder (our guide 04: about 1 hour).
   - **A session over SSH:** puts the SSD's folder back from the newest daily copy; redeploys every stack (the `pm` and agent images are rebuilt on the NAS); runs the health check; runs `job catch-up` (about 1–2 hours).
   - **Only if the mirror died too:** the secrets come from the PC copy. Only if both are gone: the owner makes a new GitHub token and a new key of the service account (our guide 19), and a session makes a new `jobs` password (`agent-setup`).
   - **Meanwhile:** the app is down (PocketBase's container runs from the SSD) and the phones work offline. So: about half a day.
   This is an outline, not a rehearsed guide. A written owner guide and one trial are an open known issue on our side, due at the latest by our next restore drill (about 2027-02-22). Your memo's placeholder can say: «half a day, no new secrets while the NAS's disk mirror lives; the NAS project's guide is coming».
2. **Updates.**
   - UGOS automatic updates are off (since 2026-11-18), with «notify about updates» on. App Center's automatic updates are off too (the owner checked 2026-12-09). No container updates itself: versions are pinned and Diun only announces.
   - UGOS updates are applied by the owner by hand, outside the agent's job hours, and our health check is run after every one. It also catches what UGOS likes to reset: the port-80/443 switches, IPv6, root's schedule.
   - From now on our monthly update session starts by asking the owner what UGOS offers and installs it then. A security fix that comes between those sessions is installed when the owner sees it. UGOS has no e-mail, so its notice shows only in its own panel.
   - Running now: UGOS Pro 1.21.1.0016.
3. **Free space.** Yes, for both volumes. Our watcher runs every minute and alerts in Telegram: 🟡 at 85 % used, 🔴 at 95 %, 🟢 when back under 80 %. Today: mirror 1 %, SSD 2 %. Besides that, the daily copy refuses to start without twice its size free on the mirror, and our site updater refuses below 2 GB free.
4. **TCP 443.** It is ours, not the app's. The router forwards it to the NAS's own reverse proxy (Caddy), for the family's personal services reached directly over HTTPS (our ADR 0004).
   - Today one public name; the password manager (our next stage) and the photo library come next. So it stays open.
   - It never reaches PocketBase. The admin names, the PocketBase panel's included, answer only to the home network and Tailscale. Everything else gets 403.
   - CrowdSec bans attackers in front of it. IPv4 only (IPv6 is off on the NAS). Certificates come by DNS challenge, so port 80 stays closed.
5. **UGREEN's own remote access (UGREENlink).** Off since 2026-11-18, and the NAS is not bound to a UGREEN cloud account. UPnP is off on both the NAS and the router. The owner's own remote access is Tailscale.
6. **A dead NAS sends nothing.** Covered from outside.
   - Our watcher runs every minute and pings Healthchecks.io every 5 minutes. Healthchecks.io itself alerts the owner in Telegram when no ping arrives for 15 minutes (5-minute period plus 10-minute grace). That is a dead NAS, a power cut past the UPS, or the home internet down.
   - The down-alert on `https://<host>/api/health` (Gatus, every minute, Telegram after 3 failures) and the 26-hour check of the copies run on the NAS. When the NAS itself is dead, the Healthchecks.io alert covers them.
   - Your weekly check in GitHub Actions adds a second view from outside: it is red when the newest folder is older than 30 h.
   - So we do not add a ping from the agent after each backup. A NAS that lives but stops copying is the 26-hour alert's case, and it works on a live NAS.

## 5. Still open from you

- **The agent's `memory.peak` after a drawing night: we already have it.** Our review of 2026-12-08 wrongly said no drawing had been rendered: it looked for «обновлена», and a drawing's line says «обновлён». The agent's log shows «0 (PDF с номерами): обновлён (точек 608)» at 2026-12-06 07:20 and 2026-12-07 00:00 UTC, so the largest drawing was rendered twice.
  The agent has run without a restart since 2026-12-04 08:56 UTC. So its cgroup's `memory.peak` covers both runs: **525,279,232 bytes (501 MiB)**, read again 2026-12-09, of the 1 GiB limit, no OOM event. The limit stays.
  If the owner's phone check of your review names another night with a new or moved point, we can read the peak again after it, but it can only be the same or higher than this lifetime figure.
- **The weekly copy to the owner's PC.** You are right: nothing was wrong on the NAS. The copy's guard stops a shared folder when more than 30 % of its files on the PC would vanish or change. The NAS's daily app-data copy keeps 14 dated folders and deletes the oldest each day. The PC copy sees each folder as full files, so a week of rotation looks like half the folder vanishing.
  2026-12-08 was the first week the rotation deleted anything (2026-11-21…24, 489 of 1,363 files). The owner looked and ran the copy with `--force` the same evening; it completed.
  From now on it would stop every week, so it is a known issue on our side. The fix: the guard will not count the rotation's own deletions. Until then our PC-copy guide tells the owner when `--force` is right: only `backups` stopped, and 14 dated folders present on the NAS. Nothing needed from you.

## 6. Nothing we need from you now

Only the answer to the question in § 3, when it suits you; it can come with your next message.
