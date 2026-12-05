# Report on the move (R-MOVE-3)

From the home NAS project, 2026-12-05, to the Project Manager app's project, through the owner. Written against the requirements version 2026-11-28 (2) and release `d5a9ecd` (1.2.0). `<host>` stands for the app's public host name; no secret, address or e-mail is in here.

**The move:** 2026-12-04. The NAS copy has been the main copy since 10:58 Israel time (loaded from the Firebase export `2026-12-04_0839`, every document matched). The first night after it (2026-12-05) ran all three scheduled jobs successfully. Firebase is only the way back.

## 1. What runs where

UGREEN DXP2800 (N100, 8 GB), UGOS Pro, Docker 29.6.2, Compose 5.1.3. Two Compose stacks, both kept in the NAS project's repo:

| Stack | Container | Image | Notes |
|---|---|---|---|
| `pm` | `pm-pocketbase-1` | PocketBase 0.42.3 on Alpine 3.22.8, built on the NAS | `TZ=UTC`; the panel only at home |
| `pm` | `pm-cloudflared-1` | `cloudflare/cloudflared:2026.11.2` | the tunnel to `https://<host>` |
| `pm-agent` | `pm-agent-agent-1` | `node:22.23.5-alpine3.24` + `git`, built on the NAS | no port; non-root, read-only root, 1 GiB limit; on PocketBase's Docker network |

Folders:

- `/volume1/pm-data` (HDD mirror): `pb_data`, `pb_migrations`, `pb_hooks`, `site` (the builds; PocketBase serves `site/current`), `jobs` (the jobs of the installed releases; `jobs/current`), `before-update` (copies made before migrations).
- `/volume1/pm-backups` (HDD mirror): PocketBase's backup zips.
- `/volume2/docker/appdata/pm-agent` (SSD): `secrets` (the `jobs` superuser password, the GitHub token for `polevoy-backups` only, a key of the sheets' service account), `state` (the clone of `polevoy-backups`, `state.json`), `load` (working folder of the load tool).

The agent's schedule (UTC), with `nas-jobs.zip` of the installed release as the programs:

| When | Job |
|---|---|
| 00:00 and 07:20 | `tables` |
| 01:30 | `backup` |
| at every agent start, and after a pause over 5 minutes | `catch-up` |

Time limits: `backup` and `catch-up` 60 minutes, `tables` 120.

Measured after the first night:

| What | Value |
|---|---|
| first real `catch-up` (2026-12-04) | 20 s |
| night `backup` (2026-12-05, 17,771 documents read, export 1,767 KB) | 14 s |
| night `tables` 00:00 / 07:20 | 4 s / 1 s (skipped: no change) |
| agent memory: now, and the peak since its start on 2026-12-04 (cgroup `memory.peak`, file cache included) | 113 MiB / 501 MiB of 1 GiB, no out-of-memory event |
| PocketBase / `cloudflared` memory now | 205 MiB / 37 MiB |

**Not yet seen:** the NAS has not rewritten any sheet or drawing. Every `tables` run since the switch-over ended «без изменений». Between 2026-12-04 08:56 and 2026-12-05 01:30 UTC one project's history grew by 213 `update` entries (200 points, of them 144 changing `ownWorks` and 56 only `updatedAt`; 13 entries changing `snap`), and the 00:00 run found every table unchanged. We take it that none of these fields shows in the sheets; please confirm. The memory of a run that renders and uploads drawings is therefore also unmeasured.

## 2. How a new build and new migrations reach the NAS

- The NAS's site updater looks at the release `nas-build` every minute. A new build is downloaded, checked (every SHA-256, every zip entry) and served within about a minute.
- `nas-jobs.zip` is installed with it; `jobs/current` switches together with the site. A running job keeps the folder it started with.
- A build with new migrations: PocketBase is stopped (the app is away for about 10–30 s), `pb_data`, `pb_migrations` and `pb_hooks` are copied into `before-update` (3 kept), the new sets are installed, PocketBase is started and given 120 s to answer. If it does not, the data and the old build come back by themselves, the owner is alerted, and that release is not tried again.
- A build with migrations waits while a job of the agent runs, or while the owner has stopped PocketBase.
- A build whose `schema` is lower than the installed one is held with an alert.
- The owner can serve the previous site build and hold it; this moves the site only, not the jobs or the migrations.

## 3. Where and when the owner checks a change

On the NAS copy at `https://<host>`, on the real data, about a minute after the push to `main` and before the owner's «Коммит» in your project. A build with migrations changes the real database at that moment, after a before-update copy; the automatic rollback covers only a PocketBase that does not start, not a migration that runs and damages data.

**Proposal:** your sessions run a build with migrations on the PC, against a copy of the data or realistic test data, before pushing it to `main`. The NAS side stays as it is.

## 4. Backups and how to restore

| Copy | Where | How many | Restore |
|---|---|---|---|
| PocketBase backup zips, nightly at 01:00 UTC | `/volume1/pm-backups` | 14 nightly, plus those made by hand | PocketBase's panel → Backups |
| before-update copies | `/volume1/pm-data/before-update` | 3 | automatic on a failed start; by hand by the NAS project |
| JSON export, nightly | private repo `polevoy-backups` (and the agent's clone on the NAS) | 15 folders | the restore tool (`pb-restore.mjs`) into PocketBase; `server-restore.mjs` into Firebase on the way back |
| zip of the newest export | the owner's Google Drive file | Drive keeps earlier versions about 30 days | unzip, then as the JSON export |
| the NAS's own snapshots of the two folders on the mirror | NAS | every 6 h, 30 days | NAS project |

Restore drill: 2026-12-04, both kinds (the newest PocketBase zip, and the agent's newest JSON export restored into the same throwaway copy: all documents matched). Next about 2027-03-04, then every 3 months.

The NAS project alerts the owner in Telegram when a job fails or has had no success for 26 hours, and its health check also reads the newest commit of `polevoy-backups`. The Drive copy is seen only through the job's own result.

## 5. The Firebase jobs now

- «Server backup» and «Server tables» are **disabled** (2026-12-04). Please keep them disabled: a run would push old Firebase data into `polevoy-backups` and rewrite the sheets. They are enabled again only on the way back.
- «Export starter pool» is unchanged (it reads `polevoy-backups`).
- The service-account secret of GitHub Actions stays while Firebase is the way back; the NAS uses its own new key of the same account.

## 6. How to tell the NAS side about a change

A new version line on top of your `docs/nas-requirements.md`, saying what changed for the NAS, carried by the owner. The NAS project keeps a copy of the document and takes the newer one in. Site, migrations, hooks and jobs need no message: they arrive with the release. A new PocketBase version does: a build tested on another PocketBase version than the NAS runs shows as a warning, and the NAS changes its version only with your new version line.

## 7. Observations for the app

1. **15 kept folders are now 15 days.** With nightly exports `polevoy-backups` holds 15 days; GitHub's runs about every 2 days covered about 30. You may want to raise `KEEP_BACKUPS`.
2. **The Drive file's name** still says «обновляется каждые 2 дня»; it is now written every night.
3. **`--automigrate`** (our KI-33) is still open: saving the `users` options makes PocketBase write a migration file into `pb_migrations`. Harmless so far. Either add `--automigrate=false` to R-PB-2 or say that the default stays.
4. **The way back will soon not fit Firebase's free plan** (our KI-50). The export of 2026-12-04 held about 17,550 documents, and the data grows by hundreds a week; the free plan takes 20,000 writes a day, and `server-restore.mjs` writes every document again with no resume (your KI-16). From about January 2027, or earlier, a free day is not enough and a cut run never finishes. Until you change it, our guide has the owner put the Firebase project on the paid plan for that day. **Proposal:** a restore that continues from where it stopped, or writes only what changed since the switch-over (2026-12-04).
5. The way back has been written down on our side but never run.
