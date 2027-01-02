// Checks the texts of the live page (src/live/texts.js, spec 14 § 11.2, § 11.3): three languages for each, the same number of «{}», no Russian in the others, numbers in Hebrew lines (coding standard 16),
// a word for every status and legend line the extract can give.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGS, CHOICE, TEXTS, STATUS, LEGEND, say, nameIn, dirOf } from '../src/live/texts.js';
import { statusCode, legendKind } from '../src/domain/liveextract.js';
import { PLAN_LEGEND } from '../src/domain/index.js';

const holes = (s) => (s.match(/\{\}/g) || []).length;
test('every text is there in the three languages, each in its own letters, with the same places for values', () => {
  assert.deepEqual(LANGS, ['ru', 'he', 'en']); assert.deepEqual(CHOICE.map(([l]) => l).sort(), [...LANGS].sort()); assert.deepEqual(LANGS.map(dirOf), ['ltr', 'rtl', 'ltr']);
  for (const [group, table] of Object.entries({ TEXTS, STATUS, LEGEND })) {
    for (const [id, names] of Object.entries(table)) {
      const at = `${group}.${id}`; assert.equal(names.length, 3, at); const [ru, he, en] = names; names.forEach((s) => assert.ok(s && s === s.trim(), at));
      assert.deepEqual([holes(he), holes(en)], [holes(ru), holes(ru)], at); assert.match(ru, /[А-Яа-яЁё]/, at); assert.match(he, /[א-ת]/, at); assert.ok(!/[А-Яа-яЁёא-ת]/.test(en) && !/[А-Яа-яЁё]/.test(he), at);
      assert.ok(!/\{\}\s*[–—→/]\s*\{\}/.test(he), `${at}: two numbers joined by a dash, an arrow or a slash turn round in Hebrew`);
    }
  }
});
test('the values go into their places, also one that holds «{}» or «$&»', () => {
  assert.equal(say('ru', 'ready', 85, 725), 'Готово точек: 85 из 725'); assert.equal(say('he', 'of', 0, 3), '0 מתוך 3'); assert.equal(say('en', 'dataOn', '01.01, 14:10'), 'Data as of 01.01, 14:10');
  assert.equal(say('ru', 'of', '{}', '$&'), '{} из $&'); assert.equal(nameIn('en', ['а', 'א', 'a']), 'a');
});
test('a word for every status of the app and every line of the legend; the Russian and the Hebrew of the legend are those of the plan', () => {
  // that statusCode() knows every status of status.js is checked by tests/liveextract.test.js
  const known = ['Новая', 'Посчитана', 'Протянуто 1/2', 'Протянута', 'Захивучена', 'Установлено 1/2', 'Установлена', 'Проверена', 'Неисправна'];
  const codes = known.map((s) => statusCode(s)); codes.forEach(([code, ...parts], i) => assert.equal(holes(STATUS[code][0]), parts.length, known[i])); assert.deepEqual([...codes.map(([c]) => c), 'ready'].sort(), Object.keys(STATUS).sort());
  const lines = PLAN_LEGEND.filter((l) => !l.circles); const kinds = lines.map((l) => legendKind({ color: l.color, full: !!l.thick, red: l === lines.at(-1) })); assert.deepEqual(kinds, Object.keys(LEGEND));
  lines.forEach((l, i) => assert.deepEqual(LEGEND[kinds[i]].slice(0, 2), [l.ru, l.he]));
});
