// Which hint stands under the top of the live page: how to put it on the home screen, or to open the link in a real browser when this one cannot keep it (spec 14 § 7.4).
// Pure: what the phone is comes from main.js, the words are in texts.js, view.js draws the line with its «✕».
//
// Contents:
// - hintOf(phone) → null | 'homeIphone' | 'homeAndroid' | 'inBrowser'

/**
 * ua, touch — the user agent and the number of fingers (an iPad calls itself a Mac); standalone — opened from an icon; pc — a mouse; fromApp — opened by «🔗 Открыть» of the app;
 * noOffline — this browser has no service worker or no store, as many browsers inside other apps; closed — the reader has closed it. Only a phone or a tablet gets a hint
 */
export function hintOf({ ua = '', touch = 0, standalone = false, pc = false, fromApp = false, noOffline = false, closed = false } = {}) {
  if (closed || standalone || pc || fromApp) return null;
  const apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1);
  if (!apple && !/Android/.test(ua)) return null;
  if (noOffline) return 'inBrowser';
  return apple ? 'homeIphone' : 'homeAndroid';
}
