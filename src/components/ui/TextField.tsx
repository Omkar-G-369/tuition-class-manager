import type { ComponentProps, ReactNode } from 'react';
import { FormField } from './FormField';

type Props = Omit<ComponentProps<'input'>, 'id' | 'className'> & {
  id: string; label: ReactNode; hint?: string; help?: string; error?: string; className?: string;
};

// Native input props preserve the names, validation and values expected by form actions.
export function TextField({ id, label, hint, help, error, className = '', ...input }: Props) {
  const describedBy = [input['aria-describedby'], hint || help ? `${id}-hint` : undefined, error ? `${id}-error` : undefined].filter(Boolean).join(' ') || undefined;
  return (
    <FormField id={id} label={label} hint={hint} help={help} error={error}>
      <input {...input} id={id} aria-invalid={error ? true : input['aria-invalid']} aria-describedby={describedBy} className={`field-control focus-ring ${className}`} />
    </FormField>
  );
}
