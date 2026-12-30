export function revokeInviteErrorCode(error: { code?: string } | null | undefined) {
  switch (error?.code) {
    case '28000': return 'not_signed_in';
    case '42501': return 'not_allowed';
    case 'P0002': return 'not_found';
    default: return 'unknown';
  }
}

export function parseTeamError(value: unknown): 'not_allowed' | 'not_found' | 'unknown' | null {
  const first = Array.isArray(value) ? value[0] : value;
  return first === 'not_allowed' || first === 'not_found' || first === 'unknown' ? first : null;
}
