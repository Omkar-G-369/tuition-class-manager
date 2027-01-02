import { notFound, redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Mail, Phone, CalendarCheck } from 'lucide-react';
import { AppHeader } from '@/components/layout/AppHeader';
import { PageContainer } from '@/components/ui/PageContainer';
import { FormPanel } from '@/components/ui/FormPanel';
import { Card } from '@/components/ui/Card';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { Avatar } from '@/components/ui/Avatar';
import { Checkbox } from '@/components/ui/Checkbox';
import { FieldError } from '@/components/ui/FieldError';
import { Banner } from '@/components/ui/Banner';
import { TeacherProfileTabs } from '@/components/team/TeacherProfileTabs';
import { requireUser } from '@/lib/auth/auth';
import { getMyClass } from '@/lib/classes/classes';
import { parseUuid } from '@/lib/shared/ids';
import { findTeacher } from '@/lib/team/list-team';
import { parseSaved, parseTeacherFormError } from '@/lib/team/teacher-rules';
import { removeTeacher, setTeacherBatches } from '@/actions/team-actions';

export async function TeacherAssignments({ target, searchParams }: {
  target: string; searchParams: { error?: string | string[]; saved?: string | string[]; tab?: string | string[] };
}) {
  const { supabase, user } = await requireUser();
  const myClass = await getMyClass();
  if (myClass?.role !== 'owner') redirect('/app/more');
  const me = target === 'me';
  const id = me ? user.id : parseUuid(target);
  if (!id) notFound();
  const t = await getTranslations('Team');
  const common = await getTranslations('Common');
  const teacher = me ? null : await findTeacher(supabase, myClass.id, id);
  if (!me && !teacher) notFound();
  const own = me ? await supabase.from('profiles').select('display_name, phone, email').eq('user_id', user.id).maybeSingle() : null;
  if (own?.error) throw new Error('Could not load profile');
  const profile = me ? own?.data : teacher?.profile;
  const name = profile?.display_name || (me ? t('myTeaching') : t('teacherN', { n: teacher?.number ?? 1 }));
  const showBatches = searchParams.tab === 'batches' || !!searchParams.error || !!parseSaved(searchParams.saved);
  const [batches, assignments] = showBatches ? await Promise.all([
    supabase.from('batches').select('id, name, archived_at').eq('class_id', myClass.id).order('name').order('id'),
    supabase.from('batch_assignments').select('batch_id').eq('class_id', myClass.id).eq('user_id', id),
  ]) : [null, null];
  if (batches?.error || assignments?.error) throw new Error('Could not load assignments');
  const selected = new Set((assignments?.data ?? []).map(a => a.batch_id));
  const error = parseTeacherFormError(searchParams.error);
  const locale = await getLocale();
  const joined = teacher ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }).format(new Date(teacher.created_at)) : null;
  const details = <Card className="flex flex-col gap-4">
    <h2 className="type-section text-ink">{t('teacherDetails')}</h2>
    {!profile && <p className="text-ink-soft">{t('profileMissing')}</p>}
    {profile?.email && <div className="flex items-center gap-3 border-t border-line pt-3">
      <span className="icon-tile"><Mail className="size-5" aria-hidden="true" /></span>
      <span className="min-w-0 break-all text-ink">{profile.email}</span>
    </div>}
    {profile?.phone && <div className="flex items-center gap-3">
      <span className="icon-tile"><Phone className="size-5" aria-hidden="true" /></span>
      <a className="focus-ring break-words font-semibold text-brand" href={`tel:${profile.phone.replace(/[^+0-9]/g, '')}`}>{t('call')} · {profile.phone}</a>
    </div>}
    {joined && <div className="flex items-center gap-3">
      <span className="icon-tile"><CalendarCheck className="size-5" aria-hidden="true" /></span>
      <span className="text-ink-soft">{t('joinedOn', { date: joined })}</span>
    </div>}
  </Card>;
  const assignmentForm = <FormPanel action={setTeacherBatches} title={t('assignBatches')}>
    <input type="hidden" name="target" value={me ? 'me' : id} />
    {error && <FieldError id="assignment-error" message={t(error === 'not_allowed' ? 'revokeErrors.not_allowed' : 'revokeErrors.unknown')} />}
    {parseSaved(searchParams.saved) && <Banner tone="success">{t('savingComplete')}</Banner>}
    {(batches?.data ?? []).filter(b => !b.archived_at || selected.has(b.id)).map(b => (
      <label key={b.id} className="flex items-center gap-3 rounded-xl border border-line bg-field p-3 text-ink">
        <Checkbox name="batchId" value={b.id} defaultChecked={selected.has(b.id)} />
        <span className="break-words">{b.name}</span>
      </label>
    ))}
    <div className="w-fit"><SubmitButton label={t('saveBatches')} pendingLabel={common('saving')} trackChanges /></div>
  </FormPanel>;
  return <>
    <AppHeader title={t('teacherProfile')} backHref="/app/team" />
    <PageContainer width="reading" className="page-enter">
      <section className="hero-panel flex items-center gap-4 p-5 sm:p-7">
        <Avatar name={name} size="lg" className="relative z-10 size-16 text-xl" />
        <div className="relative z-10 min-w-0">
          <p className="text-sm font-semibold text-brand">{t('teacherProfile')}</p>
          <h2 className="break-words text-2xl font-bold tracking-tight text-ink">{name}</h2>
        </div>
      </section>
      <TeacherProfileTabs details={details} assignments={assignmentForm} name={name} userId={id}
        initialTab={showBatches ? 'batches' : 'details'}
        key={`${id}-${String(searchParams.saved ?? '')}-${String(searchParams.error ?? '')}`}
        removeAction={me ? undefined : removeTeacher} />
    </PageContainer>
  </>;
}
