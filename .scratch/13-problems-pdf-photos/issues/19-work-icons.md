Status: in review
Complexity: medium
Blocked by: 18

# 19. Icons of works

About 150 pictures of the trade, chosen by the owner for every work. Idea 035.

## Spec sections

Idea `docs/ideas/035-works-list-with-icons.md` (the set, the start, the first letter). ADR 0033.

## What to do

1. **The set:** read the licence of Tabler (MIT) or Lucide (ISC), take one of them, one style for all. Only the chosen pictures are copied into the repo as paths in one module, with the licence's text; no package at run time. What the set lacks is drawn in the same style: a drill, a cobra (flexible pipe), a keystone, a krone, a megger.
2. Each picture has an id that never changes, a group and a name in three languages (`aria-label`, and a hint when held).
3. **The window «Иконка»** from the work's form: the groups of the idea one under another, squares of at least 48 px, six colors on top, «Без иконки». The choice shows at once in the form, «Сохранить» keeps it. The colors are readable in both themes.
4. The icon in the window «Работа», in «Несколько работ» and in «Каталог работ»; without one the first letter of the name.
5. **The start:** a table of work id → icon and color for the works of `src/data/starter-pool.json` and of the seed, in the code, used while the shared list has nothing for the work. «Без иконки» is remembered and not replaced by it. The owner's present works are in the newest backup (scratchpad only, never into the repo).
6. The size of the app: the module is loaded with the screens that need it; write here how many kilobytes it adds. Offline it must work from the first start.
7. Show the owner the whole set before the push, as a page with the pictures and the works they stand for: they say what is missing.
8. Guide, translations, header comments, `node tools/code-map.mjs`. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- Every work of the starter pool has an icon; no two works of «Доп. работа» have the same icon in the same color.
- 375 px, both themes, Hebrew.

## Tests to add

Every id of the starting table is in the set; ids are unique; a name in three languages; an unknown icon id (a newer build on another phone) shows the letter.

## Owner check

On the NAS copy:
1. «Добавить работу» → «Доп. работа» → «Работа»: every work has its picture.
2. ☰ → «Каталог работ» → a work → «Иконка»: choose another one and a color → «Сохранить». It is in the report's list too, in every project.
3. «➕ Добавить пункт»: a new work, its icon chosen at once.

## Done

- The set: Tabler Icons 3.65.0 (MIT), outline style; 192 pictures in 10 groups, 52 of them our own drawings in the same style (`src/domain/iconset.js`, the license in it and in the built site).
- Size: the set adds about 39 KB minified (11 KB compressed), the window and the field about 3 KB, plus the names in the two dictionaries. No lazy load: the report and the catalog are in the main chunk, so the set is in it too and works offline from the first start.
- The starting table also names three works the owner added in a project (ids only), so that they are not letters.
- The owner sees the whole set before the push to `main`.
