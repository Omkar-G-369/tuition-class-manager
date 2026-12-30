export type CreateStudentResult =
    | { status: 'created'; enrollmentId: string; studentCode: string }
    | { status: 'duplicate'; names: string[] }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STUDENT_CODE = /^CP-[2-9A-HJKMNP-Z]{5}-[2-9A-HJKMNP-Z]{5}$/;

export const parseCreateStudentResult = (data: unknown) : CreateStudentResult | null => {
    if(typeof data !== 'object' || data === null) return null;

    const d = data as Record<string, unknown>;

    if(d.status === 'created') {
        if(typeof d.enrollment_id !== 'string' || !UUID.test(d.enrollment_id)) return null;
        if(typeof d.student_code  !== 'string' || !STUDENT_CODE.test(d.student_code)) return null;

        return { status: 'created', enrollmentId: d.enrollment_id, studentCode: d.student_code }
    }

    if(d.status === 'duplicate_warning') {
        if(!Array.isArray(d.matches)) return null;

        const names = d.matches
            .map((m) => (typeof m === 'object' && m !== null ? (m as Record<string, unknown>).name: undefined))
            .filter((n): n is string => typeof n === 'string')
            .slice(0, 5);

        return { status: 'duplicate', names: names }
    }

    return null;
} 

export type StudentDbError = 'not_signed_in' | 'not_allowed' | 'invalid_input' | 'unknown';

// 28000 = not signed in, 42501 = refused (not the owner), 22023 = the database refused the values.
export function studentDbErrorCode(error: { code?: string } | null | undefined): StudentDbError {
  switch (error?.code) {
    case '28000':
      return 'not_signed_in';
    case '42501':
      return 'not_allowed';
    case '22023':
      return 'invalid_input';
    default:
      return 'unknown';
  }
}