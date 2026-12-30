import { expect, it } from 'vitest';
import { parseTeamError, revokeInviteErrorCode } from './invite-revoke';
it('maps revoke errors and rejects untrusted error messages', () => {
  expect(revokeInviteErrorCode({ code: '28000' })).toBe('not_signed_in');
  expect(revokeInviteErrorCode({ code: '42501' })).toBe('not_allowed');
  expect(revokeInviteErrorCode({ code: 'P0002' })).toBe('not_found');
  expect(revokeInviteErrorCode({ code: 'bad' })).toBe('unknown');
  expect(parseTeamError(['not_found'])).toBe('not_found');
  expect(parseTeamError('<script>')).toBeNull();
});
