import { expect, it } from 'vitest';
import { sessionWeekday, splitSessions } from './session-today';
it('uses the date string and ISO weekdays', () => {
  expect(sessionWeekday('2026-12-28')).toBe(1);
  expect(sessionWeekday('bad')).toBeNull();
  expect(splitSessions([{ weekdays: [1] }, { weekdays: [2] }], '2026-12-28'))
    .toEqual({ today: [{ weekdays: [1] }], other: [{ weekdays: [2] }] });
});
