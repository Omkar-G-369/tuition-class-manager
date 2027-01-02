import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarDays, ChevronRight, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth/auth";
import { getMyClass } from "@/lib/classes/classes";
import {
  istNow,
  groupByWeekday,
  weekdayName,
  formatSlotRange,
  isInProgress,
  type SlotView,
} from "@/lib/timetable/timetable-view";
import { AppHeader } from "@/components/layout/AppHeader";
import { PageContainer } from "@/components/ui/PageContainer";
import { Card } from "@/components/ui/Card";
import { StatusPill } from "@/components/ui/StatusPill";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";

export default async function TimetableHome() {
  const { supabase, user } = await requireUser();
  const myClass = await getMyClass();
  if (!myClass) notFound();
  const t = await getTranslations("Timetable");
  const locale = await getLocale();
  if (myClass.role === "owner") {
    const { data, error } = await supabase
      .from("batches")
      .select("id,name")
      .eq("class_id", myClass.id)
      .is("archived_at", null)
      .order("name");
    if (error) throw new Error("Could not load batches");
    return (
      <>
        <AppHeader title={t("title")} />
        <PageContainer width="wide" className="page-enter gap-4">
          {!data?.length && (
            <EmptyState
              icon={<CalendarDays className="size-6" aria-hidden="true" />}
              message={t("noBatches")}
              action={
                <Button href="/app/batches/new">
                  <Plus className="size-5" aria-hidden="true" />
                  {(await getTranslations("Batches"))("add")}
                </Button>
              }
            />
          )}
          <ul className="grid gap-3 sm:grid-cols-2">
            {data?.map((batch, i) => (
              <li
                key={batch.id}
                className={
                  i < 8
                    ? `motion-safe:animate-card-in motion-safe:[animation-delay:${i * 35}ms]`
                    : undefined
                }
              >
                <Link
                  className="interactive-card focus-ring flex min-h-16 items-center gap-3 p-4"
                  href={`/app/timetable/${batch.id}`}
                >
                  <span className="icon-tile">
                    <CalendarDays className="size-5" aria-hidden="true" />
                  </span>
                  <span className="flex-1 font-semibold text-ink">
                    {batch.name}
                  </span>
                  <ChevronRight
                    className="size-5 text-ink-soft"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </PageContainer>
      </>
    );
  }
  const [slots, subjects, batches] = await Promise.all([
    supabase
      .from("timetable_slots")
      .select(
        "id,class_id,batch_id,session_id,weekday,start_time,end_time,subject_id,teacher_id,group_id",
      )
      .eq("class_id", myClass.id)
      .eq("teacher_id", user.id)
      .order("weekday")
      .order("start_time")
      .limit(100),
    supabase
      .from("subjects")
      .select("id,name")
      .eq("class_id", myClass.id)
      .is("archived_at", null),
    supabase
      .from("batches")
      .select("id,name")
      .eq("class_id", myClass.id)
      .is("archived_at", null),
  ]);
  if (slots.error || subjects.error || batches.error)
    throw new Error("Could not load timetable");
  const grouped = groupByWeekday((slots.data ?? []) as SlotView[]);
  const subjectNames = new Map(
    (subjects.data ?? []).map((row) => [row.id, row.name]),
  );
  const batchNames = new Map(
    (batches.data ?? []).map((row) => [row.id, row.name]),
  );
  const now = istNow(new Date());
  const days = [...grouped].sort(([a], [b]) =>
    a === now.weekday ? -1 : b === now.weekday ? 1 : a - b,
  );
  return (
    <>
      <AppHeader title={t("myTitle")} />
      <PageContainer width="wide" className="page-enter gap-4">
        {!slots.data?.length && (
          <EmptyState
            icon={<CalendarDays className="size-6" aria-hidden="true" />}
            message={t("emptyMine")}
          />
        )}
        {days.map(
          ([day, list]) =>
            list.length > 0 && (
              <section key={day}>
                <h2 className="type-section mb-2 text-ink">
                  {weekdayName(day, locale, "long")}
                  {day === now.weekday ? ` · ${t("today")}` : ""}
                </h2>
                <div className="grid gap-2 sm:grid-cols-2">
                  {list.map((slot) => (
                    <Card
                      key={slot.id}
                      className="flex flex-wrap items-center gap-3 p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-brand">
                          {formatSlotRange(
                            slot.start_time,
                            slot.end_time,
                            locale,
                          )}
                        </p>
                        <p className="font-semibold text-ink">
                          {subjectNames.get(slot.subject_id)}
                        </p>
                        <p className="text-sm text-ink-soft">
                          {batchNames.get(slot.batch_id)}
                        </p>
                        {slot.group_id && (
                          <StatusPill>{slot.group_id}</StatusPill>
                        )}
                      </div>
                      {isInProgress(slot, now) && (
                        <StatusPill tone="success">{t("now")}</StatusPill>
                      )}
                      <Button
                        href={`/app/attendance/${slot.batch_id}/${slot.session_id}`}
                        size="sm"
                      >
                        {t("takeAttendance")}
                      </Button>
                    </Card>
                  ))}
                </div>
              </section>
            ),
        )}
      </PageContainer>
    </>
  );
}
