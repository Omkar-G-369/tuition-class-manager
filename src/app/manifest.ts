import type { MetadataRoute } from 'next';

// The "web app manifest". It is a small JSON file the browser reads to decide:
// "can this website be installed like an app, and what should it look like once installed?"
// Next.js turns this file into /manifest.webmanifest by itself.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/app',                 // the app's identity: stays the same even if start_url changes later
    name: 'ClassPro',
    short_name: 'ClassPro',
    description: 'Class management for tuition teachers',
    start_url: '/app',          // what opens when the icon on the home screen is tapped
    scope: '/',
    display: 'standalone',      // no browser address bar, it looks like an app
    orientation: 'portrait',
    background_color: '#f7f6f2', // shown while the app starts (same as the page background)
    theme_color: '#f7f6f2',
    lang: 'en',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      // "maskable": Android cuts this icon into a circle or a rounded shape, so the mark stays in the middle.
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
