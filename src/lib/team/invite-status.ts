// Turns an invitation row into one plain word for the owner's list.
export type InviteStatus = 'joined' | 'revoked' | 'expired' | 'pending';

export function inviteStatus(
  row: { used_at: string | null; revoked_at: string | null; expires_at: string },
  nowMs: number,
): InviteStatus {
  if (row.used_at) return 'joined';
  if (row.revoked_at) return 'revoked';
  const expires = Date.parse(row.expires_at);
  if (Number.isNaN(expires) || expires <= nowMs) return 'expired'; // unreadable date: treat as unusable, never as pending
  return 'pending';
}