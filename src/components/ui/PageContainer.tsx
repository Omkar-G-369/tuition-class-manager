import type { ComponentProps } from 'react';

// Keeps reading widths comfortable on larger screens.
export function PageContainer({ className = '', width = 'default', ...props }: ComponentProps<'main'> & {
  width?: 'default' | 'wide' | 'reading';
}) {
  const widths = { default: 'max-w-xl', wide: 'max-w-6xl', reading: 'max-w-2xl' };
  return <main {...props} className={`mx-auto flex w-full ${widths[width]} flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8 ${className}`} />;
}
