import { notFound } from "next/navigation";
import { requireOwnerClass } from "@/lib/auth/authorized-class";
import { parseUuid } from "@/lib/shared/ids";
import { getTranslations } from "next-intl/server";
import { AppHeader } from "@/components/layout/AppHeader";
import { PageContainer } from "@/components/ui/PageContainer";
import { Button } from "@/components/ui/Button";
import { updateSlot, deleteSlot } from "@/actions/timetable-actions";
import { TimetableDeleteConfirm } from "@/components/timetable/TimetableDeleteConfirm";

export default async function EditSlot({
  params,
}: {
  params: Promise<{ batchId: string; slotId: string }>;
}) {
  const { supabase, myClass } = await requireOwnerClass(),
    p = await params,
    batchId = parseUuid(p.batchId),
    slotId = parseUuid(p.slotId);
  if (!batchId || !slotId) notFound();
  const [slot, subjects, groups, sessions, teachers] = await Promise.all([
    supabase
      .from("timetable_slots")
      .select(
        "id,batch_id,session_id,weekday,start_time,end_time,subject_id,teacher_id,group_id",
      )
      .eq("class_id", myClass.id)
      .eq("batch_id", batchId)
      .eq("id", slotId)
      .maybeSingle(),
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
      .from("batch_sessions")
      .select("id,name")
      .eq("class_id", myClass.id)
      .eq("batch_id", batchId)
      .is("archived_at", null),
    supabase
      .from("batch_assignments")
      .select("user_id")
      .eq("class_id", myClass.id)
      .eq("batch_id", batchId),
  ]);
  if (slot.error || subjects.error || groups.error || sessions.error || teachers.error)
    throw new Error("Could not load slot");
  if (!slot.data) notFound();
  const teacherIds = [...new Set((teachers.data ?? []).map((row) => row.user_id))];
  const { data: teacherProfiles, error: profilesError } = teacherIds.length
    ? await supabase.from("profiles").select("user_id,display_name").in("user_id", teacherIds)
    : { data: [], error: null };
  if (profilesError) throw new Error("Could not load slot");
  const teacherNames = new Map((teacherProfiles ?? []).map((profile) => [profile.user_id, profile.display_name]));
  const s = slot.data,
    t = await getTranslations("Timetable");
  return (
    <>
      <AppHeader title={t("editSlot")} backHref={"/app/timetable/" + batchId} />
      <PageContainer width="reading">
        <form
          action={updateSlot}
          className="surface-card flex flex-col gap-4 p-4"
        >
          <input type="hidden" name="batchId" value={batchId} />
          <input type="hidden" name="slotId" value={slotId} />
          <input type="hidden" name="sessionId" value={s.session_id} />
          <label>
            {t("weekday")}
            <select
              name="weekday"
              defaultValue={s.weekday}
              className="field-control focus-ring"
            >
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {n}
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
              defaultValue={s.start_time.slice(0, 5)}
              className="field-control focus-ring"
            />
          </label>
          <label>
            {t("end")}
            <input
              name="end"
              type="time"
              required
              defaultValue={s.end_time.slice(0, 5)}
              className="field-control focus-ring"
            />
          </label>
          <label>
            {t("subject")}
            <select
              name="subjectId"
              defaultValue={s.subject_id}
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
            <select
              name="teacherId"
              defaultValue={s.teacher_id ?? ""}
              className="field-control focus-ring"
            >
              <option value="">{t("teacherLater")}</option>
              {teacherIds.map((teacherId) => (
                <option key={teacherId} value={teacherId}>
                  {teacherNames.get(teacherId) ?? t("teacher")}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("group")}
            <select
              name="groupId"
              defaultValue={s.group_id ?? ""}
              className="field-control focus-ring"
            >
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
        <TimetableDeleteConfirm action={deleteSlot} batchId={batchId} slotId={slotId} label={t("deleteSlot")} confirmText={t("deleteTitle")} />
      </PageContainer>
    </>
  );
}
