import type { ReactNode } from 'react';

export function SectionHeader({ title, description, action, className = '' }: {
  title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string;
}) {
  return <div className={`flex flex-wrap items-start justify-between gap-3 ${className}`}>
    <div className="min-w-0 flex-1">
      <h2 className="type-section break-words text-ink">{title}</h2>
      {description && <p className="mt-1 break-words text-sm text-ink-soft">{description}</p>}
    </div>
    {action}
  </div>;
}
