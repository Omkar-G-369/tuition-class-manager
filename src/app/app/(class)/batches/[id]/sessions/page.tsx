import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/lib/auth/auth';
import { getMyClass } from '@/lib/classes/classes';
import { parseUuid } from '@/lib/shared/ids';
import { parseSessionError, parseSessionSaved } from '@/lib/sessions/session-schemas';
import { AppHeader } from '@/components/layout/AppHeader';
import { PageContainer } from '@/components/ui/PageContainer';
import { SessionForm } from '@/components/batches/SessionForm';
import { PageIntro } from '@/components/ui/PageIntro';
import { FieldError } from '@/components/ui/FieldError';
import { Banner } from '@/components/ui/Banner';
import { CalendarClock } from 'lucide-react';

export default async function SessionsPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ error?: string | string[]; saved?: string | string[] }>;
}) {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();
  if (myClass?.role !== 'owner') redirect('/app/batches');
  const id = parseUuid((await params).id);
  if (!id) notFound();
  const [batch, sessions] = await Promise.all([
    supabase.from('batches').select('id, name').eq('class_id', myClass.id).eq('id', id).maybeSingle(),
    supabase.from('batch_sessions').select('id, name, weekdays, start_time, end_time').eq('class_id', myClass.id)
      .eq('batch_id', id).is('archived_at', null).order('name'),
  ]);
  if (batch.error || sessions.error) throw new Error('Could not load sessions');
  if (!batch.data) notFound();
  const query = await searchParams;
  const error = parseSessionError(query.error);
  const t = await getTranslations('Sessions');
  return <><AppHeader title={t('title')} backHref={`/app/batches/${id}`} /><PageContainer width="reading" className="page-enter">
    <PageIntro title={batch.data.name} icon={<CalendarClock className="size-6" />} />
    {error && <FieldError id="session-error" message={t(`errors.${error}`)} />}
    {parseSessionSaved(query.saved) && <Banner tone="success">{t('saved')}</Banner>}
    {(sessions.data ?? []).map(s => <SessionForm key={s.id} batchId={id} session={s} />)}
    <SessionForm batchId={id} />
  </PageContainer></>;
}
