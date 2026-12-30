import type { ReactNode } from 'react';
import { FieldError } from './FieldError';

// Use for inputs, selects and textareas. Connect hints and errors to the control's id.
export function FormField({ id, label, hint, help, error, children }: {
  id: string; label: ReactNode; hint?: string; help?: string; error?: string; children: ReactNode;
}) {
  const description = help ?? hint;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="break-words text-base font-semibold text-ink">{label}</label>
      {children}
      {description && <p id={`${id}-hint`} className="text-sm text-ink-soft">{description}</p>}
      {error && <FieldError id={`${id}-error`} message={error} />}
    </div>
  );
}
