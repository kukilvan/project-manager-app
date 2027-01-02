// Every text of the live page in Russian, Hebrew and English, and the two small functions that put them together (spec 14 § 11.2, § 11.3, D8).
// A file of its own, not the app's translation layer: that one reads the app's settings on the device, and its dictionaries are ten times the page. Checked by tests/live-texts.test.js.
// The order of the languages is that of the names in the extract (src/domain/liveextract.js). «{}» — a place for a value, the same number of them in each language.
//
// Contents:
// - LANGS, CHOICE — the languages, and as the page offers them
// - TEXTS, STATUS, LEGEND — the texts; the codes of a status and the lines of the legend are those of the extract
// - say(lang, id, ...values), sayWith(lang, id, ...nodes), statusText(lang, status), nameIn(lang, names)

export const LANGS = ['ru', 'he', 'en'];
export const CHOICE = [['he', 'עברית', 'עב'], ['ru', 'Русский', 'Рус'], ['en', 'English', 'Eng']];
export const dirOf = (lang) => (lang === 'he' ? 'rtl' : 'ltr');

export const TEXTS = {
  plan: ['План', 'תוכנית', 'Plan'],
  problems: ['Проблемы', 'תקלות', 'Problems'],
  progress: ['Готовность', 'התקדמות', 'Progress'],
  viewOnly: ['Только просмотр', 'לצפייה בלבד', 'View only'],
  // the time of the data: …At — today, a time alone; …On — another day, with its date
  updatedAt: ['Обновлено в {}', 'עודכן בשעה {}', 'Updated at {}'],
  updatedOn: ['Обновлено {}', 'עודכן {}', 'Updated {}'],
  dataAt: ['Данные на {}', 'הנתונים משעה {}', 'Data as of {}'],
  dataOn: ['Данные на {}', 'הנתונים מ-{}', 'Data as of {}'],
  offlineAt: ['⚠ Нет связи. Данные на {}', '⚠ אין חיבור. הנתונים משעה {}', '⚠ No connection. Data as of {}'],
  offlineOn: ['⚠ Нет связи. Данные на {}', '⚠ אין חיבור. הנתונים מ-{}', '⚠ No connection. Data as of {}'],
  toApp: ['← Вернуться в приложение', '→ חזרה לאפליקציה', '← Back to the app'],
  projects: ['Проекты', 'פרויקטים', 'Projects'],
  choose: ['Выберите язык', 'בחרו שפה', 'Choose a language'],
  dead: ['Ссылка больше не действует. Попросите новую.', 'הקישור כבר לא פעיל. בקשו קישור חדש.', 'This link no longer works. Ask for a new one.'],
  noServer: ['Сервер не отвечает, попробуйте позже', 'השרת לא מגיב, נסו מאוחר יותר', 'The server does not answer, try again later'],
  notReady: ['Страница готовится. Откройте её через несколько минут.', 'הדף בהכנה. פתחו אותו בעוד כמה דקות.', 'The page is being prepared. Open it in a few minutes.'],
  noKey: ['Откройте ссылку, которую вам прислали.', 'פתחו את הקישור שנשלח אליכם.', 'Open the link you were sent.'],
  gotDrawings: ['Скачано: {} из {} чертежей', 'הורדו {} מתוך {} תוכניות', 'Downloaded: {} of {} drawings'],
  gotPhotos: ['Скачано: {} из {} фото', 'הורדו {} מתוך {} תמונות', 'Downloaded: {} of {} photos'],
  gotAll: ['✓ Всё скачано. Страница работает и без интернета', '✓ הכול הורד. הדף עובד גם בלי אינטרנט', '✓ Everything is downloaded. The page works without internet too'],
  noRoom: ['На телефоне мало места: без интернета откроется не всё', 'אין מספיק מקום בטלפון: בלי אינטרנט לא הכול ייפתח', 'The phone is low on space: not everything will open without internet'],
  homeIphone: ['Чтобы страница открывалась без интернета: «Поделиться» → «На экран „Домой“», потом откройте её оттуда один раз с интернетом',
    'כדי שהדף ייפתח בלי אינטרנט: „שיתוף” ואז „הוספה למסך הבית”, ואז פתחו אותו משם פעם אחת עם אינטרנט', 'To open the page without internet: Share → Add to Home Screen, then open it from there once with internet'],
  homeAndroid: ['Чтобы страница была под рукой: меню «⋮» → «Добавить на главный экран»', 'כדי שהדף יהיה זמין: תפריט „⋮” ואז „הוספה למסך הבית”', 'To keep the page at hand: menu “⋮” → Add to Home screen'],
  inBrowser: ['Чтобы страница работала без интернета, откройте ссылку в Safari или Chrome', 'כדי שהדף יעבוד בלי אינטרנט, פתחו את הקישור ב-Safari או ב-Chrome', 'For the page to work without internet, open the link in Safari or Chrome'],
  find: ['Найти точку', 'חיפוש נקודה', 'Find a point'],
  nothing: ['Ничего не найдено', 'לא נמצא דבר', 'Nothing found'],
  legendTap: ['👆 Нажмите на цвет — останутся только такие точки', '👆 לחצו על צבע — יישארו רק נקודות כאלה', '👆 Tap a color to show only such points'],
  legendAll: ['👆 Нажмите ещё раз — вернутся все точки', '👆 לחצו שוב — יחזרו כל הנקודות', '👆 Tap it again to show all points'],
  onMark: ['Точки на этой отметке', 'הנקודות בסימון הזה', 'Points on this mark'],
  drawingWaits: ['Чертёж готовится', 'התוכנית בהכנה', 'The drawing is being prepared'],
  noDrawings: ['Чертежей пока нет', 'עדיין אין תוכניות', 'No drawings yet'],
  rack: ['Шкаф', 'ארון', 'Cabinet'],
  floor: ['Этаж', 'קומה', 'Floor'],
  noRack: ['Без шкафа', 'ללא ארון', 'No cabinet'],
  noType: ['Без типа', 'ללא סוג', 'No type'],
  solver: ['Решает: {}', 'לטיפול: {}', 'To be solved by: {}'],
  works: ['Работы: сделано {} из {}', 'עבודות: בוצעו {} מתוך {}', 'Works: {} of {} done'],
  of: ['{} из {}', '{} מתוך {}', '{} of {}'],
  pointPhotos: ['Фото точки', 'תמונות של הנקודה', 'Photos of the point'],
  place: ['Место на плане', 'מקום בתוכנית', 'Place on the plan'],
  noPlace: ['Места на плане нет', 'אין מקום בתוכנית', 'No place on the plan'],
  pointGone: ['Этой точки больше нет', 'הנקודה כבר לא קיימת', 'This point is gone'],
  fullOnline: ['Полное фото — только с интернетом', 'התמונה המלאה רק עם אינטרנט', 'The full photo needs internet'],
  photoWaits: ['Фото ещё не пришло', 'התמונה עדיין לא הגיעה', 'The photo has not arrived yet'],
  openProblems: ['Открытых проблем: {}', 'תקלות פתוחות: {}', 'Open problems: {}'],
  noProblems: ['Открытых проблем нет', 'אין תקלות פתוחות', 'No open problems'],
  ready: ['Готово точек: {} из {}', 'נקודות מוכנות: {} מתוך {}', 'Points ready: {} of {}'],
  since: ['с {}', 'מ-{}', 'since {}'],
  photo: ['Фото', 'תמונה', 'Photo'],
  close: ['Закрыть', 'סגירה', 'Close'],
};

/** The codes of statusCode() of the extract, and `ready` for a point that is dark green on the plan */
export const STATUS = {
  new: ['новая', 'חדשה', 'new'],
  measured: ['померяно', 'נמדדה', 'measured'],
  pullPart: ['протянуто {} из {}', 'הושחלו {} מתוך {}', 'pulled {} of {}'],
  pulled: ['протянута', 'הושחלה', 'pulled'],
  terminated: ['захивучена', 'חווטה', 'terminated'],
  instPart: ['установлено {} из {}', 'הותקנו {} מתוך {}', 'installed {} of {}'],
  installed: ['установлена', 'הותקנה', 'installed'],
  checked: ['проверена', 'נבדקה', 'tested'],
  faulty: ['неисправна', 'תקולה', 'faulty'],
  ready: ['готово', 'הושלם', 'ready'],
};

/** The lines of legendKind() of the extract; Russian and Hebrew as in PLAN_LEGEND of src/domain/plan.js */
export const LEGEND = {
  new: ['новая', 'חדשה', 'new'],
  measured: ['померяно', 'נמדד', 'measured'],
  pulled: ['протянута', 'הושחלה', 'pulled'],
  after: ['работы после протяжки', 'עבודות אחרי ההשחלה', 'works after the pull'],
  ready: ['готово', 'הושלם', 'ready'],
  problem: ['проблема / неисправна', 'בעיה / תקלה', 'problem / faulty'],
};

/** A name of the extract, [Russian, Hebrew, English], in the language of the page */
export const nameIn = (lang, names) => names[LANGS.indexOf(lang)];
const fill = (text, values) => { let i = 0; return text.replace(/\{\}/g, () => String(values[i++])); };
/** The text `id` of TEXTS with the values in the places of «{}» */
export const say = (lang, id, ...values) => fill(nameIn(lang, TEXTS[id]), values);
/** The same in pieces for h(): a name or a number with a direction of its own stands in its place as a node */
export const sayWith = (lang, id, ...nodes) => nameIn(lang, TEXTS[id]).split('{}').flatMap((piece, i) => (i ? [nodes[i - 1], piece] : [piece])).filter((x) => x !== '');
/** `status` of the extract, [code] or [code, done, total], in words */
export const statusText = (lang, [code, ...parts]) => fill(nameIn(lang, STATUS[code]), parts);
