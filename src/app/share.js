// Sending a text or a file out of the app: the phone's own share window, or the clipboard and a download on a computer (spec 12 § 1.1, spec 13 § 5).
// «📋 Копировать» of the day and «Отчёт за месяц» use copyText, «➡️ Отправить» of both uses shareText, «➡️ Отправить» of the problem list — shareFile, of the live page — shareLink; it talks to the browser only.
import { h, toast, mousePc } from './ui.js';

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* the fallback is below */ }
  const t = h('textarea', { value: text, style: { position: 'fixed', opacity: '0', top: '0' } });
  document.body.appendChild(t); t.select(); t.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
  t.remove(); return ok;
}

// The share window was closed without a choice, or it is already open (a second tap)
const leftOpen = (e) => e?.name === 'AbortError' || e?.name === 'InvalidStateError';

// what — the content of the share window; text goes to the clipboard when there is no such window or it did not open, which notOpened says
async function share(what, text, notOpened) {
  let failed = false;
  if (navigator.share && !mousePc()) {
    try { await navigator.share(what); return; }
    catch (e) { if (leftOpen(e)) return; failed = true; }
  }
  const done = failed ? notOpened : 'Скопировано — вставьте в чат';
  toast((await copyText(text)) ? done : 'Не удалось скопировать', failed ? 5000 : 2400);
}
/** Call inside the tap, with nothing awaited before it: the browser opens the share window only from a tap */
export const shareText = (text) => share({ text }, text, 'Окно «Поделиться» не открылось. Отчёт скопирован — вставьте в чат');
/** An address alone, without a word about what it is; call it as shareText */
export const shareLink = (url) => share({ url }, url, 'Окно «Поделиться» не открылось. Ссылка скопирована — вставьте в чат');

export function downloadFile(file) {
  const url = URL.createObjectURL(file); const a = h('a', { href: url, download: file.name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** A file that is ready goes to the share window of the phone; on a computer, or when the phone refuses, it is downloaded. Call inside the tap, with nothing awaited before it */
export async function shareFile(file) {
  if (!mousePc() && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (leftOpen(e)) return; }
  }
  downloadFile(file); toast('Файл скачан — приложите его к сообщению', 5000);
}
