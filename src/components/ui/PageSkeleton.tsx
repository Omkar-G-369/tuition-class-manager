import { getTranslations } from 'next-intl/server';
import { Skeleton } from './Skeleton';

export async function PageSkeleton() {
  const t = await getTranslations('Common');
  return <main aria-busy="true" aria-label={t('loading')} className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6">
    <span role="status" className="sr-only">{t('loading')}</span>
    <Skeleton className="h-32 rounded-2xl" />
    <Skeleton className="h-6 w-36" />
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-20 rounded-2xl" />)}
    </div>
  </main>;
}
