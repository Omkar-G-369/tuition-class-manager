import { notFound } from "next/navigation";
import { requireOwnerClass } from "@/lib/auth/authorized-class";
import { parseUuid } from "@/lib/shared/ids";
import { getLocale, getTranslations } from "next-intl/server";
import { AppHeader } from "@/components/layout/AppHeader";
import { PageContainer } from "@/components/ui/PageContainer";
import { Button } from "@/components/ui/Button";
import { createSlot } from "@/actions/timetable-actions";
import { parseWeekday } from "@/lib/timetable/timetable-schemas";
import { weekdayName } from "@/lib/timetable/timetable-view";
import { Banner } from "@/components/ui/Banner";
import { Plus } from "lucide-react";

export default async function NewSlot({
  params,
  searchParams,
}: {
  params: Promise<{ batchId: string }>;
  searchParams: Promise<{ day?: string }>;
}) {
  const { supabase, myClass } = await requireOwnerClass(),
    id = parseUuid((await params).batchId);
  if (!id) notFound();
  const [batch, sessions, subjects, groups, teachers] = await Promise.all([
    supabase
      .from("batches")
      .select("id,name")
      .eq("class_id", myClass.id)
      .eq("id", id)
      .is("archived_at", null)
      .maybeSingle(),
    supabase
      .from("batch_sessions")
      .select("id,name,weekdays")
      .eq("class_id", myClass.id)
      .eq("batch_id", id)
      .is("archived_at", null),
    supabase
      .from("subjects")
      .select("id,name")
      .eq("class_id", myClass.id)
      .is("archived_at", null),
    supabase
      .from("student_groups")
      .select("id,name")
      .eq("class_id", myClass.id)
      .is("archived_at", null),
    supabase
      .from("batch_assignments")
      .select("user_id")
      .eq("class_id", myClass.id)
      .eq("batch_id", id),
  ]);
  if (!batch.data) notFound();
  if (sessions.error || subjects.error || groups.error || teachers.error)
    throw new Error("Could not load slot form");
  const teacherIds = [
    ...new Set((teachers.data ?? []).map((row) => row.user_id)),
  ];
  const { data: teacherProfiles, error: profilesError } = teacherIds.length
    ? await supabase
        .from("profiles")
        .select("user_id,display_name")
        .in("user_id", teacherIds)
    : { data: [], error: null };
  if (profilesError) throw new Error("Could not load slot form");
  const teacherNames = new Map(
    (teacherProfiles ?? []).map((profile) => [
      profile.user_id,
      profile.display_name,
    ]),
  );

  const local = await getLocale();
  const sub = await getTranslations("Subjects");

  const t = await getTranslations("Timetable"),
    day = parseWeekday((await searchParams).day) ?? 1;
  return (
    <>
      <AppHeader title={t("newSlot")} backHref={"/app/timetable/" + id} />
      <PageContainer width="reading">
        {subjects.data.length === 0 && (
          <Banner tone="warning" title={sub('title')}>
            <p>{t('noSubjectsSlot')}</p>
            <Button href="/app/subjects" variant="outline" size="sm" className="mt-3">
              <Plus className="size-4" aria-hidden="true" />{sub('add')}
            </Button>
          </Banner>
        )}
        <form
          action={createSlot}
          className="surface-card flex flex-col gap-4 p-4"
        >
          <input type="hidden" name="batchId" value={id} />
          <label>
            {t("session")}
            <select
              name="sessionId"
              required
              className="field-control focus-ring"
            >
              {sessions.data?.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("pickDays")}
            <select
              name="weekday"
              defaultValue={day}
              className="field-control focus-ring"
            >
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {weekdayName(n, local)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("start")}
            <input
              name="start"
              type="time"
              required
              className="field-control focus-ring"
            />
          </label>
          <label>
            {t("end")}
            <input
              name="end"
              type="time"
              required
              className="field-control focus-ring"
            />
          </label>
          <label>
            {t("subject")}
            <select
              name="subjectId"
              required
              className="field-control focus-ring"
            >
              {subjects.data?.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("teacher")}
            <select name="teacherId" className="field-control focus-ring">
              <option value="">{t("teacherLater")}</option>
              {teacherIds.map((teacherId) => (
                <option key={teacherId} value={teacherId}>
                  {teacherNames.get(teacherId)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("group")}
            <select name="groupId" className="field-control focus-ring">
              <option value="">{t("everyone")}</option>
              {groups.data?.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit">{t("save")}</Button>
        </form>
      </PageContainer>
    </>
  );
}
