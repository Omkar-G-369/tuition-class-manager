import { ItemCard } from '@/components/ui/ItemCard';
import { PageContainer } from '@/components/ui/PageContainer';
import { Archive, Layers, Pencil, Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { setBatchArchived } from '@/actions/batch-actions';
import { requireUser } from '@/lib/auth/auth';
import { parseBatchFormError } from '@/lib/classes/batch-schemas';
import { getMyClass } from '@/lib/classes/classes';
import { AppHeader } from '@/components/layout/AppHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { FieldError } from '@/components/ui/FieldError';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { clampPage, pageHref, pageRange, parsePage, totalPages } from '@/lib/shared/pagination';
import { redirect } from 'next/navigation';
import { Pagination } from '@/components/shared/Pagination';
import Link from 'next/link';
import { PageIntro } from '@/components/ui/PageIntro';

type Props = { searchParams: Promise<{ error?: string | string[], page?: string | string[] }> };

export default async function BatchesPage({ searchParams }: Props) {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();
  const isOwner = myClass?.role === 'owner';
  const error = parseBatchFormError((await searchParams).error);
  const requested = parsePage((await searchParams).page);
  const t = await getTranslations('Batches');

  const current = await supabase
    .from('batches')
    .select('id', { count: 'exact', head: true })
    .eq('class_id', myClass?.id)

  if(current.error) throw new Error("could not load a students");

  const pages = totalPages(current.count ?? 0);
  const page = clampPage(requested, pages);
  if(page !== requested) redirect(pageHref('/app/batches', page));
  const { from, to } = pageRange(page)

  const { data, error: loadError } = await supabase
    .from('batches')
    .select('id, name, subject, archived_at, standard, timing')
    .order('created_at', { ascending: true })
    .range(from, to);

  if (loadError) throw new Error('could not load the batches');

  const batches = data ?? [];
  const archived = batches.filter(b => b.archived_at);
  const active = batches.filter(b => !b.archived_at);
  const row = (b: (typeof batches)[number]) => (
      <ItemCard key={b.id} title={
        <Link href={`/app/batches/${b.id}`} className="focus-ring rounded-sm text-brand underline-offset-4 hover:underline">
          {b.name}
        </Link>
      }
        icon={<Layers className="size-6" strokeWidth={2} aria-hidden="true" />}
        badge={<StatusBadge tone={b.archived_at ? 'neutral' : 'success'} label={b.archived_at ? t('archivedBadge') : t('activeBadge')} />}
        actions={isOwner && (
          <>
            <Button href={`/app/batches/${b.id}/edit`} variant="secondary" size="sm">
              <Pencil className="size-5" strokeWidth={2} aria-hidden="true" />{t('edit')}
            </Button>
            <form action={setBatchArchived}>
              <input type="hidden" name="id" value={b.id} />
              <input type="hidden" name="archive" value={b.archived_at ? 'false' : 'true'} />
              <button type="submit" className={`tap focus-ring inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 font-semibold cursor-pointer ${b.archived_at ? 'text-ink-soft' : 'text-danger'}`}>
                <Archive className="size-5" strokeWidth={2} aria-hidden="true" />{b.archived_at ? t('unarchive') : t('archive')}
              </button>
            </form>
          </>
        )}>
        {(b.subject || b.standard || b.timing) && (
          <dl className="flex flex-col gap-1 text-sm text-ink-soft">
            {b.subject && <div className="break-words"><dt className="inline font-semibold">{t('fields.subject')}: </dt><dd className="inline">{b.subject}</dd></div>}
            {b.standard && <div className="break-words"><dt className="inline font-semibold">{t('fields.standard')}: </dt><dd className="inline">{b.standard}</dd></div>}
            {b.timing && <div className="break-words"><dt className="inline font-semibold">{t('fields.timing')}: </dt><dd className="inline">{b.timing}</dd></div>}
          </dl>
        )}
      </ItemCard>
  );
  return (
    <>
      <AppHeader title={t('title')} backHref="/app" />
      <PageContainer width="wide" className="page-enter">
        <PageIntro title={t('title')} icon={<Layers className="size-6" />}
          description={batches.length > 0 ? t('countLabel', { active: active.length, archived: archived.length }) : undefined}
          action={isOwner && <Button href="/app/batches/new"><Plus className="size-5" strokeWidth={2} aria-hidden="true" />{t('add')}</Button>} />
        {error && <FieldError id="batch-error" message={t(`errors.${error.kind === 'general' ? error.code : 'unknown'}`)} />}
        {active.length === 0 ? (
          <EmptyState icon={<Layers className="size-6" strokeWidth={2} aria-hidden="true" />} title={t('title')} message={isOwner ? t('emptyOwner') : t('emptyTeacher')} action={isOwner && <Button href="/app/batches/new"><Plus className="size-5" aria-hidden="true" />{t('add')}</Button>} />
        ) : <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{active.map(row)}</div>}
        {archived.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="type-section text-ink">{t('archivedTitle')}</h2>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{archived.map(row)}</div>
          </section>
        )}

        <Pagination basePath='/app/batches' page={page} pages={pages} />
      </PageContainer>
    </>
  );
}
