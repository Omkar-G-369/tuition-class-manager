// What the "Invite a teacher" form remembers between submits. Plain types only, so both the server action
// and the browser form can import it.
import type { InviteCreateError } from './invite-rpc';

export type InviteFormError = 'email_required' | 'email_too_long' | 'email_invalid' | InviteCreateError;

export type InviteFormState = {
  error: InviteFormError | null;
  email: string; // what was typed, given back so nothing is lost
  link: string | null; // the secret link. Shown once, right after creation. Never stored by us.
};

export const EMPTY_INVITE_FORM: InviteFormState = { error: null, email: '', link: null };