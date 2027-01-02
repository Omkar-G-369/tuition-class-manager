// Pagination.tsx
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { pageHref } from '@/lib/shared/pagination';
import { groupHref, type GroupFilter } from '@/lib/groups/group-filter';

// Previous / Next links with "page 2 of 5" between them. Draws nothing when everything fits on one page.
// basePath is always a fixed path written in our own code, never something taken from the address bar.
export async function Pagination({ basePath, page, pages, filter, date }: { basePath: string; page: number; pages: number; filter?: GroupFilter; date?: string }) {
  if (pages <= 1) return null;
  const t = await getTranslations('Common');
  const btn = 'tap flex items-center justify-center rounded-xl border border-line-strong bg-surface px-4 py-2 text-base font-medium';
  const href = (n: number) => filter ? groupHref(basePath, filter, n, date) : pageHref(basePath, n);

  return (
    <nav aria-label={t('pages')} className="flex items-center justify-between gap-3">
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className={`${btn} text-ink`}>
          {t('previous')}
        </Link>
      ) : (
        <span aria-disabled="true" className={`${btn} text-ink-soft opacity-50`}>{t('previous')}</span>
      )}
      <p className="text-base text-ink-soft">{t('pageOf', { page: String(page), pages: String(pages) })}</p>
      {page < pages ? (
        <Link href={href(page + 1)} rel="next" className={`${btn} text-ink`}>
          {t('next')}
        </Link>
      ) : (
        <span aria-disabled="true" className={`${btn} text-ink-soft opacity-50`}>{t('next')}</span>
      )}
    </nav>
  );
}
