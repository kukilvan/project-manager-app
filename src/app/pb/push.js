// This phone's subscription to the reminders on the NAS copy: the permission, subscribing, the repair at every start, «Проверить уведомление», sign-out (spec 12 § 3.2).
// The screens reach it through setReminders() of src/app/urgent.js; the server side is pb/pb_hooks/pm/push.js, the notification itself src/push-sw.js. Created by src/app/pbstart.js.
// Device key `pz.push`: there once a person has asked for a reminder on this phone — { uid }, and with a subscription the server has: { uid, endpoint, key, lang, at }.
import { info, warn } from '../../log.js';

const KEY = 'pz.push';
const RESEND_MS = 7 * 86400000;
const READY_MS = 10000;   // the service worker of a first start is waited for no longer
const OFF_MS = 3000;

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const within = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('timeout')), ms); })]).finally(() => clearTimeout(t)); };

// The browser as this module sees it; the tests give their own
const plain = (sub) => sub && {
  endpoint: sub.endpoint, key: sub.options?.applicationServerKey ? b64url(sub.options.applicationServerKey) : '',
  p256dh: b64url(sub.getKey('p256dh')), auth: b64url(sub.getKey('auth')), unsubscribe: () => sub.unsubscribe(),
};
const manager = async () => (await within(navigator.serviceWorker.ready, READY_MS)).pushManager;
const browser = {
  // an iPhone has PushManager only in the app opened from the home-screen icon
  supported: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  permission: () => Notification.permission,
  ask: () => Notification.requestPermission(),
  current: async () => plain(await (await manager()).getSubscription()),
  subscribe: async (key) => plain(await (await manager()).subscribe({ userVisibleOnly: true, applicationServerKey: key })),
  clearBadge: () => navigator.clearAppBadge?.().catch(() => {}),
  read: () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } },
  write: (v) => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch { /* no storage */ } },
};

// call(method, path, body) — a request as the signed-in user; it throws an error with `status` (0 — no network)
export function createPush({ call, uid, lang, device = browser, now = () => Date.now() }) {
  let saved = device.read();
  const listeners = new Set();
  const save = (v) => { saved = v; device.write(v); listeners.forEach((fn) => fn()); };

  /** 'none' — no notifications in this browser, 'denied', 'off', 'waiting' — asked for, but the server does not have this phone yet, 'on' */
  function state() {
    if (!device.supported()) return 'none';
    if (device.permission() === 'denied') return 'denied';
    if (!saved || device.permission() !== 'granted') return 'off';
    return saved.endpoint && saved.uid === uid() ? 'on' : 'waiting';
  }

  async function bring({ again = false, renew = false } = {}) {
    if (!saved || !device.supported() || device.permission() !== 'granted') return;
    const { key } = await call('GET', '/api/pm/push');
    let sub = await device.current();
    if (sub && (renew || (sub.key && sub.key !== key))) { await sub.unsubscribe(); sub = null; }
    const made = !sub;
    if (!sub) sub = await device.subscribe(key);
    const same = saved.endpoint === sub.endpoint && saved.uid === uid() && saved.key === key && saved.lang === lang();
    if (same && !again && now() - saved.at < RESEND_MS) return;
    const was = saved.endpoint && saved.endpoint !== sub.endpoint ? saved.endpoint : undefined;
    await call('POST', '/api/pm/push', { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth, lang: lang(), was });
    if (!saved) return;   // signed out meanwhile
    save({ uid: uid(), endpoint: sub.endpoint, key, lang: lang(), at: now() });
    info(`Уведомления: телефон ${made ? 'подписан' : 'записан на сервере'}`);
  }
  let running = Promise.resolve();
  /** Subscribes again when the subscription is lost and tells the server what has changed; quiet, a failure goes to the event log. Returns whether it went well */
  function repair(opts) {
    running = running.then(() => bring(opts)).then(() => true, (e) => { warn(`Уведомления: подписка не проверена (${e?.status || e?.name || 'нет связи'}: ${e?.message || ''})`); return false; });
    return running;
  }

  return {
    state,
    onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    repair,
    /** Inside a tap: asks the phone for the permission and subscribes. Returns the state it ended in */
    async enable() {
      if (!device.supported()) return 'none';
      if (await device.ask() !== 'granted') return 'denied';
      if (!saved) save({ uid: uid() });
      await repair();
      return state();
    },
    /** «Проверить уведомление»: { status } of the push service (0 — it did not answer), or null when our own server was not reached */
    async test() {
      if (!(await repair())) return null;
      const ask = () => call('POST', '/api/pm/push/test', { endpoint: saved?.endpoint });
      const lost = (s) => s === 404 || s === 410;
      try {
        let r = await ask().catch((e) => { if (e?.status === 404) return { unknown: true }; throw e; });
        // the server or the push service has forgotten this phone: once more from the start
        if (r.unknown || lost(r.status)) { if (!(await repair({ again: true, renew: !r.unknown }))) return null; r = await ask(); }
        return { status: r.status };
      } catch (e) { warn(`Уведомления: проверка не отправлена (${e?.status || 'нет связи'})`); return null; }
    },
    /** Before the sign-out, while the token is still there: the server forgets the phone, the phone the subscription, the icon its number */
    async signOut() {
      const had = saved; if (had) save(null);
      device.clearBadge();
      if (!had) return;
      const quietly = (p) => within(p, OFF_MS).catch(() => null);
      const sub = await quietly(device.current());
      const endpoint = sub?.endpoint || had.endpoint;
      // offline the address dies with unsubscribe(), and the server removes it at its next try
      await Promise.all([endpoint ? quietly(call('POST', '/api/pm/push/off', { endpoint })) : null, sub ? quietly(sub.unsubscribe()) : null]);
    },
  };
}

/** open() is called when a notification is tapped while the app is open */
export function onNotificationTap(open) {
  navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.type === 'pm-open-urgent') open(); });
}
