// Language and theme preferences live in two small cookies.
// They are not secrets, but they are still validated on every read: a cookie is user input.
import { DEFAULT_LOCALE, type Locales } from './preference-schemas';

export const LOCALE_COOKIE = 'cp_locale';
export const THEME_COOKIE = 'cp_theme';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function preferenceCookieOptions() {
  return {
    httpOnly: true, // only the server reads these, so JavaScript in the page never needs them
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production', // https only when deployed; localhost is plain http
    path: '/',
    maxAge: ONE_YEAR_SECONDS,
  };
}

/**
 * First visit (no cookie yet): pick the language the phone asks for.
 * "mr-IN,hi;q=0.8,en;q=0.5" -> "mr". Browsers list their preferred language first, so the order is used and q values ignored.
 */
export function localeFromAcceptLanguage(header: string | null | undefined): Locales {
  if (!header) return DEFAULT_LOCALE;
  for (const part of header.slice(0, 200).split(',')) {
    const base = (part.split(';')[0] ?? '').trim().toLowerCase().split('-')[0];
    if (base === 'mr' || base === 'hi' || base === 'en') return base;
  }
  return DEFAULT_LOCALE;
}
