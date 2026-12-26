Status: accepted

# Stage 12. Report, to-dos and contacts — spec

Built from `.scratch/12-report-todos-contacts/description.md` (accepted 2026-12-25), which takes in ideas 021–023, and from ideas 030 and 031, accepted while the description was being written. Where this spec, the description, the mockups and the ideas differ, this spec wins; the differences are in § 0. Mockups: `mockups/report-send.html`, `urgent-todos.html`, `contacts.html`.

Words: **urgent** is a to-do with a deadline. The **reminder hour** and the **end of the working day** are settings of a person. A **phone** in § 3 is one installed copy of the app with its own subscription, also on a computer. The **owner's copy** is the NAS copy.

## 0. Decisions of this spec

| # | Decision | Why |
|---|---|---|
| D1 | PocketBase itself sends the reminders, by a cron in its hooks. The NAS project is asked for no schedule. ADR 0028. | Tried: its engine signs and encrypts a message in about 25 ms, and a real push service delivered it (§ 9). The job runner would need a minute-by-minute schedule on the NAS and a second place with keys. |
| D2 | Subscriptions and the key pair live in two new PocketBase collections that no user can read. They stay out of the export to GitHub and Drive. Schema 3 with a migration, the first since the move. | A subscription is an address to write to; in `prefs` it would go into every backup and to every phone of the person. |
| D3 | Deadlines, the hour and «today» are Israel's time everywhere, by our own summer-time rule. | The engine of the hooks has no time zones, and the NAS image has no time zone data. The rule equals the real data for every hour of 2026–2040. |
| D4 | One reminder a day per phone. The day is marked before sending. A server that was off sends up to 6 hours late, then not at all. | A restart must not send twice; a reminder at night helps nobody. The morning window is the safety net. |
| D5 | «🔄 Обновить приложение» no longer removes the service worker on a phone with a subscription, and every start repairs a lost subscription. | The button unregisters the worker, and the subscription dies with it: the owner presses it at every check. |
| D6 | A message has the form Safari shows by itself (`web_push: 8030`); our service worker reads the same form for the others. | On an iPhone from iOS 18.4 the notification then does not depend on our code being alive. |
| D7 | The window «Время напоминаний» has «Проверить уведомление». | The owner sees in seconds that it works, without waiting for tomorrow 07:30. |
| D8 | «🔔 Напомнить» names the days on which it will come. New against the mockup («накануне и в этот день»). | For Sunday «накануне» is Thursday; and when the hour has passed today, nothing would come and nobody would know. |
| D9 | The morning window is used up by the first opening after 4:00, also when there was nothing to show. | Otherwise it would jump up at 11:00 because of a to-do typed at 10:59. |
| D10 | Under the list: «В других проектах: N — показать». The form of an existing urgent to-do has «✔ Выполнено». | The circle counts every project, the tab shows one. Without the line a red circle has no explanation, and a to-do of another project could not be ticked. |
| D11 | A length of 0 m is a gap for the report check, like an empty one. An entry without points and without meters is one too. | A cable of 0 m was not pulled. On «Проект» 0 still counts as entered (idea 031). |
| D12 | Lengths filled from the check window refresh the remembered line of the day's entries. | Otherwise the owner fixes the gap and the day turns red: «данные изменились». |
| D13 | A work deleted from the list keeps its name; the day says «работа удалена из каталога» until «✔ Принять новые данные». | Decision 2 of the description. With the name back, the old comparison would find no difference and say nothing. |
| D14 | Roles have their own id, so a name can be corrected. A contact keeps a copy of the role's name. | Delay reasons use the name as the id and cannot be renamed. The copy survives the yearly cleanup. |
| D15 | A database with old rules loses only the roles; the other shared lists go on. | Today one refused list stops the merge and the seeding of all (KI-8). |
| D16 | «Взять из другого проекта» offers archived projects too. | A finished site is in the archive, and its people move on. |
| D17 | Numbers like `*2700` and `100` can be called, without WhatsApp. | Guards and suppliers have them. |
| D18 | In «Протяжки» the search, the filters and the funnel are built once per open pull. In the checks window and «Метраж» a found point is chosen only while typing, never because data changed. | The screen is rebuilt after every tap; and after «ОК» on C12 a search repeated by the save would jump back from C13 to C12. |
| D19 | Eight tickets instead of five: ideas 030 and 031 add three. | § 12. |

## 1. Sending the report (idea 021)

### 1.1 The button — `src/app/share.js` (new)

`shareText(text)` is called inside the tap, with nothing awaited before it.

| Device | What happens |
|---|---|
| has `navigator.share`, and is not a computer | `navigator.share({ text })`. Closed without a choice (`AbortError`), or already open (`InvalidStateError`) — nothing. Any other error — the text is copied: «Окно «Поделиться» не открылось. Отчёт скопирован — вставьте в чат» |
| a computer (`mousePc()` of `ui.js`), or no `navigator.share` | the text is copied: «Скопировано — вставьте в чат» |
| copying failed | «Не удалось скопировать», as today |

«➡️ Отправить» of the day (Russian, Hebrew, English) and of «Отчёт за месяц» becomes a button that calls it. The text is made at the tap from the current data, not when the screen was drawn. `shortcutUrl` and the link to «Doh» go away. «📋 Копировать» does not change.

### 1.2 The check — `src/domain/reportcheck.js` (new, pure)

`reportGaps(day, ctx)` → a list; empty — send at once. A day off is not checked, «Месяц» neither.

| Kind | When | Line | Under it | A tap |
|---|---|---|---|---|
| `length` | per cable counted in meters: points of the day's pull entries, each point once, with no length or 0 (D11), as far as the entry has a cable of theirs. Deleted points are left out | «Протяжка 6005: без длины точек — 2 из 3» | «FA/D-02, FA/D-03 · в отчёте сейчас 30 м»; after ten names «и ещё N» | § 1.4 |
| `meters` | a pull entry without points, a quantity but no meters | «Протяжка 6005: метры не указаны» | — | the entry form |
| `time` | a work measured in time with empty or zero minutes; for «Шилют» of the checks window — the time of the day | «Ожидание: не указано время» | the culprit and the note, if any | § 1.4 |
| `delay` | a delay (reason, culprit or note) with empty or zero minutes | «Задержка: не указано время» | the reason, the culprit, the work | § 1.4 |
| `empty` | the day has no entries | «В этом дне нет записей» | — | — |

Order: `empty`, then by the entries of the day. Entries with changed data and lines with zero points are not findings.

### 1.3 The window «Проверьте отчёт» — `src/app/views/reportcheck.js` (new)

Opens from «➡️ Отправить» of any language when there are findings; on a computer too.

- On top: «Нажмите на строку, чтобы исправить.» Then the findings, then «Вернуться к дню» and «Отправить всё равно».
- After a fix the window recounts from the data. A finding that is gone stays as a green line «✓ Протяжка 6005: длина есть у всех точек», «✓ Ожидание: время указано», until the window closes.
- Nothing left: the title «Всё исправлено», one button «➡️ Отправить».
- Data that comes from another phone changes the window the same way. The day deleted there — the window closes.
- Closing with «✕» sends nothing.

### 1.4 Filling a gap

- **Lengths.** The window «Длина кабеля, м»: a field per point without a length, the system number keyboard, a comma is a point; under the title «Метры на один кабель, вместе с участком до шкафа». «Сохранить» writes the filled ones as «📏 Длина» of the card does (its checks too) and leaves the empty ones.
- **D12.** When the context shows the new lengths, the entries of this day with this cable that were not marked «данные изменились» before are saved once more with no change, as «✔ Принять новые данные» does it. Marked ones stay marked.
- **Time and delay.** The window of `timeField` («часы», «минуты») at once, with the name of the work as the title; «✓ Ввод» writes `minutes` or `delayMinutes` of that entry. For «Шилют» of the checks window — `dayTimeOps`, as `checkdaylist.js` does.

### 1.5 KI-39

- `buildContext` keeps deleted works in `ctx.goneWorks` (Map). `workOf(ctx, id)` in `src/domain/context.js`: the living work, else the deleted one. Pickers, tasks and statuses go on reading `ctx.catalog`, where deleted works are not.
- `workOf` replaces `ctx.catalog.get` where a text about the past is made: `doh.js` (all six places), `checkday.js`, `month.js`, `export.js`, and in the views `checkdaylist.js`, `history.js`, `journal.js`, the history of the point card.
- A work erased for good (after a year): the type of work stands for the name, and the unit is left out: «Установка 2».
- The day: `changedSince(e, ctx)` → `''`, `'data'` or `'gone'`. `gone` — the work is not in `ctx.catalog` and `e.goneSeen !== e.workId`; the red line «⚠ работа удалена из каталога». «✔ Принять новые данные» also writes `goneSeen`. A work brought back with «↩ Вернуть» is not gone.

## 2. Urgent to-dos (idea 022)

### 2.1 Data

A record of `todos` gets optional fields; no migration, old records stay ordinary.

| Field | Value |
|---|---|
| `due` | `'2026-12-27'` — the day; a to-do with it is urgent |
| `dueTime` | `'12:00'`, or `null` — the end of the working day |
| `remind` | `{ <uid>: true }` — who wants a reminder. A map: two people switch it at once without losing each other (tried on the write route) |

A person's settings in `prefs`: `remindAt` (default `07:30`), `dayEnd` (default `14:00`). An hourless deadline follows `dayEnd` of whoever looks; the day is the same for all.

### 2.2 The rules — `src/domain/urgent.js` (new, pure, also runs in the hooks)

ES2019 without imports, as rule 15 asks. `scripts/pb-hooks-build.mjs` builds a second copy, `pb/pb_hooks/pm/urgent.js`.

- **Israel's clock.** UTC+3 from the Friday before the last Sunday of March, 00:00 UTC, to the Saturday before the last Sunday of October, 23:00 UTC; otherwise UTC+2. A wall time that does not exist in the spring night is taken an hour later.
- **The deadline** — `due` at `dueTime`, or at `dayEnd`.
- **The color** — `hsl(h 78% 46%)`: `h` = 125 (green) from 96 hours left, 0 (red) from 12 hours and later, straight between them (yellow at about 52 hours).
- **The order** — by the deadline, then by the time it was added.
- **The words** — `dueText(todo, now, dayEnd, lang)`; the screen marks them `data-notr`:

| Situation | Russian | English | Hebrew |
|---|---|---|---|
| today, with an hour | сегодня до 12:00 | today by 12:00 | היום עד 12:00 |
| today, no hour | сегодня | today | היום |
| tomorrow | завтра до 12:00 | tomorrow by 12:00 | מחר עד 12:00 |
| in two days | послезавтра до 12:00 | the day after tomorrow by 12:00 | מחרתיים עד 12:00 |
| later | вс, 3 января, до 12:00 | Sun, January 3, by 12:00 | יום א׳, 3 בינואר, עד 12:00 |
| passed today | просрочено сегодня | overdue today | עבר המועד היום |
| passed before | просрочено на 1 день, 2 дня, 5 дней, 21 день | overdue by 1 day, 2 days | באיחור של יום, יומיים, 5 ימים |

- **The days of a reminder** — `remindDays(due)`: the last working day (Sunday to Thursday) before `due`, and `due` itself. Sunday → Thursday and Sunday; Monday → Sunday and Monday; Friday and Saturday → Thursday and the day itself.
- **The number on the icon** — open urgent to-dos whose day is today or earlier.
- **The day of the morning window** — begins at 4:00.

### 2.3 The tab «Дела и заметки»

From top to bottom: «⏰ Срочные дела» with «➕ Добавить»; the rows, or «Срочных дел нет.»; «В других проектах: N — показать» (D10, only when N > 0; opens the window of § 2.5); «🔔 Время напоминаний: 07:30»; then everything as today. On the Firebase and on-device copies the last button reads «Конец рабочего дня: 14:00».

A row: the circle, the text, under it the deadline in words (red when passed) and « · 🔔» when *I* asked for a reminder, the tick at the end. A tick writes `done` and `doneAt`; the to-do goes to «Выполнено», where unticking brings it back with its deadline. «Не выполнено: N из M» counts the ordinary ones.

The list repaints when the data changes, on return to the app and every 5 minutes, but not while a field on the tab has the focus.

### 2.4 The form

| Field | Behaviour |
|---|---|
| «Что сделать» | required: «Напишите, что сделать» |
| «До какого дня» | «Сегодня», «Завтра», «Послезавтра» and the date; a new one opens with tomorrow |
| «До какого часа (пусто — до конца рабочего дня, 14:00)» | empty by default |
| «🔔 Напомнить» | only on the owner's copy; § 3.1 |
| «Удалить» | an existing one; the question of today's to-do form |
| «✔ Выполнено» | an existing open one (D10) |

- A new or changed deadline that has passed is not saved: «Этот срок уже прошёл. Выберите другой день или час». Today without an hour after `dayEnd`: «Рабочий день сегодня уже закончился (14:00). Укажите час или другой день». The text of an overdue to-do can be changed without touching the deadline.
- The form of an ordinary to-do gets «⏰ Сделать срочным»: this form with its text; the record stays the same one.
- The quick field «Новое дело…» goes on making ordinary to-dos.

### 2.5 The morning window and the circle — `src/app/urgent.js` (new)

- **Which projects.** Every living project; the archive does not count. `store.js` listens to `todos` of all of them, as to `days` for «Месяц». On the Firebase copy — the open project only (rule 6).
- **When.** On a start and on a return to the app (`visibilitychange`), when the day of § 2.2 is not the one in `pz.urgentShown.<uid>`, the data is there (on the owner's copy: the first read after the start has ended, or 10 s have passed), no window is open, no field has the focus and the tour is not running. Otherwise it waits for the next such moment.
- **What.** The window «Срочные дела»: all open urgent ones with the project's name, no ticks, «Понятно». A tap on a row opens its form, which writes into the row's own project. None — no window, and the day counts as shown (D9).
- **The circle** on the tab's icon has the color of the first in the order, over all these projects; none — no circle. `aria-label` of the tab: «Дела и заметки. Срочных: 3».
- **The number on the app's icon:** `navigator.setAppBadge(n)` where the phone has it; 0 — `clearAppBadge()`. On every change of the data, on a start and on a return. An iPhone shows it only after notifications are allowed, so it appears on the owner's copy after the first 🔔.

## 3. Reminders (the owner's copy only)

### 3.1 «🔔 Напомнить» in the form

Off: «🔕 Не напоминать». On: «🔔 Напомнить: чт 31 декабря и вс 3 января в 07:30»; only the days that are still ahead, and not a day whose deadline is earlier than the hour. None left: «🔔 Напоминание уже не успеет прийти: оно приходит в 07:30». The switch is written with «Сохранить».

The first switching on asks the phone for its permission, inside that tap:

| State | What the person sees |
|---|---|
| allowed | the phone is subscribed (§ 3.2); 🔔 on |
| refused now or earlier | 🔔 stays off; the window «Уведомления выключены»: «Откройте настройки телефона → «Уведомления» → значок этого приложения → включите «Допуск уведомлений». Без уведомлений о срочных делах напомнит утреннее окно.» |
| no push in this browser (an iPhone tab instead of the icon) | «Уведомления работают в приложении со значка на экране «Домой».» |
| no network | 🔔 on; the subscription is sent at the next start with a network |

A 🔔 already on, seen on another phone of the same person that is not subscribed: under the switch «На этом телефоне уведомления не включены» with «Включить».

### 3.2 The phone — `src/app/pb/push.js` (new)

- `subscribePhone()`: the server's key (`GET /api/pm/push`), `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })`, then `POST /api/pm/push` with the address, its two keys and the language of the app.
- **At every start** with permission given and «I have asked for a reminder at least once» (`pz.push` = `{ endpoint, key, lang, at }`): no subscription, or one made with another key → subscribe again; another address or language, or 7 days since the last time → send again. Quietly; a failure goes to the event log.
- **«🔄 Обновить приложение»** (D5): with a subscription the worker is updated, not unregistered; the caches are cleared as today.
- **Sign-out:** `POST /api/pm/push/off` (at most 3 s), `unsubscribe()`, the number off the icon. Offline the address dies with `unsubscribe()`, and the server removes it at its next try.
- Another person signing in on the phone takes the address over: it belongs to whoever sent it last.

**The service worker.** `vite.config.js` adds `push-sw.js` through `workbox.importScripts`, in the NAS build only, with the hash of the file in its address: PocketBase sends no `Cache-Control`, and a browser may keep an imported script.

- `push`: shows the notification and sets the number. A message it cannot read still gives «Срочные дела»: every message must show something, or the phone may withdraw the permission.
- `notificationclick`: an open app is brought forward and goes to «Дела и заметки»; otherwise `<site>/?open=urgent` opens. `pbstart.js` reads the parameter, removes it from the address and opens the tab.

### 3.3 The server

**Migration `<number>_pm_schema_3.js`**, only adds; every API rule of both collections is `null`:

| Collection | Fields | Index |
|---|---|---|
| `push` | `user` (relation, deleted with the user), `endpoint` (text, 1000), `data` (`p256dh`, `auth`, `lang`, `sent` — the day, `passed` — when the hour last went by without a message, `tries`, `bad`) | `endpoint` unique |
| `push_keys` | `slot` (`main`), `data` (`pub`, `priv`) | `slot` unique |

`PB_SCHEMA` and `PM_SCHEMA` become 3; `MIN_CLIENT_SCHEMA` stays 1. PocketBase's own backups on the NAS carry both collections; the export to GitHub and Drive does not (`pb-source.mjs` names what it reads). After a restore from the export the phones subscribe again by § 3.2.

**Routes**, for a signed-in user:

| Route | Does |
|---|---|
| `GET /api/pm/push` | `{ key }`; the first call makes the pair, in a transaction. The random numbers are PocketBase's `$security` |
| `POST /api/pm/push` | saves the address under this user. Only `https` and only the hosts `*.push.apple.com`, `fcm.googleapis.com`, `*.push.services.mozilla.com`, `*.notify.windows.com`; anything else 422, so the NAS cannot be made to call an address inside the home. At most 10 phones a person: the oldest goes |
| `POST /api/pm/push/off` | removes the address, if it is this user's |
| `POST /api/pm/push/test` | sends one message to this address now and answers what the push service said |

**`pb/pb_hooks/pm/webpush.js`** (hand-written, like `pbstore.js`): the signature (VAPID, RFC 8292) and the encryption (RFC 8291) in plain JavaScript; `subject` and links are PocketBase's Application URL (R-PB-5). The body goes to `$http.send` as a `Uint8Array`: a string or a plain array arrives spoiled or empty (§ 9). One message waits at most 15 s.

**Cron `pm_remind`, every minute.** No subscriptions — ends at once. For each phone whose `sent` is not today and whose person's `remindAt` has come (Israel's time):

1. later than 6 hours after the hour → the hour is over (`passed`), nothing is sent;
2. the to-dos: open, of living projects of this person, `remind[uid]`, today is one of `remindDays(due)`, the deadline is still ahead. None → the hour is over (`passed`), nothing is sent. The day is not used up: a later hour set the same day still brings a reminder (review 12, F1);
3. the day is marked, **then** the message goes (D4);
4. the answer:

| Answer | What the server does |
|---|---|
| 2xx | `tries`, `bad` = 0 |
| 404, 410 | the phone's row is removed |
| 429, 5xx, no answer | the mark is taken back; again in the next minutes, five times a day at most |
| other 4xx | not again today; `bad` + 1; the row is removed at 5 |

The log gets the host, the status and the reason, never the text or the address.

### 3.4 The message

```json
{ "web_push": 8030, "notification": { "title": "Срочных дел: 3", "body": "Спросить про двери второго этажа — сегодня до 12:00", "lang": "ru", "dir": "ltr", "tag": "urgent", "navigate": "https://<host>/?open=urgent", "app_badge": "2" } }
```

- One to-do: the title «Срочное дело». Several: «Срочных дел: 3» and the first in the order. The text is cut at 120 characters. The language of the phone; Hebrew with `dir: rtl`.
- `app_badge` — § 2.2, over all living projects of the person.
- Headers: `TTL` 12 hours, `Urgency: high`, `Topic: urgent` — a phone that was off gets the last one only.

### 3.5 «Время напоминаний»

«Одно на все срочные дела с 🔔. Уведомление приходит, даже если приложение закрыто.» Fields «Присылать в» and «Конец рабочего дня». Then «Уведомления на этом телефоне: включены» with «Проверить уведомление», or «… не включены» with «Включить». Without push — only «Конец рабочего дня», which is also the title.

An answer of the test: «Отправлено — уведомление придёт через несколько секунд», or «Не отправлено: сервер уведомлений ответил 403». The test message: «Уведомления работают», «О срочных делах напомним в 07:30».

The hour moved forward after today's reminder went — no second one today. Moved back to an hour that has passed, before today's reminder — it comes within a minute.

## 4. Roles and contacts (idea 023)

### 4.1 Roles

- A new kind of the shared pool, `roles`: `{ id: 'role_…', name, nameHe, deleted }`. In `pbwrite.js` it joins `POOL_KINDS` and `SHARED_KINDS` (any allowed user adds and edits, only the administrator deletes); `PB_SCHEMA` 4, no migration. In `firestore.rules` a line like `pool_problems`, `firestore.open.rules` is rebuilt.
- `ctx.roles` holds deleted ones too, for lookups; pickers offer living ones by name.
- **Seeding:** an empty list gets `role_pm` «Менеджер проекта» / «מנהל הפרויקט» and `role_electrician` «Электрик» / «חשמלאי». Fixed ids: two new phones make them once. Deleted examples do not come back.
- **D15:** `roles` does not count in `loaded` and does not set `halted` in `shared.js`; its refusal shows in the contact form: «Список ролей недоступен: правила базы устарели».
- **The screen:** «Ещё» → «Выпадающие списки» → «Роли», a shared list like «Проблемы»; the same window opens from the contact form by «✏️ Список ролей». An item: «Название», «На иврите» (may be empty: then «без иврита»). A name that exists: «Такая роль уже есть». «в этом проекте: N» — contacts with it.
- Deleting (the administrator): «Удалить роль «Электрик» из общего списка? У контактов, где она стоит, она останется.»
- **Backups:** `roles` joins `SHARED` of `backup.js`, `sharedOf` and the import. **Never** the starter pool: `export-pool.mjs` and `starter-from-backup.mjs` keep their lists, and a test fails when `roles` appears there or in `starter-pool.json` (decision 16).

### 4.2 Contacts

A project subcollection `contacts`: `{ name, roleId, roleName, roleHe, phone, note, order }`; `roleName` and `roleHe` are written on every save. No migration, no new schema: the write route takes any subcollection.

It joins `COLLECTIONS` (`repo.js`), `IMPORTABLE` (`backup.js`), `COLLS` (`import.js`), `DELETED_COLLS` and its texts («Контакт — Моше»), `describe` and `COLL_NAMES` (`history.js`), `FIELDS` of `historysearch.js` (имя, роль, телефон, заметка; `order` is not shown). `FIELDS.todos` gets «срок» in ticket 02. The night sheets and the Excel export do not read contacts.

### 4.3 The screen «Контакты» — `src/app/views/contacts.js` (new)

«Ещё» → «👤 Контакты», the first row of the project's card, «Людей: 4 · адрес и Waze». From top to bottom: the address (§ 5.1, ticket 05), the people, «➕ Добавить», «Взять из другого проекта» (ticket 05).

- A row: the name, the role, the note; «📞» and «💬» as links (`tel:`, `https://wa.me/<number>` in a new window). A tap on the name opens the form. Everything a person typed is `data-notr`.
- The role in Hebrew by `nameHe`, else by `name`. A living role gives its present name, a deleted one the contact's copy.
- Order: `order`, then `createdAt`; a new one is last. «⬆ Поднять в списке» in the form changes places with the one above and leaves the form open; the first has no such button.
- The form: «Имя» (required: «Впишите имя»), «Роль» — buttons, a second tap takes it off, a deleted role of this contact stays among them; «Телефон», «Заметка». «Удалить»: «Удалить контакт «Моше»? Вернуть его можно в «Откат записей» → «Удалённое».»
- On a computer a tap on the number copies it: the number is shown there under the role. Empty: «Контактов пока нет. Добавьте тех, кому звоните с объекта.»

### 4.4 Numbers — `src/domain/contacts.js` (new, pure)

`phoneOf(text)` → `{ call, wa }`, both may be empty. Spaces, hyphens, dots and brackets are dropped.

| Typed | `call` | `wa` |
|---|---|---|
| `050-123-4567`, `0501234567` | `+972501234567` | `972501234567` |
| `+972 50 123 4567`, `972501234567`, `00972 50…`, `+972 (0)50…` | the same | the same |
| `03-123-4567` | `+97231234567` | `97231234567` |
| `+7 912 345-67-89` | `+79123456789` | `79123456789` |
| `*2700`, `100` (`*` and 3–5 digits, or 3–4 digits) | as typed | — |
| letters, fewer digits, more than 15 | — | — |

An unreadable number is saved as typed and shown under the role, without buttons.

## 5. The address and copying

### 5.1 The address

On the project: `address` (text), `place` (`{ lat, lng, acc, at }` or `null`). Any member may write them. Changes of a project document do not go into the history today, so these do not either.

- The card: the address or «Адрес не указан», «📍 место запомнено» when it is, «✏️ изменить»; «🚗 Waze» when there is either.
- Waze: with a place `https://waze.com/ul?ll=<lat>%2C<lng>&navigate=yes`, otherwise `https://waze.com/ul?q=<address>&navigate=yes`, both encoded, opened by a link.
- The window «Адрес объекта»: «Адрес», «📍 Я сейчас здесь» with «если адрес ведёт не к тем воротам», «Убрать запомненное место» (writes `null`).
- «📍»: `getCurrentPosition` with high accuracy, 15 s, never an old one. Worse than 100 m: «Место определено с точностью 350 м. Запомнить?» Refused: «Телефон не разрешил узнать место. Разрешите в настройках: «Конфиденциальность» → «Службы геолокации».» No answer: «Не удалось определить место. Выйдите под открытое небо и повторите.»
- **«Ссылка на точку»** (added 2026-12-25 at the owner's check of ticket 05: a site may have no address). `mapLink` on the project: the link inside the pasted text, or bare coordinates; anything else is refused. The point of a site is one — a new link writes `place: null`, «📍» writes `mapLink: ''`. «🚗 Waze» goes to the coordinates of the place or the link; a link without coordinates (a short Google Maps one) is opened as it is, by «🗺 Карта» unless it is Waze's own; then the address.

### 5.2 «Взять из другого проекта»

The button is there when the person has another project, archived ones included. One — its people at once; several — a list of projects first, the archived ones last with «архив». Then a list with ticks, title «Взять из проекта «…»». Already here — the same `call`, or without a number the same name — is ticked off as «уже есть». «Добавить отмеченных (2)» copies name, role, phone, note to the end of the list. The people are read by `listenColl` (the phone's own copy on the owner's copy), so it works offline there. None: «В этом проекте контактов нет».

## 6. «➕ Добавить точки» (idea 031)

Idea 031 is part of this spec as written: `docs/ideas/031-add-points-button.md`, «Behaviour» to «Tests». What it left open:

- `menuWindow` moves from `planmodal.js` to `src/app/views/menuwindow.js`, unchanged.
- The line of «Проект»: `lengthTotals(points, metersOf)` in `src/domain/points.js` → `{ withLength, total, meters }`; `metersOf` is today's `infoOf(p).metrage`, 0 counts as entered.
- The tour topic «Добавить точки»: the first step points at «➕ Добавить точки», then «Группа новых точек» in the window, then the form as today; «По одной» and «Из чертежа» point at the lines of the window, opened again by the step.

## 7. The funnel everywhere (idea 030)

Idea 030 is part of this spec as written: `docs/ideas/030-funnel-everywhere.md`, «Behaviour» to «Tests». What it left open:

- **Two tickets:** 07 — the four screens that have a search («Что осталось», `pointsPicker`, `choosePoint`, «Протяжки» step 1); 08 — the three new searches.
- **`funnel({ filters, boxes, onReset })`.** A box: `{ text, on(), set(v), start }`. Boxes stand under the filters as rows with a checkbox and never count. `resetButton` shows when a filter is on or a box is not as at the start. No filter with options and no box → the button is not there and the search takes the row.
- **`choosePoint` opened with a type** shows «1» on the funnel: the type is ticked by the app, and the owner must see why the list is short.
- **«Что осталось»:** two resets. The funnel's leaves «Работы»; the one under the search clears everything (`dropFilters` of today).
- **«Протяжки» (D18):** the field, the filters (`lazy`, options as functions) and the funnel are made once in `openPull`; `selectScreen` and `measureScreen` put the same elements into the new screen. The cursor and the text survive: the screen is not rebuilt while the field has the focus, only the drawing and the counters.
- **`stepLine`** in `searchfield.js` (new): the line for a drawing with one list of points — «Найдено: 8 · 3 из 8», «‹», «›», «скрыто фильтрами» with the button, «Нет в этом списке», «Не нашлись». It uses `listAnswer` and `stepPoint`; the plan keeps its `plananswer.js`.
- **The checks window:** 300 ms after the last letter one found point is chosen (`choose(id, null, { focus: true })`, which opens its drawing); several — «‹» «›» choose. The row of the search and the funnel takes the place of the filter row, so the window is as high as today; the line under it appears only with a text.
- **«Метраж»:** one found point is framed, its keypad does not open. A point that is already pulled is found too and framed.
- **«Поставить точки в панель»:** the panel and the port in one row, the search and the funnel in the next.

## 8. Edge cases

| Case | Behaviour |
|---|---|
| «Отправить» tapped twice | The second call while the window is open fails with `InvalidStateError`: nothing is shown or copied |
| A report with a gap is copied with «📋» | No question (decision 4) |
| One point with two kinds of cable, one length | Named under both cables; one field fills both |
| The deadline was moved or ticked on another phone | The cron reads the data of that minute: nothing goes for the old one |
| 🔔 switched on offline, the hour comes before the network | No reminder; the morning window shows it |
| A to-do deleted, its project archived, the person removed from the project | No reminder, not in the window, the circle or the number |
| The reminder hour changed on one phone | One setting per person; the other phones follow |
| Two people asked for a reminder on one to-do | Each at their own hour |
| Summer time begins or ends | The hour is the wall clock of that day |
| The clock of the phone is wrong | The words and the color are wrong with it; the reminder comes by the server's clock |
| The app is open when the notification comes | It is shown all the same |
| An older build on a second phone | It ignores the new fields; editing the text of an urgent to-do there keeps the deadline (deep merge) |
| Schema: the site is newer than the server | The app holds the queue, as today (409) |
| Contacts on two phones «⬆» at once | The order may tie; `createdAt` decides, nothing is lost |
| The role list refused, a contact with a role | The copy of the name is shown |
| Hebrew interface | Rows mirror; phone numbers and hours stay left to right (`dir="ltr"`) |

## 9. Checked for this spec (2026-12-25)

A throwaway PocketBase 0.42.3 on the PC with trial hooks; keys and texts made up; nothing of it is in the repo.

| What | Result |
|---|---|
| The encryption against the example of RFC 8291 § 5 | equal, byte for byte |
| Signing and encrypting inside PocketBase | 5–7 ms and 17–19 ms for a reminder; 88 ms for 2.6 KB |
| `$http.send` with a binary body | right as `Uint8Array` or `toString(Uint8Array)`; an `ArrayBuffer` or an array arrives empty, a string of characters grows from 218 to 323 bytes |
| The whole way through a real push service (Mozilla) | the message made in PocketBase arrived and was decrypted |
| Apple, an unknown phone | our signature: `400 BadWebPushToken`; a broken one: `403 BadJwtToken`; none: `403 BadAuthorizationHeader`. So Apple accepts ours |
| Google, an unknown phone | `410` |
| The cron | ran on the minute |
| Time zones in the hooks | no `Intl`; `Timezone('Asia/Jerusalem')` gives UTC → D3 |
| Our summer-time rule against Node's time zone data | 131,496 hours of 2026–2040, no difference |
| The migration on a server with data | the data stays; a user gets 403 on both collections |
| `coll = "todos" && data.due > "" && data.done != true && data.deleted != true` | finds the right one among 1,804 to-dos; 7 ms for three such queries |
| Two people in one `remind` | both stay |
| `contacts` through today's write route | accepted; pool kind `roles` — 422 until schema 4 |
| Waze links, declarative messages, the number on the icon | by their documentation (the description's sources; https://webkit.org/blog/16535/meet-declarative-web-push/) |

**Not checked, first in their tickets:** the share window from the icon on the owner's iPhone, with a long and a Hebrew text (01); a notification with the app closed, exactly one of it, and subscribing again without a tap (03); everything on Firestore, by reading the code only.

## 10. Texts

English and Hebrew of the main new strings; the tickets add the rest in the same words («дело» — task, משימה; «шкаф» — cabinet, ארון). `{}` is an inserted value.

| Russian | English | Hebrew |
|---|---|---|
| Проверьте отчёт | Check the report | בדקו את הדוח |
| Нажмите на строку, чтобы исправить. | Tap a line to fix it. | הקישו על שורה כדי לתקן. |
| {}: без длины точек — {} из {} | {}: points without a length — {} of {} | {}: נקודות ללא אורך — {} מתוך {} |
| в отчёте сейчас {} м | the report now says {} m | בדוח כרגע {} מ׳ |
| {}: метры не указаны | {}: no meters given | {}: לא צוינו מטרים |
| {}: не указано время | {}: no time given | {}: לא צוין זמן |
| В этом дне нет записей | This day has no entries | אין רישומים ביום הזה |
| {}: длина есть у всех точек | {}: every point has a length | {}: לכל הנקודות יש אורך |
| {}: время указано | {}: the time is given | {}: הזמן צוין |
| Вернуться к дню | Back to the day | חזרה ליום |
| Отправить всё равно | Send anyway | לשלוח בכל זאת |
| Всё исправлено | All fixed | הכול תוקן |
| Длина кабеля, м | Cable length, m | אורך הכבל, מ׳ |
| Метры на один кабель, вместе с участком до шкафа | Meters per cable, with the run to the cabinet | מטרים לכבל אחד, כולל הקטע עד הארון |
| Скопировано — вставьте в чат | Copied — paste it into the chat | הועתק — הדביקו בצ׳אט |
| Окно «Поделиться» не открылось. Отчёт скопирован — вставьте в чат | The share window did not open. The report is copied — paste it into the chat | חלון השיתוף לא נפתח. הדוח הועתק — הדביקו בצ׳אט |
| ⚠ работа удалена из каталога | ⚠ the work was deleted from the catalog | ⚠ העבודה נמחקה מהקטלוג |
| Срочные дела | Urgent tasks | משימות דחופות |
| Срочных дел нет. | No urgent tasks. | אין משימות דחופות. |
| Срочное дело | Urgent task | משימה דחופה |
| Новое срочное дело | New urgent task | משימה דחופה חדשה |
| Что сделать | What to do | מה לעשות |
| До какого дня | Due day | עד איזה יום |
| До какого часа (пусто — до конца рабочего дня, {}) | Due time (empty — the end of the working day, {}) | עד איזו שעה (ריק — סוף יום העבודה, {}) |
| Послезавтра | The day after tomorrow | מחרתיים |
| ⏰ Сделать срочным | ⏰ Make urgent | ⏰ להפוך לדחופה |
| ✔ Выполнено | ✔ Done | ✔ בוצע |
| В других проектах: {} — показать | In other projects: {} — show | בפרויקטים אחרים: {} — להציג |
| Этот срок уже прошёл. Выберите другой день или час | This deadline has passed. Choose another day or time | המועד הזה כבר עבר. בחרו יום או שעה אחרים |
| Рабочий день сегодня уже закончился ({}). Укажите час или другой день | Today's working day is already over ({}). Set a time or another day | יום העבודה היום כבר הסתיים ({}). ציינו שעה או יום אחר |
| 🔔 Время напоминаний: {} | 🔔 Reminder time: {} | 🔔 שעת התזכורות: {} |
| Конец рабочего дня: {} | End of the working day: {} | סוף יום העבודה: {} |
| 🔔 Напомнить: {} в {} | 🔔 Remind: {} at {} | 🔔 להזכיר: {} בשעה {} |
| 🔕 Не напоминать | 🔕 No reminder | 🔕 בלי תזכורת |
| 🔔 Напоминание уже не успеет прийти: оно приходит в {} | 🔔 Too late for a reminder: it comes at {} | 🔔 כבר מאוחר לתזכורת: היא מגיעה בשעה {} |
| Уведомления выключены | Notifications are off | ההתראות כבויות |
| Уведомления работают в приложении со значка на экране «Домой». | Notifications work in the app opened from the home-screen icon. | ההתראות פועלות באפליקציה שנפתחת מהסמל במסך הבית. |
| На этом телефоне уведомления не включены | Notifications are not on for this phone | ההתראות לא הופעלו בטלפון הזה |
| Проверить уведомление | Test a notification | בדיקת התראה |
| Отправлено — уведомление придёт через несколько секунд | Sent — the notification will come in a few seconds | נשלח — ההתראה תגיע תוך כמה שניות |
| Срочных дел: {} | Urgent tasks: {} | משימות דחופות: {} |
| Контакты | Contacts | אנשי קשר |
| Людей: {} · адрес и Waze | People: {} · address and Waze | אנשים: {} · כתובת ו-Waze |
| Роли | Roles | תפקידים |
| Менеджер проекта | Project manager | מנהל הפרויקט |
| Электрик | Electrician | חשמלאי |
| ✏️ Список ролей | ✏️ List of roles | ✏️ רשימת התפקידים |
| Такая роль уже есть | This role already exists | התפקיד הזה כבר קיים |
| ⬆ Поднять в списке | ⬆ Move up in the list | ⬆ להעלות ברשימה |
| Адрес объекта | Site address | כתובת האתר |
| Адрес не указан | No address | לא צוינה כתובת |
| 📍 Я сейчас здесь | 📍 I am here now | 📍 אני כאן עכשיו |
| если адрес ведёт не к тем воротам | if the address leads to the wrong gate | אם הכתובת מובילה לשער הלא נכון |
| Взять из другого проекта | Take from another project | להביא מפרויקט אחר |
| уже есть | already here | כבר קיים |
| Добавить отмеченных ({}) | Add the ticked ones ({}) | להוסיף את המסומנים ({}) |
| ➕ Добавить точки | ➕ Add points | ➕ הוספת נקודות |
| Сразу много, например 1A-01 … 1A-24 | Many at once, for example 1A-01 … 1A-24 | הרבה בבת אחת, למשל 1A-01 … 1A-24 |
| Одна: обозначение, шкаф, тип, длина | One: label, cabinet, type, length | אחת: סימון, ארון, סוג, אורך |
| 📐 Из чертежа | 📐 From a drawing | 📐 מתוכנית |
| Точек с длиной: {} из {} · метраж: {} м | Points with a length: {} of {} · meters: {} | נקודות עם אורך: {} מתוך {} · מטרים: {} |
| Точек с длиной: {} из {} | Points with a length: {} of {} | נקודות עם אורך: {} מתוך {} |
| Выберите работу под поиском, шкафы и типы — в «▽». Отметьте точки и запишите работу сразу на все. Нажатие на название — карточка точки. | Choose a work under the search, cabinets and types in “▽”. Tick points and record the work for all of them at once. A tap on a name opens the point's card. | בחרו עבודה מתחת לחיפוש, ארונות וסוגים ב-„▽”. סמנו נקודות ורשמו את העבודה לכולן יחד. הקשה על שם פותחת את כרטיס הנקודה. |

## 11. Tests and documents

**Automated:**

- `reportcheck.test.js`: every line of § 1.2, both sides; several cables, a cable counted by points, a deleted point, length 0, a point in two entries, a day off, «Шилют» with and without the day's time.
- `domain.test.js`: a deleted and an erased work in three languages, `changedSince` with `gone`, accepting it, a returned work.
- `urgent.test.js`: the clock against Node's time zone data over 2026–2040; the color at 96, 52, 12 and 0 hours; every row of the words, 1/2/5/11/21 days; `remindDays` for the seven days of a week; the morning day at 3:59 and 4:00; the number; what a reminder holds — asked, open, living project, deadline ahead. The hook's copy equals the built one, and the syntax guard of rule 15 covers it.
- `webpush.test.js`: `pb/pb_hooks/pm/webpush.js` loaded in Node: the example of RFC 8291, signatures verified and messages decrypted by `node:crypto`, a wrong point refused.
- `pb-push.test.js`, a real PocketBase and a fake push service (its address is allowed only with `PM_PUSH_TEST` in the environment): subscribe, take over, off, 11 phones, a foreign host; the cron's function with a given time — sent once, after a restart not again, 5 h 59 min and 6 h 1 min late, 410, 403, 500 five times; both collections closed to users; the export does not carry them.
- `contacts.test.js`: every row of § 4.4, the order, «уже есть», both Waze links with Hebrew.
- `shared.test.js`: seeding of roles, a refused `roles` does not stop the others. `pbwrite.test.js`, the rules test: the new kind. `starter.test.js`: no roles in the starter pool.
- `backup`, `deletedlist`, `historysearch`, `pb-restore`: `contacts`, `roles`, the new fields of a to-do; ids of people in `remind` are mapped by a restore.
- `filter-control.test.js`: rule 13 as in idea 030. `i18n-coverage`, `code-docs` as always.

**In the browser**, `?mem=1&memPlan=1`, 375 and 420 px, Russian and Hebrew, dark and light: the three mockups walked through; idea 031 at 320 px too. Reminders on the local PocketBase with the fake push service.

**Before the push of ticket 03:** the migration on a copy of the real data (`docs/workflow.md`, "A change with new migrations"); the owner is told how to make a backup, and `docs/rollback.md` gets a branch.

**The owner**, on the NAS copy on the iPhone: the checks of the ideas; in 03 «Проверить уведомление», then a real reminder the next morning.

**Documents:**

- ADR 0028 (written with this spec, planned until ticket 03).
- `CONTEXT.md`: the planned terms lose «planned» in their tickets; new «Push subscription».
- `docs/coding-standards.md`: rule 13 (idea 030); rule 15 names the second generated module.
- `docs/nas-requirements.md` in ticket 03: a version line, R-PB-10 — PocketBase must reach the four push hosts of § 3.3 over 443; schema 3. And `nas-message-10.md` in this folder: no schedule is needed, a migration is coming, `push_keys` is in PocketBase's backups and must stay as private as they are.
- `PROJECT_CONTEXT.md`, Environment: the device keys `pz.urgentShown.<uid>` (02) and `pz.push` (03, the NAS copy).
- `KNOWN_ISSUES.md`: KI-39 → fixed (01). New in 03: the summer-time rule is written into the code; if Israel changes its law, reminders come an hour off until it is updated.
- The guide with each ticket (rule 8): «Отправить» without «Doh»; urgent to-dos, the two times, what the number on the icon means and when it changes; contacts, and the line about notes no longer names contacts; the search and the funnel; adding points. The tour: «Дела и заметки», «Добавить точки».

## 12. Proposed tickets

| # | Ticket | Complexity | Blocked by |
|---|---|---|---|
| 01 | Sending the report: the share window, the check, filling gaps, KI-39 (§ 1) | medium | — |
| 02 | Urgent to-dos: the list, the form, the words and the color, the circle, the morning window, the end of the working day (§ 2 without the number on the icon) | complex | — |
| 03 | Reminders and the number on the icon: the migration, the hooks, the service worker, the message to the NAS project (§ 3, the last point of § 2.5) | complex | 02 |
| 04 | Roles and contacts (§ 4) | complex | — |
| 05 | The address, Waze, copying from another project (§ 5) | medium | 04 |
| 06 | «➕ Добавить точки» (§ 6) | simple | — |
| 07 | The funnel on the four screens with a search (§ 7) | medium | — |
| 08 | The three new searches: «Метраж», the checks window, points into a panel (§ 7) | medium | 07 |

With the slicing and the review that is ten sessions after this one. Schema numbers go by the order of the tickets: if 04 comes before 03, roles are 3 and reminders 4.
