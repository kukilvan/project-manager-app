// «Проверьте отчёт»: the gaps of a daily report shown before it is sent, each line filled on the spot (spec 12 § 1.3, § 1.4).
// The findings come from src/domain/reportcheck.js and are counted again on every change of the data (store.js); the day screen of doh.js opens it with «➡️ Отправить»
// and hands in the entry form and the environment of checkrecord.js. Sending is src/app/share.js, the time window views/timepad.js.
import { h, openModal, toast } from '../ui.js';
import { state, currentProject, getRepo, subscribe } from '../store.js';
import { doh, dayEntries, reportGaps, changedSince } from '../../domain/index.js';
import { dayTimeOps } from '../../domain/checkrecord.js';
import { shareText } from '../share.js';
import { timeWindow } from './timepad.js';

/** «➡️ Отправить» of a day, inside the tap: without a gap the share window opens at once. helpers: { openEntry(dayId, entryId), tapEnv() } of doh.js */
export function sendReport(dayId, lang, helpers) {
  const day = state.ctx?.days.get(dayId); if (!day) return;
  const text = () => doh(state.ctx.days.get(dayId), state.ctx, lang);   // made at the tap, from the data of that moment
  if (!reportGaps(day, state.ctx).length) { shareText(text()); return; }
  checkWindow(dayId, text, helpers);
}

function checkWindow(dayId, text, helpers) {
  const pid = currentProject().id;
  const dayNow = () => state.ctx?.days.get(dayId);
  const seen = new Map();   // key → the finding as it was first shown: a filled gap stays as a green line until the window closes
  const body = h('div', {});
  let close = () => {}; let unsub = () => {};
  const send = () => { const out = text(); shareText(out); close(); };
  const fix = {
    length: (f) => lengthWindow(pid, dayId, f),
    meters: (f) => helpers.openEntry(dayId, f.entryId),
    time: (f) => timeWindow(f.title, undefined, (minutes) => {
      if (minutes === undefined) return;
      const ops = f.window ? dayTimeOps(helpers.tapEnv(), dayId, f.workId, minutes) : [{ coll: 'entries', id: f.entryId, data: { minutes } }];
      if (ops.length) getRepo().save(pid, ops);
    }),
    delay: (f) => timeWindow(f.title, undefined, (minutes) => {
      if (minutes !== undefined) getRepo().save(pid, [{ coll: 'entries', id: f.entryId, data: { delayMinutes: minutes } }]);
    }),
  };
  const item = (f) => h(fix[f.kind] ? 'button' : 'div', { type: fix[f.kind] ? 'button' : undefined, class: 'gap', onclick: fix[f.kind] ? () => fix[f.kind](f) : undefined },
    h('b', {}, f.line, fix[f.kind] ? ' ›' : ''),
    f.names || f.sub.length ? h('div', { class: 'mut' },
      f.names ? [h('bdi', { dir: 'ltr', 'data-notr': '' }, f.names.join(', ')), f.more ? [' ', `и ещё ${f.more}`] : null, ' · '] : null,
      f.sub.flatMap((p, i) => [i ? ' · ' : null, p.data ? h('span', { 'data-notr': '' }, p.text) : p.text])) : null);
  // a gap that went away because its entry or its day's records were deleted leaves no green line
  const stillThere = (f) => {
    if (f.kind === 'empty') return true;
    const ids = f.entryIds || [f.entryId];
    return ids.some((id) => state.ctx.entries.has(id));
  };
  const paint = () => {
    const day = dayNow(); if (!day || currentProject()?.id !== pid) { close(); return; }
    const found = reportGaps(day, state.ctx);
    const open = new Set(found.map((f) => f.key));
    found.forEach((f) => seen.set(f.key, f));
    const done = [...seen.values()].filter((f) => !open.has(f.key) && stillThere(f));
    const title = body.closest('.sheet')?.querySelector('.sheet-head b');
    const caption = found.length ? 'Проверьте отчёт' : 'Всё исправлено';
    if (title && title.dataset.caption !== caption) { title.dataset.caption = caption; title.textContent = caption; }
    body.replaceChildren(...[
      found.length ? h('div', { class: 'mut', style: { marginBottom: '8px' } }, 'Нажмите на строку, чтобы исправить.') : null,
      ...done.map((f) => h('div', { class: 'gap done' }, '✓ ', h('span', {}, f.done))),
      ...found.map(item),
      h('div', { class: 'btns' },
        found.length ? h('button', { type: 'button', class: 'sec', onclick: () => close() }, 'Вернуться к дню') : null,
        h('button', { type: 'button', onclick: send }, found.length ? 'Отправить всё равно' : '➡️ Отправить'))].filter(Boolean));
  };
  close = openModal('Проверьте отчёт', body, { onClose: () => unsub() });
  unsub = subscribe(paint);
  paint();
}

// «Длина кабеля, м»: a field for every point without a length; the filled ones are written as «📏 Длина» of the card writes them
function lengthWindow(pid, dayId, finding) {
  const points = finding.pointIds.map((id) => state.ctx.points.get(id)).filter(Boolean);
  const inputs = points.map((p) => [p, h('input', { type: 'text', inputMode: 'decimal', autocomplete: 'off', value: p.length ?? '' })]);
  const errBox = h('div', { class: 'err' });
  let close = () => {};
  const submit = (e) => {
    e.preventDefault();
    const lengths = new Map();
    for (const [p, input] of inputs) {
      const t = input.value.trim().replace(',', '.'); if (t === '') continue;
      const n = Number(t);
      if (!(n >= 0)) { errBox.textContent = 'Длина должна быть числом'; return; }
      lengths.set(p.id, n);
    }
    if (lengths.size) saveLengths(pid, dayId, lengths);
    close();
    if (lengths.size) toast('Сохранено');
  };
  close = openModal('Длина кабеля, м', h('form', { onsubmit: submit },
    h('div', { class: 'mut', style: { marginBottom: '8px' } }, 'Метры на один кабель, вместе с участком до шкафа'),
    inputs.map(([p, input]) => h('label', { class: 'field' }, h('span', { 'data-notr': '' }, p.label), input)),
    errBox,
    h('div', { class: 'row' }, h('button', { type: 'submit', class: 'grow' }, 'Сохранить'))));
  inputs[0]?.[1].focus();
}

// Lengths filled from the check must not turn the day red (D12): the entries of this day with these points that were not marked
// «данные изменились» before are saved once more with no change, as «✔ Принять новые данные» does it — once the context has the new lengths
function saveLengths(pid, dayId, lengths) {
  const day = state.ctx.days.get(dayId);
  const ids = dayEntries(day, state.ctx)
    .filter((e) => e.workType === 'Протяжка' && (e.pointIds || []).some((id) => lengths.has(id)) && changedSince(e, state.ctx) !== 'data')
    .map((e) => e.id);
  const repo = getRepo();
  let off = () => {};
  const resave = () => {
    if (currentProject()?.id !== pid) { off(); return; }
    if (![...lengths].every(([id, n]) => state.ctx.points.get(id)?.length === n)) return;
    off();
    if (ids.length) repo.save(pid, ids.map((id) => ({ coll: 'entries', id, data: {} })));
  };
  off = subscribe(resave);
  repo.save(pid, [...lengths].map(([id, length]) => ({ coll: 'points', id, data: { length } })));
}
