import { getTranslations } from 'next-intl/server';
import type { BatchFormError } from '@/lib/classes/batch-schemas';
import { FieldError } from '@/components/ui/FieldError';
import { FormPanel } from '@/components/ui/FormPanel';
import { TextField } from '@/components/ui/TextField';
import { SubmitButton } from '@/components/ui/SubmitButton';

type Values = { name?: string; subject?: string | null; standard?: string | null; timing?: string | null };

export async function BatchForm({ action, submitLabel, id, values, error }: {
  action: (formData: FormData) => void | Promise<void>;
  submitLabel: string; id?: string; values?: Values; error: BatchFormError | null;
}) {
  const t = await getTranslations('Batches');
  const common = await getTranslations('Common');
  const message = error === null ? null : error.kind === 'general'
    ? t(`errors.${error.code}`)
    : t(`errors.${error.reason}`, { field: t(`fields.${error.field}`) });
  const fields = [
    { name: 'name', max: 120, required: true, value: values?.name },
    { name: 'subject', max: 120, required: false, value: values?.subject },
    { name: 'standard', max: 60, required: false, value: values?.standard },
    { name: 'timing', max: 120, required: false, value: values?.timing },
  ] as const;

  return (
    <FormPanel action={action} title={t('details')}>
      {id && <input type="hidden" name="id" value={id} />}
      {message && <FieldError id="form-error" message={message} />}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {fields.map(({ name, max, required, value }) => (
          <TextField key={name} id={name} name={name} type="text" required={required} maxLength={max}
            autoComplete="off" defaultValue={value ?? ''} placeholder={t(`placeholders.${name}`)}
            aria-describedby={message ? 'form-error' : undefined} aria-invalid={message ? true : undefined}
            label={<>{name === 'timing' ? t('timingNote') : t(`fields.${name}`)} {!required && <span className="text-sm font-normal text-ink-soft">({t('optional')})</span>}</>} />
        ))}
      </div>
      <div className="border-t border-line pt-4"><div className="w-fit max-w-full"><SubmitButton label={submitLabel} pendingLabel={common('saving')} trackChanges={Boolean(id)} /></div></div>
    </FormPanel>
  );
}
