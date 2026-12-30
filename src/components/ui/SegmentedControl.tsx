'use client';

import type { ReactNode } from 'react';

const selected = {
  neutral: 'peer-checked:bg-surface peer-checked:text-brand',
  success: 'peer-checked:bg-success-tint peer-checked:text-success',
  danger: 'peer-checked:bg-danger-tint peer-checked:text-danger',
  warning: 'peer-checked:bg-warning-tint peer-checked:text-warning',
  info: 'peer-checked:bg-info-tint peer-checked:text-info',
};

// Native radios preserve keyboard navigation and form submission.
export function SegmentedControl({ name, label, options, value, defaultValue, onValueChange, disabled = false }: {
  name: string; label: string; options: readonly { value: string; label: ReactNode; icon?: ReactNode; tone?: keyof typeof selected }[];
  value?: string; defaultValue?: string; onValueChange?: (value: string) => void; disabled?: boolean;
}) {
  return <fieldset disabled={disabled} className="min-w-0">
    <legend className="sr-only">{label}</legend>
    <div className="flex gap-1 rounded-2xl border border-line bg-bg p-1">
      {options.map((option) => <label key={option.value} className="relative min-w-0 flex-1 cursor-pointer">
        <input type="radio" name={name} value={option.value} checked={value === undefined ? undefined : value === option.value}
          defaultChecked={value === undefined ? defaultValue === option.value : undefined}
          onChange={() => onValueChange?.(option.value)} className="peer sr-only" />
        <span className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-center text-sm font-medium text-ink-soft transition-colors peer-checked:font-semibold peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand peer-disabled:opacity-50 motion-reduce:transition-none ${selected[option.tone ?? 'neutral']}`}>
          {option.icon && <span aria-hidden="true">{option.icon}</span>}{option.label}
        </span>
      </label>)}
    </div>
  </fieldset>;
}
