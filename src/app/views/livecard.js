// The card «🌐 Живая страница» on «Ещё → Для руководства»: the switch of the live page, its link and the buttons for it, the time of its data and of the last visit (spec 14 § 1).
// Only where the repo has `live` (src/app/pb/livelink.js, the NAS copy). Asks the server when the screen opens, after every action and every 20 seconds while it is on the screen; the rules of its lines are src/domain/livecard.js.
import { h, toast, confirmDialog } from '../ui.js';
import { getRepo, currentProject } from '../store.js';
import { copyText, shareLink } from '../share.js';
import { tr } from '../../i18n/index.js';
import { liveAddress, liveState } from '../../domain/livecard.js';
import { shownDrawings } from '../../domain/liveextract.js';
import { israelNow } from '../../domain/urgent.js';

const EVERY_MS = 20000;
// The last answer outlives the card: the screen is drawn anew at every change of the project, and the link must not blink
let last = null;   // { pid, got: { kind, answer }, on — as the server said last, at }

const clock = (at) => { const then = israelNow(at); return then.day === israelNow(Date.now()).day ? `${tr('сегодня')}, ${then.time}` : `${then.day.slice(8)}.${then.day.slice(5, 7)}, ${then.time}`; };

/** The card, or null where there is no live page */
export function liveCard() {
  const repo = getRepo(); const p = currentProject();
  if (!repo.live || !p) return null;
  const box = h('div', { class: 'card live-card' });
  let busy = false;

  const note = (got) => { const was = last?.pid === p.id && last.on; last = { pid: p.id, got, on: got.kind === 'ok' ? got.answer.on === true : was, at: Date.now() }; draw(); };
  const look = async () => { if (!busy) { const got = await repo.live.get(p.id); if (!busy) note(got); } };
  async function change(what, done) {
    if (busy) return;
    busy = true; draw();
    const got = await repo.live.change(p.id, what);
    busy = false; note(got);
    if (got.kind === 'ok' && done) toast(done);
  }
  const ask = (title, text, yes) => confirmDialog(h('span', {}, h('b', {}, title), h('br'), text), { yes, danger: true });
  async function flip(on) {
    if (on) { change('on'); return; }
    if (await ask('Выключить страницу?', 'Страница перестанет открываться у всех. Если включить её снова, ссылка останется прежней.', 'Выключить')) change('off');
  }
  async function renew() {
    if (await ask('Сменить ссылку?', 'Старая ссылка перестанет работать у всех. Новую нужно будет отправить заново.', 'Сменить')) change('new', 'Новая ссылка готова, старая не действует');
  }

  function lines(got) {
    if (got?.kind === 'offline') return [h('div', { class: 'mut' }, 'Нет связи: ссылка видна только с интернетом.')];
    if (got?.kind === 'older') return [h('div', { class: 'mut' }, 'Сервер ещё не обновился. Попробуйте через несколько минут.')];
    const s = liveState(got?.answer, Date.now()); if (s.state === 'off') return [];
    const address = (opts) => liveAddress(location.origin, got.answer.key, opts);
    return [
      h('div', { class: 'live-link', dir: 'ltr', 'data-notr': '' }, address()),
      h('div', { class: 'btns' },
        h('button', { onclick: () => shareLink(address()) }, '➡️ Отправить'),
        h('button', { class: 'sec', onclick: async () => toast(await copyText(address()) ? 'Ссылка скопирована' : 'Не удалось скопировать') }, '📋 Скопировать ссылку'),
        h('button', { class: 'sec', onclick: () => window.open(address({ own: true }), '_blank', 'noopener') }, '🔗 Открыть')),
      shownDrawings(p).length ? null : h('div', { class: 'live-warn' }, 'Ни один чертёж не отмечен. Отметьте их ниже, в «Тохниты в папке».'),
      s.state === 'waiting' ? h('div', { class: 'mut' }, 'Страница готовится. Первые данные появятся в течение 10 минут.') : null,
      s.state === 'late' ? h('div', { class: 'live-warn' }, `⚠ Данные не обновляются с ${clock(s.since)}. На домашнем сервере не работает задание.`) : null,
      s.state === 'data' ? h('div', { class: 'mut' }, `Данные на странице: ${clock(s.since)}. Чертежей: ${s.drawings}.`) : null,
      ...(s.state === 'data' ? got.answer.drawings || [] : []).filter((d) => !d.ready).map((d) => (d.error
        ? h('div', { class: 'live-bad' }, `Чертёж «${d.name}»: сервер не может его открыть. Нажмите ниже «🔄 Обновить всё сейчас».`)
        : h('div', { class: 'mut' }, `Чертёж «${d.name}» готовится.`))),
      s.state === 'waiting' ? null : h('div', { class: 'mut' }, s.opened ? `Последний раз открывали: ${clock(s.opened)}.` : 'Ещё не открывали.'),
      h('div', { class: 'btns' }, h('button', { class: 'danger', disabled: busy, onclick: renew }, '🔁 Сменить ссылку')),
    ].filter(Boolean);
  }
  function draw() {
    const mine = last?.pid === p.id ? last : null; const got = mine?.got; const on = !!mine?.on;
    box.replaceChildren(
      h('div', { class: 'live-head' }, h('b', {}, '🌐 Живая страница'),
        h('button', { type: 'button', class: on ? 'switch on' : 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': 'Живая страница', disabled: busy || got?.kind !== 'ok', onclick: () => flip(!on) })),
      h('div', { class: 'mut' }, 'План, точки и проблемы по ссылке, без входа и без приложения. Только просмотр. Видны и все фото, и имена с телефонами тех, кто решает проблемы. Увидит каждый, у кого есть ссылка.'),
      ...lines(got));
  }

  draw();
  if (last?.pid !== p.id || Date.now() - last.at > 3000) look();   // not at every redraw of the screen
  const timer = setInterval(() => { if (!box.isConnected) clearInterval(timer); else if (document.visibilityState !== 'hidden') look(); }, EVERY_MS);
  return box;
}
