import { getLocale, getTranslations } from 'next-intl/server';
import { Archive, CalendarDays, ChevronDown, Plus } from 'lucide-react';
import { saveSession, archiveSession } from '@/actions/session-actions';
import { weekdayLabel } from '@/lib/sessions/session-schemas';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { SubmitButton } from '@/components/ui/SubmitButton';

export async function SessionForm({ batchId, session }: { batchId: string; session?: {
  id: string; name: string; weekdays: number[]; start_time: string | null; end_time: string | null;
} }) {
  const t = await getTranslations('Sessions');
  const batches = await getTranslations('Batches');
  const locale = await getLocale();
  const common = await getTranslations('Common');
  const form = <>
    <form action={saveSession} className="flex flex-col gap-4">
      <input type="hidden" name="batchId" value={batchId} />
      {session && <input type="hidden" name="sessionId" value={session.id} />}
      <label className="flex flex-col gap-2 font-semibold text-ink">{t('name')}
        <input name="name" required maxLength={40} defaultValue={session?.name ?? ''} className="field-control focus-ring font-normal" />
      </label>
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-2 font-semibold text-ink">{t('weekdays')}</legend>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 7 }, (_, i) => i + 1).map(day => <label key={day}
            className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-field px-2.5 py-1.5 text-sm font-medium text-ink">
            <Checkbox name="weekdays" value={day} defaultChecked={session?.weekdays.includes(day) ?? false} />
            {weekdayLabel(day, locale)}
          </label>)}
        </div>
      </fieldset>
      <p className="text-sm text-ink-soft">{t('optionalTimes')}</p>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex min-w-0 flex-col gap-2 text-sm font-semibold text-ink">{t('from')}
          <input type="time" name="start" defaultValue={session?.start_time?.slice(0, 5) ?? ''} className="field-control focus-ring min-w-0 font-normal" />
        </label>
        <label className="flex min-w-0 flex-col gap-2 text-sm font-semibold text-ink">{t('to')}
          <input type="time" name="end" defaultValue={session?.end_time?.slice(0, 5) ?? ''} className="field-control focus-ring min-w-0 font-normal" />
        </label>
      </div>
      <div className="border-t border-line pt-3">
        <div className="w-fit"><SubmitButton label={session ? t('edit') : t('add')} pendingLabel={common('saving')} trackChanges={Boolean(session)} /></div>
      </div>
    </form>
    {session && <form action={archiveSession} className="border-t border-line pt-3">
      <input type="hidden" name="batchId" value={batchId} />
      <input type="hidden" name="sessionId" value={session.id} />
      <Button type="submit" variant="ghost" size="sm" className="text-danger hover:bg-danger-tint">
        <Archive className="size-4" aria-hidden="true" />{t('archive')}
      </Button>
    </form>}
  </>;
  if (session) return <details className="surface-card group">
    <summary className="focus-ring flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-2xl p-4 [&::-webkit-details-marker]:hidden">
      <span className="icon-tile size-10 rounded-xl"><CalendarDays className="size-5" aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="block break-words font-semibold text-ink">{session.name}</span>
        <span className="mt-0.5 block break-words text-sm text-ink-soft">
          {session.weekdays.map(day => weekdayLabel(day, locale)).join(', ')}
          {session.start_time && session.end_time ? ' · ' + session.start_time.slice(0, 5) + '–' + session.end_time.slice(0, 5) : ''}
        </span>
      </span>
      <span className="text-sm font-medium text-brand">{batches('edit')}</span>
      <ChevronDown className="size-5 shrink-0 text-ink-soft transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
    </summary>
    <div className="flex flex-col gap-4 border-t border-line p-4 sm:p-5">{form}</div>
  </details>;
  return <Card className="flex flex-col gap-4">
    <h2 className="type-section flex items-center gap-2 text-ink">
      <span className="icon-tile size-9 rounded-xl"><Plus className="size-5" aria-hidden="true" /></span>
      {t('add')}
    </h2>
    {form}
  </Card>;
}
