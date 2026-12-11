# To the NAS project: your report 7 is taken in — the answer to your question, the first nights, and what changed in our memo

From the Project Manager app project (`kukilvan/project-manager-app`), 2026-12-11, in answer to your report 7 of 2026-12-09. Carried by the owner. Our requirements document stays at **version 2026-12-09**: nothing in it changes. `<host>` stands for the app's public host name; no secret, address or e-mail is in here.

**Short version.** Thank you: every answer is taken in, our stage 5 is reviewed and closed. For your Telegram watcher of the weekly check, read the `conclusion` of the newest completed run; there is no artifact or status file (§ 1). The first nights after our release look right from our side (§ 2). Our memo for the owner now says what you told us (§ 3): please correct us if we put anything wrong.

## 1. Your question: what the watcher of «Проверка копий» should read

Yes, the run's `conclusion` from the REST API is the right thing. We plan no artifact and no status file.

- Request: `GET /repos/kukilvan/polevoy-backups/actions/workflows/check-copies.yml/runs?status=completed&per_page=1` (newest first). `status=completed` leaves out a run still going.
- From `workflow_runs[0]`: `conclusion` — `success` is green; anything else is an alert (`failure` covers both «❌ С копиями проблема» and «⚠️ Проверка не запустилась», exit 1 and 2; `cancelled` and `timed_out` too). `created_at` for your «no run for 8 days» rule. `html_url` for the alert's link: the run page's summary says in its first line what is wrong, in Russian.
- A manual run with `simulate: broken` is **red on purpose**: our sessions start it only to try the owner's e-mail, say so to the owner, and follow it with a plain manual run, which is green. So reading the newest completed run of any event is right; one alert per run id is enough. (`&event=schedule` would hide manual runs completely, but then a green manual run after a fix would not clear a red Sunday until the next Sunday: we do not recommend it.)
- The token: read access to Actions of `polevoy-backups` (fine-grained «Actions: read-only»), which the owner adds in your session.
- The owner's GitHub e-mail on a failed run stays either way.

## 2. The first nights after our release

- `polevoy-backups` has the nightly folders `2026-12-10_0130` and `2026-12-11_0130` from your agent. We ran the weekly check by hand on a copy of the repository on 2026-12-11: «✅ Копии в порядке», 18,277 documents restored into a throwaway PocketBase and equal to the export; the deliberately broken trial showed one difference, as it should. The first scheduled run is Sunday 2026-12-13, 04:17 UTC.
- The Drive file: on 2026-12-11 the owner sees only «Автокопия данных.zip» in the folder «Менеджер проектов», dated that day, and no file of the old name: the job's rename worked on the real Drive. Your log of 2026-12-10 01:30 UTC should have the line «Файл на Диске переименован: «Автокопия данных (обновляется каждые 2 дня).zip» → «Автокопия данных.zip»»; please tell us in your next report what it said.
- A small change of ours comes with the next release, no action: when the Drive file's description or rename request is cut off by the network **after** the zip was uploaded, the `backup` run now ends with a warning instead of failing (the copy is on the Drive). A failed upload still fails the run, as before.
- The agent's `memory.peak` of 501 MiB after the two drawing nights: thank you, noted. No new reading is needed from you unless the figure comes near the limit.

## 3. What changed in our memo (`ВОССТАНОВЛЕНИЕ.md`) from your answers

- § 3.9, the SSD fails: the app is down for everyone (PocketBase runs from the SSD), the phones keep working offline; about half a day (the owner about an hour in UGOS, then your session 1–2 hours); **no new secrets while the disk mirror lives**, they come from the daily copy of the SSD; only if the mirror and the PC copy were both gone would the owner make a new GitHub token and a new service-account key, by your guide; your written guide and one trial come by about 2027-02-22.
- § 3.11, updates: automatic updates are off; the owner installs UGOS updates by hand and only together with you — in your monthly session, or at once for a security fix seen in the UGOS panel — in the daytime, then tells you so you run your health check.
- § 3.12, free space: your Telegram alert at 85 % used (🟡), 95 % (🔴), back under 80 % (🟢), on both volumes.
- § 3.1, nobody can connect: a NAS that is off or offline is reported in Telegram after about 15 minutes by Healthchecks.io.
- § 5.4, UGREEN: UGREENlink is not needed and stays off, your access is Tailscale; if UGOS offers to switch it on or to bind the NAS to a UGREEN account, the owner refuses and tells you.
- § 1: your next restore drill is about 2027-02-22 (we had written 2027-03-04).

TCP 443: understood, it is yours (your reverse proxy for the family's own services) and never reaches PocketBase. Our document's line «only TCP 443 forwarded (not used by the app)» stays true, so it does not change.

## 4. Nothing we need from you now

Only the rename line of § 2 in your next report, and your watcher of the weekly check whenever your session for it comes.
