import { notFound, redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { requireUser } from '@/lib/auth/auth';
import { getMyClass } from '@/lib/classes/classes';
import { parseUuid } from '@/lib/shared/ids';
import { parseAttendanceDate, parseAttendanceError, todayIST } from '@/lib/attendance/attendance-schemas';
import { parseGroupFilter, groupHref, groupValue } from '@/lib/groups/group-filter';
import { clampPage, parsePage, pageRange, totalPages } from '@/lib/shared/pagination';
import { AppHeader } from '@/components/layout/AppHeader';
import { PageContainer } from '@/components/ui/PageContainer';
import { GroupChips } from '@/components/GroupChips';
import { Pagination } from '@/components/Pagination';
import { saveAttendance } from '@/actions/attendance-actions';
import { AttendanceSheetForm } from '@/components/AttendanceSheetForm';
import { AttendanceCalendar } from '@/components/AttendanceCalendar';
import { CalendarCheck } from 'lucide-react';

export default async function BatchAttendance({ params, searchParams }: {
  params: Promise<{ batchId: string }>;
  searchParams: Promise<{ date?: string | string[]; month?: string | string[]; group?: string | string[]; page?: string | string[]; error?: string | string[] }>;
}) {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();
  const batchId = parseUuid((await params).batchId);
  if (!myClass || !batchId) notFound();
  const query = await searchParams;
  const today = todayIST();
  const requestedDate = parseAttendanceDate(query.date);
  const date = requestedDate && requestedDate >= '1900-01-01' && requestedDate <= today ? requestedDate : today;
  const filter = parseGroupFilter(query.group);
  const path = `/app/attendance/${batchId}`;
  const error = parseAttendanceError(query.error);
  const [batch, groups, total] = await Promise.all([
    supabase.from('batches').select('id, name').eq('class_id', myClass.id).eq('id', batchId).maybeSingle(),
    supabase.from('student_groups').select('id, name').eq('class_id', myClass.id).is('archived_at', null).order('name'),
    supabase.from('enrollments').select('id', { count: 'exact', head: true }).eq('class_id', myClass.id).eq('batch_id', batchId).eq('status', 'active'),
  ]);
  if (batch.error || groups.error || total.error) throw new Error('Could not load attendance');
  if (!batch.data) notFound();
  const count = supabase.from('enrollments').select('id', { count: 'exact', head: true })
    .eq('class_id', myClass.id).eq('batch_id', batchId).eq('status', 'active');
  const filteredCount = filter.kind === 'group' ? count.eq('group_id', filter.id) : filter.kind === 'none' ? count.is('group_id', null) : count;
  const countResult = await filteredCount;
  if (countResult.error) throw new Error('Could not count students');
  const pages = totalPages(countResult.count ?? 0);
  const requested = parsePage(query.page);
  const page = clampPage(requested, pages);
  if (page !== requested) redirect(groupHref(path, filter, page, date));
  const { from, to } = pageRange(page);
  const list = supabase.from('enrollments').select('id, display_name').eq('class_id', myClass.id)
    .eq('batch_id', batchId).eq('status', 'active');
  const filtered = filter.kind === 'group' ? list.eq('group_id', filter.id) : filter.kind === 'none' ? list.is('group_id', null) : list;
  const students = await filtered.order('display_name').order('id').range(from, to);
  if (students.error) throw new Error('Could not load students');
  const rows = students.data ?? [];
  const attendance = rows.length ? await supabase.from('attendance').select('enrollment_id, status')
    .eq('class_id', myClass.id).eq('batch_id', batchId).eq('on_date', date).in('enrollment_id', rows.map(r => r.id)) : null;
  if (attendance?.error) throw new Error('Could not load marks');
  const marks = new Map((attendance?.data ?? []).map(a => [a.enrollment_id, a.status]));
  const t = await getTranslations('AttendanceSheet');
  const locale = await getLocale();
  const selectedDate = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
  return <>
    <AppHeader title={batch.data.name} backHref="/app/attendance" />
    <PageContainer>
      <section className="hero-panel flex flex-col gap-3 p-5 sm:p-6">
        <div className="relative z-10 flex items-center gap-3">
          <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-ink">
            <CalendarCheck className="size-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="break-words text-2xl font-bold tracking-tight text-ink">{batch.data.name}</h2>
            <p className="text-sm text-ink-soft">{t('batchTotal', { count: total.count ?? 0 })}</p>
          </div>
        </div>
        <p className="relative z-10 self-start rounded-full border border-brand/25 bg-surface px-3 py-1.5 text-sm font-semibold text-brand">{selectedDate}</p>
      </section>
      <AttendanceCalendar date={date} today={today} month={query.month} path={path} filter={filter} />
      <GroupChips groups={groups.data ?? []} filter={filter} path={path} date={date} />
      {error && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-danger">{t(`errors.${error}`)}</p>}
      {rows.length > 0 && <AttendanceSheetForm key={`${batchId}-${date}-${groupValue(filter)}-${page}`}
        students={rows.map(student => ({ id: student.id, name: student.display_name, status: marks.get(student.id) ?? '' }))}
        batchId={batchId} date={date} group={groupValue(filter)} action={saveAttendance}
        labels={{ present: t('present'), absent: t('absent'), late: t('late'), leave: t('leave'),
          presentAll: t('presentAll'), unmarked: t('unmarked'), save: t('save') }} />}
      <Pagination basePath={path} page={page} pages={pages} filter={filter} date={date} />
    </PageContainer>
  </>;
}
