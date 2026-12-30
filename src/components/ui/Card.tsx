import type { ComponentProps } from 'react';

// A themed surface for related content.
export function Card({ className = '', ...props }: ComponentProps<'div'>) {
  return <div {...props} className={`surface-card p-4 sm:p-5 ${className}`} />;
}
