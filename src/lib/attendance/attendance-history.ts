// Pure rules for a student's attendance history. No database, no React: easy to test.

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'leave';
export type HistoryRow = { on_date: string; session_id: string; status: string };

export const HISTORY_ROW_LIMIT = 500; // one month of one student: far below this in real life
export const EARLIEST_MONTH = '2000-01';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** "2027-01" from the address bar -> a safe month, or the fallback. Never a future month, never before 2000. */
export function parseHistoryMonth(value: unknown, todayIso: string): string {
  const current = todayIso.slice(0, 7);
  const first = Array.isArray(value) ? value[0] : value;
  if (typeof first !== 'string' || !MONTH.test(first)) return current;
  if (first > current || first < EARLIEST_MONTH) return current;
  return first;
}

/** First and last day of a month, as YYYY-MM-DD (the last day is the real last day: 28, 29, 30 or 31). */
export function monthBounds(month: string): { start: string; end: string } {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); // day 0 of the NEXT month = last day of this one
  return { start: `${month}-01`, end: `${month}-${String(last).padStart(2, '0')}` };
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export type Summary = { present: number; absent: number; late: number; leave: number; percent: number | null };

/**
 * Attendance percent = (present + late) / (present + late + absent).
 * "Leave" (an approved absence) is left out of BOTH sides, so it neither helps nor hurts.
 * No countable marks at all -> null (show a dash, never 0% or 100%).
 * Rows with an unknown status are ignored.
 */
export function summarize(rows: readonly HistoryRow[]): Summary {
  const s = { present: 0, absent: 0, late: 0, leave: 0 };
  for (const r of rows) {
    if (r.status === 'present' || r.status === 'absent' || r.status === 'late' || r.status === 'leave') s[r.status]++;
  }
  const counted = s.present + s.late + s.absent;
  return { ...s, percent: counted === 0 ? null : Math.round(((s.present + s.late) / counted) * 100) };
}

export type DayGroup = { date: string; rows: HistoryRow[] };

/** Newest day first; inside a day, in the order the sessions are given (sessionOrder), unknown sessions last. */
export function groupByDate(rows: readonly HistoryRow[], sessionOrder: readonly string[]): DayGroup[] {
  const byDate = new Map<string, HistoryRow[]>();
  for (const r of rows) {
    const list = byDate.get(r.on_date) ?? [];
    list.push(r);
    byDate.set(r.on_date, list);
  }
  const rank = (id: string) => {
    const i = sessionOrder.indexOf(id);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return [...byDate.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0))
    .map(([date, list]) => ({ date, rows: [...list].sort((a, b) => rank(a.session_id) - rank(b.session_id)) }));
}
