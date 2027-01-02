import { AppHeader } from '@/components/layout/AppHeader';
import { PageContainer } from '@/components/ui/PageContainer';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { EmptyState } from '@/components/ui/EmptyState';
import { requireUser } from '@/lib/auth/auth';
import { parseUuid } from '@/lib/shared/ids';
import { getMyClass } from '@/lib/classes/classes';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Avatar } from '@/components/ui/Avatar';
import { BookOpen, CalendarClock, ChevronRight, GraduationCap, Layers, Pencil, UserRound } from 'lucide-react';

export default async function BatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();
  const id = parseUuid((await params).id);
  if (!myClass || !id) notFound();

  const { data: batch, error } = await supabase.from('batches')
    .select('id, name, subject, standard, timing, archived_at')
    .eq('id', id).eq('class_id', myClass.id).maybeSingle();
  if (error) throw new Error('Could not load batch');
  if (!batch) notFound();

  const { data: students, error: studentError } = await supabase.from('enrollments')
    .select('id, display_name, status')
    .eq('batch_id', id).eq('class_id', myClass.id).neq('status', 'revoked')
    .order('display_name').order('id');
  if (studentError) throw new Error('Could not load batch students');
  const t = await getTranslations('Batches');
  const s = await getTranslations('Students');
  const sessions = await getTranslations('Sessions');
  const details = [
    { label: t('fields.subject'), value: batch.subject, Icon: BookOpen },
    { label: t('fields.standard'), value: batch.standard, Icon: GraduationCap },
    { label: t('fields.timing'), value: batch.timing, Icon: CalendarClock },
  ];
  return (
    <>
      <AppHeader title={t('details')} backHref="/app/batches" />
      <PageContainer width="reading" className="page-enter">
        <section className="hero-panel flex flex-col gap-5 p-5 sm:p-7">
          <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-ink">
                <Layers className="size-7" strokeWidth={2} aria-hidden="true" />
              </span>
              <div className="flex min-w-0 flex-col gap-2">
                <p className="text-sm font-semibold text-brand">{t('details')}</p>
                <h1 className="break-words text-2xl font-bold tracking-tight text-ink sm:text-3xl">{batch.name}</h1>
                <div><StatusBadge tone={batch.archived_at ? 'neutral' : 'success'} label={batch.archived_at ? t('archivedBadge') : t('activeBadge')} /></div>
              </div>
            </div>
            {myClass.role === 'owner' && <Button href={`/app/batches/${id}/edit`} variant="secondary"><Pencil className="size-5" aria-hidden="true" />{t('edit')}</Button>}
          </div>
          <dl className="relative z-10 grid gap-3 border-t border-brand/20 pt-4 sm:grid-cols-3">
            {details.filter(d => d.value).map(({ label, value, Icon }) => (
              <div key={label} className="flex min-w-0 items-start gap-2">
                <Icon className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden="true" />
                <div className="min-w-0"><dt className="text-sm text-ink-soft">{label}</dt><dd className="break-words font-semibold text-ink">{value}</dd></div>
              </div>
            ))}
          </dl>
        </section>
        {myClass.role === 'owner' && <Button href={`/app/batches/${id}/sessions`} variant="secondary">{sessions('title')}</Button>}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="type-section text-ink">{s('title')}</h2>
            <span className="rounded-full border border-line bg-surface px-3 py-1 text-sm font-semibold text-ink-soft">{students?.length ?? 0}</span>
          </div>
          {!students?.length ? <EmptyState icon={<UserRound className="size-6" aria-hidden="true" />} message={myClass.role === 'owner' ? s('emptyOwner') : s('emptyTeacher')} action={myClass.role === 'owner' && <Button href={`/app/students/new?batchId=${id}`}>{s('add')}</Button>} /> : (
            <ul className="flex flex-col gap-2">
              {students.map(student => (
                <li key={student.id}>
                  <Link href={`/app/students/${student.id}`} className="interactive-card focus-ring flex min-h-16 items-center gap-3 p-3 sm:p-4">
                    <Avatar name={student.display_name} />
                    <span className="min-w-0 flex-1 break-words font-semibold text-ink">{student.display_name}</span>
                    <ChevronRight className="size-5 shrink-0 text-ink-soft" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </PageContainer>
    </>
  );
}
