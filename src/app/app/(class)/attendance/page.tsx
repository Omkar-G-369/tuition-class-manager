import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarCheck, ChevronRight, Layers, UsersRound } from "lucide-react";
import { requireUser } from "@/lib/auth/auth";
import { getMyClass } from "@/lib/classes/classes";
import {
  parseAttendanceDate,
  todayIST,
} from "@/lib/attendance/attendance-schemas";
import { AttendanceCalendar } from "@/components/attendance/AttendanceCalendar";
import { AppHeader } from "@/components/layout/AppHeader";
import { PageContainer } from "@/components/ui/PageContainer";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusPill } from "@/components/ui/StatusPill";
import { Button } from "@/components/ui/Button";
import { Plus } from "lucide-react";

// Supabase limits each response. Read all pages in a stable order.
async function readPages<T>(
  fetchPage: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: unknown }>,
) {
  const rows: T[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await fetchPage(from, from + 499);
    if (error) throw new Error("Could not load attendance overview");
    rows.push(...(data ?? []));
    if (!data || data.length < 500) return rows;
  }
}

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{
    date?: string | string[];
    month?: string | string[];
  }>;
}) {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();
  const t = await getTranslations("AttendanceSheet");
  const batchText = await getTranslations("Batches");
  const tabs = await getTranslations("Tabs");
  const locale = await getLocale();
  if (!myClass) return null;
  const query = await searchParams;
  const today = todayIST();
  const requested = parseAttendanceDate(query.date);
  const date =
    requested && requested >= "1900-01-01" && requested <= today
      ? requested
      : today;
  const classId = myClass.id;
  const [batches, sessions] = await Promise.all([
    readPages((a, b) =>
      supabase
        .from("batches")
        .select("id, name")
        .eq("class_id", classId)
        .is("archived_at", null)
        .order("id")
        .range(a, b),
    ),
    readPages((a, b) =>
      supabase
        .from("batch_sessions")
        .select("id, batch_id, name")
        .eq("class_id", classId)
        .is("archived_at", null)
        .order("id")
        .range(a, b),
    ),
  ]);
  const studentCounts = new Map<string, number>();
  const markedCounts = new Map<string, number>();
  const number = new Intl.NumberFormat(locale);
  const totals = { present: 0, absent: 0, late: 0, leave: 0, unmarked: 0 };
  const counts = await Promise.all(
    batches.map(async (batch) => {
      const { count, error } = await supabase
        .from("enrollments")
        .select("id", { count: "exact", head: true })
        .eq("class_id", classId)
        .eq("batch_id", batch.id)
        .eq("status", "active");
      if (error) throw new Error("Could not count students");
      return [batch.id, count ?? 0] as const;
    }),
  );
  for (const [id, count] of counts) studentCounts.set(id, count);
  const statuses = ["present", "absent", "late", "leave"] as const;
  const sessionCounts = await Promise.all(
    sessions.map(async (session) => {
      const counts = await Promise.all(
        statuses.map(async (status) => {
          const { count, error } = await supabase
            .from("attendance")
            .select("enrollments!inner(id)", { count: "exact", head: true })
            .eq("class_id", classId)
            .eq("session_id", session.id)
            .eq("on_date", date)
            .eq("status", status)
            .eq("enrollments.class_id", classId)
            .eq("enrollments.batch_id", session.batch_id)
            .eq("enrollments.status", "active");
          if (error) throw new Error("Could not count attendance");
          return count ?? 0;
        }),
      );
      return { session, counts };
    }),
  );
  for (const { session, counts } of sessionCounts) {
    let marked = 0;
    statuses.forEach((status, index) => {
      totals[status] += counts[index];
      marked += counts[index];
    });
    markedCounts.set(session.id, marked);
    totals.unmarked += (studentCounts.get(session.batch_id) ?? 0) - marked;
  }
  const studentTotal = counts.reduce((sum, [, count]) => sum + count, 0);
  const sessionsByBatch = new Map<string, typeof sessions>();
  for (const session of sessions) {
    const list = sessionsByBatch.get(session.batch_id) ?? [];
    list.push(session);
    sessionsByBatch.set(session.batch_id, list);
  }
  const dateLabel = new Intl.DateTimeFormat(locale, {
    dateStyle: "full",
    timeZone: "UTC",
  }).format(new Date(date + "T00:00:00Z"));
  const statusTone = {
    present: "success",
    absent: "danger",
    late: "warning",
    leave: "info",
    unmarked: "neutral",
  } as const;
  return (
    <>
      <AppHeader title={tabs("attendance")} />
      <PageContainer width="wide" className="gap-4">
        <AttendanceCalendar
          date={date}
          today={today}
          month={query.month}
          path="/app/attendance"
          filter={{ kind: "all" }}
        />
        <section className="hero-panel flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div className="relative z-10 flex items-center gap-3">
            <span className="icon-tile">
              <CalendarCheck className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="type-section text-ink">{t("overview")}</h2>
              <p className="text-sm text-ink-soft">{dateLabel}</p>
            </div>
          </div>
          <StatusPill tone="info">
            <UsersRound className="size-4" aria-hidden="true" />
            {t("studentCount", { count: studentTotal })}
          </StatusPill>
        </section>
        <div className="flex flex-wrap gap-2 rounded-2xl border border-line bg-surface p-3 sm:p-4">
          {(Object.keys(totals) as (keyof typeof totals)[]).map((key) => (
            <StatusPill key={key} tone={statusTone[key]}>
              {t(key)} · {number.format(totals[key])}
            </StatusPill>
          ))}
        </div>
        {!batches.length && (
          <EmptyState
            icon={<Layers className="size-6" aria-hidden="true" />}
            message={t("noBatches")}
            action={
              myClass.role === "owner" && (
                <Button href="/app/batches/new">
                  <Plus className="size-5" aria-hidden="true" />
                  {batchText("add")}
                </Button>
              )
            }
          />
        )}
        {batches.map((batch) => {
          const memberCount = studentCounts.get(batch.id) ?? 0;
          const batchSessions = sessionsByBatch.get(batch.id) ?? [];
          return (
            <section
              key={batch.id}
              className="surface-card flex flex-col gap-3 p-4 sm:p-5"
            >
              <div className="flex items-center gap-3">
                <span className="icon-tile">
                  <Layers className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="type-section break-words text-ink">
                    {batch.name}
                  </h3>
                </div>
              </div>
              {!batchSessions.length && (
                <Link
                  className="focus-ring text-sm font-semibold text-brand"
                  href={`/app/attendance/${batch.id}`}
                >
                  {t("view")}
                </Link>
              )}
              {batchSessions.map((session) => {
                const marked = markedCounts.get(session.id) ?? 0;
                const href = `/app/attendance/${batch.id}/${session.id}?date=${date}`;
                return (
                  <div
                    key={session.id}
                    className="rounded-2xl border border-line bg-field p-3 sm:p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-semibold text-ink">{session.name}</h4>
                      <StatusPill
                        tone={
                          marked > 0 && marked === memberCount
                            ? "success"
                            : "warning"
                        }
                      >
                        {marked > 0 && marked === memberCount
                          ? t("markedLabel")
                          : t("unmarked")}
                      </StatusPill>
                    </div>
                    <p className="mt-1 text-xs text-ink-soft">
                      {t("marked", { marked, total: memberCount })}
                    </p>
                    <Link
                      href={href}
                      className="focus-ring mt-3 inline-flex items-center gap-1 rounded-lg text-sm font-semibold text-brand"
                    >
                      {t("view")}{" "}
                      <ChevronRight className="size-4" aria-hidden="true" />
                    </Link>
                  </div>
                );
              })}
            </section>
          );
        })}
      </PageContainer>
    </>
  );
}
