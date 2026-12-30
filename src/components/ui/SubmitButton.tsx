"use client";

import { Check } from 'lucide-react';
import { useFormStatus } from 'react-dom';

// Place inside a form to announce pending submission and prevent double clicks.
export function SubmitButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}
      className="tap focus-ring inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-base font-semibold text-brand-ink transition duration-150 hover:brightness-105 motion-reduce:transition-none active:opacity-75 disabled:opacity-60">
      <Check className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span aria-live="polite">{pending ? pendingLabel : label}</span>
    </button>
  );
}
