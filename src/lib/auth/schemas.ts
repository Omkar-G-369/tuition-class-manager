import { z } from "zod";

export const LOCALES = ['en', 'mr', 'hi'] as const;
export const THEMES = ['light', 'dark', 'system'] as const;
export type Locales = (typeof LOCALES)[number];
export type Themes = (typeof THEMES)[number];
export const DEFAULT_LOCALE: Locales = 'en';
export const DEFAULT_THEMES: Themes = 'system';

export const localeSchema = z.enum(LOCALES);
export const themeSchema = z.enum(THEMES);

export const LOCALE_NAMES: Record<Locales, string> = { mr: 'मराठी', hi: 'हिन्दी', en: 'English' };

export function parseLocale(value: unknown): Locales {
    const r = localeSchema.safeParse(value);

    return r.success ? r.data : DEFAULT_LOCALE
}

export function parseTheme(value: unknown): Themes {
    const r = themeSchema.safeParse(value);

    return r.success ? r.data : DEFAULT_THEMES
}

const NO_CONTROL_CHARS = /^[^\u0000-\u001F\u007F-\u009F]*$/;

export const createClassSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(1, "name_required")
            .max(120, "name_too_long")
            .regex(NO_CONTROL_CHARS, "name_invalid")
    })
    .strict();

export type CreateClassInput = z.infer<typeof createClassSchema>;

export type FieldErrorCode = 'name_required' | 'name_too_long' | 'name_invalid';
export type ParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; errors: Partial<Record<'name' | 'form', FieldErrorCode>> };

const NAME_CODES = new Set<string>(['name_required', 'name_too_long', 'name_invalid']);

export function parseCreateClass(raw: unknown): ParseResult<CreateClassInput> {
  const result = createClassSchema.safeParse(raw);
  if (result.success) return { ok: true, data: result.data };

  const errors: Partial<Record<'name' | 'form', FieldErrorCode>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (field === 'name') {
      errors.name ??= NAME_CODES.has(issue.message) ? (issue.message as FieldErrorCode) : 'name_invalid';
    } else errors.form ??= 'name_invalid'; // unexpected extra field: treat as a bad request
  }
  return { ok: false, errors };
}

// Query parameters Supabase/Google send to /auth/callback. Only the shape is checked here;
// the code itself is verified by Supabase when exchanged. "next" goes through safeNextPath.
export const authCallbackParamsSchema = z.object({
  code: z
    .string()
    .min(8)
    .max(2048)
    .regex(/^[A-Za-z0-9._~-]+$/),
});

export function parseAuthCode(value: unknown): string | null {
  const r = authCallbackParamsSchema.safeParse({ code: value });
  return r.success ? r.data.code : null;
}


