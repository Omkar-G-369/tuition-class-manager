import type { ComponentProps } from 'react';

// A themed surface for related content.
export function Card({ className = '', inset = 'default', ...props }: ComponentProps<'div'> & {
  inset?: 'none' | 'default' | 'comfortable';
}) {
  const padding = { none: '', default: 'p-4 sm:p-5', comfortable: 'p-5 sm:p-6' };
  return <div {...props} className={`surface-card ${padding[inset]} ${className}`} />;
}
