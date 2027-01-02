import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarDays, Plus } from "lucide-react";
import { requireOwnerClass } from "@/lib/auth/authorized-class";
import { parseUuid } from "@/lib/shared/ids";
import { parseGroupFilter } from "@/lib/groups/group-filter";
import {
  filterByGroup,
  groupByWeekday,
  daysWithSlots,
  pickDay,
  istNow,
  isInProgress,
  formatSlotRange,
  weekdayName,
  subjectAccent,
  type SlotView,
} from "@/lib/timetable/timetable-view";
import { parseTimetableError } from "@/lib/timetable/timetable-schemas";
import { AppHeader } from "@/components/layout/AppHeader";
import { PageContainer } from "@/components/ui/PageContainer";
import { Button } from "@/components/ui/Button";
import { StatusPill } from "@/components/ui/StatusPill";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { GroupChips } from "@/components/groups/GroupChips";
import { Banner } from "@/components/ui/Banner";
import { FieldError } from "@/components/ui/FieldError";
import { requireUser } from "@/lib/auth/auth";
import { CopyDaySlots } from "@/components/timetable/CopyDaySlots";

export default async function BatchTimetable({
  params,
  searchParams,
}: {
  params: Promise<{ batchId: string }>;
  searchParams: Promise<{
    day?: string | string[];
    group?: string | string[];
    saved?: string | string[];
    error?: string | string[];
  }>;
}) {
  const [{ supabase, myClass }, { user }] = await Promise.all([
    requireOwnerClass(),
    requireUser(),
  ]);
  const id = parseUuid((await params).batchId);
  if (!id) notFound();
  const q = await searchParams,
    t = await getTranslations("Timetable"),
    locale = await getLocale();
  const [batch, slots, subjects, groups, sessions, owner, teachers] =
    await Promise.all([
      supabase
        .from("batches")
        .select("id,name")
        .eq("class_id", myClass.id)
        .eq("id", id)
        .is("archived_at", null)
        .maybeSingle(),
      supabase
        .from("timetable_slots")
        .select(
          "id,class_id,batch_id,session_id,weekday,start_time,end_time,subject_id,teacher_id,group_id",
        )
        .eq("class_id", myClass.id)
        .eq("batch_id", id)
        .order("weekday")
        .order("start_time")
        .limit(200),
      supabase
        .from("subjects")
        .select("id,name")
        .eq("class_id", myClass.id)
        .is("archived_at", null)
        .order("name"),
      supabase
        .from("student_groups")
        .select("id,name")
        .eq("class_id", myClass.id)
        .is("archived_at", null)
        .order("name"),
      supabase
        .from("batch_sessions")
        .select("id,name")
        .eq("class_id", myClass.id)
        .eq("batch_id", id)
        .is("archived_at", null)
        .order("name"),
      supabase
        .from("profiles")
        .select("user_id,display_name")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("batch_assignments")
        .select("user_id")
        .eq("class_id", myClass.id)
        .eq("batch_id", id),
    ]);
  if (!batch.data) notFound();
  if (
    batch.error ||
    slots.error ||
    subjects.error ||
    groups.error ||
    sessions.error ||
    owner.error ||
    teachers.error
  )
    throw new Error("Could not load timetable");
  const teacherIds = [...new Set((teachers.data ?? []).map((row) => row.user_id))];
  const { data: teacherProfiles, error: profilesError } = teacherIds.length
    ? await supabase.from("profiles").select("user_id,display_name").in("user_id", teacherIds)
    : { data: [], error: null };
  if (profilesError) throw new Error("Could not load timetable");
  const raw = (slots.data ?? []) as SlotView[],
    filter = parseGroupFilter(q.group),
    visible = filterByGroup(raw, filter.kind === "group" ? filter.id : null),
    grouped = groupByWeekday(visible),
    today = istNow(new Date()).weekday,
    day = pickDay(q.day, today),
    days = daysWithSlots(visible),
    sourceDays = daysWithSlots(raw),
    sn = new Map((subjects.data ?? []).map((s) => [s.id, s.name])),
    gn = new Map((groups.data ?? []).map((g) => [g.id, g.name])),
    sess = new Map((sessions.data ?? []).map((s) => [s.id, s.name]));
  const names = new Map<string, string>();
  for (const profile of teacherProfiles ?? []) names.set(profile.user_id, profile.display_name);
  if (owner.data) names.set(owner.data.user_id, owner.data.display_name);
  const now = istNow(new Date()),
    error = parseTimetableError(q.error);
  return (
    <>
      <AppHeader title={batch.data.name} backHref="/app/timetable" />
      <PageContainer width="wide" className="page-enter gap-4">
        {q.saved && <Banner tone="success">{t("saved")}</Banner>}
        {error && (
          <FieldError id="timetable-error" message={t("errors." + error)} />
        )}
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 7 }, (_, i) => i + 1).map((n) => (
            <Link
              key={n}
              href={`/app/timetable/${id}?day=${n}`}
              className={`focus-ring relative flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 font-semibold motion-safe:transition ${day === n ? "border-brand bg-brand-tint text-brand" : "border-line bg-surface text-ink-soft"}`}
            >
              {weekdayName(n, locale)}
              {days.has(n) && (
                <span className="absolute bottom-1 size-1 rounded-full bg-brand" />
              )}
            </Link>
          ))}
        </div>
        <GroupChips
          groups={groups.data ?? []}
          filter={filter}
          path={`/app/timetable/${id}`}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="type-section">
            {weekdayName(day, locale, "long")}
            {day === today ? " · " + t("today") : ""}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <CopyDaySlots
              batchId={id}
              targetDay={day}
              targetLabel={weekdayName(day, locale, "long")}
              sources={Array.from(sourceDays)
                .filter((sourceDay) => sourceDay !== day)
                .map((sourceDay) => ({ value: sourceDay, label: weekdayName(sourceDay, locale) }))}
              labels={{ button: t("copySchedule"), from: t("copyFrom"), copyTo: t("copyTo"), close: t("cancel") }}
            />
            <Button href={`/app/timetable/${id}/new?day=${day}`} size="sm">
              <Plus className="size-4" />
              {t("addSlot")}
            </Button>
          </div>
        </div>
        {!grouped.get(day)?.length && (
          <EmptyState
            icon={<CalendarDays className="size-6" />}
            message={t("emptyDay", { day: weekdayName(day, locale, "long") })}
            action={
              <Button href={`/app/timetable/${id}/new?day=${day}`}>
                {t("addSlot")}
              </Button>
            }
          />
        )}
        <ul className="grid gap-3 md:grid-cols-2">
          {grouped.get(day)?.map((s, i) => {
            const subject = sn.get(s.subject_id) ?? "";
            return (
              <li
                key={s.id}
                className="page-enter motion-safe:transition"
                style={undefined}
              >
                <Link
                  href={`/app/timetable/${id}/${s.id}/edit`}
                  className="surface-card focus-ring flex min-h-28 gap-3 p-4"
                >
                  <span
                    className={`w-1 shrink-0 rounded-full bg-brand-${[500, 600, 700, 400, 300, 200][subjectAccent(s.subject_id)]}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-brand">
                      {formatSlotRange(s.start_time, s.end_time, locale)}
                    </p>
                    <p className="font-bold text-ink">{subject}</p>
                    {sessions.data!.length > 1 && (
                      <p className="text-sm text-ink-soft">
                        {sess.get(s.session_id)}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-2">
                      {s.teacher_id ? (
                        <span className="inline-flex items-center gap-1 text-sm">
                          <Avatar
                            name={names.get(s.teacher_id) ?? t("teacher")}
                            size="sm"
                          />
                          {names.get(s.teacher_id) ?? t("teacher")}
                        </span>
                      ) : (
                        <StatusPill>{t("noTeacher")}</StatusPill>
                      )}
                      <StatusPill>
                        {s.group_id ? gn.get(s.group_id) : t("everyone")}
                      </StatusPill>
                      {isInProgress(s, now) && (
                        <StatusPill tone="success">{t("now")}</StatusPill>
                      )}
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </PageContainer>
    </>
  );
}
