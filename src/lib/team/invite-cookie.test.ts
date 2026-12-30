import { describe, expect, it } from 'vitest';
import { INVITE_COOKIE, inviteCookieOptions } from './invite-cookie';

describe('invite cookie', () => {
  it('is httpOnly, lax, scoped to /join and short-lived', () => {
    const o = inviteCookieOptions();
    expect(INVITE_COOKIE).toBe('cp_invite');
    expect(o.httpOnly).toBe(true);
    expect(o.sameSite).toBe('lax');
    expect(o.path).toBe('/join');
    expect(o.maxAge).toBeLessThanOrEqual(3600);
  });
});