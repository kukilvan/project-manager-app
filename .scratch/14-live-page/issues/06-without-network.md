Status: accepted
Complexity: medium
Blocked by: 05

# 06. Without a network to the end: several links, room, hints, a new build, the edges

Everything around the page's life on a phone that is not the owner's, and a walk over every edge case before the managers get the link.

## Spec sections

§ 6.2 (the list of several links), § 7.2 (room, 60 days, the other links), § 7.4 (the hints), § 9 whole, § 10 (the NAS project's first numbers), § 14 (the last rows). ADR 0026, ADR 0034.

## What to do

1. No key and several kept links: the list of their projects.
2. At every opening with a network the other kept links are asked too; `no_page` erases them (D16). Links not opened for 60 days are erased.
3. No room: «На телефоне мало места…», the page goes on without keeping.
4. The hint under the top with ✕ (iPhone, Android; not on a computer, not from an icon); in a browser inside another app the Safari or Chrome line.
5. A new build while a page is open: taken at the next opening, nothing breaks, the kept data stays.
6. Walk every row of § 9 on the local PocketBase and write the result of each into the commit; fix what fails.
7. Take in what the NAS project reported about the job (time, memory, `okAt` alert); a report goes into this folder as `nas-report-N.md`.
8. Documents: guide; ADR 0026 and 0034 accepted without «planned»; `CONTEXT.md` **Live page** without «planned»; KI-7 checked for the page's own texts. Header comments, `node tools/code-map.mjs`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- Every row of § 9 behaves as written, at 375 and 420 px and on a computer, three languages, dark and light.

## Tests to add

`tests/live-page.test.js`: several links, the other links asked and erased, 60 days, no room.

## Owner check

On the iPhone:
1. Open the link in Safari: the hint about the home screen is under the top; ✕ closes it for good.
2. Open it from WhatsApp or Telegram: it opens, and if it cannot work without a network it says to open it in Safari.
3. Send the link to one manager's Android phone: it opens in Hebrew, the hint about the home screen is there.
4. «Сменить ссылку», then open the icon with a network: «Ссылка больше не действует».

## Not verified before the owner

An Android home screen, the browser inside a messenger.

## Done differently

- The list of several links has a heading of its own, «Проекты» (added to spec § 11.2).
- The hint stands under the top also while the files are loading. «A browser inside another app» is told by what it cannot do: no service worker, or no store.
- `ВОССТАНОВЛЕНИЕ.md` § 3.15 already had the page that does not update and the link after a restore (ticket 01): nothing added.
- Of § 9, rows 12, 13 and 15 are checked by unit tests only; row 16 (a restore from PocketBase's zip) is not walked, the memo says to change the link.
