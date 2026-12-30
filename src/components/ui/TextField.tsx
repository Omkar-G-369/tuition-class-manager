import type { ComponentProps, ReactNode } from 'react';
import { FormField } from './FormField';

type Props = Omit<ComponentProps<'input'>, 'id' | 'className'> & {
  id: string; label: ReactNode; hint?: string; className?: string;
};

// Native input props preserve the names, validation and values expected by form actions.
export function TextField({ id, label, hint, className = '', ...input }: Props) {
  const describedBy = [input['aria-describedby'], hint ? `${id}-hint` : undefined].filter(Boolean).join(' ') || undefined;
  return (
    <FormField id={id} label={label} hint={hint}>
      <input {...input} id={id} aria-describedby={describedBy} className={`field-control focus-ring ${className}`} />
    </FormField>
  );
}