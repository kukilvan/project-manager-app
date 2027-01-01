// The icons of works (src/domain/iconset.js, iconOf() and iconPatch() of worklook.js, idea 035): the ids, the names in three languages, the starting table, what the form writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ICON_GROUPS, ICON_PATHS } from '../src/domain/iconset.js';
import { START_ICONS, WORK_COLORS, iconOf, iconPatch } from '../src/domain/worklook.js';
import { CATALOG } from '../src/domain/seed.js';

const json = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const starter = json('../src/data/starter-pool.json').pool.catalog;
const icons = ICON_GROUPS.flatMap((g) => g.icons);
const looks = (...list) => new Map(list.map((x) => [x.id, x]));

test('the ids of the pictures and of the groups are unique, every picture has a path', () => {
  assert.equal(new Set(icons.map(([id]) => id)).size, icons.length);
  assert.equal(new Set(ICON_GROUPS.map((g) => g.id)).size, ICON_GROUPS.length);
  assert.equal(ICON_PATHS.size, icons.length);
  assert.deepEqual(icons.filter(([id, name, path]) => !id || !name || !/^M/.test(path)), []);
});

test('every group and picture has a name in Russian, English and Hebrew', () => {
  const en = json('../src/i18n/en.json'); const he = json('../src/i18n/he.json');
  const names = [...ICON_GROUPS.map((g) => g.name), ...icons.map(([, name]) => name)];
  // «Wi-Fi» has no Russian letter: it is the same in the three languages
  assert.deepEqual(names.filter((n) => /[А-Яа-яЁё]/.test(n) && !(en[n] && he[n])), []);
});

test('the starting table names pictures and colors that are there, and covers every work of the starter pool and of the seed', () => {
  assert.deepEqual(Object.entries(START_ICONS).filter(([, [icon, color]]) => !ICON_PATHS.has(icon) || !WORK_COLORS.includes(color)), []);
  assert.deepEqual([...starter, ...CATALOG].filter((w) => !iconOf(w, new Map())).map((w) => w.id), []);
});

test('no two works of «Доп. работа» start with the same picture in the same color', () => {
  for (const works of [starter, CATALOG]) {
    const seen = works.filter((w) => w.workType === 'Доп. работа').map((w) => START_ICONS[w.id].join(' '));
    assert.deepEqual(seen.filter((x, i) => seen.indexOf(x) !== i), []);
  }
});

test('iconOf: the shared list, else the starting table; «Без иконки» and an unknown id give the letter', () => {
  const w = { id: 'EX_KIDUAH' };
  assert.deepEqual(iconOf(w, new Map()), { icon: 'drill', color: 'red' });
  // a record with a section or a place only leaves the starting icon
  assert.deepEqual(iconOf(w, looks({ id: w.id, order: 2 })), { icon: 'drill', color: 'red' });
  assert.deepEqual(iconOf(w, looks({ id: w.id, icon: 'wifi', color: 'green' })), { icon: 'wifi', color: 'green' });
  assert.deepEqual(iconOf(w, looks({ id: w.id, icon: 'wifi' })), { icon: 'wifi', color: 'blue' });
  assert.equal(iconOf(w, looks({ id: w.id, icon: '' })), null);
  assert.equal(iconOf(w, looks({ id: w.id, icon: 'from-a-newer-build', color: 'red' })), null);
  assert.equal(iconOf({ id: 'W_own' }, new Map()), null);
});

test('iconPatch: only a change is written', () => {
  const w = { id: 'EX_KIDUAH' };
  assert.equal(iconPatch(w, new Map(), null), null);
  assert.equal(iconPatch(w, new Map(), { icon: 'drill', color: 'red' }), null);
  assert.deepEqual(iconPatch(w, new Map(), { icon: 'drill', color: 'blue' }), { icon: 'drill', color: 'blue' });
  assert.deepEqual(iconPatch(w, new Map(), { icon: '' }), { icon: '' });
  assert.equal(iconPatch({ id: 'W_own' }, new Map(), { icon: '' }), null);
  assert.equal(iconPatch(w, looks({ id: w.id, icon: '' }), { icon: '' }), null);
});
