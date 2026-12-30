import { AppHeader } from '@/components/layout/AppHeader';
import { FieldError } from '@/components/ui/FieldError';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { FormPanel } from '@/components/ui/FormPanel';
import { TextField } from '@/components/ui/TextField';
import { PageContainer } from '@/components/ui/PageContainer';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { parseFormErrorCode } from '@/lib/classes/class-errors';
import { createClass } from '@/actions/class-actions';
import { getMyClass } from '@/lib/classes/classes';
import { requireProfile } from '@/lib/profile/require-profile';

type Props = { searchParams: Promise<{ error?: string | string[] }> };

export default async function NewClassPage({ searchParams }: Props) {
  await requireProfile();
  if (await getMyClass()) redirect('/app');
  const errorCode = parseFormErrorCode((await searchParams).error);
  const t = await getTranslations('CreateClass');
  const common = await getTranslations('Common');
  return (
    <>
      <AppHeader title={t('title')} />
      <PageContainer>
        <p className="text-ink-soft">{t('subtitle')}</p>
        <FormPanel action={createClass} title={t('details')}>
          {errorCode && <FieldError id="form-error" message={t(`errors.${errorCode}`)} />}
            <TextField label={t('nameLabel')} type="text" name="name" id="name" required autoComplete="off" maxLength={120} min={3}
              placeholder={t('namePlaceholder')} aria-describedby={errorCode ? 'form-error' : undefined}
              aria-invalid={errorCode ? true : undefined} />
          <div className="border-t border-line pt-4">
            <SubmitButton label={t('submit')} pendingLabel={common('saving')} />
          </div>
        </FormPanel>
      </PageContainer>
    </>
  );
}
