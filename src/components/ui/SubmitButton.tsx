"use client";

import { Check } from 'lucide-react';
import { useFormStatus } from 'react-dom';
import { useEffect, useRef, useState } from 'react';

// Place inside a form to announce pending submission and prevent double clicks.
export function SubmitButton({ label, pendingLabel, trackChanges = false }: { label: string; pendingLabel: string; trackChanges?: boolean }) {
  const { pending } = useFormStatus();
  const anchor = useRef<HTMLSpanElement>(null);
  const [changed, setChanged] = useState(false);
  useEffect(() => {
    const form = anchor.current?.closest('form');
    if (!form || !trackChanges) return;
    const snapshot = () => JSON.stringify(Array.from(new FormData(form).entries()));
    const initial = snapshot();
    const update = () => setChanged(snapshot() !== initial);
    form.addEventListener('input', update);
    form.addEventListener('change', update);
    return () => {
      form.removeEventListener('input', update);
      form.removeEventListener('change', update);
    };
  }, [trackChanges]);
  return (
    <button type="submit" disabled={pending || (trackChanges && !changed)}
      className="tap focus-ring inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-base font-semibold text-brand-ink transition duration-150 hover:brightness-105 motion-reduce:transition-none active:opacity-75 disabled:opacity-60">
      <Check className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span ref={anchor} aria-live="polite">{pending ? pendingLabel : label}</span>
    </button>
  );
}
