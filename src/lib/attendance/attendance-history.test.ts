import { describe, expect, it } from 'vitest';
import { groupByDate, monthBounds, parseHistoryMonth, shiftMonth, summarize } from './attendance-history';

const TODAY = '2027-01-02';

describe('parseHistoryMonth', () => {
  it('accepts a past or current month', () => {
    expect(parseHistoryMonth('2026-11', TODAY)).toBe('2026-11');
    expect(parseHistoryMonth('2027-01', TODAY)).toBe('2027-01');
  });
  it('falls back to the current month for anything else', () => {
    for (const v of ['2027-02', '1999-12', '2026-13', '2026-00', '2026-1', '2026-11-01', '', 'x', null, undefined, 5, '2026-11 ', '../x'])
      expect(parseHistoryMonth(v, TODAY), String(v)).toBe('2027-01');
  });
  it('uses the first value when given twice', () => {
    expect(parseHistoryMonth(['2026-10', '2026-09'], TODAY)).toBe('2026-10');
  });
  it('allows the earliest month', () => {
    expect(parseHistoryMonth('2000-01', TODAY)).toBe('2000-01');
  });
});

describe('monthBounds', () => {
  it('knows the real last day', () => {
    expect(monthBounds('2027-01')).toEqual({ start: '2027-01-01', end: '2027-01-31' });
    expect(monthBounds('2026-11')).toEqual({ start: '2026-11-01', end: '2026-11-30' });
    expect(monthBounds('2027-02').end).toBe('2027-02-28');
    expect(monthBounds('2028-02').end).toBe('2028-02-29'); // leap year
    expect(monthBounds('2026-12').end).toBe('2026-12-31');
  });
});

describe('shiftMonth', () => {
  it('moves across year ends', () => {
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-05', 0)).toBe('2026-05');
    expect(shiftMonth('2026-05', -12)).toBe('2025-05');
  });
});

const row = (status: string, on_date = '2027-01-01', session_id = 's1') => ({ on_date, session_id, status });

describe('summarize', () => {
  it('counts each status', () => {
    const s = summarize([row('present'), row('present'), row('absent'), row('late'), row('leave')]);
    expect(s).toMatchObject({ present: 2, absent: 1, late: 1, leave: 1 });
  });
  it('percent counts present and late, and leaves "leave" out of both sides', () => {
    // present 2 + late 1 = 3 attended, absent 1 -> 3/4 = 75; the leave must not change it
    expect(summarize([row('present'), row('present'), row('late'), row('absent'), row('leave'), row('leave')]).percent).toBe(75);
  });
  it('rounds to a whole number', () => {
    expect(summarize([row('present'), row('absent'), row('absent')]).percent).toBe(33);
    expect(summarize([row('present'), row('present'), row('absent')]).percent).toBe(67);
  });
  it('is null when nothing can be counted', () => {
    expect(summarize([]).percent).toBeNull();
    expect(summarize([row('leave'), row('leave')]).percent).toBeNull();
  });
  it('is 0 when only absences, 100 when only presence', () => {
    expect(summarize([row('absent')]).percent).toBe(0);
    expect(summarize([row('present'), row('late')]).percent).toBe(100);
  });
  it('ignores unknown statuses', () => {
    const s = summarize([row('present'), row('banana'), row('')]);
    expect(s).toMatchObject({ present: 1, absent: 0, late: 0, leave: 0, percent: 100 });
  });
});

describe('groupByDate', () => {
  it('puts the newest day first', () => {
    const g = groupByDate([row('present', '2027-01-01'), row('absent', '2027-01-03'), row('late', '2027-01-02')], ['s1']);
    expect(g.map(x => x.date)).toEqual(['2027-01-03', '2027-01-02', '2027-01-01']);
  });
  it('keeps the session order inside a day and puts unknown sessions last', () => {
    const g = groupByDate([row('present', '2027-01-01', 'x'), row('absent', '2027-01-01', 's2'), row('late', '2027-01-01', 's1')], ['s1', 's2']);
    expect(g[0]?.rows.map(r => r.session_id)).toEqual(['s1', 's2', 'x']);
  });
  it('groups several rows of the same day together', () => {
    const g = groupByDate([row('present', '2027-01-01', 's1'), row('absent', '2027-01-01', 's2')], ['s1', 's2']);
    expect(g).toHaveLength(1);
    expect(g[0]?.rows).toHaveLength(2);
  });
  it('is empty for no rows', () => {
    expect(groupByDate([], [])).toEqual([]);
  });
});
