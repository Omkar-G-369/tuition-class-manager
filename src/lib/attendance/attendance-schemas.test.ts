import { expect, it } from 'vitest';
import { parseAttendanceDate, parseAttendanceEntries, readAttendanceEntries } from './attendance-schemas';
it('validates dates and attendance entries', () => {
  expect(parseAttendanceDate('2026-12-29')).toBe('2026-12-29');
  expect(parseAttendanceDate('2026-02-30')).toBeNull();
  expect(parseAttendanceDate('bad')).toBeNull();
  expect(parseAttendanceEntries([{ enrollment_id: 'bad', status: 'present' }])).toBeNull();
  expect(parseAttendanceEntries([])).toBeNull();
});
it('rejects a whole submission with a missing or invalid status', () => {
  const id = '123e4567-e89b-12d3-a456-426614174000';
  const data = new FormData();
  data.set('studentId', id);
  expect(readAttendanceEntries(data)).toBeNull();
  data.set('status_' + id, 'wrong');
  expect(readAttendanceEntries(data)).toBeNull();
  data.set('status_' + id, 'present');
  expect(readAttendanceEntries(data)).toEqual([{ enrollment_id: id, status: 'present' }]);
});
