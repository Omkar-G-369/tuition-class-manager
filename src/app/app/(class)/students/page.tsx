import { AppHeader } from '@/components/layout/AppHeader';
import { Pagination } from '@/components/Pagination';
import { PageContainer } from '@/components/ui/PageContainer';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { requireUser } from '@/lib/auth/auth';
import { getMyClass } from '@/lib/classes/classes';
import { clampPage, pageRange, parsePage, totalPages } from '@/lib/shared/pagination';
import { groupHref, parseGroupFilter } from '@/lib/groups/group-filter';
import { GroupChips } from '@/components/GroupChips';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChevronRight, Layers, Plus, UserRound, UsersRound } from 'lucide-react';

type Props = { searchParams: Promise<{ page?: string | string[]; group?: string | string[] }> };

export default async function StudentPage({ searchParams }: Props) {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();
  if (!myClass) redirect('/app/new-class');
  const isOwner = myClass?.role === 'owner';
  const t = await getTranslations('Students');
  const params = await searchParams;
  const requested = parsePage(params.page);
  const filter = parseGroupFilter(params.group);
  const countQuery = supabase.from('enrollments').select('id', { count: 'exact', head: true })
    .eq('class_id', myClass.id).neq('status', 'revoked');
  const filteredCount = filter.kind === 'group' ? countQuery.eq('group_id', filter.id)
    : filter.kind === 'none' ? countQuery.is('group_id', null) : countQuery;

  const [current, former] = await Promise.all([
    filteredCount,
    supabase.from('enrollments').select('id', { count: 'exact', head: true }).eq('class_id', myClass.id).eq('status', 'revoked'),
  ]);
  if (current.error || former.error) throw new Error('Could not load students');

  const pages = totalPages(current.count ?? 0);
  const page = clampPage(requested, pages);
  if (page !== requested) redirect(groupHref('/app/students', filter, page));
  const { from, to } = pageRange(page);
  const list = supabase.from('enrollments').select('id, display_name, batch_id, group_id, status')
    .eq('class_id', myClass.id).neq('status', 'revoked');
  const filteredList = filter.kind === 'group' ? list.eq('group_id', filter.id)
    : filter.kind === 'none' ? list.is('group_id', null) : list;
  const [students, batches, groups] = await Promise.all([
    filteredList.order('display_name').order('id').range(from, to),
    supabase.from('batches').select('id, name').eq('class_id', myClass.id),
    supabase.from('student_groups').select('id, name, archived_at').eq('class_id', myClass.id).order('name'),
  ]);
  if (students.error || batches.error || groups.error) throw new Error('Could not load students');
  const groupNames = new Map((groups.data ?? []).map(g => [g.id, g.name]));
  const batchName = new Map((batches.data ?? []).map(b => [b.id, b.name]));
  const rows = students.data ?? [];

  return (
    <>
      <AppHeader title={t('title')} backHref="/app" />
      <PageContainer>
        <section className="hero-panel flex flex-wrap items-center justify-between gap-4 p-5 sm:p-7">
          <div className="relative z-10 flex min-w-0 items-center gap-3">
            <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-ink">
              <UsersRound className="size-7" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight text-ink">{t('title')}</h1>
              <p className="text-sm font-medium text-ink-soft">{current.count ?? 0} · {t('title')}</p>
            </div>
          </div>
          {isOwner && <div className="relative z-10"><Button href="/app/students/new"><Plus className="size-5" aria-hidden="true" />{t('add')}</Button></div>}
        </section>

        <GroupChips groups={(groups.data ?? []).filter(g => !g.archived_at)} filter={filter} path="/app/students" />
        {rows.length === 0 ? (
          <EmptyState icon={<UsersRound className="size-6" aria-hidden="true" />} message={isOwner ? t('emptyOwner') : t('emptyTeacher')} />
        ) : (
          <ul className="flex flex-col gap-3">
            {rows.map(s => (
              <li key={s.id}>
                <Link href={`/app/students/${s.id}`} className="surface-card focus-ring flex min-h-20 items-center gap-3 p-4 transition-colors hover:border-brand/50 motion-reduce:transition-none">
                  <span className="icon-tile size-12 shrink-0 rounded-2xl"><UserRound className="size-6" aria-hidden="true" /></span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="break-words text-lg font-semibold text-ink">{s.display_name}</span>
                    <span className="flex items-center gap-1.5 text-sm text-ink-soft">
                      <Layers className="size-4 shrink-0" aria-hidden="true" />
                      <span className="break-words">{(s.batch_id && batchName.get(s.batch_id)) || t('noBatch')}</span>
                    </span>
                    {s.group_id && groupNames.get(s.group_id) && <span className="self-start rounded-full bg-brand-tint px-3 py-1 text-xs font-semibold text-brand">{groupNames.get(s.group_id)}</span>}
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-ink-soft" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Pagination basePath="/app/students" page={page} pages={pages} filter={filter} />
        {(former.count ?? 0) > 0 && <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink-soft">{t('formerCount', { count: String(former.count) })}</p>}
      </PageContainer>
    </>
  );
}
