// The rules of the quantity control «− 1 +» (idea 036): which units are pieces, the steps and their lower edge, the typed text and what a form saves.
// Used by the control and the field type of src/app/ui.js and by views/doh.js; the keypad's keys are padKey of extrahours.js. Pure.

/** Pieces are every unit except meters and minutes: «шт», «точка», «по кабелю», a unit of one's own; a work without a unit too */
export const isPieceUnit = (unit) => !['м', 'мин'].includes(String(unit ?? '').trim().toLowerCase());

const round = (n) => Math.round(n * 100) / 100;

/**
 * «−» and «+»: one down or up. «−» never goes below min and never raises a number already under it.
 * An empty field (null): «+» gives 1, «−» leaves it empty.
 */
export function stepQty(n, direction, min = 1) {
  if (n === null) return direction > 0 ? 1 : null;
  if (direction > 0) return round(n + 1);
  return n <= min ? n : round(Math.max(min, n - 1));
}

/** «✓ Ввод»: the typed text → a number rounded to 0.01; empty or not a number → null */
export function enteredQty(text) {
  const t = String(text).trim().replace(',', '.');
  const n = Number(t);
  return t && Number.isFinite(n) && n >= 0 ? round(n) : null;
}

/**
 * What a quantity field of a form holds. typed — the number is the person's (or the record's own): it stays as it is.
 * Otherwise nobody typed anything: pieces give the start (1 in a new record, none in an edited one), meters give nothing.
 */
export const quantityOf = ({ value, typed, pieces, start }) => {
  if (typed) return value ?? undefined;
  return pieces ? start : undefined;
};

/** The values of a form as they are saved: a quantity whose field is hidden is not written */
export function withoutHiddenQuantities(fields, values) {
  const out = { ...values };
  fields.forEach((f) => { if (f.type === 'quantity' && f.visible && !f.visible(values)) out[f.key] = undefined; });
  return out;
}
