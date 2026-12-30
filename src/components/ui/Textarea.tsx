import type { ComponentProps } from 'react';

export function Textarea({ className = '', ...props }: ComponentProps<'textarea'>) {
  return <textarea {...props} className={`field-control focus-ring min-h-24 resize-y ${className}`} />;
}
