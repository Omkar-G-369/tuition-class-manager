import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

// Back links always point to a known parent route.
export async function AppHeader({ title, backHref, action }: {
  title: string; backHref?: string; action?: ReactNode;
}) {
  const t = await getTranslations('Common');
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
        {backHref && (
          <Link href={backHref} aria-label={t('back')} className="tap focus-ring inline-flex items-center gap-1.5 rounded-xl px-2 font-semibold text-brand">
            <ArrowLeft className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
          </Link>
        )}
        {!backHref && <span aria-hidden="true" className="h-6 w-1 shrink-0 rounded-full bg-brand" />}
        <h1 className="min-w-0 flex-1 break-words text-xl font-bold leading-snug tracking-tight text-ink sm:text-2xl">{title}</h1>
        {action}
      </div>
    </header>
  );
}
