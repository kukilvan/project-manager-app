Status: in review
Complexity: complex
Blocked by: 02

# 03. The drawings: packs, «План» with the marks, loading with its line

The job makes each ticked drawing into a pack of ready pictures; the page shows the sheets with the same marks as the app and downloads them all for use without a network.

## Spec sections

§ 5 steps 5–6, § 5.1, § 6.1 (the two changes in the app), § 6.3 without the search, the legend as a filter, cameras and the card, § 7.2 for drawings, § 1 rows 43, § 9 (new version, tick taken off, no drawings), § 12, § 13 (`livepack`, `live-job`, the app's plan unchanged). ADR 0035. Tried code: `trial/pack.mjs`.

## What to do

1. New `src/tohnit/livepack.js` (MuPDF): § 5.1 whole — three sizes, the limit of 150 million pixels, hidden captions white, blocks of 2,048 px cut into 512 px tiles, palette of 64 colours, the format `PMT1`, the name `dw_…`.
2. The job: the PDF from Drive by the service account; missing packs one at a time, the extract out first with `pack: null` and again after each; packs no extract names erased after 24 hours; a failed drawing tried again after an hour or when its entry changed; `report` so that the card can say which drawing cannot be opened. `tools/live-dev.mjs`: the test drawings instead of Drive, `--drawings <folder>`.
3. In the app, without a change of behaviour: `createViewer` takes `render(page, clip, zoom)` and `sharpest`; the drawing of frames, labels and type icons (and of cameras, used from 04) moves from `views/plandraw.js` into new `views/markdraw.js`, which does not know the app's store.
4. The page: the tab «План», a tab per sheet («קומה 0 · 2» for several pages), tiles from the pack, «＋», «−», two fingers; marks with their frames, labels and type icons; the legend of six lines under the drawing (a tap does nothing until 05); a sheet without a pack: the marks on white and «Чертёж готовится»; «Чертежей пока нет».
5. Loading: the store `files`, the sheet on the screen first, then the others, one request at a time, 429 waits 15 s, three tries per file, the line «Скачано: 1 из 2 чертежей» and «✓ Всё скачано…»; files the new extract does not name are erased; after every change of the extract again. A browser without a service worker shows no «Всё скачано» (the hint comes with 06).
6. The card: the lines «Чертёж «…» готовится.» and «…сервер не может его открыть…»; «Тохниты в папке» gets the sentence «Эти же чертежи и названия видны на живой странице.»
7. Documents: guide; `CONTEXT.md` **Drawing pack**; ADR 0035 loses «planned»; `nas-requirements.md` only if a number of § 10 turns out different. Translations, header comments, `node tools/code-map.mjs`.

## Done when

- `npm test`, `npm run build`, `npm run build:nas`, `node tools/code-map.mjs --check` pass.
- The plan of the app looks and answers taps as before (`?mem=1&memPlan=1`, walked: «План», «Протяжки», the checks window).
- The owner's two drawings (`--drawings`, kept in the scratchpad) make packs near § 12 in size and time; the marks stand on the same places as on the app's plan.
- At 375 and 420 px, three languages, dark and light: sheets, zoom, loading line; PocketBase stopped — the sheets still open.
- After the push the job makes the packs on the NAS.

## Tests to add

New `tests/livepack.test.js`; `tests/live-job.test.js` (missing pack, Drive refuses, old packs, a failed drawing); `tests/live-page.test.js` (order of loading, erased files, tries).

## Owner check

On the iPhone, the icon of the page:
1. «План»: both drawings, by their names from «Тохниты в папке»; the frames and colours are as on the plan of the app.
2. Zoom in with two fingers: names and room numbers are readable.
3. Wait for «✓ Всё скачано», then aeroplane mode: both drawings still open and zoom.
4. In the app, the plan and «Метраж» work as before.

Wrong: a mark beside its place, a white patch that does not fill in, the page reloading by itself on a zoom.

## Done differently

- A pack no extract names is kept for 24 hours after it was last named, not after it was made: a drawing is usually weeks old when its new version comes. It is given to nobody meanwhile (`names`).
- «Its entry changed» means the drawing or its line of «Тохниты в папке»: «🔄 Обновить всё сейчас» writes there, so the card's advice works at once.
- The size of a pack stands in the name of its file (`pack_<bytes>_…`): PocketBase keeps it nowhere else, and the line of the loading needs it.
- A file that MuPDF opens but that is no PDF (an error page of Google) is refused. A pack over 29 MB goes without its largest size.
- The job gives way between the blocks of a sheet, or its lock would look left behind during a long drawing.
- The viewer of the app no longer puts a picture of the sheet that was just left onto the new one.
- On the PC: 3.0 and 3.9 MB, 5–6 and 17–19 s; the whole job for both drawings 275 MB at most (spec: 218 MB a drawing).

## Not verified before the owner

The speed and memory on a real iPhone, the time of the job on the NAS. A weak Android phone is not checked.
