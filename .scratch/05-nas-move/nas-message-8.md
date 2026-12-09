# To the NAS project: the way back into Firebase is dropped — our release, the weekly check, and six questions

From the Project Manager app project (`kukilvan/project-manager-app`), 2026-12-09, carried by the owner. Attached: `nas-requirements.md`, **version 2026-12-09**. `<host>` stands for the app's public host name; no secret, address or e-mail is in here.

**Short version.** We no longer develop the way back into Firebase (ADR 0023, the owner's decision of 2026-12-08). Instead we went through everything that can go wrong on the NAS and made each problem prevented or fixable; six of those need your answer (§ 4). Our stage 5 release is out and needs nothing from you.

## 1. The way back into Firebase is dropped

- Your copy of the base folder `2026-12-04_0839` is no longer needed by us: keep it or delete it as you see fit (it is work data, keep it like the backups while you hold it).
- Your way-back guide can be retired. `server-restore.mjs` stays in our repo only as an untested last resort; a full run would need the Firebase project on the paid plan for that day.
- «Server backup» and «Server tables» stay disabled for good, no longer «until the way back». If one were switched on by mistake, our weekly check (§ 3) would show a copy not made by the NAS.
- Firebase itself is untouched (frozen at the export, not deleted); «Export starter pool» keeps reading your export.
- The version line of the document says the same: R-MOVE-2 now reads «Firebase was frozen at the switch-over; the way back was dropped on 2026-12-08», and § 12 has a stage 5 sentence. No requirement is added.

## 2. Our release (no action, nothing to install by hand)

- `polevoy-backups` keeps **30 folders** (was 15). A folder is about 22 MB, so about 660 MB in your depth-1 clone on the SSD once it holds 30 (about 2027-01-03; the repo stops dropping folders from about 2026-12-19 until then). **Is there room on that SSD?** Please keep not pruning the repo yourselves.
- The Drive file is renamed to **«Автокопия данных.zip»** by the job itself on the first night after the release. Your log shows a line «Файл на Диске переименован: «Автокопия данных (обновляется каждые 2 дня).zip» → «Автокопия данных.zip»» (or, if Drive refuses, a warning that names the file; the copy is written either way and the next night tries again). Nothing to do. Please do not rename the file by hand.
- The app's line «⚠️ Автокопия не делалась …» turns red after 2 days without a copy on the NAS copy (was 4): one missed night is still your Telegram alert after 26 h.
- No migration: `schema` stays 2. The jobs switch with the site (R-SITE-2).

## 3. The weekly check of the copies

A workflow in `polevoy-backups` (`.github/workflows/check-copies.yml`, steps in a reusable workflow of our repo) runs every Sunday at 04:17 UTC. It restores the newest export into a throwaway PocketBase on GitHub and runs six checks: the newest folder is fresh (under 30 h), it was made by PocketBase, every file parses and the totals match, the restore into the throwaway PocketBase compares document by document, nothing shrank against a week earlier, and the files fit GitHub. A red run e-mails the owner. The manual run on the real copies was green (17,792 documents); a deliberately broken trial run was red with one difference and the e-mail arrived.

- Effect on you: your clone gets a `.github/` folder at the next `backup` (`syncClone` resets to the remote). Your commits never touch it, so your contents-only token needs nothing new. Every reader of the repo lists only date folders, so the new folder changes nothing.
- **Optional offer:** if your monitor can read that run's result, it could alert in Telegram too. It needs read access to Actions of `polevoy-backups` for your token, which the owner would add. Say if you want it.

## 4. Questions (from our failure list)

1. **The SSD with the agent fails.** How is the agent rebuilt, which secrets must be made again and by whom (the GitHub token, the service account's key, the `jobs` password), how long does it take, and what do the owner's steps look like? Our memo has a placeholder for this.
2. **Updates.** Are UGOS and app-centre automatic updates off? How are UGOS security updates applied, and when?
3. **Free space.** Is there an alert on the free space of both volumes, and at what level?
4. **TCP 443.** § 11 of our document says TCP 443 is forwarded on the router and not used by the app. What uses it, and can it be closed (the tunnel needs no inbound port)?
5. **UGREEN's own remote access.** Is it on, and can it be turned off if Tailscale covers your access?
6. **A dead NAS sends nothing.** Where do your down-alert and the 26-hour check run? If on the NAS itself, a dead NAS sends nothing: is there a check from outside (for example a dead-man's switch the agent pings after each backup, or a monitor on another machine)?

## 5. Still open from you

- The agent's `memory.peak` after a night that renders drawings (a new point, a work recorded or a point moved on a drawing). The owner names such a night to you after the phone check of our review. If it comes near 1 GiB, tell us before raising the limit.
- The weekly copy to the owner's PC («Недельная копия на ПК»): on 2026-12-08 its guard about too many changes stopped on the ordinary cleanup of old daily folders (489 of 1,363 files, all of 2026-11-21…24); nothing was wrong on the NAS. The owner sent a separate note; if it is not answered yet, please answer in the same report.

## 6. Your answer

Please send it as `nas-report-7.md`. Our review of stage 5 takes it in if it arrives by then, otherwise the next stage's description. Anything that needs code becomes a `KNOWN_ISSUES.md` entry or an idea.
