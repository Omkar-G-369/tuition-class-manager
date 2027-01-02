import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth/auth";
import { getMyClass } from "@/lib/classes/classes";
import { parseUuid } from "@/lib/shared/ids";
import {
  parseAttendanceDate,
  parseAttendanceError,
  todayIST,
} from "@/lib/attendance/attendance-schemas";
import {
  parseGroupFilter,
  groupHref,
  groupValue,
} from "@/lib/groups/group-filter";
import {
  clampPage,
  parsePage,
  pageRange,
  totalPages,
} from "@/lib/shared/pagination";
import { AppHeader } from "@/components/layout/AppHeader";
import { PageContainer } from "@/components/ui/PageContainer";
import { GroupChips } from "@/components/groups/GroupChips";
import { Pagination } from "@/components/shared/Pagination";
import { saveAttendance } from "@/actions/attendance-actions";
import { AttendanceSheetForm } from "@/components/attendance/AttendanceSheetForm";
import { AttendanceCalendar } from "@/components/attendance/AttendanceCalendar";
import { parseSessionSaved } from "@/lib/sessions/session-schemas";
import { CalendarCheck, Info, UsersRound } from "lucide-react";
import { FieldError } from "@/components/ui/FieldError";
import { Banner } from "@/components/ui/Banner";
import { EmptyState } from "@/components/ui/EmptyState";
import { timed } from '@/lib/dev/timing';

export default async function BatchAttendance({
  params,
  searchParams,
}: {
  params: Promise<{ batchId: string; sessionId: string }>;
  searchParams: Promise<{
    date?: string | string[];
    month?: string | string[];
    group?: string | string[];
    page?: string | string[];
    error?: string | string[];
    saved?: string | string[];
  }>;
}) {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();
  const route = await params;
  const batchId = parseUuid(route.batchId);
  const sessionId = parseUuid(route.sessionId);
  if (!myClass || !batchId || !sessionId) notFound();
  const query = await searchParams;
  const today = todayIST();
  const requestedDate = parseAttendanceDate(query.date);
  const date =
    requestedDate && requestedDate >= "1900-01-01" && requestedDate <= today
      ? requestedDate
      : today;
  const filter = parseGroupFilter(query.group);
  const path = `/app/attendance/${batchId}/${sessionId}`;
  const error = parseAttendanceError(query.error);
  const [batch, groups, sessionResult, total] = await Promise.all([
    timed('attendance.batch', () => supabase
      .from("batches")
      .select("id, name")
      .eq("class_id", myClass.id)
      .eq("id", batchId)
      .maybeSingle()),
    timed('attendance.groups', () => supabase
      .from("student_groups")
      .select("id, name")
      .eq("class_id", myClass.id)
      .is("archived_at", null)
      .order("name")),
    timed('attendance.session', () => supabase.from('batch_sessions')
      .select('id, name, start_time, end_time').eq('class_id', myClass.id)
      .eq('batch_id', batchId).eq('id', sessionId).is('archived_at', null).maybeSingle()),
    timed('attendance.total', () => supabase
      .from("enrollments")
      .select("id", { count: "exact", head: true })
      .eq("class_id", myClass.id)
      .eq("batch_id", batchId)
      .eq("status", "active")),
  ]);
  if (batch.error || groups.error || total.error || sessionResult.error)
    throw new Error("Could not load attendance");
  if (!batch.data) notFound();
  const session = sessionResult.data;
  if (!session) notFound();
  const count = () => supabase
    .from("enrollments")
    .select("id", { count: "exact", head: true })
    .eq("class_id", myClass.id)
    .eq("batch_id", batchId)
    .eq("status", "active");
  const countResult = filter.kind === 'all' ? total : await timed('attendance.filteredCount', () =>
    filter.kind === 'group' ? count().eq('group_id', filter.id) : count().is('group_id', null));
  if (countResult.error) throw new Error("Could not count students");
  const pages = totalPages(countResult.count ?? 0);
  const requested = parsePage(query.page);
  const page = clampPage(requested, pages);
  if (page !== requested) redirect(groupHref(path, filter, page, date));
  const { from, to } = pageRange(page);
  const list = supabase
    .from("enrollments")
    .select("id, display_name")
    .eq("class_id", myClass.id)
    .eq("batch_id", batchId)
    .eq("status", "active");
  const filtered =
    filter.kind === "group"
      ? list.eq("group_id", filter.id)
      : filter.kind === "none"
        ? list.is("group_id", null)
        : list;
  const students = await timed('attendance.students', () => filtered
    .order("display_name")
    .order("id")
    .range(from, to));
  if (students.error) throw new Error("Could not load students");
  const rows = students.data ?? [];
  const attendance = rows.length
    ? await timed('attendance.marks', () => supabase
        .from("attendance")
        .select("enrollment_id, status")
        .eq("class_id", myClass.id)
        .eq("batch_id", batchId)
        .eq("session_id", sessionId)
        .eq("on_date", date)
        .in(
          "enrollment_id",
          rows.map((r) => r.id),
        ))
    : null;
  if (attendance?.error) throw new Error("Could not load marks");
  const marks = new Map(
    (attendance?.data ?? []).map((a) => [a.enrollment_id, a.status]),
  );
  const t = await getTranslations("AttendanceSheet");
  const locale = await getLocale();
  const selectedDate = new Intl.DateTimeFormat(locale, {
    dateStyle: "full",
    timeZone: "UTC",
  }).format(new Date(date + "T00:00:00Z"));
  return (
    <>
      <AppHeader
        title={batch.data.name}
        backHref="/app/attendance"
        sticky={false}
      />
      <PageContainer width="reading" className="gap-4">
        <section className="hero-panel flex flex-col gap-3 p-4 sm:p-5">
          <div className="relative z-10 flex items-center gap-3">
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-ink">
              <CalendarCheck className="size-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="break-words text-xl font-bold tracking-tight text-ink">
                {session.name}
              </h2>
              <p className="break-words text-sm text-ink-soft">
                {batch.data.name}
                {session.start_time && session.end_time
                  ? ` · ${session.start_time.slice(0, 5)}–${session.end_time.slice(0, 5)}`
                  : ""}
              </p>
            </div>
          </div>
          <div className="relative z-10 flex flex-wrap items-center gap-2 border-t border-brand/20 pt-3">
            <p className="rounded-full bg-surface px-3 py-1 text-sm font-semibold text-brand">
              {selectedDate}
            </p>
            <span className="inline-flex items-center gap-1.5 text-sm text-ink-soft">
              <UsersRound className="size-4" aria-hidden="true" />
              {t("batchTotal", { count: total.count ?? 0 })}
            </span>
          </div>
        </section>
        <AttendanceCalendar
          date={date}
          today={today}
          month={query.month}
          path={path}
          filter={filter}
        />
        <GroupChips
          groups={groups.data ?? []}
          filter={filter}
          path={path}
          date={date}
        />
        {error && (
          <FieldError id="attendance-error" message={t(`errors.${error}`)} />
        )}
        {parseSessionSaved(query.saved) && (
          <Banner tone="success">{t("saved")}</Banner>
        )}
        <p className="flex items-start gap-2 text-sm text-ink-soft">
          <Info
            className="mt-0.5 size-4 shrink-0 text-info"
            aria-hidden="true"
          />
          {t("startsPresent")}
        </p>
        {rows.length > 0 && (
          <AttendanceSheetForm
            key={`${batchId}-${sessionId}-${date}-${groupValue(filter)}-${page}`}
            students={rows.map((student) => ({
              id: student.id,
              name: student.display_name,
              status: marks.get(student.id) ?? "",
            }))}
            batchId={batchId}
            sessionId={sessionId}
            date={date}
            group={groupValue(filter)}
            action={saveAttendance}
            labels={{
              present: t("present"),
              absent: t("absent"),
              late: t("late"),
              leave: t("leave"),
              presentAll: t("presentAll"),
              unmarked: t("unmarked"),
              save: t("save"),
            }}
          />
        )}
        {rows.length === 0 && (
          <EmptyState
            icon={<UsersRound className="size-6" aria-hidden="true" />}
            message={t("empty")}
          />
        )}
        <Pagination
          basePath={path}
          page={page}
          pages={pages}
          filter={filter}
          date={date}
        />
      </PageContainer>
    </>
  );
}
