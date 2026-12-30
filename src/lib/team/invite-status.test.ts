import { describe, expect, it } from 'vitest';
import { inviteStatus } from './invite-status';

const NOW = Date.parse('2026-12-28T00:00:00Z');
const base = { used_at: null, revoked_at: null, expires_at: '2026-12-30T00:00:00Z' };

describe('inviteStatus', () => {
  it('pending when open and not expired', () => expect(inviteStatus(base, NOW)).toBe('pending'));
  it('expired at and after the expiry moment', () => {
    expect(inviteStatus({ ...base, expires_at: '2026-12-28T00:00:00Z' }, NOW)).toBe('expired');
    expect(inviteStatus({ ...base, expires_at: '2026-12-01T00:00:00Z' }, NOW)).toBe('expired');
  });
  it('joined wins over everything', () => {
    expect(inviteStatus({ ...base, used_at: '2026-12-27T00:00:00Z', revoked_at: '2026-12-27T00:00:00Z' }, NOW)).toBe('joined');
  });
  it('revoked beats expiry', () => {
    expect(inviteStatus({ ...base, revoked_at: '2026-12-27T00:00:00Z', expires_at: '2026-12-01T00:00:00Z' }, NOW)).toBe('revoked');
  });
  it('an unreadable date is never pending', () => {
    expect(inviteStatus({ ...base, expires_at: 'garbage' }, NOW)).toBe('expired');
  });
});