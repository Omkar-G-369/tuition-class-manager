'use client';

import { useEffect } from 'react';

// Tells the browser to install /sw.js. It renders nothing.
// It is only used inside /app (the signed-in area), so visitors on the login page never get a service worker.
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    // scope '/app': the worker only covers the signed-in area (smallest power it needs).
    // updateViaCache 'none': the browser always checks for a new sw.js instead of using an old copy.
    navigator.serviceWorker.register('/sw.js', { scope: '/app', updateViaCache: 'none' }).catch(() => {
      // Not fatal: the app works the same without it. Nothing is logged, errors could contain personal data.
    });
  }, []);
  return null;
}
