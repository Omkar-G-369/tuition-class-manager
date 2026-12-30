// Pure rules for managing one teacher: which batches they may see, and removing them.
import { parseUuid } from '../shared/ids';

const MAX_BATCHES = 200;

/**
 * The ticked boxes arrive as a list of strings. Every one must be a real UUID. One bad value rejects the
 * whole list (null) instead of silently dropping it, because a tampered form should not half-work.
 * Duplicates are removed.
 */
export function parseBatchSelection(values: unknown): string[] | null {
  if (!Array.isArray(values) || values.length > MAX_BATCHES) return null;
  const ids: string[] = [];
  for (const v of values) {
    const id = parseUuid(v);
    if (!id) return null;
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

/** What to add and what to remove so that `current` becomes `wanted`. */
export function diffAssignments(current: readonly string[], wanted: readonly string[]) {
  const have = new Set(current);
  const want = new Set(wanted);
  return {
    toAdd: [...want].filter((id) => !have.has(id)),
    toRemove: [...have].filter((id) => !want.has(id)),
  };
}

export type TeacherDbError = 'not_signed_in' | 'not_allowed' | 'not_found' | 'unknown';

// remove_teacher: 28000 not signed in, 42501 not the owner, P0002 no such active teacher (already removed, or an owner).
export function removeTeacherErrorCode(error: { code?: string } | null | undefined): TeacherDbError {
  switch (error?.code) {
    case '28000':
      return 'not_signed_in';
    case '42501':
      return 'not_allowed';
    case 'P0002':
      return 'not_found';
    default:
      return 'unknown';
  }
}

// Pages read ?error=... from the address bar, which anyone can edit. Only these are ever shown.
export type TeacherFormError = 'not_allowed' | 'not_found' | 'batch_invalid' | 'unknown';
const FORM_ERRORS: readonly string[] = ['not_allowed', 'not_found', 'batch_invalid', 'unknown'];

export function parseTeacherFormError(value: unknown): TeacherFormError | null {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === 'string' && FORM_ERRORS.includes(first) ? (first as TeacherFormError) : null;
}

/** ?saved=1 is the only value that shows the "saved" note. */
export function parseSaved(value: unknown): boolean {
  const first = Array.isArray(value) ? value[0] : value;
  return first === '1';
}
