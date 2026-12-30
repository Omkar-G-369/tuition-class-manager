import type { ReactNode } from 'react';

// Use for inputs, selects and textareas. Connect hints and errors to the control's id.
export function FormField({ id, label, hint, children }: {
  id: string; label: ReactNode; hint?: string; children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="break-words text-base font-semibold text-ink">{label}</label>
      {children}
      {hint && <p id={`${id}-hint`} className="text-sm text-ink-soft">{hint}</p>}
    </div>
  );
}