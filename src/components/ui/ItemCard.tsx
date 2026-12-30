import type { ReactNode } from 'react';

// A flexible record card for batches, students and other lists.
export function ItemCard({ title, icon, badge, children, actions }: {
  title: ReactNode; icon?: ReactNode; badge?: ReactNode; children?: ReactNode; actions?: ReactNode;
}) {
  return (
    <article className="surface-card flex min-w-0 flex-col gap-4 p-4 sm:p-5">
      <div className="flex min-w-0 items-start gap-3">
        {icon && <span className="icon-tile">{icon}</span>}
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
          <div className="flex w-full flex-wrap items-start justify-between gap-2">
            <h2 className="min-w-0 break-words text-lg font-bold leading-snug text-ink">{title}</h2>
            {badge}
          </div>
          {children}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">{actions}</div>}
    </article>
  );
}