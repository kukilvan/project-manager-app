// Which photo files the night job erases: those whose every record was deleted over 30 days ago, and those that no record ever named for 60 days (spec 13 § 9, ticket 13.8).
// Pure; scripts/server-backup-lib.mjs runs it after the copy has left the NAS. A record is one of the project subcollection `photos`, a file one of the file store (ADR 0030).
// What the screen «Фото проекта» lists and returns is src/domain/photolist.js, which keeps to the same 30 days.
export const RETURN_DAYS = 30;
export const ORPHAN_DAYS = 60;
const DAY = 86400000;

// Nothing can bring this record back any more. A deletion without a time never ends: nothing is erased on a guess
const finished = (r, now) => !!r.gone || (r.deleted === true && Number(r.deletedAt) > 0 && now - Number(r.deletedAt) > RETURN_DAYS * DAY);

/**
 * files — [{ key, created }] of one project's file store, records — every photo record of that project, deleted and erased ones too.
 * → { erase: the files to remove, mark: the records to mark `gone` before that }. A file whose records are marked and that is still there is erased on the next night.
 */
export function cleanupPlan(files, records, now = Date.now()) {
  const byFile = new Map(); (records || []).forEach((r) => byFile.set(r.file, [...(byFile.get(r.file) || []), r]));
  const erase = (files || []).filter((f) => {
    const own = byFile.get(f.key);
    return own ? own.every((r) => finished(r, now)) : Number(f.created) > 0 && now - f.created > ORPHAN_DAYS * DAY;
  });
  return { erase, mark: erase.flatMap((f) => (byFile.get(f.key) || []).filter((r) => !r.gone)) };
}
