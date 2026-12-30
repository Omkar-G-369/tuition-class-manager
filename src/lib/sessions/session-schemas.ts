import { z } from 'zod';
import { NO_CONTROL_CHARS } from '../shared/text-Rules';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const schema = z.object({
  name: z.string().regex(NO_CONTROL_CHARS).trim().min(1).max(40),
  weekdays: z.array(z.string().regex(/^[1-7]$/)).min(1).max(7),
  start: z.string(), end: z.string(),
}).strict().refine(v => (!v.start && !v.end) ||
  (time.safeParse(v.start).success && time.safeParse(v.end).success && v.end > v.start));

export function parseSessionForm(input: unknown) {
  const result = schema.safeParse(input);
  if (!result.success) return null;
  const { name, weekdays, start, end } = result.data;
  return { name, weekdays: [...new Set(weekdays.map(Number))].sort((a, b) => a - b), start: start || null, end: end || null };
}
const codes = ['name_taken', 'invalid', 'overlap', 'too_many', 'last_session', 'not_allowed', 'unknown'] as const;
export function sessionDbErrorCode(error: { code?: string } | null | undefined) {
  switch (error?.code) {
    case '23505': return 'name_taken';
    case '23514': case '22023': return 'invalid';
    case '23P01': return 'overlap';
    case '54000': return 'too_many';
    case '55006': return 'last_session';
    case '42501': return 'not_allowed';
    default: return 'unknown';
  }
}
export function parseSessionError(value: unknown) {
  return codes.find(code => code === (Array.isArray(value) ? value[0] : value)) ?? null;
}
export function parseSessionSaved(value: unknown) {
  return (Array.isArray(value) ? value[0] : value) === '1';
}
export function weekdayLabel(day: number, locale: string) {
  return new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2024, 0, day)));
}
