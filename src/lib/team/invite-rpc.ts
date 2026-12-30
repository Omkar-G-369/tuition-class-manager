// What comes back from the database functions create_teacher_invite and claim_teacher_invite, and their errors.
import { parseInviteToken } from './invite-schemas';

export type CreatedInvite = { token: string; expiresAt: string };

export function parseCreateInviteResult(data: unknown): CreatedInvite | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  const token = parseInviteToken(d.token);
  if (!token) return null;
  if (typeof d.expires_at !== 'string' || Number.isNaN(Date.parse(d.expires_at))) return null;
  return { token, expiresAt: d.expires_at };
}

export type InviteCreateError = 'not_signed_in' | 'not_allowed' | 'invalid_email' | 'too_many_invites' | 'unknown';

// 28000 not signed in, 42501 not the owner, 22023 the database refused the email, 54000 too many open invitations.
export function inviteCreateErrorCode(error: { code?: string } | null | undefined): InviteCreateError {
  switch (error?.code) {
    case '28000':
      return 'not_signed_in';
    case '42501':
      return 'not_allowed';
    case '22023':
      return 'invalid_email';
    case '54000':
      return 'too_many_invites';
    default:
      return 'unknown';
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** claim_teacher_invite returns the class id. Anything else is not a success. */
export function parseClaimResult(data: unknown): string | null {
  return typeof data === 'string' && UUID.test(data) ? data : null;
}

export type InviteClaimError = 'not_signed_in' | 'invalid_invite' | 'unknown';

// The database gives ONE generic answer (P0001) for every kind of bad invitation, so nothing is revealed
// about tokens or emails. We keep it that way and never try to tell the reasons apart.
export function inviteClaimErrorCode(error: { code?: string } | null | undefined): InviteClaimError {
  switch (error?.code) {
    case '28000':
      return 'not_signed_in';
    case 'P0001':
      return 'invalid_invite';
    default:
      return 'unknown';
  }
}

// The accept page reads ?error=... from the address bar. Only these two are ever shown.
export type AcceptError = 'invalid_invite' | 'unknown';
export function parseAcceptError(value: unknown): AcceptError | null {
  const first = Array.isArray(value) ? value[0] : value;
  return first === 'invalid_invite' || first === 'unknown' ? first : null;
}