import type { ComponentProps } from 'react';
import { Check } from 'lucide-react';

export function Checkbox({ className = '', ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  return <span className="relative inline-flex shrink-0">
    <input {...props} type="checkbox" className={`peer focus-ring size-5 appearance-none rounded-md border border-line-strong bg-surface checked:border-brand checked:bg-brand disabled:opacity-50 ${className}`} />
    <Check className="pointer-events-none absolute inset-0 m-auto size-4 text-brand-ink opacity-0 peer-checked:opacity-100" strokeWidth={2} aria-hidden="true" />
  </span>;
}
