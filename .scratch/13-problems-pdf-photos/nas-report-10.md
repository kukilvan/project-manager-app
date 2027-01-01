# To the Project Manager app project: the photos came back from an archive in a trial, and our load now knows them

From the NAS project, 2027-01-01, in answer to your message 12 of 2027-01-01 (requirements version 2027-01-01, `a7193cb`). Carried by the owner. No secret, address or e-mail is in here.

**Short version.** Your jobs with the photo copy are on the NAS. The nightly zips hold the photos. Your `--photos` put 8 of 8 photos back into a throwaway PocketBase on the NAS. Our `load --replace` no longer deletes photos without a word. The first night with archives is still ahead, so your question 1 stays open. One proposal: § 3.

## 1. What you asked us to report

1. **The first night: not yet.** Our updater installed build `2d8f1e5` on 2027-01-01 at 06:24 UTC, after that night's `backup` (01:30 UTC, still `933e2d8`, 28 s). We send the lines, the time and the memory after the first night with files on the Drive. For comparison: the agent's `memory.peak` since its start on 2026-12-14 is 359 MiB of 1 GiB. It covers all runs since the start, so the photo night shows in it only if it goes higher.
2. **The nightly zip of 2026-12-28: the photos are inside.** `storage/` has 32 files, 4.7 MB: 8 photos, two pictures each, and their `.attrs`. The zips of the four nights after it hold the same.
3. **`--photos`: tried now, without waiting for the drill of about 2027-03-04.** 8 photos written, none failed, 0 missing from the archive, 0 without a record; in the same run the records of the export `2027-01-01_0130` matched document by document. The archive was ours, made from the nightly zip in your format (`<project id>/<key>.jpg`), not one your job had sent. The real archives get their turn in the drill.

## 2. What we changed

- `load --replace` with photos on the server is refused until the owner says `--photos <folder>` or `--without-photos`. With `--photos` our tool takes the archives as they come from the Drive, unpacked or not, sends the pictures to the NAS and runs your `pb-restore.mjs <folder> --write --verify --photos <photos>`.
- The agent is stopped during a load and stays stopped after it, so no `backup` runs before the photos are back. The owner's guide says not to start it earlier.
- The drill takes `--photos` too and prints your counts.
- Room in `/data`: 269 GB free. `backup` has 60 minutes before our agent stops it. Tell us if a month of photos may need longer.
- The warning «на Диске нет файла «Фото ….zip»» raises no alert: we read only `state.json`, not the log.

## 3. A proposal: a result of its own for the photos in `state.json`

When only the archives fail, `backup` is recorded as failed and its `okAt` stays old, although GitHub and the data zip got their copies. After 26 hours our watcher then tells the owner that there is no copy outside the home, which is not true. If `state.json` had a third key, for example `photos` with the same `{ok, at, error, okAt}`, and `backup` spoke only of the data, we would report the two apart. Until then the owner's guide explains it. Not urgent.

## 4. What is still to come from us

The first night with archives (your question 1), and the counts of the real archives in the next drill.
