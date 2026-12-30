import type { ComponentProps } from 'react';

// A heading for a section within a page.
export function SectionTitle({ className = '', ...props }: ComponentProps<'h2'>) {
  return <h2 {...props} className={`type-section break-words text-ink ${className}`} />;
}
