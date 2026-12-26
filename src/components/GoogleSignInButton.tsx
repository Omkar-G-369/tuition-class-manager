'use client';
// The ONLY client component in the sign-in flow. It must run in the browser because Google sign-in
// is a browser navigation (our CSP "form-action 'self'" would block a form posting to Google).
import { useState } from 'react';
import { createClient } from '@/lib/supabase/browser';
import { getPublicEnv } from '@/lib/security/env';
import { authCallbackUrl } from '@/lib/auth/safe-redirect';

export function GoogleSignInButton({ next, label, busyLabel, errorLabel }: {
  next: string;
  label: string;
  busyLabel: string;
  errorLabel: string;
}) {
  const [state, setState] = useState<'idle' | 'busy' | 'error'>('idle');

  async function start() {
    setState('busy');
    const { siteOrigin } = getPublicEnv();
    const { error } = await createClient().auth.signInWithOAuth({
      provider: 'google',
      // allowlisted path only; the origin comes from config, not from the address bar
      options: { redirectTo: authCallbackUrl(siteOrigin, next) },
    });
    if (error) setState('error'); // on success the browser is already leaving for Google
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={start}
        disabled={state === 'busy'}
        className="tap w-full rounded-xl border border-line-strong bg-surface px-4 py-3 text-lg font-semibold text-ink disabled:opacity-60"
      >
        {state === 'busy' ? busyLabel : label}
      </button>
      {state === 'error' && (
        <p role="alert" className="text-base text-danger">
          {errorLabel}
        </p>
      )}
    </div>
  );
}