import type { ReactNode } from 'react';
import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { Noto_Sans_Devanagari } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';
import { THEME_COOKIE } from '@/lib/preferences/preferences';
import { parseTheme } from '@/lib/auth/schemas';
import './globals.css';

// One font for English, Marathi and Hindi. Next.js downloads it while building and serves it from our own
// server, so a visitor's phone never contacts Google.
const font = Noto_Sans_Devanagari({
  subsets: ['latin', 'devanagari'],
  display: 'swap',
  variable: '--font-noto',
});

export const metadata: Metadata = {
  title: { default: 'ClassPro', template: '%s | ClassPro' },
  description: 'Class management for tuition teachers',
  // This app holds children's data: ask search engines never to list it.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f6f2' },
    { media: '(prefers-color-scheme: dark)', color: '#11161c' },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  // Reading cookies here also makes every page "dynamic", which the per-request CSP nonce needs.
  return (
    <html lang={locale} data-theme={theme} className={font.variable}>
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}