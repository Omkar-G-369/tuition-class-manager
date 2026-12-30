import { describe, expect, it } from 'vitest';
import { inviteClaimErrorCode, inviteCreateErrorCode, parseAcceptError, parseClaimResult, parseCreateInviteResult } from './invite-rpc';

const TOKEN = 'b'.repeat(64);
const UUID = '123e4567-e89b-12d3-a456-426614174000';

describe('parseCreateInviteResult', () => {
  it('accepts a good result', () => {
    expect(parseCreateInviteResult({ token: TOKEN, expires_at: '2026-12-31T10:00:00Z' })).toEqual({ token: TOKEN, expiresAt: '2026-12-31T10:00:00Z' });
  });
  it('rejects bad results', () => {
    for (const v of [null, undefined, 'x', {}, { token: 'short', expires_at: '2026-12-31T10:00:00Z' }, { token: TOKEN }, { token: TOKEN, expires_at: 'soon' }]) {
      expect(parseCreateInviteResult(v)).toBeNull();
    }
  });
});

describe('inviteCreateErrorCode', () => {
  it('maps known codes', () => {
    expect(inviteCreateErrorCode({ code: '28000' })).toBe('not_signed_in');
    expect(inviteCreateErrorCode({ code: '42501' })).toBe('not_allowed');
    expect(inviteCreateErrorCode({ code: '22023' })).toBe('invalid_email');
    expect(inviteCreateErrorCode({ code: '54000' })).toBe('too_many_invites');
  });
  it('anything else is unknown', () => {
    expect(inviteCreateErrorCode({ code: 'XX000' })).toBe('unknown');
    expect(inviteCreateErrorCode(null)).toBe('unknown');
    expect(inviteCreateErrorCode({})).toBe('unknown');
  });
});

describe('claim results and errors', () => {
  it('only a uuid is a success', () => {
    expect(parseClaimResult(UUID)).toBe(UUID);
    for (const v of [null, '', 'abc', 5, { id: UUID }]) expect(parseClaimResult(v)).toBeNull();
  });
  it('maps the generic database answer', () => {
    expect(inviteClaimErrorCode({ code: 'P0001' })).toBe('invalid_invite');
    expect(inviteClaimErrorCode({ code: '28000' })).toBe('not_signed_in');
    expect(inviteClaimErrorCode({ code: '08006' })).toBe('unknown');
    expect(inviteClaimErrorCode(undefined)).toBe('unknown');
  });
  it('accept page error allowlist', () => {
    expect(parseAcceptError('invalid_invite')).toBe('invalid_invite');
    expect(parseAcceptError(['unknown'])).toBe('unknown');
    expect(parseAcceptError('<script>')).toBeNull();
    expect(parseAcceptError(undefined)).toBeNull();
  });
});