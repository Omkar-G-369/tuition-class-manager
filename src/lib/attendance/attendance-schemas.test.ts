import { expect, it } from 'vitest';
import { parseAttendanceDate, parseAttendanceEntries } from './attendance-schemas';
it('validates dates and attendance entries', () => {
  expect(parseAttendanceDate('2026-12-29')).toBe('2026-12-29');
  expect(parseAttendanceDate('2026-02-30')).toBeNull();
  expect(parseAttendanceDate('bad')).toBeNull();
  expect(parseAttendanceEntries([{ enrollment_id: 'bad', status: 'present' }])).toBeNull();
  expect(parseAttendanceEntries([])).toBeNull();
});
