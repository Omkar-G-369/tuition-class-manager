import type { ProfileError } from './profile-schemas';
export type ProfileFormState = {
  error: ProfileError | 'not_signed_in' | 'invalid' | 'unknown' | null;
  values: { name: string; phone: string };
};
export const EMPTY_PROFILE_FORM: ProfileFormState = { error: null, values: { name: '', phone: '' } };
