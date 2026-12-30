'use server';
// Server actions: functions that run on the server when a form is submitted.
// A form button posts here, the cookie is saved, and the page redraws in the new language or theme.
// Never trust the browser: the value is checked against the fixed list before anything is saved.
import { cookies } from 'next/headers';
import { LOCALE_COOKIE, THEME_COOKIE, preferenceCookieOptions } from '@/lib/preferences/preferences';
import { localeSchema, themeSchema } from '@/lib/preferences/preference-schemas';

export async function setLocale(formData: FormData): Promise<void> {
  const parsed = localeSchema.safeParse(formData.get('locale'));
  console.log("Checking parsed data", parsed.data)
  if (!parsed.success) return; // tampered value: do nothing
  (await cookies()).set(LOCALE_COOKIE, parsed.data, preferenceCookieOptions());
}

export async function setTheme(formData: FormData): Promise<void> {
  const parsed = themeSchema.safeParse(formData.get('theme'));
  if (!parsed.success) return;
  (await cookies()).set(THEME_COOKIE, parsed.data, preferenceCookieOptions());
}
