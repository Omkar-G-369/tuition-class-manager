import { describe, expect, it } from 'vitest';
import { inviteLink, parseInviteEmail, parseInviteToken, whatsappShareUrl } from './invite-schemas';

const TOKEN = 'a'.repeat(64);

describe('parseInviteEmail', () => {
  it('trims and lower-cases', () => {
    expect(parseInviteEmail('  Teacher@Gmail.COM ')).toEqual({ ok: true, email: 'teacher@gmail.com' });
    expect(parseInviteEmail('a@b.com\n')).toEqual({ ok: true, email: 'a@b.com' });
  });
  it('rejects empty and non-strings', () => {
    for (const v of ['', '   ', undefined, null, 5]) expect(parseInviteEmail(v)).toEqual({ ok: false, error: 'email_required' });
  });
  it('rejects bad shapes', () => {
    for (const v of ['a', 'a@b', 'a@@b.com', 'a b@c.com', '@b.com', 'a@.com x', 'a\u0000@b.com', 'a@b@c.com']) {
      const r = parseInviteEmail(v);
      expect(r.ok).toBe(false);
    }
  });
  it('rejects too long', () => {
    expect(parseInviteEmail('a'.repeat(250) + '@b.com')).toEqual({ ok: false, error: 'email_too_long' });
  });
});

describe('parseInviteToken', () => {
  it('accepts 64 lower-case hex', () => expect(parseInviteToken(TOKEN)).toBe(TOKEN));
  it('rejects everything else', () => {
    for (const v of ['A'.repeat(64), 'a'.repeat(63), 'a'.repeat(65), 'g'.repeat(64), TOKEN + '\n', undefined, 1, ['a']]) {
      expect(parseInviteToken(v)).toBeNull();
    }
  });
});

describe('inviteLink', () => {
  it('builds a link from our own origin', () => {
    expect(inviteLink('https://classpro.app', TOKEN)).toBe(`https://classpro.app/join?token=${TOKEN}`);
  });
  it('drops any path from the origin', () => {
    expect(inviteLink('https://classpro.app/x?y', TOKEN)).toBe(`https://classpro.app/join?token=${TOKEN}`);
  });
  it('refuses a bad token, bad origin or non-http scheme', () => {
    expect(inviteLink('https://classpro.app', 'x')).toBeNull();
    expect(inviteLink('not a url', TOKEN)).toBeNull();
    expect(inviteLink('javascript:alert(1)', TOKEN)).toBeNull();
  });
});

describe('whatsappShareUrl', () => {
  it('encodes message and link', () => {
    const u = whatsappShareUrl('Join & learn', 'https://x.app/join?token=1');
    expect(u.startsWith('https://wa.me/?text=')).toBe(true);
    expect(u).not.toContain(' ');
    expect(u).toContain('%26');
  });
});