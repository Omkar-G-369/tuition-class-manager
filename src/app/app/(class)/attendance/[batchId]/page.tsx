import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarClock, ChevronRight } from "lucide-react";
import { requireUser } from "@/lib/auth/auth";
import { getMyClass } from "@/lib/classes/classes";
import { parseUuid } from "@/lib/shared/ids";
import { todayIST } from "@/lib/attendance/attendance-schemas";
import { splitSessions } from "@/lib/sessions/session-today";
import { weekdayLabel } from "@/lib/sessions/session-schemas";
import { AppHeader } from "@/components/layout/AppHeader";
import { PageContainer } from "@/components/ui/PageContainer";
import { EmptyState } from "@/components/ui/EmptyState";

export default async function SessionPicker({
  params,
}: {
  params: Promise<{ batchId: string }>;
}) {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();
  const id = parseUuid((await params).batchId);
  if (!myClass || !id) notFound();
  const [batch, sessions] = await Promise.all([
    supabase
      .from("batches")
      .select("id, name")
      .eq("class_id", myClass.id)
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("batch_sessions")
      .select("id, name, weekdays, start_time, end_time")
      .eq("class_id", myClass.id)
      .eq("batch_id", id)
      .is("archived_at", null)
      .order("start_time", { nullsFirst: false })
      .order("name"),
  ]);
  if (batch.error || sessions.error) throw new Error("Could not load sessions");
  if (!batch.data) notFound();
  const rows = sessions.data ?? [];
  if (rows.length === 1) redirect(`/app/attendance/${id}/${rows[0].id}`);
  const t = await getTranslations("Sessions");
  const locale = await getLocale();
  const split = splitSessions(rows, todayIST());
  const section = (title: string, list: typeof rows) =>
    list.length > 0 && (
      <section className="flex flex-col gap-3">
        <h2 className="type-section text-ink">{title}</h2>
        {list.map((s) => (
          <Link
            key={s.id}
            href={`/app/attendance/${id}/${s.id}`}
            className="interactive-card focus-ring flex items-center gap-3 p-3 sm:p-4"
          >
            <span className="icon-tile">
              <CalendarClock className="size-6" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">{s.name}</span>
              <span className="block text-sm text-ink-soft">
                {s.weekdays
                  .map((d: number) => weekdayLabel(d, locale))
                  .join(", ")}
                {s.start_time && s.end_time
                  ? ` · ${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)}`
                  : ""}
              </span>
            </span>
            <ChevronRight
              className="size-5 shrink-0 text-ink-soft"
              aria-hidden="true"
            />
          </Link>
        ))}
      </section>
    );
  return (
    <>
      <AppHeader title={batch.data.name} backHref="/app/attendance" />
      <PageContainer width="reading">
        {rows.length ? (
          <>
            {section(t("today"), split.today)}
            {section(t("otherSessions"), split.other)}
          </>
        ) : (
          <EmptyState
            icon={<CalendarClock className="size-6" aria-hidden="true" />}
            message={t("empty")}
          />
        )}
      </PageContainer>
    </>
  );
}
