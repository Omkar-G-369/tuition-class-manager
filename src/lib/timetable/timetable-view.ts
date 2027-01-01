// Pure helpers for showing the weekly timetable. No database, no React: easy to test.
// Weekdays are numbered like the database: 1 = Monday ... 7 = Sunday. All times are Asia/Kolkata.

export type SlotView = {
  id: string;
  weekday: number;
  start_time: string; // "17:00:00"
  end_time: string;
  subject_id: string;
  teacher_id: string | null;
  group_id: string | null;
  session_id: string;
  batch_id: string;
};

export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
const IST_OFFSET_MS = 330 * 60 * 1000;

/** Today's weekday (1..7) and minutes since midnight, in India. */
export function istNow(now: Date): { weekday: number; minutes: number } {
  const t = new Date(now.getTime() + IST_OFFSET_MS); // shift, then read with the UTC getters
  const js = t.getUTCDay(); // 0 = Sunday
  return { weekday: js === 0 ? 7 : js, minutes: t.getUTCHours() * 60 + t.getUTCMinutes() };
}

/** "17:30:00" or "17:30" -> 1050. Returns null for anything else. */
export function minutesOfTime(value: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(value);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

const clean = (s: string) => s.replace(/\s/g, ' '); // newer ICU uses a narrow no-break space before "PM"

/** "17:00:00" -> "5:00 PM" (localised: Marathi and Hindi digits for mr/hi). */
export function formatSlotTime(value: string, locale: string): string {
  const mins = minutesOfTime(value);
  if (mins === null) return '';
  try {
    const d = new Date(Date.UTC(2024, 0, 1, Math.floor(mins / 60), mins % 60));
    return clean(new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).format(d));
  } catch {
    const h = Math.floor(mins / 60);
    return `${h % 12 === 0 ? 12 : h % 12}:${String(mins % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  }
}

export function formatSlotRange(start: string, end: string, locale: string): string {
  return `${formatSlotTime(start, locale)} – ${formatSlotTime(end, locale)}`;
}

/** Localised weekday name for 1..7 ("Mon" / "सोम"). 1 January 2024 was a Monday. */
export function weekdayName(weekday: number, locale: string, width: 'short' | 'long' = 'short'): string {
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) return '';
  try {
    return new Intl.DateTimeFormat(locale, { weekday: width, timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, weekday)));
  } catch {
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][weekday - 1] ?? '';
  }
}

/** Earlier first; same start -> shorter first; then id, so the order never jumps between page loads. */
export function sortSlots<T extends Pick<SlotView, 'weekday' | 'start_time' | 'end_time' | 'id'>>(slots: readonly T[]): T[] {
  return [...slots].sort(
    (a, b) =>
      a.weekday - b.weekday ||
      a.start_time.localeCompare(b.start_time) ||
      a.end_time.localeCompare(b.end_time) ||
      a.id.localeCompare(b.id),
  );
}

/** A Map with every weekday 1..7 (empty list when nothing is planned), each list sorted by time. */
export function groupByWeekday<T extends Pick<SlotView, 'weekday' | 'start_time' | 'end_time' | 'id'>>(slots: readonly T[]): Map<number, T[]> {
  const map = new Map<number, T[]>(WEEKDAYS.map((d) => [d, []]));
  for (const s of sortSlots(slots)) map.get(s.weekday)?.push(s);
  return map;
}

/** Group filter: null = everything. A group shows its own slots AND the slots for everyone. */
export function filterByGroup<T extends Pick<SlotView, 'group_id'>>(slots: readonly T[], groupId: string | null): T[] {
  if (groupId === null) return [...slots];
  return slots.filter((s) => s.group_id === null || s.group_id === groupId);
}

/** True while the slot is running now (start included, end excluded). */
export function isInProgress(slot: Pick<SlotView, 'weekday' | 'start_time' | 'end_time'>, now: { weekday: number; minutes: number }): boolean {
  if (slot.weekday !== now.weekday) return false;
  const s = minutesOfTime(slot.start_time);
  const e = minutesOfTime(slot.end_time);
  return s !== null && e !== null && s <= now.minutes && now.minutes < e;
}

/** Weekdays that have at least one slot (for the dot under a day tab). */
export function daysWithSlots(slots: readonly Pick<SlotView, 'weekday'>[]): Set<number> {
  return new Set(slots.map((s) => s.weekday));
}

export const ACCENT_COUNT = 6;
/** A stable colour number 0..5 for a subject, from its id (FNV-1a hash). The same subject always gets the same colour. */
export function subjectAccent(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h % ACCENT_COUNT;
}

/** The weekday to open first: a valid ?day= value, else today. */
export function pickDay(param: unknown, today: number): number {
  const raw = Array.isArray(param) ? param[0] : param;
  return typeof raw === 'string' && /^[1-7]$/.test(raw) ? Number(raw) : today;
}
