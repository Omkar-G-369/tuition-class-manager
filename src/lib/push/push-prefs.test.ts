import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, parsePushPrefs, prefsFromRow } from './push-prefs';

describe('parsePushPrefs', () => {
  it('accepts three booleans', () => {
    expect(parsePushPrefs({ attendance: false, joined: true, assigned: false })).toEqual({ attendance: false, joined: true, assigned: false });
  });
  it('refuses strings, numbers, missing or extra keys, arrays and null', () => {
    for (const v of [
      { attendance: 'true', joined: true, assigned: true },
      { attendance: 1, joined: true, assigned: true },
      { attendance: true, joined: true },
      { attendance: true, joined: true, assigned: true, extra: true },
      { attendance: null, joined: true, assigned: true },
      { attendance: true, joined: 'yes', assigned: true },
      { attendance: true, joined: true, assigned: 1 },
      [true, true, true], null, undefined, 'x',
    ]) expect(parsePushPrefs(v), JSON.stringify(v)).toBeNull();
  });
});

describe('prefsFromRow', () => {
  it('reads the database row', () => {
    expect(prefsFromRow({ attendance_saved: false, teacher_joined: true, assigned_to_you: false })).toEqual({ attendance: false, joined: true, assigned: false });
  });
  it('no row means everything on', () => {
    expect(prefsFromRow(null)).toEqual(DEFAULT_PREFS);
    expect(prefsFromRow(undefined)).toEqual(DEFAULT_PREFS);
  });
  it('a broken value means on, never off', () => {
    expect(prefsFromRow({ attendance_saved: 'no', teacher_joined: 0 })).toEqual(DEFAULT_PREFS);
  });
  it('does not hand out the shared default object', () => {
    const a = prefsFromRow(null);
    a.attendance = false;
    expect(DEFAULT_PREFS.attendance).toBe(true);
  });
});
