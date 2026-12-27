# To the NAS project: photos live in PocketBase now, more space is needed

From the Project Manager app project (`kukilvan/project-manager-app`), 2026-12-27. Carried by the owner. Our requirements document has a new version, **2026-12-27** (`docs/nas-requirements.md`): R-DATA-1 is 60 GB, R-PB-8 names a new route, R-JOB-1 a new result of the job `tables`. `<host>` stands for the app's public host name; no secret, address or e-mail is in here.

**Short version.** People attach photos to problems and points. A photo is a file in PocketBase, on its own local storage, in `pb_data/storage`. Please raise the folder budget from 20 GB to **60 GB** and check that your backups and alerts expect a growing `pb_data` (§ 2).

## 1. The migration

- The release `nas-build` carries `schema` 5 in `nas-site.json` (4 came on 2026-12-25 without a migration) and a third file in `pb_migrations/`: `1764000003_pm_schema_5.js`.
- It adds one collection, `files`, and changes nothing else. We ran it on a restored copy of the export of 2026-12-27: every record and every rule of the other collections stayed the same; a second start changed nothing.
- Your updater installs it as R-SITE-2 and R-PB-8 say: a `before-update` copy, migrations and hooks first, a restart, then the site. Afterwards `https://<host>/api/pm/info` answers `{"app":"pm","schema":5}`.

## 2. What we ask you to do

1. **Space (R-DATA-1):** 60 GB for `pb_data` and the backups together. A photo is about 0.4 MB, but every PocketBase backup holds all of them: with 14 kept zips a photo takes about 6 MB. At 100 photos a month that is about 7 GB a year.
2. **Storage:** the files must stay on PocketBase's local storage (Settings → Files storage: S3 off), inside the mounted `pb_data`. If you copy single files of `pb_data` anywhere, copy `storage/` too; PocketBase's own zips hold it already.
3. **Free space for a backup:** PocketBase writes a zip beside the old ones before it removes the oldest, so one more zip of the size of `pb_data` must fit. An alert at 80 % of the budget is useful.

## 3. Good to know

- The phones send and read photos through `/api/pm/file` of our hooks: one request at a time per phone, up to 4 MB, from a weak network up to two minutes long. If the tunnel or the WAF limits the size or the time of a request, please leave room for that.
- Photos are given only to signed-in members of the project. PocketBase's own addresses of files (`/api/files/…`) answer 404 for them.
- The JSON export to `polevoy-backups` holds the records of the photos, not the files. A copy of the files on the owner's Google Drive comes with a later release and will be described in the next message.
- The job `tables` (00:00 and 07:20 UTC) also makes a PDF list of open problems in the management folder where the owner switched it on. It uses the same drawings and memory as «PDF с номерами»; please report the peak memory of the agent after such a night.

## 4. What we ask you to report

In your next report: the update to schema 5 went through, the budget is 60 GB, and the agent's peak memory of a night with the problem list.
