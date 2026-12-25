Status: in review
Complexity: complex
Blocked by: —

# 04. Roles and contacts

«Ещё» → «👤 Контакты»: the people of a site with «📞» and «💬», each with a role from the owner's own list. The address and copying come in ticket 05.

## Spec sections

§ 0 (D14, D15, D17), § 4 (all), § 8, § 10 (contacts and roles texts). Mockup `mockups/contacts.html`.

## What to do

1. The shared list `roles` (§ 4.1): `POOL_KINDS` and `SHARED_KINDS` in `pbwrite.js`, `PB_SCHEMA` 4 with no migration (if ticket 03 has not landed, the next free number); a line in `firestore.rules`, `firestore.open.rules` rebuilt; `ctx.roles`; the two seeded examples with fixed ids; D15 in `shared.js`.
2. The screen «Выпадающие списки» → «Роли» and the same window from the contact form.
3. `roles` in `SHARED`, `sharedOf` and the import of `backup.js`; **not** in `export-pool.mjs`, `starter-from-backup.mjs` or `starter-pool.json`.
4. New `src/domain/contacts.js` (pure): `phoneOf` (§ 4.4), the order, the role's name.
5. The subcollection `contacts` (§ 4.2) in `COLLECTIONS`, `IMPORTABLE`, `COLLS`, `DELETED_COLLS` and its texts, `describe`, `COLL_NAMES`, `FIELDS` of `historysearch.js`; the restore tool and the copy check as far as they name subcollections.
6. New `src/app/views/contacts.js` (§ 4.3): the row in «Ещё», the list, the form, «⬆ Поднять в списке», deleting, the computer case; `data-notr` on everything typed.
7. `CONTEXT.md`: **Contact** and **Role** lose «planned». Guide (the line about notes no longer names contacts), translations, header comments, `node tools/code-map.mjs`.
8. Self-check, push to `main`. A database of the GitHub site may still have the old rules: only the roles are missing there (D15).

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 375 and 420 px, Russian and Hebrew, dark and light: `mockups/contacts.html` for the people and the roles; `&memPoolDenied=1` leaves the other lists working.
- A role renamed shows the new name on contacts; a deleted one keeps the old name.
- A test fails if `roles` appears in the starter pool.

## Tests to add

`tests/contacts.test.js` (every row of § 4.4, the order); `shared.test.js` (seeding once, a refused `roles`); `pbwrite.test.js` and the rules test (the new kind); `starter.test.js`; `backup`, `deletedlist`, `historysearch`, `pb-restore`: `contacts`, `roles`.

## Owner check

On the NAS copy:
1. «Ещё» → «👤 Контакты» → «➕ Добавить»: a name, a role, a phone. «📞» calls, «💬» opens WhatsApp with the right number.
2. «✏️ Список ролей»: add a role with a Hebrew name; the second example can be deleted and does not come back.
3. «⬆ Поднять в списке» changes the order. Delete a contact and return it from «Откат записей» → «Удалённое».
4. Switch to Hebrew: the role is in Hebrew, the numbers read left to right.

Wrong: a number that does not call, or a role that is lost after deleting it from the list.
