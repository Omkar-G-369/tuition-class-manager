import { ContactRound, Layers, Pencil } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { StudentProfileTabs } from "@/components/students/StudentProfileTabs";
import { RemoveStudentModal } from "@/components/students/RemoveStudentModal";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth/auth";
import { getMyClass } from "@/lib/classes/classes";
import { parseUuid } from "@/lib/shared/ids";
import { AppHeader } from "@/components/layout/AppHeader";
import { PageContainer } from "@/components/ui/PageContainer";
import { parseRemoveError } from "@/lib/students/student-remove";
import { revokeStudent } from "@/actions/student-actions";
import { getParentContacts } from "@/lib/students/parent-contacts";
import { todayIST } from "@/lib/attendance/attendance-schemas";
import {
  HISTORY_ROW_LIMIT,
  monthBounds,
  parseHistoryMonth,
} from "@/lib/attendance/attendance-history";
import { StudentAttendanceHistory } from "@/components/students/StudentAttendanceHistory";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    error?: string | string[];
    month?: string | string[];
    tab?: string | string[];
  }>;
};

// Student details and owner-only editing.
export default async function StudentPage({ params, searchParams }: Props) {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();
  if (!myClass) notFound();
  const id = parseUuid((await params).id); // same rule as any id from the address bar: a real UUID or nothing
  if (!id) notFound();
  const query = await searchParams;
  const error = parseRemoveError(query.error);
  const today = todayIST();
  const month = parseHistoryMonth(query.month, today);
  const { start, end } = monthBounds(month);
  const tab = Array.isArray(query.tab) ? query.tab[0] : query.tab;

  const { data: s, error: loadError } = await supabase
    .from("enrollments")
    .select(
      "id, class_id, display_name, batch_id, group_id, status, students(student_code)",
    )
    .eq("class_id", myClass.id)
    .eq("id", id)
    .maybeSingle();
  if (loadError) throw new Error("could not load the student");
  if (!s) notFound(); // missing, or in another class: the same answer for both
  // one round of queries, all at the same time (the page used to wait for each one in turn).
  // Every query is limited to this class; the database row rules decide what this person may see on top of that.
  const [[contact], batchResult, groupResult, marks, sessionList] =
    await Promise.all([
      getParentContacts(supabase, myClass.id, [id]),
      s.batch_id
        ? supabase
            .from("batches")
            .select("name")
            .eq("class_id", myClass.id)
            .eq("id", s.batch_id)
            .maybeSingle()
        : null,
      s.group_id
        ? supabase
            .from("student_groups")
            .select("name")
            .eq("class_id", myClass.id)
            .eq("id", s.group_id)
            .maybeSingle()
        : null,
      tab === "attendance" ? supabase
        .from("attendance")
        .select("on_date, session_id, status")
        .eq("class_id", myClass.id)
        .eq("enrollment_id", id)
        .gte("on_date", start)
        .lte("on_date", end)
        .order("on_date", { ascending: false })
        .limit(HISTORY_ROW_LIMIT + 1) : null,
      tab === "attendance" && s.batch_id ? supabase
        .from("batch_sessions")
        .select("id, name")
        .eq("class_id", myClass.id).eq("batch_id", s.batch_id)
        .order("start_time")
        .limit(200) : null,
    ]);
  if (marks?.error || sessionList?.error)
    throw new Error("Could not load attendance");
  if (groupResult?.error) throw new Error("Could not load group");
  const canEdit =
    myClass?.role === "owner" &&
    myClass.id === s.class_id &&
    s.status !== "revoked";
  const batch: string | null = batchResult?.data?.name ?? null;
  const group: string | null = groupResult?.data?.name ?? null;
  const allMarks = marks?.data ?? [];
  const truncated = allMarks.length > HISTORY_ROW_LIMIT;
  const groups = await getTranslations("Groups");

  const t = await getTranslations("Students");
  const relation: unknown = s.students;
  const student: unknown = Array.isArray(relation) ? relation[0] : relation;
  const code =
    student &&
    typeof student === "object" &&
    "student_code" in student &&
    typeof student.student_code === "string"
      ? student.student_code
      : null;
  const profile = await getTranslations("StudentProfile");
  const row = (label: string, value: string | null | undefined) => (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-sm font-medium text-ink-soft">{label}</dt>
      <dd className="break-words text-base font-semibold text-ink">
        {value || "—"}
      </dd>
    </div>
  );

  return (
    <>
      <AppHeader title={t("title")} backHref="/app/students" />
      <PageContainer width="reading" className="page-enter gap-6">
        <section
          className="hero-panel flex flex-col gap-5 p-5 sm:p-7"
          aria-label={profile("profile")}
        >
          <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
              <Avatar
                name={s.display_name}
                size="lg"
                className="size-16 text-xl"
              />
              <div className="flex min-w-0 flex-col gap-1">
                <p className="text-sm font-semibold text-brand">
                  {profile("profile")}
                </p>
                <h2 className="break-words text-2xl font-bold leading-snug tracking-tight text-ink sm:text-3xl">
                  {s.display_name}
                </h2>
                <p className="break-words text-sm text-ink-soft">
                  {t("studentId")} · {code || "—"}
                </p>
              </div>
            </div>
            {canEdit && (
              <div className="flex flex-wrap gap-2">
                <Button href={`/app/students/${id}/edit`} variant="secondary">
                  <Pencil
                    className="size-5"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  {profile("edit")}
                </Button>
                <RemoveStudentModal
                  studentName={s.display_name}
                  id={id}
                  error={
                    error
                      ? profile(
                          error === "not_allowed"
                            ? "removeNotAllowed"
                            : "removeUnknown",
                        )
                      : undefined
                  }
                  labels={{
                    remove: profile("remove"),
                    title: profile("removeTitle"),
                    description: profile("removeDescription"),
                    confirmCheck: profile("removeConfirm"),
                    cancel: profile("cancel"),
                    close: profile("close"),
                    removing: profile("removing"),
                  }}
                  removeStudent={revokeStudent}
                />
              </div>
            )}
          </div>
          <div className="relative z-10 flex flex-wrap items-center gap-2 border-t border-brand/20 pt-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink">
              <Layers
                className="size-5 text-brand"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span className="break-words">{batch || t("noBatch")}</span>
            </span>
            {s.status === "active" && (
              <StatusBadge tone="success" label={profile("active")} />
            )}
            {s.status === "inactive" && (
              <StatusBadge label={profile("inactive")} />
            )}
            {s.status === "revoked" && (
              <StatusBadge tone="danger" label={profile("revoked")} />
            )}
            {group && (
              <span className="rounded-full bg-brand-tint px-3 py-1 text-sm font-semibold text-brand">
                {group}
              </span>
            )}
          </div>
        </section>

        <StudentProfileTabs
          initialTab={tab === "attendance" ? "attendance" : undefined}
          attendance={
            tab === "attendance" ? <StudentAttendanceHistory
              studentId={id}
              month={month}
              currentMonth={today.slice(0, 7)}
              rows={allMarks.slice(0, HISTORY_ROW_LIMIT)}
              sessions={sessionList?.data ?? []}
              truncated={truncated}
            /> : undefined
          }
        >
          <Card className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <span className="icon-tile">
                <ContactRound
                  className="size-6"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </span>
              <h2 className="type-section text-ink">{profile("contact")}</h2>
            </div>
            <dl className="grid grid-cols-1 gap-5 border-t border-line pt-4 sm:grid-cols-2">
              {row(
                t("fields.parentName"),
                myClass.role === "teacher" && !contact?.parent_name
                  ? groups("parentHidden")
                  : contact?.parent_name,
              )}
              {row(
                t("fields.parentPhone"),
                myClass.role === "teacher" && !contact?.parent_phone
                  ? groups("parentHidden")
                  : contact?.parent_phone,
              )}
              {row(t("fields.batch"), batch)}
              {row(groups("title"), group || groups("none"))}
              {row(t("studentId"), code)}
            </dl>
            <p className="rounded-xl bg-field p-3 text-sm text-ink-soft">
              {t("studentIdHelp")}
            </p>
          </Card>
        </StudentProfileTabs>
      </PageContainer>
    </>
  );
}
