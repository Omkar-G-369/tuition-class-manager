import { getTranslations } from 'next-intl/server';
import { requireUserClass } from '@/lib/auth/authorized-class';
import { parentDetailOptions, parseParentDetails } from '@/lib/classes/parent-settings';
import { saveParentDetails } from '@/actions/class-settings-actions';
import { AppHeader } from '@/components/layout/AppHeader';
import { PageContainer } from '@/components/ui/PageContainer';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { Banner } from '@/components/ui/Banner';
import { FieldError } from '@/components/ui/FieldError';

export default async function ParentDetailsSettings({ searchParams }: {
  searchParams: Promise<{ error?: string | string[]; saved?: string | string[] }>;
}) {
  const { supabase, myClass } = await requireUserClass();
  const { data, error } = await supabase.from('class_settings').select('teacher_parent_details')
    .eq('class_id', myClass.id).maybeSingle();
  if (error) throw new Error('Could not load class settings');
  if (!data) throw new Error('Class settings missing');
  const selected = parseParentDetails(data.teacher_parent_details) ?? 'hidden';
  const t = await getTranslations('ParentSettings');
  const common = await getTranslations('Common');
  const query = await searchParams;
  return <>
    <AppHeader title={t('title')} backHref="/app/more" />
    <PageContainer width="reading">
      {query.saved === '1' && <Banner tone="success">{t('saved')}</Banner>}
      {(query.error === 'invalid' || query.error === 'save') && <FieldError id="settings-error" message={t('error')} />}
      <form action={saveParentDetails} className="surface-card flex flex-col gap-5 p-5">
        <fieldset disabled={myClass.role !== 'owner'} className="flex flex-col gap-3">
          <legend className="mb-3 type-section text-ink">{t('title')}</legend>
          <p className="text-sm text-ink-soft">{t('intro')}</p>
          {parentDetailOptions.map(option => <label key={option} className="flex items-center gap-3 rounded-xl border border-line bg-field p-3 text-ink">
            <input type="radio" name="teacherParentDetails" value={option} defaultChecked={selected === option} className="size-5 accent-brand" />
            {t(option)}
          </label>)}
        </fieldset>
        {myClass.role === 'owner' && <div className="w-fit"><SubmitButton label={t('save')} pendingLabel={common('saving')} trackChanges /></div>}
      </form>
    </PageContainer>
  </>;
}
