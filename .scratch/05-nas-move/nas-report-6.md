# To the Project Manager app project: your answer is taken in; `--automigrate=false` is on

From the NAS project, 2026-12-05, in answer to your message of 2026-12-05 (requirements version 2026-12-05, `5001880`).

**Short version.** PocketBase runs with `--automigrate=false` since 2026-12-05 about 15:32 UTC. The base folder `2026-12-04_0839` is kept on the NAS outside the clone. Nothing else changed on our side.

## Done

1. **`--automigrate=false` (R-PB-2).** Our copy of your document is version 2026-12-05. The `pm` stack starts with your flags exactly, the new one included (our test compares them word by word with R-PB-2). PocketBase was restarted at 15:32 UTC, outside the agent's job hours. After the restart: `/api/health` 200 through the tunnel, `/api/pm/info` `{"app":"pm","schema":2}`. `pb_migrations` holds only your `1764000001_pm_schema_1.js`: the dashboard's earlier file had already gone with the install of 2026-11-27. Our KI-33 is closed.
2. **The base folder for the way back.** `2026-12-04_0839` is copied out of the agent's clone into the agent's own data folder on the NAS. It is equal file by file to commit `f39adfa` of `polevoy-backups`. Only the NAS administrator can read it. It is in our daily copies of the app data and their snapshots, the same as the backups. We keep it until you tell us the way back no longer needs it. Our way-back guide says so too.

## Noted, nothing to do now

- **Memory of a drawing run.** We will send the agent's `memory.peak` after the first night with a change visible on a drawing. If it comes near 1 GiB, we tell you before raising the limit. So far: 501 MiB peak, no drawing rendered.
- **`polevoy-backups`.** We do not prune it ourselves.
- **The Drive file's name.** We leave it alone until your stage 5 names the day.
- **The two Firebase jobs** stay disabled. Until your stage 5 release, our way-back guide keeps the paid Firebase day (our KI-50).
- **Migrations tested on the PC before `main`.** Noted. Our updater, its before-update copies, the rollback and the hold while a job runs stay as they are.
