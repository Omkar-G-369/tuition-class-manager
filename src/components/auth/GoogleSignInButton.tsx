'use client';
// The ONLY client component in the sign-in flow. It must run in the browser because Google sign-in
// is a browser navigation (our CSP "form-action 'self'" would block a form posting to Google).
import { useState } from 'react';
import { Loader2, LogIn } from 'lucide-react';
import { createClient } from '@/lib/supabase/browser';
import { getPublicEnv } from '@/lib/security/env';
import { authCallbackUrl } from '@/lib/auth/safe-redirect';
import { FieldError } from '@/components/ui/FieldError';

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
        className="tap focus-ring flex w-full items-center justify-center gap-3 rounded-xl border border-line-strong bg-field px-4 py-3 text-base font-semibold text-ink transition-colors duration-150 hover:bg-brand-tint motion-reduce:transition-none active:opacity-75 disabled:opacity-60"
      >
        {state === 'busy'
          ? <Loader2 className="size-5 shrink-0 motion-safe:animate-spin" strokeWidth={2} aria-hidden="true" />
          : <LogIn className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />}
        <span>{state === 'busy' ? busyLabel : label}</span>
      </button>
      {state === 'error' && (
        <FieldError id="signin-error" message={errorLabel} />
      )}
    </div>
  );
}
