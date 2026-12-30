import { describe, expect, it } from 'vitest';
import { isRemoveConfirmed, parseRemoveError, revokeDbErrorCode } from './student-remove';

describe('revokeDbErrorCode', () => {
  it('maps the known codes', () => {
    expect(revokeDbErrorCode({ code: '28000' })).toBe('not_signed_in');
    expect(revokeDbErrorCode({ code: '42501' })).toBe('not_allowed');
    expect(revokeDbErrorCode({ code: 'P0002' })).toBe('not_found');
  });
  for (const e of [{ code: '22023' }, { code: 'p0002' }, { code: '42501 ' }, { code: '' }, {}, null, undefined]) {
    it(`unknown for ${JSON.stringify(e)}`, () => {
      expect(revokeDbErrorCode(e)).toBe('unknown');
    });
  }
});

describe('parseRemoveError', () => {
  it('accepts only the two shown codes', () => {
    expect(parseRemoveError('not_allowed')).toBe('not_allowed');
    expect(parseRemoveError('unknown')).toBe('unknown');
    expect(parseRemoveError(['unknown', 'x'])).toBe('unknown');
  });
  for (const bad of ['', 'not_found', 'NOT_ALLOWED', 'unknown ', '<script>', '__proto__', undefined, null, 5, {}, []]) {
    it(`ignores ${JSON.stringify(bad)}`, () => {
      expect(parseRemoveError(bad)).toBeNull();
    });
  }
});

describe('isRemoveConfirmed', () => {
  it('only an exact "yes" confirms', () => {
    expect(isRemoveConfirmed('yes')).toBe(true);
  });
  for (const v of ['on', 'true', 'YES', 'yes ', ' yes', '', 'no', null, undefined, true, 1, {}, ['yes']]) {
    it(`is not confirmation: ${JSON.stringify(v)}`, () => {
      expect(isRemoveConfirmed(v)).toBe(false);
    });
  }
});