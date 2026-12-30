'use client';

import { useActionState } from 'react';
import { EMPTY_PROFILE_FORM, type ProfileFormState } from '@/lib/profile/profile-form-state';

export function ProfileForm({ action, initial, email, labels }: {
  action: (previous: ProfileFormState, formData: FormData) => Promise<ProfileFormState>;
  initial: ProfileFormState['values']; email: string;
  labels: { name: string; phone: string; phoneHelp: string; email: string; emailHelp: string; save: string; saving: string; errors: Record<string, string> };
}) {
  const [state, submit, pending] = useActionState(action, { ...EMPTY_PROFILE_FORM, values: initial });
  return (
    <form action={submit} className="surface-card flex flex-col gap-5 p-5 sm:p-6">
      {state.error && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-danger">{labels.errors[state.error]}</p>}
      <div className="flex flex-col gap-2">
        <label htmlFor="profile-name" className="font-semibold text-ink">{labels.name}</label>
        <input id="profile-name" name="name" required maxLength={80} defaultValue={state.values.name} className="field-control focus-ring" />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="profile-phone" className="font-semibold text-ink">{labels.phone}</label>
        <input id="profile-phone" name="phone" type="tel" maxLength={20} defaultValue={state.values.phone} className="field-control focus-ring" aria-describedby="phone-help" />
        <p id="phone-help" className="text-sm text-ink-soft">{labels.phoneHelp}</p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="profile-email" className="font-semibold text-ink">{labels.email}</label>
        <input id="profile-email" type="email" readOnly value={email} className="field-control" aria-describedby="email-help" />
        <p id="email-help" className="text-sm text-ink-soft">{labels.emailHelp}</p>
      </div>
      <button type="submit" disabled={pending} className="tap focus-ring rounded-xl bg-brand px-4 py-3 font-semibold text-brand-ink disabled:opacity-60">{pending ? labels.saving : labels.save}</button>
    </form>
  );
}
