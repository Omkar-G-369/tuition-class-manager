import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { BrandMark } from '@/components/ui/BrandMark';

// Back links always point to a known parent route.
export async function AppHeader({ title, backHref, action, sticky = true }: {
  title: string; backHref?: string; action?: ReactNode; sticky?: boolean;
}) {
  const t = await getTranslations('Common');
  return (
    <header className={`${sticky ? 'sticky top-0 z-30' : ''} border-b border-line bg-surface pt-[env(safe-area-inset-top)]`}>
      <div className="mx-auto flex min-h-16 max-w-6xl items-center gap-3 px-4 py-2 sm:px-6 lg:px-8">
        {backHref && (
          <Link href={backHref} aria-label={t('back')} className="tap focus-ring inline-flex shrink-0 items-center justify-center rounded-full border border-line bg-bg text-ink transition-colors hover:bg-brand-tint motion-reduce:transition-none">
            <ArrowLeft className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
          </Link>
        )}
        {!backHref && <span className="[&>span]:size-10 [&>span]:rounded-xl"><BrandMark /></span>}
        <h1 className="min-w-0 flex-1 break-words text-lg font-bold leading-snug tracking-tight text-ink sm:text-2xl">{title}</h1>
        {action}
      </div>
    </header>
  );
}
