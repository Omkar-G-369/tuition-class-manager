// ClassPro service worker.
//
// A service worker is a small script the browser runs in the background, separate from the page.
// It receives push notifications (even when the app is closed) and shows them.
//
// IMPORTANT SECURITY RULE: this file must never cache anything and must never have a "fetch" handler.
// Pages here contain children's names and money records. A cache could keep them on a shared phone after
// sign-out, or show one person's page to the next. src/pwa.test.ts fails if this rule is broken.

self.addEventListener('install', () => {
  self.skipWaiting(); // use the newest version of this file right away
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim()); // take control of already open pages
});

// A link may only lead inside the signed-in area, whatever the message says.
// (The server also checks this; this is the second lock, because the message arrives over the network.)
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