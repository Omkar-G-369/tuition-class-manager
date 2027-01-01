import { describe, expect, it } from 'vitest';
import {
  ACCENT_COUNT, daysWithSlots, filterByGroup, formatSlotRange, formatSlotTime, groupByWeekday, isInProgress,
  istNow, minutesOfTime, pickDay, sortSlots, subjectAccent, weekdayName, type SlotView,
} from './timetable-view';

const slot = (o: Partial<SlotView>): SlotView => ({
  id: 'a', weekday: 1, start_time: '17:00:00', end_time: '18:00:00', subject_id: 's', teacher_id: null, group_id: null, session_id: 'x', batch_id: 'b', ...o,
});

describe('istNow', () => {
  it('reads India time, not the server time', () => {
    // 2027-01-01 22:00 UTC = 2027-01-02 03:30 IST, a Saturday
    expect(istNow(new Date('2027-01-01T22:00:00Z'))).toEqual({ weekday: 6, minutes: 3 * 60 + 30 });
  });
  it('Sunday is 7, Monday is 1', () => {
    expect(istNow(new Date('2026-12-27T06:30:00Z')).weekday).toBe(7); // Sunday 12:00 IST
    expect(istNow(new Date('2026-12-28T06:30:00Z')).weekday).toBe(1); // Monday
  });
  it('rolls over at India midnight', () => {
    expect(istNow(new Date('2026-12-27T18:29:00Z'))).toEqual({ weekday: 7, minutes: 23 * 60 + 59 }); // Sunday 23:59 IST
    expect(istNow(new Date('2026-12-27T18:30:00Z'))).toEqual({ weekday: 1, minutes: 0 }); // Monday 00:00 IST
  });
});

describe('minutesOfTime', () => {
  it('parses with and without seconds', () => {
    expect(minutesOfTime('17:30:00')).toBe(1050);
    expect(minutesOfTime('17:30')).toBe(1050);
    expect(minutesOfTime('00:00')).toBe(0);
  });
  it('refuses junk', () => {
    for (const v of ['24:00', '7:00', '17:60', '', 'abc', '17:30:99']) expect(minutesOfTime(v), v).toBeNull();
  });
});

describe('formatting', () => {
  it('12-hour time in English', () => {
    expect(formatSlotTime('17:00:00', 'en')).toBe('5:00 PM');
    expect(formatSlotTime('00:05:00', 'en')).toBe('12:05 AM');
    expect(formatSlotTime('12:00:00', 'en')).toBe('12:00 PM');
    expect(formatSlotTime('09:30:00', 'en')).toBe('9:30 AM');
  });
  it('a range, and empty text for a bad time', () => {
    expect(formatSlotRange('17:00:00', '18:30:00', 'en')).toBe('5:00 PM – 6:30 PM');
    expect(formatSlotTime('nope', 'en')).toBe('');
  });
  it('works for Marathi and Hindi without crashing', () => {
    expect(formatSlotTime('17:00:00', 'mr').length).toBeGreaterThan(0);
    expect(formatSlotTime('17:00:00', 'hi').length).toBeGreaterThan(0);
    expect(formatSlotTime('17:00:00', 'not a locale !!').length).toBeGreaterThan(0);
  });
  it('weekday names', () => {
    expect(weekdayName(1, 'en')).toBe('Mon');
    expect(weekdayName(7, 'en')).toBe('Sun');
    expect(weekdayName(1, 'en', 'long')).toBe('Monday');
    expect(weekdayName(0, 'en')).toBe('');
    expect(weekdayName(8, 'en')).toBe('');
    expect(weekdayName(3, 'hi').length).toBeGreaterThan(0);
  });
});

describe('sorting and grouping', () => {
  const list = [
    slot({ id: 'c', weekday: 2, start_time: '09:00:00', end_time: '10:00:00' }),
    slot({ id: 'b', weekday: 1, start_time: '18:00:00', end_time: '19:00:00' }),
    slot({ id: 'a', weekday: 1, start_time: '17:00:00', end_time: '18:00:00' }),
    slot({ id: 'd', weekday: 1, start_time: '17:00:00', end_time: '17:30:00' }),
  ];
  it('sorts by day, then start, then end', () => {
    expect(sortSlots(list).map((s) => s.id)).toEqual(['d', 'a', 'b', 'c']);
  });
  it('orders by start time even when a later slot ends earlier', () => {
    const long = slot({ id: 'long', start_time: '09:00:00', end_time: '12:00:00' });
    const short = slot({ id: 'short', start_time: '10:00:00', end_time: '11:00:00' });
    expect(sortSlots([short, long]).map((s) => s.id)).toEqual(['long', 'short']);
  });
  it('does not change the list it was given', () => {
    const copy = list.map((s) => s.id);
    sortSlots(list);
    expect(list.map((s) => s.id)).toEqual(copy);
  });
  it('groups by weekday with all seven days present', () => {
    const g = groupByWeekday(list);
    expect([...g.keys()]).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(g.get(1)?.map((s) => s.id)).toEqual(['d', 'a', 'b']);
    expect(g.get(2)?.map((s) => s.id)).toEqual(['c']);
    expect(g.get(7)).toEqual([]);
  });
  it('knows which days have slots', () => {
    expect([...daysWithSlots(list)].sort()).toEqual([1, 2]);
  });
  it('ignores a slot with a weekday outside 1..7 instead of crashing', () => {
    expect(groupByWeekday([slot({ weekday: 9 })]).get(9)).toBe(undefined);
  });
});

describe('filterByGroup', () => {
  const list = [slot({ id: '1', group_id: null }), slot({ id: '2', group_id: 'semi' }), slot({ id: '3', group_id: 'non' })];
  it('null shows everything', () => {
    expect(filterByGroup(list, null).map((s) => s.id)).toEqual(['1', '2', '3']);
  });
  it('a group shows its slots and the slots for everyone', () => {
    expect(filterByGroup(list, 'semi').map((s) => s.id)).toEqual(['1', '2']);
    expect(filterByGroup(list, 'non').map((s) => s.id)).toEqual(['1', '3']);
    expect(filterByGroup(list, 'unknown').map((s) => s.id)).toEqual(['1']);
  });
});

describe('isInProgress', () => {
  const s = slot({ weekday: 1, start_time: '17:00:00', end_time: '18:00:00' });
  it('includes the start and excludes the end', () => {
    expect(isInProgress(s, { weekday: 1, minutes: 17 * 60 })).toBe(true);
    expect(isInProgress(s, { weekday: 1, minutes: 17 * 60 + 59 })).toBe(true);
    expect(isInProgress(s, { weekday: 1, minutes: 18 * 60 })).toBe(false);
    expect(isInProgress(s, { weekday: 1, minutes: 16 * 60 + 59 })).toBe(false);
  });
  it('only on its own weekday', () => {
    expect(isInProgress(s, { weekday: 2, minutes: 17 * 60 + 30 })).toBe(false);
  });
});

describe('subjectAccent', () => {
  it('is stable and within range', () => {
    const id = '3f2b8c1e-5d4a-4b7e-9a10-1c2d3e4f5a6b';
    expect(subjectAccent(id)).toBe(subjectAccent(id));
    for (let i = 0; i < 200; i++) {
      const a = subjectAccent(`id-${i}`);
      expect(a >= 0 && a < ACCENT_COUNT).toBe(true);
    }
  });
  it('spreads subjects over several colours', () => {
    const used = new Set(Array.from({ length: 60 }, (_, i) => subjectAccent(`subject-${i}`)));
    expect(used.size).toBe(ACCENT_COUNT);
  });
});

describe('pickDay', () => {
  it('uses a valid ?day=, else today', () => {
    expect(pickDay('3', 5)).toBe(3);
    expect(pickDay(['4', '2'], 5)).toBe(4);
    for (const v of ['0', '8', 'x', '', undefined, null, '1.5', '03']) expect(pickDay(v, 5), String(v)).toBe(5);
  });
});
