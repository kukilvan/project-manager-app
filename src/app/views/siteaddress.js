// The address of the site (spec 12 § 5.1): the card on top of «Контакты» with «🚗 Waze» and the window «Адрес объекта» with «📍 Я сейчас здесь».
// Writes `address` and `place` of the open project through repo.saveProject; the Waze link and what a place holds come from src/domain/contacts.js.
import { h, formModal, confirmDialog, toast } from '../ui.js';
import { state, getRepo, currentProject, subscribe } from '../store.js';
import { isRough, placeOf, wazeLink } from '../../domain/index.js';

const DENIED = 'Телефон не разрешил узнать место. Разрешите в настройках: «Конфиденциальность» → «Службы геолокации».';
const NO_ANSWER = 'Не удалось определить место. Выйдите под открытое небо и повторите.';

export function addressCard() {
  const p = currentProject(); const link = wazeLink(p);
  return h('div', { class: 'card site' },
    h('div', { class: 'site-text', onclick: addressForm },
      p.address ? h('b', {}, h('bdi', { 'data-notr': '' }, p.address)) : h('b', {}, 'Адрес не указан'),
      h('div', { class: 'mut' }, p.place ? h('span', {}, '📍 место запомнено') : null, p.place ? ' · ' : null, h('span', {}, '✏️ изменить'))),
    link ? h('a', { class: 'waze', href: link, target: '_blank', rel: 'noopener' }, '🚗 Waze') : null);
}

// «📍 Я сейчас здесь» writes at once and keeps the window: the address typed there is not lost
const placeField = (pid) => () => {
  const project = () => state.projects.find((p) => p.id === pid);
  const note = h('div', { class: 'err' });
  const here = h('button', { type: 'button', class: 'sec here' }, h('span', {}, '📍 Я сейчас здесь'), h('small', { class: 'mut' }, 'если адрес ведёт не к тем воротам'));
  const forget = h('button', { type: 'button', class: 'sec here', onclick: () => { getRepo().saveProject(pid, { place: null }); toast('Место убрано: Waze ведёт по адресу'); } }, 'Убрать запомненное место');
  const paint = () => { forget.hidden = !project()?.place; };
  const el = h('div', { class: 'field' }, here, note, forget);
  const busy = (on) => { here.disabled = on; here.firstChild.textContent = on ? 'Определяю место…' : '📍 Я сейчас здесь'; };
  here.addEventListener('click', () => {
    note.textContent = '';
    if (!navigator.geolocation) { note.textContent = NO_ANSWER; return; }
    busy(true);
    // the window may be closed while the phone is still looking: then nothing is written
    navigator.geolocation.getCurrentPosition(async (position) => {
      if (!el.isConnected) return;
      busy(false);
      const place = placeOf(position, Date.now());
      if (isRough(place) && !(await confirmDialog(`Место определено с точностью ${place.acc} м. Запомнить?`, { yes: 'Запомнить' }))) return;
      getRepo().saveProject(pid, { place }); toast('Место запомнено: Waze приведёт сюда');
    }, (e) => {
      if (!el.isConnected) return;
      busy(false); note.textContent = e?.code === 1 ? DENIED : NO_ANSWER;
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  });
  paint();
  const off = subscribe(() => { if (el.isConnected) paint(); else off(); });
  return { el, get: () => undefined };
};

function addressForm() {
  const p = currentProject();
  formModal({
    title: 'Адрес объекта',
    values: { address: p.address || '' },
    fields: [
      { key: 'address', label: 'Адрес', placeholder: 'Город, улица, дом' },
      { key: 'place', type: 'custom', build: placeField(p.id) },
    ],
    // only a changed address is written: another phone may have changed it while the window was open
    onSubmit: (v) => { if ((v.address || '') !== (p.address || '')) getRepo().saveProject(p.id, { address: v.address || '' }); },
  });
}
