import { parseAttendanceDate } from '../attendance/attendance-schemas';

export function sessionWeekday(date: string) {
  if (!parseAttendanceDate(date)) return null;
  return (new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7 + 1;
}
export function splitSessions<T extends { weekdays: number[] }>(sessions: T[], date: string) {
  const day = sessionWeekday(date);
  return {
    today: sessions.filter(s => day !== null && s.weekdays.includes(day)),
    other: sessions.filter(s => day === null || !s.weekdays.includes(day)),
  };
}
