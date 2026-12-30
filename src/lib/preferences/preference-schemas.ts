import { z } from 'zod';

export const LOCALES = ['en', 'mr', 'hi'] as const;
export const THEMES = ['light', 'dark', 'system'] as const;
export const LOCALE_NAMES: Record<'en' |'mr' | 'hi', string> = {
    'en': "English",
    'mr': "मराठी",
    'hi': "हिन्दी"
}

export type Locales = (typeof LOCALES)[number];
export type Themes = (typeof THEMES)[number];

export const DEFAULT_LOCALE: Locales = 'en';
export const DEFAULT_THEMES: Themes = 'system';

export const localeSchema = z.enum(LOCALES)
export const themeSchema = z.enum(THEMES)

export const parseLocale = (value: unknown) : Locales => {
    const r = localeSchema.safeParse(value);
    return r.success ? r.data : DEFAULT_LOCALE
}

export const parseTheme = (value: unknown) : Themes => {
    const r = themeSchema.safeParse(value);
    return r.success ? r.data : DEFAULT_THEMES;
}
