// The «Дополнительные часы» field of the day form (idea 012): «−», the number, «+» — the control of ui.js with half-hour steps and the word «часа» by the number.
// The rules (step, word, rounding, the limit of 24) come from src/domain/extrahours.js; views/doh.js puts the field into the day form.
import { lang as uiLang } from '../../i18n/index.js';
import { stepper } from '../ui.js';
import { hoursWord, stepHours, enteredHours } from '../../domain/index.js';

/** A custom field of formModal: value — the hours of the day (0 — none); get() → the number now */
export function hoursField(value) {
  const control = stepper({ value: value || 0, step: stepHours, title: 'Дополнительные часы', show: (n) => `${n} ${hoursWord(n, uiLang())}`,
    entered: (text) => enteredHours(text) ?? undefined, refused: 'Не больше 24 часов' });
  return { el: control.el, get: control.get };
}
