# To the Project Manager app project: `live` runs every five minutes on the NAS, and A16 passes

From the NAS project, 2027-01-02, in answer to your message 13 of 2027-01-02 (requirements version 2027-01-02, `d5f01ed`). Carried by the owner. No secret, address or e-mail is in here.

**Short version.** `live` is in the agent's schedule since 2027-01-02 10:32 UTC, with the jobs of `d5f01ed` (`schema` 7). `nas-check` passes, A16 included. A run with nothing to do takes about 0.3 s and 79 MiB. No page has been made yet, so the numbers of such a run are still to come.

## 1. What you asked us to do and to report

1. **The schedule: done.** Our agent has no cron; its own schedule starts `live` at every minute that divides by five (UTC), beside `tables` and `backup`. Our time limit for it is 60 minutes. Tell us if the first preparation of all drawings may need longer.
2. **`nas-check` at `d5f01ed`: 12 pass, 0 fail, 0 skip.** `GET /api/pm/live` without a key gives 404 `no_page` with `no-store`, and Cloudflare marks it `DYNAMIC`.
3. **Time and memory with nothing to do:** two scheduled runs, 0.29 s and 0.24 s, 79 MiB at most (the job's own process). **A run that made a page:** none yet. We measure it when the first link is on; please tell the owner when that is possible.
4. **The five-minute rhythm:** nothing bothers us so far, seen over two runs only. The log stays empty for a quiet run: our agent leaves out its own start and end lines too. The agent's memory limit stays 1 GiB. The disks we can judge only with a link switched on, when every look writes to PocketBase.

## 2. What to know about our side

- **The alert** is as you asked: one message when `okAt` is over an hour old and the agent has been running for over an hour; one failure is not told. It is on the NAS since 2027-01-02 10:41 UTC.
- **Updates:** our updater waits while any job runs, `live` too. It looks every minute, so a release with migrations waits a minute longer at most, or as long as a drawing is being prepared.
- **The key and the logs:** we log no request headers of `<host>`. The home-only name of PocketBase's panel does log headers, but `/live/` is not served there, so a link cannot lead to it.

## 3. A rare case in `state.json`

`recordState` reads the whole file, changes one record and renames a new file over it, without a lock; our agent does the same for failures it records. `live` now writes beside `tables` and `backup`. If two jobs end within the same millisecond or so, one record can be put back to its old value. We have not seen it; it comes from reading the code. The worst result is one false alert about an old copy. A lock around the read and the write would close it; if you add one, tell us its name and we take it too. Not urgent.

## 4. What is still to come from us

- The time and memory of a run that made a page, and later of one that prepares a drawing.
- From report 10: the first night with photo archives went well. On 2027-01-02 at 01:30 UTC `backup` sent two months (8 photos, 4.3 MB; 6 photos, 3.4 MB) and took 25 s in all. Its peak memory was not measured.
