import { z } from 'zod';
import { parseUuid } from '../shared/ids';

export function parseAttendanceDate(value: unknown) {
  const result = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).safeParse(value);
  if (!result.success) return null;
  const date = new Date(result.data + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === result.data ? result.data : null;
}
export function todayIST() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date());
}
const entries = z.array(z.object({
  enrollment_id: z.string().uuid(), status: z.enum(['present', 'absent', 'late', 'leave']),
}).strict()).min(1).max(200);
export function parseAttendanceEntries(value: unknown) {
  const result = entries.safeParse(value);
  return result.success && new Set(result.data.map(x => x.enrollment_id)).size === result.data.length ? result.data : null;
}
export function readAttendanceEntries(data: FormData) {
  const ids = data.getAll('studentId');
  if (ids.length > 200 || new Set(ids).size !== ids.length || ids.some(id => !parseUuid(id))) return null;
  if (ids.some(id => data.getAll(`status_${id}`).length !== 1)) return null;
  return parseAttendanceEntries(ids.flatMap(id => {
    const status = data.get(`status_${id}`);
    return status === '' || status === null ? [] : [{ enrollment_id: id, status }];
  }));
}
export function parseAttendanceError(value: unknown) {
  const first = Array.isArray(value) ? value[0] : value;
  return first === 'invalid' || first === 'not_allowed' || first === 'unknown' ? first : null;
}
