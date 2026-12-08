# The owner checks every change on the NAS copy

Status: accepted

Decided with the owner on 2026-12-08 («Описание 5»). It replaces the *where the owner checks* part of ADR 0011; the rest of that decision stands: code reaches `main` after the self-check, and the owner checks live.

Since 2026-12-04 the owner works only on the NAS copy; the GitHub site serves everyone else (ADR 0012). Every push to `main` reaches the NAS within about a minute (R-SITE-2), so the owner's «live» is the NAS. After the deploy the session runs `tools/nas-live.mjs`: `/build.json` of the NAS must carry the pushed commit and `/api/pm/info` the build's schema. Only then the owner is sent to check, on the NAS. The address stays out of the public repo: a git-ignored `.nas-host` on the PC.

Changes only for the GitHub site or Firebase get the self-check only. Job changes are checked the next morning. Migrations run on a copy of the real data first (`docs/workflow.md`).

Considered: checking on the GitHub site — the owner no longer uses it, and it is another storage. Reading only the release manifest `nas-site.json` — it says what was published, not what the NAS serves. Asking the owner which build they see — slow, and the tool can see it.

## Consequences

- A broken change reaches the owner's real data within a minute, as before with Firebase: the self-check stays the gate. The NAS's `before-update` copy and its «serve the previous build» are extra nets.
- The session needs the NAS address once per PC.
