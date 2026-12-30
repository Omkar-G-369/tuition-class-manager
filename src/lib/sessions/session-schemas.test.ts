import { expect, it } from 'vitest';
import { parseSessionForm, parseSessionError, sessionDbErrorCode, weekdayLabel } from './session-schemas';
it('validates times, weekdays and names', () => {
  const valid = { name: ' Morning ', weekdays: ['2', '1', '2'], start: '07:00', end: '09:00' };
  expect(parseSessionForm(valid)).toEqual({ name: 'Morning', weekdays: [1, 2], start: '07:00', end: '09:00' });
  for (const change of [{ weekdays: [] }, { weekdays: ['8'] }, { end: '' }, { end: '06:00' }, { start: '25:00' }, { name: '\nBad' }])
    expect(parseSessionForm({ ...valid, ...change })).toBeNull();
  expect(parseSessionForm({ ...valid, start: '', end: '' })?.start).toBeNull();
  expect(sessionDbErrorCode({ code: '23P01' })).toBe('overlap');
  expect(parseSessionError('bad')).toBeNull();
  expect(weekdayLabel(1, 'en')).toBe('Mon');
});
