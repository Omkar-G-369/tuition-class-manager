// Rules for inviting a teacher. The owner types the teacher's Google email. The invitation link carries
// a one-time token. Everything here is a pure function so it can be tested without a database.
import { z } from 'zod';

// Same shape the database function checks: one "@", no spaces, a dot in the domain, 5 to 254 characters.
// Stricter on top: no control characters, and the whole thing is lower-cased because the database stores it that way.
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const NO_CONTROL = /^[^\u0000-\u001F\u007F-\u009F]*$/;

export type InviteEmailResult =
  | { ok: true; email: string }
  | { ok: false; error: 'email_required' | 'email_too_long' | 'email_invalid' };

export function parseInviteEmail(raw: unknown): InviteEmailResult {
  if (typeof raw !== 'string') return { ok: false, error: 'email_required' };
  const email = raw.trim().toLowerCase();
  if (email === '') return { ok: false, error: 'email_required' };
  if (email.length > 254) return { ok: false, error: 'email_too_long' };
  const shape = z.string().min(5).regex(EMAIL).regex(NO_CONTROL).safeParse(email);
  if (!shape.success || (email.match(/@/g) ?? []).length !== 1) return { ok: false, error: 'email_invalid' };
  return { ok: true, email };
}

// The database makes the token with 32 random bytes written as 64 lower-case hex characters.
const TOKEN = /^[0-9a-f]{64}$/;

export function parseInviteToken(value: unknown): string | null {
  return typeof value === 'string' && TOKEN.test(value) ? value : null;
}

/** The link the owner shares. The origin comes from our own config, never from the request. */
export function inviteLink(siteOrigin: string, token: string): string | null {
  const t = parseInviteToken(token);
  if (!t) return null;
  try {
    const url = new URL(siteOrigin);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return `${url.origin}/join?token=${t}`;
  } catch {
    return null;
  }
}

/** A WhatsApp "share" link carrying the message and the invitation link. */
export function whatsappShareUrl(message: string, link: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${message}\n${link}`)}`;
}