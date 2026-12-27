Status: in review
Complexity: medium
Blocked by: 06

# 08. «Фото проекта»: size, deleting, returning, erasing

One screen with every photo of the project and the space they take; ticked ones are deleted, can be returned for 30 days and are then erased by the night. NAS copy.

## Spec sections

§ 7.5 (the space warning), § 9 (all), § 11 (a deleted point or problem, «Откат записей» and `gone`, a file without a record), § 13. Mockup `mockups/photos.html`.

## What to do

1. New `src/app/views/photos.js`: «Ещё» → «🖼 Фото проекта», under «Контакты»; the total (a file counted once); the warning from 2.5 GB; «Проблема решена», «Старше месяца», «Точка удалена», «☑ Все показанные»; a row per file.
2. «Удалить выбранные (N, size)» deletes every record of these files; «↩ Вернуть удалённые (N)» with the days left.
3. Erasing in the job `backup`, after the copy has left the NAS: files whose every record was deleted more than 30 days ago (records marked `gone`), and files without a record older than 60 days. The rules pure, in `src/domain/`.
4. Records marked `gone` are shown nowhere, also after «Откат записей».
5. The line of the Drive copy (§ 9, § 10) comes with ticket 09.
6. Guide, translations, header comments, `node tools/code-map.mjs`. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- On the local PocketBase at 420 px: delete, return, delete; a run of the job with old dates erases the file from the disk and the screens do not show it.

## Tests to add

New `tests/photocleanup.test.js`: 30 days, one of two records of a file deleted, files without a record. The list's rules: filters that add up, the size with a shared file. The job against a real PocketBase.

## Owner check

On the NAS copy, on the iPhone from the icon:
1. «Ещё» → «🖼 Фото проекта»: the number and the size on top, every photo with its point.
2. Tick a test photo → «Удалить выбранные»: the size goes down.
3. «↩ Вернуть удалённые» → «↩ Вернуть»: it is back, also in the point card.

Wrong: a photo of an unticked row disappears, or a returned photo does not open.

## Not verified before the owner

The erasing of real files after 30 days — only tests show it.
