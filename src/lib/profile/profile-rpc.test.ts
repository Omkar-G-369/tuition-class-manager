import { expect, it } from 'vitest';
import { profileDbErrorCode } from './profile-rpc';
it('maps known and unexpected errors', () => {
  expect(profileDbErrorCode({ code: '28000' })).toBe('not_signed_in');
  expect(profileDbErrorCode({ code: '22023' })).toBe('invalid');
  expect(profileDbErrorCode({ code: 'bad' })).toBe('unknown');
  expect(profileDbErrorCode(null)).toBe('unknown');
});
