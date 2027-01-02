Status: accepted
Complexity: complex
Blocked by: 01

# 02. The card and the page: link, languages, states, «Готовность», the icon

The owner switches the page on in the app, opens the link on a phone and sees «Готовность» in one of three languages; the page keeps what it got and opens without a network. The home-screen icon is proved on the iPhone.

The other of the two largest tickets. Order of work: the build and an empty page with its service worker, the store and the answers of the server (tests), the languages and «Готовность», then the card in the app.

## Spec sections

§ 1 (the rows of drawings that are not ready come with 03), § 4.3 (the page's part), § 6.1 without the two changes of the plan, § 6.2 without the list of several links, § 6.5 «Готовность», § 7.1, § 7.3, § 7.4 (the icon only), § 11, § 13 (`live-page`, `live-texts`, `live-build`). ADR 0036. Mockups `mockups/live-page.html`, `mockups/live-card.html`.

## What to do

1. `vite.live.config.js`, run by `scripts/build-nas.mjs` after the app's build: base `/live/`, into `dist-nas/live/` without emptying `dist-nas/`, its own `public` folder, no PWA plugin, no web manifest. The app's service worker: `live/**` not cached, `/live` in `navigateFallbackDenylist`. The Pages build has no page.
2. New `src/live/`: `index.html` with the `Content-Security-Policy`, `referrer no-referrer`, `noindex` and the neutral title; the entry script, the style (dark and light), the icon `live-180.png`.
3. The key from the address, `.me`, `hashchange`, the choice of the language and «🌐», right to left for Hebrew; no key: one kept link opens, several — the last opened one (the list comes with 06), none — the three-language text.
4. The store `pm-live` (`links`, `meta`; `files` from 03): what is kept is shown at once; a refused store keeps nothing and does not break the page.
5. Asking the server: at opening, every 2 minutes on the screen, on return and when the network returns; every row of the table of § 6.2, with `X-Live-Open`, and what erases and what does not. An extract with an unknown `v`: ask for the new build, start anew once, else show what it had.
6. `src/live/sw.js` (§ 7.3): scope `/live/`, the cache `pm-live-shell-<build>`, never `/api/`.
7. `src/live/texts.js`: the **whole** of § 11.2 and § 11.3 at once. `scripts/i18n-extract.mjs` skips `src/live/` (these texts have their own test).
8. «Готовность» (§ 6.5): the total and the bars by rack and by type. Only built tabs are shown: «План» comes with 03, «Проблемы» with 04.
9. The card: new `src/app/views/livecard.js` and `src/app/pb/livelink.js` on «Ещё → Для руководства», only where the repo has `live`; the states and buttons of § 1, the card texts of § 11.1 in the app's dictionaries (names of other buttons inside them as the dictionaries have them).
10. `tools/nas-check.mjs` A16: `/live/` is the page.
11. Documents: guide; `docs/coding-standards.md` rule 12 names `src/live/texts.js`; `docs/workflow.md` (the page in the self-check); `PROJECT_CONTEXT.md` IndexedDB `pm-live`; `ВОССТАНОВЛЕНИЕ.md` («Живая страница не обновляется»; after a restore from JSON the page is off and the link is new, after a restore from PocketBase's zip press «Сменить ссылку»); `CONTEXT.md` **Live page**, **Live link**. Header comments, `node tools/code-map.mjs`.
12. **The icon on the iPhone** (§ 7.4) is the owner's step 6. If the key is lost: a manifest made on the spot with it in `start_url`; if that fails too, the field «Вставьте ссылку» on the screen without a key (with its English and Hebrew). Both are fixed in this session.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass; `dist/` has no page.
- The test over the imports of `src/live/` passes: nothing of `store.js`, `repo.js`, `pb/`, `google.js`, `log.js`, `src/i18n/`, no `localStorage`, no `innerHTML`.
- Local PocketBase (`tools/live-dev.mjs`) at 375 and 420 px: three languages; switched off → «Ссылка больше не действует» and the store is empty; PocketBase stopped → the kept data with «Нет связи»; the app and the page in one browser, each updated while the other is kept.
- After the push `node tools/nas-live.mjs` confirms the build, and `nas-check` A16 passes.

## Tests to add

New `tests/live-page.test.js` (the answers of § 6.2), `tests/live-texts.test.js`, `tests/live-build.test.js`.

## Owner check

Needs the NAS project to run the job `live` (message 13); without it only steps 1–2 and 5–6 can be checked.

On the iPhone:
1. «Проекты дом» → «Ещё» → «Для руководства»: the card «🌐 Живая страница». Switch it on: the link and the buttons appear.
2. «📋 Скопировать ссылку», open it in Safari, choose a language.
3. Within 10 minutes: «Готовность» with the same numbers as «Проект» in the app.
4. Aeroplane mode, reload: the same numbers with «⚠ Нет связи».
5. Switch the page off in the app, reload in Safari: «Ссылка больше не действует». Switch on again: the same link works.
6. In Safari: «Поделиться» → «На экран „Домой“». Open the new icon: it must show the page of the project, not «Откройте ссылку, которую вам прислали».
7. «🔁 Сменить ссылку»: the old one stops working, the new one works.

## Done differently

- `own` (a device of the owner) is kept in `meta`, for the device and not for one link: it outlives a dead link and «Сменить ссылку».
- The build in the name of the page's cache is a fingerprint of its files, so a release of the app alone does not renew the page. The worker refuses a set of files of two builds and keeps the build before the last one.
- «Выключить» keeps the translation the app had: «Turn off», «כיבוי».
- After the owner's check: «🔗 Открыть» on the iPhone opens the page in the window of the app, with no way back, so such a page has «←».

## Not verified before the owner

The icon on the iPhone, Safari's service worker and store, the share window.
