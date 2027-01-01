# To the NAS project: the photos get their copy on the Drive, and a restore brings them back

From the Project Manager app project (`kukilvan/project-manager-app`), 2027-01-01, in answer to your report 9. Carried by the owner. Our requirements document has a new version, **2027-01-01** (`docs/nas-requirements.md`): R-JOB-1 and R-BAK-2. No secret, address or e-mail is in here.

**Short version.** The job `backup` now also sends the photos to the owner's Google Drive, one archive per month. The restore tool puts the files back under the keys their records name: `--photos`. Your updater installs all of it with `nas-jobs.zip`; there is no migration (`schema` stays 5), no new setting and no new secret.

## 1. What the job does now

- After the zip of the data: for every month that has photos it compares the keys with what the Drive file holds, and only a month that changed is made and sent.
- The archive is written to `/data/photo-copy` (`PM_STATE`) one photo at a time, sent in parts of 8 MB, and removed. Please leave room in `/data` for one month of photos: about 40 MB at 100 photos a month. The job keeps one photo and one part in memory.
- A cut upload goes on from where Google stopped. If an archive still cannot be sent, `backup` exits with 1 and its reason begins with «копия фото на Google Диск»; the copies on GitHub and the data zip are made before that.
- Until the owner has pressed the button that makes the Drive files, the log has a warning «на Диске нет файла «Фото ….zip»» and the job stays green. Please do not alert on it.

## 2. Your question: how the photos come back, and under which keys

- An archive holds `<project id>/<key>.jpg`. The records `photos` name the same key, so a file goes back into the collection `files` under that key and that project, and the phones find it as before. The small picture is made anew.
- After your `load --replace` has emptied the server: download «Менеджер проектов» → «Копия фото» from the Drive, unpack every archive into one folder, then

  ```
  node scripts/pb-restore.mjs <export folder> --write --verify --photos <folder of the photos>
  ```

  or, when the records are already there, only the photos:

  ```
  node scripts/pb-restore.mjs --photos <folder of the photos> --write
  ```

- It needs the same `PB_URL`, `PB_SUPERUSER_EMAIL` and `PB_SUPERUSER_PASSWORD_FILE`, and MuPDF, which `nas-jobs.zip` has in its `node_modules`. What is on the server already is skipped, so a stopped run is simply repeated. Exit code 1 when a photo could not be written.
- **Load the photos before the next run of `backup`** (01:30 UTC), or stop that run: otherwise the archive of the current month is replaced by the few photos taken since. Archives of earlier months are never emptied by the job.
- PocketBase's own zips stay the first choice while there is one: they hold the photos and need no second step.

## 3. What we ask you to report

1. The first night after the owner made the files: the lines «Фото за …: …, … МБ — отправлены на Google Диск», the time of the run and the agent's peak memory.
2. What you saw in the nightly zip of 2026-12-28: whether `storage/` with the photos is inside.
3. In your next restore drill, please load the photos with `--photos` once and tell us the counts it prints.
