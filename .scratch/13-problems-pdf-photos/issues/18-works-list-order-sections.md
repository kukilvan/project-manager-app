Status: in review
Complexity: complex
Blocked by: 17

# 18. The list of works: a window of its own, sections, the order

The field «Работа» opens a window with sections; «Каталог работ» sets the order and the sections for all projects. Idea 035, ADR 0033.

## Spec sections

Idea `docs/ideas/035-works-list-with-icons.md`, without the icons. ADR 0033, ADR 0016.

## What to do

1. **The shared list**, a kind beside «Роли»: `SHARED_KINDS` of `src/domain/shared.js` and of `src/domain/pbwrite.js` (`npm run pb:hooks`), `firestore.rules`, the backup, the import, the restore and the list of the night job's export — everywhere `roles` is named. Optional, as `roles` are (`src/app/shared.js`). A record per work id, a record per section. The schema version goes up without a migration, as with 4; check what the NAS's updater does then (`docs/nas-requirements.md` R-SITE-2) and whether its project must be told.
2. Pure rules in `src/domain/`: works of a type → sections with their works, then works without one; the order; a move up or down; a section that belongs to another type or is deleted counts as none.
3. **The window «Работа»** in `entryForm` (`views/doh.js`) in place of the `select`, as a field type of `formModal` that keeps what `optionsFn` does today: options follow the chosen points and the type, a single one is chosen by itself, the texts for an empty list. A place for the icon is left.
4. **«Несколько работ»** (`batchForm`): the same order, sections as headings.
5. **«Каталог работ»** (`views/settings.js`): sections, «↕ Порядок и разделы», «➕ Раздел», rename, delete; «Раздел» in the work's form, also right after a new work is made. The administrator's forms of the pool (`setFormTarget`) do not show it.
6. Deleting: «Роли» let only the administrator delete. Here any member may take a section away; decide how within the rules (an emptied record is one way) and write it down.
7. Guide, translations, header comments, `CONTEXT.md` (**Work look**, **Work section**: without «planned»), ADR 0033, `node tools/code-map.mjs`. Self-check with a local PocketBase (`docs/workflow.md`, NAS tickets), push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- On the local PocketBase: two users change different works at once, both changes stay; the same order in a second project; a restore brings the list back.
- `?mem=1` with the list refused: works by name, no toast.

## Tests to add

The rules of 2. `shared`, `pbwrite`, `pb-restore`, `firestore` rules tests: the new kind. The report form: the work chosen in the window is written.

## Owner check

On the NAS copy:
1. ☰ → «Каталог работ» → «↕ Порядок и разделы» → «➕ Раздел» under «Доп. работа»: «Установки». Open «Установка шкафа» → «Раздел» → «Установки».
2. Move two works with the arrows → «✔ Готово».
3. «Добавить работу» → «Доп. работа» → «Работа»: «Установки» is closed, opens by a tap; the order is yours.
4. Another project: the same.

Wrong: a work is in no section and not under them either.
