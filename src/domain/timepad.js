// Time typed in hours and minutes (idea 015): the stored minutes split into the two boxes, one key applied to them and the boxes back to minutes.
// Used by views/timepad.js, the field and its window; the stored value stays a whole number of minutes, printed by dur() of doh.js. Pure.
//
// A pad is { h, m, box, fresh, typed }: the texts of the boxes, the chosen box ('h' or 'm'), whether the next digit replaces its
// number, and whether a number was changed since the window opened.

/** The value of a time field: minutes, or undefined — no time (empty and 0) */
export const timeValue = (stored) => Number(stored) || undefined;

/** The window as it opens: the current time in the two boxes (both empty without time), the hours chosen */
export function openTimePad(stored) {
  const total = Math.round(Number(stored) || 0);
  const has = total > 0;
  return { h: has ? String(Math.floor(total / 60)) : '', m: has ? String(total % 60) : '', box: 'h', fresh: true, typed: false };
}

/** A box was chosen (tapped, «▸» or the move after the hours): its number is replaced by the first digit typed */
export const chooseTimeBox = (pad, box) => ({ ...pad, box, fresh: true });

/** One key: a digit, «▸» (the other box) or «⌫» */
export function timeKey(pad, key) {
  const { box } = pad;
  if (key === '▸') return chooseTimeBox(pad, box === 'h' ? 'm' : 'h');
  if (key === '⌫') {
    if (!pad[box]) return box === 'm' ? chooseTimeBox(pad, 'h') : pad;
    return { ...pad, [box]: pad[box].slice(0, -1), fresh: false, typed: true };
  }
  const base = pad.fresh ? '' : pad[box];
  if (base.length >= 2) return pad;
  const next = { ...pad, [box]: base + key, fresh: false, typed: true };
  // one entry hardly lasts 20 hours: after 0 and 2–9 the minutes are chosen by themselves, 1 waits for a second digit (10–19)
  return box === 'h' && next.h !== '1' ? chooseTimeBox(next, 'm') : next;
}

/** «✓ Ввод»: hours × 60 + minutes (so 90 minutes fold into hours), undefined — no time; nothing typed — the stored value as it was */
export function enteredTime(pad, stored) {
  if (!pad.typed) return timeValue(stored);
  return timeValue(Number(pad.h) * 60 + Number(pad.m));
}
