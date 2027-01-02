
const OFFLINE_CACHE = 'classpro-offline-v2';
const OFFLINE_FILES = ['/offline/offline.html', '/offline/offline.css', '/offline/offline.js', '/icons/icon-192.png'];


self.addEventListener('install', (event) => {
  event.waitUntil(
    self.caches.open(OFFLINE_CACHE)
      .then((cache) => cache.addAll(OFFLINE_FILES))
      .then(() => self.skipWaiting()),
  )
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    self.caches.keys()
      .then((names) => Promise.all(names.filter((n) => n !== OFFLINE_CACHE).map((n) => self.caches.delete(n))))
      .then(() => self.clients.claim()),
  ); 
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin === self.location.origin && OFFLINE_FILES.includes(url.pathname) && event.request.mode !== 'navigate') {
    event.respondWith(self.caches.open(OFFLINE_CACHE).then(cache => cache.match(url.pathname).then(cached => cached || fetch(event.request))));
    return;
  }
  if (event.request.mode !== 'navigate') return; // never touch data, scripts, images or Supabase calls
  event.respondWith(
    fetch(event.request).catch(() =>
      self.caches.match('/offline/offline.html').then((r) => r || Response.error()),
    ),
  );
});

function safeUrl(value) {
  const ok =
    typeof value === 'string' &&
    value.length <= 200 &&
    /^\/app(\/[A-Za-z0-9._~-]+)*(\?[A-Za-z0-9=&_.%-]*)?$/.test(value) &&
    !/\/\.+(?=\/|\?|$)/.test(value);
  return ok ? value : '/app';
}

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = {};
  }
  const title = typeof data.title === 'string' && data.title ? data.title.slice(0, 80) : 'ClassPro';
  const body = typeof data.body === 'string' ? data.body.slice(0, 200) : '';
  const options = {
    body: body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    data: { url: safeUrl(data.url) },
  };
  // same tag = replace the earlier notification instead of stacking another one
  if (typeof data.tag === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(data.tag)) options.tag = data.tag;
  // Browsers require every push to show a notification, so always show one.
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = safeUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const w of windows) {
        if (new URL(w.url).origin === self.location.origin && 'focus' in w) {
          return w.focus().then(() => ('navigate' in w ? w.navigate(url) : undefined));
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
