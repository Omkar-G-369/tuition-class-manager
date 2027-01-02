import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { requireOwnerClass } from '@/lib/auth/authorized-class';
import { parseTimetableError } from '@/lib/timetable/timetable-schemas';
import { createSubject, archiveSubject } from '@/actions/subject-actions';
import { AppHeader } from '@/components/layout/AppHeader';
import { PageContainer } from '@/components/ui/PageContainer';
import { Button } from '@/components/ui/Button';
import { FieldError } from '@/components/ui/FieldError';
import { Banner } from '@/components/ui/Banner';
import { SubjectArchiveForm } from '@/components/subjects/SubjectArchiveForm';

export default async function SubjectsPage({ searchParams }: { searchParams: Promise<{ error?: string | string[]; saved?: string | string[] }> }) {
  const { supabase, myClass } = await requireOwnerClass();
  const { data, error } = await supabase.from('subjects').select('id, name')
    .eq('class_id', myClass.id).is('archived_at', null).order('name').limit(50);
  if (error) throw new Error('Could not load subjects');
  const query = await searchParams;
  const code = parseTimetableError(query.error);
  const t = await getTranslations('Subjects');
  if (code === 'not_signed_in') redirect('/login');
  return <>
    <AppHeader title={t('title')} backHref="/app/more" />
    <PageContainer width="reading" className="page-enter gap-4">
      {query.saved === '1' && <Banner tone="success">{t('saved')}</Banner>}
      {code && <FieldError id="subject-error" message={t('errors.' + code)} />}
      <p className="text-sm text-ink-soft">{t('intro')}</p>
      <form action={createSubject} className="surface-card flex flex-col gap-3 p-4">
        <label htmlFor="subject-name" className="font-semibold text-ink">{t('name')}</label>
        <input id="subject-name" name="name" required maxLength={40} placeholder={t('namePlaceholder')} className="field-control focus-ring" />
        <div className="w-fit"><Button type="submit">{t('add')}</Button></div>
      </form>
      <ul className="surface-card divide-y divide-line px-4">
        {(data ?? []).length === 0 && <li className="py-4 text-sm text-ink-soft">{t('empty')}</li>}
        {(data ?? []).map(subject => <li key={subject.id} className="flex items-center gap-3 py-3">
          <span className="size-3 rounded-full bg-brand" aria-hidden="true" />
          <span className="flex-1 font-semibold text-ink">{subject.name}</span>
            <SubjectArchiveForm id={subject.id} action={archiveSubject} label={t('archive')} confirmLabel={t('archiveConfirm')} />
        </li>)}
      </ul>
    </PageContainer>
  </>;
}
