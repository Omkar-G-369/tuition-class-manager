import { z } from 'zod';
import { NO_CONTROL_CHARS } from '../shared/text-Rules';
import { parseUuid } from '../shared/ids';

const groupName = z.object({ name: z.string().regex(NO_CONTROL_CHARS).trim().min(1).max(40) }).strict();
export function parseGroupName(input: unknown) {
  const result = groupName.safeParse(input);
  return result.success ? { ok: true as const, name: result.data.name } : { ok: false as const, error: 'name_invalid' as const };
}
export const parseGroupId = parseUuid;
export function groupDbErrorCode(error: { code?: string } | null | undefined) {
  switch (error?.code) {
    case '23505': return 'name_taken';
    case '23514': case '22023': return 'name_invalid';
    case '54000': return 'too_many';
    case '55006': return 'in_use';
    case '42501': return 'not_allowed';
    default: return 'unknown';
  }
}
const errors = ['name_taken', 'name_invalid', 'too_many', 'in_use', 'not_allowed', 'unknown'] as const;
export function parseGroupFormError(value: unknown) {
  const first = Array.isArray(value) ? value[0] : value;
  return errors.find(error => error === first) ?? null;
}
