// The address of the site (spec 12 § 5.1): the card on top of «Контакты» with «🚗 Waze» and the window «Адрес объекта» with «Ссылка на точку» and «📍 Я сейчас здесь».
// Writes `address`, `place` and `mapLink` of the open project through repo.saveProject; the road and what a pasted link holds come from src/domain/contacts.js.
// The point of a site is one: a new link removes the remembered place, «📍» removes the link.
import { h, formModal, confirmDialog, toast } from '../ui.js';
import { state, getRepo, currentProject, subscribe } from '../store.js';
import { isRough, placeOf, pointOf, siteRoad } from '../../domain/index.js';

const DENIED = 'Телефон не разрешил узнать место. Разрешите в настройках: «Конфиденциальность» → «Службы геолокации».';
const NO_ANSWER = 'Не удалось определить место. Выйдите под открытое небо и повторите.';
const NOT_A_POINT = 'Не похоже на ссылку: вставьте ссылку из Waze или Google Maps, или координаты';

export function addressCard() {
  const p = currentProject(); const road = siteRoad(p);
  const point = p.place ? '📍 место запомнено' : p.mapLink ? '🔗 точка по ссылке' : null;
  return h('div', { class: 'card site' },
    h('div', { class: 'site-text', onclick: addressForm },
      p.address ? h('b', {}, h('bdi', { 'data-notr': '' }, p.address)) : h('b', {}, 'Адрес не указан'),
      h('div', { class: 'mut' }, point ? h('span', {}, point) : null, point ? ' · ' : null, h('span', {}, '✏️ изменить'))),
    road ? h('a', { class: 'waze', href: road.href, target: '_blank', rel: 'noopener' }, road.waze ? '🚗 Waze' : '🗺 Карта') : null);
}

// «📍 Я сейчас здесь» writes at once and keeps the window: the address typed there is not lost
const placeField = (pid, remembered) => () => {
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
      getRepo().saveProject(pid, { place, mapLink: '' }); remembered(); toast('Место запомнено: Waze приведёт сюда');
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
  const close = formModal({
    title: 'Адрес объекта',
    values: { address: p.address || '', mapLink: p.mapLink || '' },
    fields: [
      { key: 'address', label: 'Адрес', placeholder: 'Город, улица, дом' },
      { key: 'mapLink', label: 'Ссылка на точку', caps: 'off', placeholder: 'из Waze или Google Maps', hint: 'Если у объекта нет адреса' },
      { key: 'place', type: 'custom', build: placeField(p.id, () => close.set('mapLink', '')) },
    ],
    // only what was changed here is written: another phone may have changed the rest while the window was open
    onSubmit: (v, { fail }) => {
      const data = {};
      if ((v.address || '') !== (p.address || '')) data.address = v.address || '';
      if ((v.mapLink || '') !== (p.mapLink || '')) {
        const mapLink = pointOf(v.mapLink);
        if (v.mapLink && !mapLink) return fail(NOT_A_POINT);
        Object.assign(data, mapLink ? { mapLink, place: null } : { mapLink });
      }
      if (Object.keys(data).length) getRepo().saveProject(p.id, data);
      return true;
    },
  });
}
