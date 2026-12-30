import { z } from 'zod';
import { NO_CONTROL_CHARS } from '../shared/text-Rules';

const schema = z.object({
  name: z.string().trim().min(1, 'name_required').max(80, 'name_too_long').regex(NO_CONTROL_CHARS, 'name_invalid'),
  phone: z.string().trim().nullable().refine(
    value => value === null || (/^[0-9+() -]{7,20}$/.test(value) && value.replace(/\D/g, '').length >= 7 && value.replace(/\D/g, '').length <= 15),
    'phone_invalid',
  ).optional().transform(value => value ?? null),
}).strict();

export type ProfileError = 'name_required' | 'name_too_long' | 'name_invalid' | 'phone_invalid';
export function parseProfile(raw: unknown):
  { ok: true; data: { name: string; phone: string | null } } | { ok: false; error: ProfileError } {
  const input = typeof raw === 'object' && raw !== null && !Array.isArray(raw) && 'phone' in raw
    ? { ...raw, phone: typeof raw.phone === 'string' && raw.phone.trim() === '' ? null : raw.phone }
    : raw;
  const result = schema.safeParse(input);
  if (result.success) return { ok: true, data: result.data };
  const issue = result.error.issues[0];
  if (issue?.path[0] === 'phone') return { ok: false, error: 'phone_invalid' };
  if (issue?.path[0] === 'name' && ['name_required', 'name_too_long', 'name_invalid'].includes(issue.message))
    return { ok: false, error: issue.message as ProfileError };
  return { ok: false, error: 'name_invalid' };
}
