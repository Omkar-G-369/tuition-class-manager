'use client';

import { useActionState } from 'react';
import { EMPTY_PROFILE_FORM, type ProfileFormState } from '@/lib/profile/profile-form-state';
import { Button } from '@/components/ui/Button';
import { FieldError } from '@/components/ui/FieldError';
import { TextField } from '@/components/ui/TextField';

export function ProfileForm({ action, initial, email, labels }: {
  action: (previous: ProfileFormState, formData: FormData) => Promise<ProfileFormState>;
  initial: ProfileFormState['values']; email: string;
  labels: { name: string; phone: string; phoneHelp: string; email: string; emailHelp: string; save: string; saving: string; errors: Record<string, string> };
}) {
  const [state, submit, pending] = useActionState(action, { ...EMPTY_PROFILE_FORM, values: initial });
  return (
    <form action={submit} className="surface-card flex flex-col gap-5 p-5 sm:p-6">
      {state.error && <FieldError id="profile-error" message={labels.errors[state.error] ?? labels.errors.unknown} occurrence={state} />}
      <TextField id="profile-name" label={labels.name} name="name" required maxLength={80} autoComplete="name" defaultValue={state.values.name} />
      <TextField id="profile-phone" label={labels.phone} name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} defaultValue={state.values.phone} hint={labels.phoneHelp} />
      <TextField id="profile-email" label={labels.email} type="email" readOnly value={email} hint={labels.emailHelp} />
      <div className="border-t border-line pt-4"><Button type="submit" loading={pending}>{pending ? labels.saving : labels.save}</Button></div>
    </form>
  );
}
