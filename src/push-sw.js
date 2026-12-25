// The push part of the service worker on the NAS copy: shows a reminder, sets the number on the icon, opens «Дела и заметки» at a tap.
// Added by vite.config.js to the NAS build only, through workbox's importScripts with the hash of the file in the address (spec 12 § 3.2). A plain script: no imports, no build step.
// Reads the form of pb/pb_hooks/pm/urgent.js (reminderMessage). An iPhone from iOS 18.4 shows that form by itself and does not come here (D6).

self.addEventListener('push', (event) => {
  let n = null;
  try { n = event.data.json().notification; } catch { /* shown all the same: a push that shows nothing may cost the permission */ }
  const { title = 'Срочные дела', body = '', lang = '', dir = 'auto', tag = 'urgent', navigate = '/?open=urgent', app_badge: badge } = n || {};
  const jobs = [self.registration.showNotification(title, { body, lang, dir, tag, renotify: true, icon: '/icon-192-v2.png', data: { navigate } })];
  if (badge !== undefined && self.navigator.setAppBadge) jobs.push(self.navigator.setAppBadge(Number(badge)).catch(() => {}));
  event.waitUntil(Promise.all(jobs));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!open) { await self.clients.openWindow(new URL(event.notification.data?.navigate || '/?open=urgent', self.location.origin).href); return; }
    open.postMessage({ type: 'pm-open-urgent' });   // read by src/app/pb/push.js
    await open.focus();
  })());
});
