import type { ComponentProps, ReactNode } from 'react';

// A native form keeps server actions and normal form submission intact.
export function FormPanel({ title, description, className = '', children, ...props }: Omit<ComponentProps<'form'>, 'title'> & {
  title?: ReactNode; description?: ReactNode;
}) {
  return (
    <form {...props} className={`surface-card flex flex-col gap-5 p-4 sm:p-6 ${className}`}>
      {(title || description) && (
        <div className="flex flex-col gap-1 border-b border-line pb-4">
          {title && <h2 className="type-section break-words text-ink">{title}</h2>}
          {description && <p className="break-words text-sm text-ink-soft">{description}</p>}
        </div>
      )}
      {children}
    </form>
  );
}
