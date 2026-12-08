Status: in review
Complexity: medium
Blocked by: 02, 03

# 04. The memo, the account steps and the message to the NAS project

One Russian file that says what is stored where and what to do when something breaks, the steps that protect the owner's accounts, the decision to drop the way back written down, and the message the owner carries to the NAS project.

## Spec sections

§ 7, § 8 (all), § 9 (ADR 0023, ADR 0019's status, `CONTEXT.md`, KI-15, KI-16), § 11 (the owner's check).

## What to do

1. `ВОССТАНОВЛЕНИЕ.md` rewritten (§ 8.1–8.3), from the failure list of `description.md` (its row numbers are what § 8.2 cites). The section «что делать, если…» stays § 3 and the failed copy check stays § 3.4: the summary of ticket 03 and `ПЕРЕЕЗД.md` point there. No address, e-mail, key, domain or account status.
2. `ПЕРЕЕЗД.md` (§ 8.2, last paragraph).
3. **ADR 0023** and the status line of ADR 0019 (§ 9).
4. `docs/nas-requirements.md`: the version line and R-MOVE-2 (§ 7), § 12 as the version line says.
5. `.scratch/05-nas-move/nas-message-8.md` (§ 7), English, placeholders only.
6. `CONTEXT.md`: «Memo»; «Restore tool» (the way back becomes an untested last resort, and its pointer to `ВОССТАНОВЛЕНИЕ.md` § 7 follows the new numbering).
7. KI-15 and KI-16 closed (§ 9); `docs/project-spec.md` stage 5.

## Done when

- Every «что делать, если…» of § 8.2 item 3 is there with «Как заметить», «Что делать», «Кого спросить»; every term is explained the first time.
- The commands kept for the developer are the current ones: the restore tool's plan run was tried on a test folder.
- No statement of the memo contradicts what tickets 01–03 built (names, times, number of folders).
- The diff holds no address, e-mail or key; `npm test` passes.

## Tests to add

None (documents only).

## Owner check

1. Read `ВОССТАНОВЛЕНИЕ.md` on GitHub: is anything unclear.
2. iPhone: delete the old (Firebase) icon, keep «Проекты дом».
3. Account steps (memo § 5): do them or plan them, and tick them off in your own note; tell the session which are done (not written into the repo).
4. Carry `nas-message-8.md` and the new `docs/nas-requirements.md` to the NAS project; its answers come back as `nas-report-7.md`.
