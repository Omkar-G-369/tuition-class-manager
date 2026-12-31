import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { THEME_COOKIE } from "@/lib/preferences/preferences";
import { parseTheme } from "@/lib/preferences/preference-schemas";
import localFont from "next/font/local";
import "./globals.css";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { NavigationProgress } from "@/components/NavigationProgress";
import { Suspense } from "react";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

const geist = localFont({
  src: "./fonts/geist-latin.woff2",
  variable: "--font-geist",
  display: "swap",
  weight: "100 900",
  fallback: ["Arial"],
});

export const metadata: Metadata = {
  title: { default: "ClassPro", template: "%s | ClassPro" },
  description: "Class management for tuition teachers",
  // This app holds children's data: ask search engines never to list it.
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, title: "ClassPro", statusBarStyle: "default" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f6f2" },
    { media: "(prefers-color-scheme: dark)", color: "#11161c" },
  ],
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const locale = await getLocale();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  // Reading cookies here also makes every page "dynamic", which the per-request CSP nonce needs.
  return (
    <html lang={locale} data-theme={theme} className={geist.variable}>
      <body>
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <NextIntlClientProvider>
          <ToastProvider>{children}</ToastProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
