// Removing a student ("revoke") erases the child's name and the parent's contact details for good.
// Attendance, fee and marks records stay, shown against "Former student". Nothing here can be undone,
// so the page asks for a tick first, and these helpers keep the error handling strict.

export type RevokeDbError = 'not_signed_in' | 'not_allowed' | 'not_found' | 'unknown';

// 28000 = not signed in, 42501 = refused (not the owner), P0002 = no such active student (for example already removed).
export function revokeDbErrorCode(error: { code?: string } | null | undefined): RevokeDbError {
  switch (error?.code) {
    case '28000':
      return 'not_signed_in';
    case '42501':
      return 'not_allowed';
    case 'P0002':
      return 'not_found';
    default:
      return 'unknown';
  }
}

// The remove page reads ?error=... from the address bar, which anyone can edit. Only these two are ever shown.
export type RemoveFormError = 'not_allowed' | 'unknown';

export function parseRemoveError(value: unknown): RemoveFormError | null {
  const first = Array.isArray(value) ? value[0] : value;
  return first === 'not_allowed' || first === 'unknown' ? first : null;
}

/** Only the exact value "yes" counts as confirmation (what the ticked box sends). */
export function isRemoveConfirmed(value: unknown): boolean {
  return value === 'yes';
}