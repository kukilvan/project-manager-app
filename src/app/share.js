// Sending a text out of the app: the phone's own share window, or the clipboard on a computer (spec 12 § 1.1).
// «📋 Копировать» of the day and «Отчёт за месяц» use copyText, «➡️ Отправить» of both uses shareText; it talks to the browser only.
import { h, toast, mousePc } from './ui.js';

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* the fallback is below */ }
  const t = h('textarea', { value: text, style: { position: 'fixed', opacity: '0', top: '0' } });
  document.body.appendChild(t); t.select(); t.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
  t.remove(); return ok;
}

/** Call inside the tap, with nothing awaited before it: the browser opens the share window only from a tap */
export async function shareText(text) {
  let failed = false;
  if (navigator.share && !mousePc()) {
    try { await navigator.share({ text }); return; }
    catch (e) {
      // closed without a choice, or already open (a second tap)
      if (e?.name === 'AbortError' || e?.name === 'InvalidStateError') return;
      failed = true;
    }
  }
  const done = failed ? 'Окно «Поделиться» не открылось. Отчёт скопирован — вставьте в чат' : 'Скопировано — вставьте в чат';
  toast((await copyText(text)) ? done : 'Не удалось скопировать', failed ? 5000 : 2400);
}
