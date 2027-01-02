# Coding standards

One rule per item: the rule, why, how it is checked. Reviews check against this file; the ticket that introduces a rule adds it here.

## 1. Secrets and work data stay out of the repo and the logs

**Rule.** Keys and tokens live only in GitHub Actions secrets or local files ignored by git; logs and error messages carry no secret values. Work data, customer drawings and the owner's backups are never committed (ADR 0005).

**Why.** The repo is public; a secret or customer data in git history is leaked for good.

**Checked.** `.gitignore` holds `.env` and service-account files; the review searches the diff for key-like values and data files.

## 2. Tests run offline

**Rule.** Automated tests use fakes for external services and need no network, real keys or running app.

**Why.** The suite must give the same answer on any machine at any time; the deploy runs it.

**Checked.** The suite passes with the network off.

## 3. The first sentence of a module's header comment is its line in the code map

**Rule.** Every source module in `src/` and `scripts/` starts with a header comment whose first sentence says what the module holds, in English, in at most 200 characters; the next sentences say what it talks to. `docs/code-map.md` lists those sentences and is built from them by `tools/code-map.mjs`; nobody edits the list by hand.

**Why.** Every spec, ticket and review session reads the code map. A hand-written map drifts from the code; a built one stays short and true, and a comment next to the code is edited together with the code.

**Checked.** `tests/code-docs.test.js` and `node tools/code-map.mjs --check`: the committed map equals the built one, every module has an English header, no first sentence is over 200 characters.

## 4. Domain logic is pure and tested

**Rule.** Calculations (statuses, composition, daily report, pulls, racks, import parsing, drawing fit, merge, sync decisions) live in `src/domain/` without browser or Firebase calls, with tests in `tests/`. Screens in `src/app/views/` only call them.

**Why.** UI is checked by hand and in `?mem=1` only; logic is where silent errors cost the owner money (wrong report sums, lost points).

**Checked.** Review: new logic in a view or without a test is a finding.

## 5. All writes go through the repo; drawings through `patchDrawings`

**Rule.** Data changes go through `repo.save(pid, ops)` (it stamps author and time and writes history). `project.drawings` is written only through `patchDrawings(pid, fn)` in `src/app/drawings.js`. Firestore document ids pass through `docKey()` (no `/`).

**Why.** History and rollback depend on it (ADR 0003); writing drawings from an old snapshot overwrote the fresh list once.

**Checked.** Review: a direct `setDoc`/`writeBatch` outside `repo.js`, or a drawings write outside `patchDrawings`.

## 6. Firestore reads are economised

**Rule.** Normal paths read only changes (`updatedAtServer`); a new full read, a listener over a whole collection or a screen that reads history needs a reason in the spec. The UI is built from the cache listener (ADR 0010).

**Why.** Spark allows 50,000 reads a day; overrun breaks the night backup and sheets (ADR 0002).

**Checked.** Review of every new Firestore query.

## 7. Auth popups and redirects get the resolver explicitly

**Rule.** Every `signInWithPopup`, `signInWithRedirect`, `getRedirectResult`, `reauthenticateWithPopup` passes `browserPopupRedirectResolver`.

**Why.** With cached auth the resolver is not set at init; without it the call fails with `auth/argument-error` (ADR 0010).

**Checked.** A search for these calls in the diff.

## 8. User-visible changes reach the guide

**Rule.** A change of behaviour the user sees gets a line in `src/app/views/guide.js` (its texts are translated like every UI string, rule 12).

**Why.** Colleagues use English or Hebrew; they learn the app from the guide (ADR 0008).

**Checked.** Review compares the change with the guide.

## 9. UI helpers: no nulls in children; custom form fields re-render only on change

**Rule.** Filter children with `.filter(Boolean)` before `replaceChildren(...)` — `h()` prints `null` as text. A custom `formModal` field (`type: 'custom'`) gets `update(v)` on every keystroke (input events bubble): re-render only when its values really changed (compare a signature); read other custom fields loaded in the same update after it (example: `queueMicrotask` in `src/app/views/ownworks.js`).

**Why.** Both bugs happened and are easy to repeat.

**Checked.** `tests/dom-children.test.js`: no `replaceChildren`, `append` or `prepend` in `src/` is given `x ? block : null` or `x && block` unfiltered; the rest by review of new views.

## 10. Comments are in English

**Rule.** Code comments (JS, CSS, Python, YAML, Firestore rules) are written in English. Cyrillic in a comment only inside `«…»`, for UI text or data (`// the «Точки» tab`). Words of `CONTEXT.md` (trade words by their English meaning: detector, not galai), American spelling (color, catalog, meters). Strings stay as they are: UI texts, event-log lines, test names, Russian data.

**Why.** One language for every session that reads the code; a mixed codebase costs more to read and search.

**Checked.** `tests/code-docs.test.js` (through `tools/ru-comments.mjs`): the scope has no Russian comment; `node tools/ru-comments.mjs` lists them all and exits 1 when there is one.

## 11. A comment-only change keeps the built site identical

**Rule.** A change meant to touch only comments and docs is proved with `node tools/same-code.mjs`: check 1 — the code of every changed file is the same without comments; check 2 — the base commit and the working tree build into byte-identical sites. Code changes a ticket intends are named with `--expect <path>`; the built site is never excused, with one exception: when check 1 finds `firestore.open.rules` comment-only, the new file is copied into the base build too, so a change of the comment text the setup wizard copies passes check 2 — read it in check 1.

**Why.** Comment and doc changes then need no browser walk and cannot break the live site.

**Checked.** The tool in the self-check of every such change.

## 12. Every UI string has English and Hebrew

**Rule.** A ticket or quick fix that adds a Russian UI string adds its English and Hebrew to `src/i18n/src/*.json` (`{ "<Russian>": ["<English>", "<Hebrew>"] }`, `{}` for each inserted value) and runs `node scripts/i18n-build.mjs`. A line of the guide is a key without its leading «• » / «# ». A Russian string that is not UI (a report text sent to the employer, a stored identifier, a file or folder name on Drive, a sheet caption) goes to `src/i18n/not-ui.json` with the reason; texts that go only to the event log or the console (`info`, `warn`, `error`, `console.*`) need nothing. A sentence built from parts is translated part by part with `tr()` from `src/i18n/index.js`, never by a key for the joined text. The live page does not use the dictionaries: its texts are in `src/live/texts.js`, each in the three languages at once.

**Why.** The English and Hebrew UI showed Russian for months; the owner's colleagues and managers read Hebrew.

**Checked.** `tests/i18n-coverage.test.js` (part of `npm test`, so the deploy stops): every Russian string found by `scripts/i18n-extract.mjs` is translated in both dictionaries or listed in `not-ui.json`; an entry of `not-ui.json` that is no longer in `src/` fails it too. `tests/live-texts.test.js`: the texts of the live page.

## 13. Point filters use `multiFilter`

**Rule.** A filter of points by rack, type, door configuration, work, stage, problem or floor is a `multiFilter` button (`src/app/views/multifilter.js`) with its rules in `src/domain/filters.js`. The filters of a screen stand in the funnel «▽» (`src/app/views/funnel.js`) beside its search, and a new filter goes there; a tick that is set from the start («Только не протянутые») is a box of the funnel and never counts in its number. The reset is in the funnel's window: no screen has its own row of filter buttons or `resetButton`. The one filter that stays on a screen is «Работы» of «Что осталось»: it decides what the record button records, and the funnel's reset leaves it. A reset leaves the text of the search. The «✖» reset of the line under the search switches off everything that hides found points, «Работы» and the boxes too. No new single-value drop-down with an «all» text («Все шкафы», «Все типы», «Все конфигурации дверей», «Все работы», «Все этапы», «Все этажи», «Проблемы: все») for point filters. Two-value choices such as «План: все» stay drop-downs, in the funnel too.

**Why.** Stage 7 (idea 007): the owner picks several racks or types at once; one control for every screen keeps the behaviour the same and the rules tested. Stage 12 (idea 030): rows of filter buttons took the upper part of the phone screen.

**Checked.** `tests/filter-control.test.js` (rule 13): no file of `src/app/views/` outside `multifilter.js` builds such a drop-down, apart from `wizard.js`, whose «Все типы» filters catalog types, not points; no file there uses `resetButton` or a `multiFilter` without a funnel.

## 14. Users write to PocketBase only through the write route

**Rule.** On the NAS copy a user changes data only through `POST /api/pm/save` (`pb/pb_hooks/pm.pb.js`, CONTEXT.md «Write route»). Every app collection a migration in `pb/pb_migrations/` creates keeps its create, update and delete rules `null`; the only non-null write rule is `users.createRule` for OAuth2 sign-in. Superusers (jobs, the restore tool) may use the record API.

**Why.** The route merges like Firestore and checks a copy of the Firestore rules in one transaction (ADR 0020); a collection writable through PocketBase's record API would skip both, and a phone could overwrite fields or another member's project.

**Checked.** `tests/pb-server.test.js`: the migration source has no other non-null write rule, and against a real PocketBase every app collection's write rules are `null` and a direct create is refused.

## 15. The generated hook modules are never edited by hand

**Rule.** `pb/pb_hooks/pm/pbwrite.js` and `pb/pb_hooks/pm/urgent.js` are generated from the files of the same name in `src/domain/` by `npm run pb:hooks` (`scripts/pb-hooks-build.mjs`) and committed with them; nobody edits them by hand. Both sources keep to syntax PocketBase's JS engine runs: ES2019, no optional chaining, no `??`, no object spread, no imports, `export` only on top-level functions and constants.

**Why.** The phone and the write route must merge and check writes the same way (spec 4 § 2.3, ADR 0020), and the reminder must hold what the phone shows (ADR 0028); two hand-kept copies drift, and a syntax the engine refuses breaks every write on the NAS copy.

**Checked.** `tests/pbwrite.test.js` and `tests/urgent.test.js`: the committed copies equal the built ones (`node scripts/pb-hooks-build.mjs --check` too), and acorn with `ecmaVersion: 2019` parses the sources with no import or object spread. `tests/pb-server.test.js` and `tests/pb-push.test.js` run the copies in the real engine.

## 16. Hebrew texts write wire and port numbers with a plain hyphen

**Rule.** A Hebrew text that joins numbers of wires, ports or cables («1-6», «1-3-5», «3-סיכוך») uses the plain hyphen `-` only: no dash (`–`, `—`) and no arrow (`→`) between numbers. Russian and English texts may use them.

**Why.** In a right-to-left line a dash or an arrow splits the numbers and turns them round: «1–6» is shown as «6–1», «1→2» as «2→1»; «1-6» stays (measured in the browser, spec 10 § 11).

**Checked.** `tests/cablefaults.test.js` (`marksLine`); review of new Hebrew texts with numbers.

## 17. Points are found by `pointsearch.js`

**Rule.** A field that looks for points is `searchField` of `src/app/views/searchfield.js`, and what it finds comes from `findPoints` (the rule is `src/domain/pointsearch.js`); a list shows the answer with `listLine`, a drawing with one list of points (the checks window, «Метраж») with `stepLine`. «Откат записей» reads the names with `readNames` of the same module, over deleted points and old names too. No view compares the typed text with point names by itself, such as `latinKey(p.label).includes(latinKey(q))`. The live page, which takes nothing of the app, has its own field (`src/live/searchbox.js`) over the same rule (`src/live/find.js`).

**Why.** Stage 11 (idea 018): every screen had its own comparison, so «C12, C15» or a single of a double point was found on one screen and not on another.

**Checked.** `tests/filter-control.test.js` (rule 17): no file of `src/app/views/` compares names this way.

## 18. A number of pieces is the quantity control; a text field says its capitals

**Rule.** A quantity of pieces (works, cables and points of a pull, devices and cables of a composition) is the «− 1 +» control of `src/app/ui.js` — `quantityStepper`, in a form the field type `quantity`; its rules are `src/domain/quantity.js`. Pieces are every unit except meters and minutes; meters, minutes, lengths, ports, U, floors and the numbers of labels stay plain fields. The 1 of a new record is not a typed value: a hidden quantity is not written. A text field begins with a capital by itself (`formModal` and the browser's own default); a new one says so when it differs: `caps: 'off'` in `formModal`, `autocapitalize` on `h('input')` — off for a search, an address of mail or a site, a link, a key, a regular expression, and for a name the app compares letter by letter (a cable, a unit); `characters` for labels of points and racks.

**Why.** Idea 036: typing a number or a capital by hand on site is a nuisance, and one control behaves the same everywhere.

**Checked.** `tests/quantity.test.js` (the rules); review of new fields.

## 19. The live page gets only the extract, and the extract is built field by field

**Rule.** What a visitor of the live page can get is made by `src/domain/liveextract.js` alone: every object is written out field by field from the list of spec 14 § 2.1, no record is copied, spread or passed on whole. A new field for the page goes into that list, into the module and into `ALLOWED` of its test. The public routes of `pb/pb_hooks/pm/live.js` give the extract and the files it names, nothing else, and the key of a link stands in no address, log line or error text. The code of the page (`src/live/`) reads nothing of the app: not its stores, its sign-in or its `localStorage`; from the app it takes only `src/domain/`, `h()` of `src/app/ui.js` and the drawing helpers. It puts names and texts on the screen as text, never as markup.

**Why.** The page opens without a sign-in, and a link travels from chat to chat. A record gets new fields every month; one copied as a whole would publish them unnoticed. The page stands on the app's own address, where a member's sign-in is kept.

**Checked.** `tests/liveextract.test.js`: a marked word in every other field of every record stays inside, and every object has only the allowed fields; `tests/pb-live.test.js`: the routes, and the key in no log of PocketBase; `tests/live-page.test.js`: the walk over the imports of `src/live/`.
