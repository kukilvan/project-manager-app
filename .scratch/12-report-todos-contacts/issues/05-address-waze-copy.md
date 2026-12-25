Status: in review
Complexity: medium
Blocked by: 04

# 05. The address, Waze, copying contacts from another project

On top of «Контакты» the address of the site with «🚗 Waze», and people of another project are taken over by ticks.

## Spec sections

§ 0 (D16), § 5 (all), § 8, § 10 (address and copying texts). Mockup `mockups/contacts.html`.

## What to do

1. `address` and `place` on the project (§ 5.1): the card, the window «Адрес объекта», «📍 Я сейчас здесь» with the accuracy, refusal and no-answer texts, «Убрать запомненное место».
2. Waze links with and without a place, both encoded (in `src/domain/contacts.js`).
3. «Взять из другого проекта» (§ 5.2): archived projects last with «архив», the list of ticks, «уже есть», `listenColl` so that it works offline.
4. The row in «Ещё» reads «Людей: N · адрес и Waze». Guide, translations, header comments, `node tools/code-map.mjs`.
5. Self-check, push to `main`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- In `?mem=1&memPlan=1` at 420 px: the address saved and shown, the Waze link of each case, copying from the second project with «уже есть».
- The geolocation cases are walked through by replacing `navigator.geolocation` in the browser.

## Tests to add

`tests/contacts.test.js`: both Waze links with Hebrew, «уже есть» by number and by name.

## Owner check

On the NAS copy on the iPhone:
1. «Контакты» → «✏️ изменить»: write the address, save; «🚗 Waze» opens Waze on it.
2. On site: «📍 Я сейчас здесь»; Waze then leads to the gate.
3. «Взять из другого проекта»: tick people, «Добавить отмеченных»; they are at the end of the list, those already there are marked «уже есть».

Wrong: Waze opens at a wrong place, or a person is added twice.
