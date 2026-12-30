import type { ReactNode } from 'react';

export function PageIntro({ title, description, icon, action }: {
  title: ReactNode; description?: ReactNode; icon?: ReactNode; action?: ReactNode;
}) {
  return <section className="hero-panel flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
    <div className="relative z-10 flex min-w-0 flex-1 basis-48 items-center gap-3">
      {icon && <span aria-hidden="true" className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl border border-brand/20 bg-surface text-brand">{icon}</span>}
      <div className="min-w-0">
        <h2 className="type-page break-words text-ink">{title}</h2>
        {description && <p className="mt-1 break-words text-sm text-ink-soft">{description}</p>}
      </div>
    </div>
    {action && <div className="relative z-10">{action}</div>}
  </section>;
}
