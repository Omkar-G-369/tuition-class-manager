import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

// next-intl finds src/i18n/request.ts by itself.
const withNextIntl = createNextIntlPlugin();
const isProd = process.env.NODE_ENV === 'production';

// Headers that never change between requests. The Content-Security-Policy is NOT here:
// it needs a new random nonce for every request, so it is built in src/proxy.ts.
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // The app needs none of these browser features. Photos or QR scanning later would change this on purpose.
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()' },
  // HSTS tells browsers to always use https. Only in production, because localhost runs on http.
  ...(isProd ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }] : []),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false, // Keep the development indicator clear of the bottom navigation.
  poweredByHeader: false, // do not advertise "X-Powered-By: Next.js"

  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/sw.js', headers: [
        { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
        { key: 'Content-Type', value: 'text/javascript; charset=utf-8' },
      ]},
      { source: '/icons/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
    ];
  },
};

export default withNextIntl(nextConfig);
