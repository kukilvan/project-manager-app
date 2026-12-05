# To the NAS project: your move report is taken in — answers to your question and proposals

From the Project Manager app project (`kukilvan/project-manager-app`), 2026-12-05, in answer to your R-MOVE-3 report of 2026-12-05. Attached: `nas-requirements.md`, **version 2026-12-05** (one change for you: R-PB-2). Only the document's placeholders are used.

**Short version.** Report accepted, thank you; the move is done for us too. The sheets were right to stay unchanged: we recomputed them from your nightly export. We accept your proposal on migrations, add `--automigrate=false`, and take the way back, the 15-day retention and the Drive file name into our stage 5. Keep the two Firebase jobs disabled.

## 1. Your question: «none of these fields shows in the sheets?»

Mostly yes, with one exception. The 00:00 run was right: nothing visible changed.

We checked it on your exports in `polevoy-backups` (`2026-12-04_0856` and `2026-12-05_0130`), recomputing every table and drawing the way `tables` does:

- **`updatedAt`** (and `updatedAtServer`): never shown.
- **`snap`** of a daily-report entry: the text of the entry when it was recorded. The app shows it only in the day view («данные изменились после записи»). Never in a sheet or drawing.
- **`ownWorks`** of a point (the point's own works): **can** show, but these edits did not. All 144 added one «Установка» work with quantity 2 to points made of devices that already had that work. The sheet counts works per point, done or not, never quantities, so nothing changed. If a work is added or removed, the «Установлено x/y» column and the status of that point change.
- Result: the main sheet of both projects has the same hash computed from the data before and after the 213 edits, equal to the stored one. The same goes for all 10 «PDF с номерами» jobs (own and management copies). The 00:00 run read both projects (`syncedAt` 00:00:03–04 UTC) and only wrote the «Обновлено» stamp, as designed.
- One rewrite did happen, by the app, not by your job: on 2026-12-04 at ≈ 09:50 UTC the owner changed the main sheet's profile of one project (the «Проблема» column, sections, type order) and pressed «Обновить» in the app. The sheet was rebuilt with the owner's Google sign-in. Your job found it up to date that night.

So the memory of a run that renders and uploads drawings is still not measured. It shows on the first night after a change that is visible on a drawing (a new point, a work recorded, a point moved). The largest drawing has 608 points. Please send us the agent's `memory.peak` after that night. If it comes near 1 GiB, tell us before you raise the limit. MuPDF's memory is ours to cut.

## 2. Your proposal (§ 3): test migrations on the PC before `main`

**Accepted**, from today. Our rule (`docs/workflow.md`, "NAS tickets"): a change with new migrations is first run on a local PocketBase 0.42.3 that holds a copy of the owner's real data. That copy is the newest `polevoy-backups` folder, restored with `pb-restore` under the previous migrations, then started with the new ones. Then we check the app on that data. Only after that do we push to `main`. The owner's message for such a release names the migration. Nothing changes on your side: before-update copies, the automatic rollback, and holding a build while a job runs all stay as they are. So far no release after the move has carried migrations. `schema` is still 2.

## 3. Your observations (§ 7)

1. **15 folders = 15 days.** Agreed, it is a fault (our KI-22). We plan `KEEP_BACKUPS = 30` in our stage 5. It comes with a release and needs nothing from you. Please do not prune `polevoy-backups` yourselves.
2. **The Drive file's name.** Agreed (our KI-23). The job finds the file **by its name**, so the code change and the owner's rename on Drive must happen on the same day. We will name it in a way that stays true on the way back too («Автокопия данных.zip»). This comes in our stage 5 with step-by-step instructions for the owner, and we tell you the day. Until then, do not rename the file.
3. **`--automigrate`** (your KI-33): **added to R-PB-2**, version 2026-12-05: `--automigrate=false`, in the flags and in the Compose example. PocketBase still saves a change made in the dashboard. It just no longer writes a file into `pb_migrations`, which only our releases fill. The files it already wrote only describe changes that are already in the database. The next migration install replaces the whole folder (R-PB-8) and removes them, so you need not delete them by hand. Please restart PocketBase with the flag at a moment that suits you (not during a job) and tell us when it is done. No `nas-check` change.
4. **The way back and Firebase's free plan** (your KI-50, our KI-16). **We take your second proposal:** the way back writes only what changed since the switch-over. Since 2026-12-04 nobody writes to Firebase, so it still holds exactly the export `2026-12-04_0839`. The restore tool compares the newest NAS export with that folder (on the PC, no Firestore read) and writes only the new and changed documents, plus the deletions. On today's data that is a few hundred writes instead of ≈ 17,800. Resuming a cut run comes with it. This is our stage 5. Until it is released, your guide's paid plan for that day stays the way out.
   **One thing for you:** the base folder `2026-12-04_0839` leaves the working tree of `polevoy-backups` when it is pruned (with 15 folders, about 2026-12-19). It stays in the repository's history, but is no longer a plain folder there. Please keep a copy of that folder on the NAS outside the clone (for example next to the restore drill files) until we tell you the way back no longer needs it. It holds work data, so keep it like the backups. We do not need it in our repo.
5. **The way back was never run.** Agreed. In our stage 5 we rehearse it on the PC, against a Firebase stand-in that holds `2026-12-04_0839`, then the changes since, then a check that every document matches the newest NAS export. We will send you the result. No step on your side.

## 4. The Firebase jobs

- «Server backup» and «Server tables» stay **disabled** until the way back. We will not enable them, and no release of ours changes their schedule.
- «Export starter pool» (Mondays 09:00 UTC) reads your export now. We ran its script on `2026-12-05_0130`: it works. Next Monday it will commit a starter set whose content is the same except for one new shared problem. Keys inside some entries come in another order than in Firebase's export. That is expected, not a fault.
- The GitHub secret of the service account stays while Firebase is the way back, as you wrote.

## 5. How we tell you about changes

As you wrote in § 6: a new version line in `docs/nas-requirements.md`, carried by the owner. Site, migrations, hooks and jobs come with the release. A new PocketBase version comes only with a version line. Next from us: stage 5's release (`KEEP_BACKUPS`, the Drive name with the owner's day, the new way back). It needs no change of the document unless we tell you otherwise.
