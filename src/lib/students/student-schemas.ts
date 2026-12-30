import { z } from 'zod';
import { NO_CONTROL_CHARS } from '../shared/text-Rules';

export const CONSENT_TEXT_VERSION = 'v1-draft-2026-12';

const PHONE_CHARS = /^[0-9+() -]{7,20}$/;
const digitCount = (s: string) => s.replace(/\D/g, '').length;

export const studentSchema = z
    .object({
        name: z.string().trim().min(1, "required").max(120, "too_long").regex(NO_CONTROL_CHARS, "invalid"),
        parentName: z.string().trim().max(120, "too_long").regex(NO_CONTROL_CHARS, "invalid").optional(),
        parentPhone: z
        .string()
        .trim()
        .regex(PHONE_CHARS, 'invalid')
        .refine((p) => digitCount(p) >= 7 && digitCount(p) <= 15, 'invalid')
        .optional(),

        batchId: z.string().uuid('invalid').optional(),
        groupId: z.string().uuid('invalid').optional(),
        consent: z.literal(true, { message: 'required' }),
    })
    .strict()

export type StudentInput = Omit<z.infer<typeof studentSchema>, 'consent'>;

export type StudentErrorCode =
  | 'name_required' | 'name_too_long' | 'name_invalid'
  | 'parent_name_too_long' | 'parent_name_invalid'
  | 'parent_phone_invalid'
  | 'batch_invalid' | 'group_invalid'
  | 'consent_required';


export type StudentParseResult = { ok: false; error: StudentErrorCode } | { ok: true; data: StudentInput };

const blankToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);

export function parseStudent(raw: unknown): StudentParseResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ok: false, error: 'name_required' };
  const r = raw as Record<string, unknown>;
  const input: Record<string, unknown> = { ...r };
  for (const key of ['parentName', 'parentPhone', 'batchId', 'groupId']) input[key] = blankToUndefined(r[key]);
  // Only an explicit "on" counts as agreement. Anything else (missing, "off", "true", 1) is a no.
  input.consent = r.consent === 'on' ? true : false;

  const result = studentSchema.safeParse(input);
  if (result.success) {
    const { consent: _consent, ...rest } = result.data;
    return { ok: true, data: Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) as StudentInput };
  }

  const issue = result.error.issues[0];
  const field = issue?.path[0];
  const reason = issue?.message;
  switch (field) {
    case 'name':
      return { ok: false, error: reason === 'required' ? 'name_required' : reason === 'too_long' ? 'name_too_long' : 'name_invalid' };
    case 'parentName':
      return { ok: false, error: reason === 'too_long' ? 'parent_name_too_long' : 'parent_name_invalid' };
    case 'parentPhone':
      return { ok: false, error: 'parent_phone_invalid' };
    case 'batchId':
      return { ok: false, error: 'batch_invalid' };
    case 'groupId':
      return { ok: false, error: 'group_invalid' };
    case 'consent':
      return { ok: false, error: 'consent_required' };
    default:
      return { ok: false, error: 'name_invalid' }; // an unexpected extra field: treat as a bad request
  }
}

