import { z } from 'zod';
import { parseUuid } from '../shared/ids';

// Every id and number that comes from a form is untrusted. Only exact shapes get through.

export const parseSlotTime = (value: unknown) => {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  return value + ':00';
};

export const parseSlotId = parseUuid;
export const parseBatchId = parseUuid;

/** "1".."7" (Monday..Sunday) as a number, or null. Whitespace, "01", "1.0", "" and null are refused. */
export const parseWeekday = (value: unknown): number | null => {
  const n = typeof value === 'string' && /^[1-7]$/.test(value) ? Number(value) : typeof value === 'number' ? value : NaN;
  return Number.isInteger(n) && n >= 1 && n <= 7 ? n : null;
};

const idField = z.string().refine((v) => parseUuid(v) !== null);
const optionalId = z.union([z.literal(''), idField]);

export function parseSlotForm(value: unknown, multiple: boolean) {
  const schema = z
    .object({
      sessionId: idField,
      // weekdays arrive as text from the form; each one must be exactly "1".."7" (no coercion tricks)
      weekdays: z
        .array(z.union([z.string(), z.number()]).transform((v) => parseWeekday(v)).refine((v): v is number => v !== null))
        .min(1)
        .max(multiple ? 7 : 1),
      start: z.string(),
      end: z.string(),
      subjectId: idField,
      teacherId: optionalId,
      groupId: optionalId,
    })
    .strict();
  const result = schema.safeParse(value);
  if (!result.success) return null;
  const start = parseSlotTime(result.data.start);
  const end = parseSlotTime(result.data.end);
  if (!start || !end || start >= end) return null; // "HH:MM:SS" strings compare correctly as text
  if (new Set(result.data.weekdays).size !== result.data.weekdays.length) return null;
  return {
    sessionId: result.data.sessionId,
    subjectId: result.data.subjectId,
    weekdays: result.data.weekdays,
    start,
    end,
    teacherId: result.data.teacherId || null,
    groupId: result.data.groupId || null,
  };
}

/** Maps a database error to one of our own codes. The raw database text is never shown to a person. */
export function timetableDbError(error: { code?: string; message?: string } | null) {
  const code = error?.code;
  const message = error?.message ?? '';
  if (code === '23P01') return message.includes('teacher is busy') ? 'teacher_busy' : 'overlap';
  if (code === '22023') {
    if (message.includes('invalid session')) return 'invalid_session';
    if (message.includes('weekday is not')) return 'invalid_weekday';
    if (message.includes('outside the session')) return 'outside_session';
    if (message.includes('invalid subject')) return 'invalid_subject';
    if (message.includes('invalid group')) return 'invalid_group';
    if (message.includes('invalid teacher')) return 'invalid_teacher';
  }
  if (code === '23514' || code === '22P02') return 'invalid_input';
  if (code === '54000') return 'limit_reached';
  if (code === '55006') return 'in_use';
  if (code === '23505') return 'name_taken';
  if (code === '42501') return 'not_allowed';
  if (code === '28000') return 'not_signed_in';
  return 'unknown';
}

export const TIMETABLE_ERROR_CODES = [
  'teacher_busy', 'overlap', 'invalid_session', 'invalid_weekday', 'outside_session', 'invalid_subject', 'invalid_group', 'nothing_to_copy',
  'invalid_teacher', 'invalid_input', 'limit_reached', 'in_use', 'name_taken', 'not_allowed', 'not_signed_in', 'unknown',
] as const;
export type TimetableErrorCode = (typeof TIMETABLE_ERROR_CODES)[number];

/** For ?error= in the address bar: only our own codes are accepted, anything else is ignored. */
export function parseTimetableError(v: unknown): TimetableErrorCode | null {
  const x = Array.isArray(v) ? v[0] : v;
  return TIMETABLE_ERROR_CODES.find((c) => c === x) ?? null;
}
