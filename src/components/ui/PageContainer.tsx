import type { ComponentProps } from 'react';

// Keeps reading widths comfortable on larger screens.
export function PageContainer({ className = '', ...props }: ComponentProps<'main'>) {
  return <main {...props} className={`mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8 ${className}`} />;
}
