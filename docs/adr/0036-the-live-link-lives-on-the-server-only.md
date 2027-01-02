# The link of the live page lives on the server only, apart from the project and from the page's content

Status: accepted (built in ticket 14.1)

Decided in «Спека 14» (2027-01-02), on top of ADR 0026 (a secret link, no password). Whoever has the key of the link sees the page, so the key is treated as a secret. It is made by PocketBase, kept in the collection `live_links`, and reaches only members of the project, through a route of ours. What the page shows is in `live_pages` and `live_files`, which only the job on the NAS writes. The visitor's page sends the key in a request header; in the address it stands after «#», which browsers do not send.

Options considered. The key among the project's settings, as the folder's link is today: it would work offline and need no route, but every change would stay in the history, and the key would travel into the JSON backup on GitHub, the copy on the Drive and into any project made by «Импорт данных»; switching off would wait for the next run of the job. One collection for the link and the content: the job reads a row, works for seconds and writes it back, and could bring back a key that was changed meanwhile. The key in the path of the address: it would be in the logs of PocketBase and Cloudflare.

## Consequences

- Switching off and «Сменить ссылку» act at once, for everybody. A wrong, an old and a switched-off key get the same answer.
- The card «Живая страница» shows the link only with a network.
- A restore from the JSON export brings no link: a new one has to be sent. A restore from PocketBase's zip brings back the link of that day, also one that was changed since; the memo says to change it again.
- Writing the link is one more exception to the write route, like the push subscription and the files: the collections stay closed (rule 14), and the routes check the membership themselves.
- The page has the same address as the app, where a helper's sign-in is kept. Its code may not read the app's stores and may not put text on the screen as HTML; a test guards both.
