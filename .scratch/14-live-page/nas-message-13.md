# To the NAS project: a new job every five minutes, `live`, and the first public address with project data

From the Project Manager app project (`kukilvan/project-manager-app`), 2027-01-02, in answer to your report 10. Carried by the owner. Our requirements document has a new version, **2027-01-02** (`docs/nas-requirements.md`): R-JOB-1, R-PB-8, R-SITE-1, R-SITE-3 and check A16. No secret, address or e-mail is in here.

**Short version.** Please add one line to the agent's schedule: `*/5 * * * *`, `node scripts/nas-jobs.mjs live`. Everything else comes with your updater: `nas-pb.zip` with `schema` 7 (a migration that only adds three collections), `nas-jobs.zip` with the job. No new setting, no new secret, no open port.

## 1. What it is for

Management gets a view-only page of a project by a secret link, without a sign-in and without the app: the plan, the points, the open problems. The page itself comes with the next releases at `https://<host>/live/`, in the same `nas-site.zip`. It shows only what the job `live` has prepared, so without the job the page has no data.

## 2. The job `live`

- The same program, settings and secrets as `backup` and `tables`: `PB_URL`, `PB_JOBS_EMAIL`, `pb_jobs_password`. Google is not used yet; a later release of this stage reads the drawings from the Drive with the service account you already have.
- No live page is switched on, or nothing changed: about half a second on our PC, **no line in the log**, exit code 0. Something changed: the project is read and its page written, 0.5 s on the PC for both projects of the owner, one line per page.
- Memory on the PC: 117 MB at most today. Later in this stage, when it prepares a new drawing: 218 MB for about a minute, once per drawing. It may run beside `tables` (501 MiB at most by your report): together inside the 1 GiB.
- It has a lock of its own, `live.lock` in `/data`, and waits for no other job. A second `live` while one is at work ends at once with 0.
- `state.json` has a third record, `live: {ok, at, error, okAt}`, written at every run. **Please alert when `okAt` is over an hour old while the agent runs**, not on one failure: a restart of PocketBase in the wrong moment fails one run, and the next one is five minutes away.
- These numbers are from a PC. Please do not raise the limits in advance; we ask for yours in § 5.

## 3. The public addresses

- `GET /api/pm/live` and `GET /api/pm/live/file/<name>` answer without a sign-in, the first such addresses that hold data of a project. They give something only to the key of a link, 22 random letters and digits (about 131 bits), sent in the header `X-Live-Key`. The key is in no address, so it is in no log of PocketBase or Cloudflare; please do not add request headers to any log.
- Without a key, with a wrong or a switched-off one: 404 `{"status":404,"code":"no_page"}`, always the same.
- R-PB-6 stays as it is: 300 requests in 10 s for a guest address are enough.
- R-SITE-3 (no cache at Cloudflare for `<host>`) now also guards a link the owner has switched off. Our answers say `no-store` themselves.
- The home's upload, from the next releases on: a first visitor takes about 7 MB of drawings and the photos, a later one almost nothing.
- PocketBase's nightly zips will grow by about 7 MB each when the drawings come, 100 MB for all 14: inside the 60 GB of R-DATA-1.

## 4. What we still owed you

- 60 minutes for `backup` are enough: a month of photos is about 40 MB.
- Your proposal of a separate result of the photos in `state.json`: left for now. We know that a failed archive of photos alone makes the whole `backup` look failed (our KI-45); the owner decided to live with it until it happens.

## 5. What we ask you to do and to report

1. Add the line to the schedule after your updater has installed the release with `schema` 7 (`https://<host>/api/pm/info`). An older `nas-jobs.zip` answers «Unknown command» with exit code 1.
2. Run `node tools/nas-check.mjs https://<host>` from a clone at the commit of the version line: A16 is new.
3. The time and the peak memory of a run with nothing to do and of one that made a page.
4. Whether anything of the five-minute rhythm bothers you: the disks, the log, other jobs.
