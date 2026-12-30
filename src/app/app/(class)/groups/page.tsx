import { Layers, Plus, Archive } from 'lucide-react';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/lib/auth/auth';
import { getMyClass } from '@/lib/classes/classes';
import { parseGroupFormError } from '@/lib/groups/group-schemas';
import { createGroup, renameGroup, archiveGroup } from '@/actions/group-actions';
import { AppHeader } from '@/components/layout/AppHeader';
import { PageContainer } from '@/components/ui/PageContainer';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

export default async function GroupsPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();
  if (myClass?.role !== 'owner') redirect('/app/more');
  const t = await getTranslations('Groups');
  const error = parseGroupFormError((await searchParams).error);
  const { data: groups, error: loadError } = await supabase.from('student_groups').select('id, name')
    .eq('class_id', myClass.id).is('archived_at', null).order('name').order('id');
  if (loadError) throw new Error('Could not load groups');
  const rows = await Promise.all((groups ?? []).map(async group => {
    const { count, error } = await supabase.from('enrollments').select('id', { count: 'exact', head: true })
      .eq('class_id', myClass.id).eq('group_id', group.id).eq('status', 'active');
    if (error) throw new Error('Could not count students');
    return { ...group, count: count ?? 0 };
  }));
  return <>
    <AppHeader title={t('title')} backHref="/app/more" />
    <PageContainer>
      <section className="hero-panel flex flex-col gap-2 p-5 sm:p-7">
        <span className="relative z-10 icon-tile"><Layers className="size-6" aria-hidden="true" /></span>
        <h2 className="relative z-10 text-2xl font-bold text-ink">{t('title')}</h2>
        <p className="relative z-10 text-sm text-ink-soft">{t('intro')}</p>
      </section>
      {error && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-danger">{t(`errors.${error}`)}</p>}
      <form action={createGroup} className="surface-card flex flex-col gap-3 p-4">
        <label htmlFor="new-group" className="font-semibold text-ink">{t('newName')}</label>
        <input id="new-group" name="name" required maxLength={40} className="field-control focus-ring" />
        <Button type="submit"><Plus className="size-5" aria-hidden="true" />{t('create')}</Button>
      </form>
      {rows.length === 0 ? <EmptyState icon={<Layers className="size-6" aria-hidden="true" />} message={t('empty')} /> :
        rows.map(group => <Card key={group.id} className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="break-words text-lg font-bold text-ink">{group.name}</h3>
            <span className="rounded-full bg-brand-tint px-3 py-1 text-sm font-semibold text-brand">{t('count', { count: group.count })}</span>
          </div>
          <form action={renameGroup} className="flex flex-col gap-2">
            <input type="hidden" name="id" value={group.id} />
            <label htmlFor={group.id} className="text-sm font-semibold text-ink">{t('newName')}</label>
            <input id={group.id} name="name" defaultValue={group.name} required maxLength={40} className="field-control focus-ring" />
            <Button type="submit" variant="secondary">{t('rename')}</Button>
          </form>
          <form action={archiveGroup} className="border-t border-line pt-2">
            <input type="hidden" name="id" value={group.id} />
            <button type="submit" className="tap focus-ring flex items-center gap-2 rounded-xl px-3 py-2 font-semibold text-danger">
              <Archive className="size-5" aria-hidden="true" />{t('archive')}
            </button>
          </form>
        </Card>)}
    </PageContainer>
  </>;
}
