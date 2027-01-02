import { Layers, Plus, Archive } from "lucide-react";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth/auth";
import { getMyClass } from "@/lib/classes/classes";
import { parseGroupFormError } from "@/lib/groups/group-schemas";
import {
  createGroup,
  renameGroup,
  archiveGroup,
} from "@/actions/group-actions";
import { AppHeader } from "@/components/layout/AppHeader";
import { PageContainer } from "@/components/ui/PageContainer";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageIntro } from "@/components/ui/PageIntro";
import { FieldError } from "@/components/ui/FieldError";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { GroupStudentPicker } from "@/components/groups/GroupStudentPicker";

export default async function GroupsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();
  if (myClass?.role !== "owner") redirect("/app/more");
  const t = await getTranslations("Groups");
  const error = parseGroupFormError((await searchParams).error);
  const { data: groups, error: loadError } = await supabase
    .from("student_groups")
    .select("id, name")
    .eq("class_id", myClass.id)
    .is("archived_at", null)
    .order("name")
    .order("id");
  if (loadError) throw new Error("Could not load groups");
  const { data: batches, error: batchError } = await supabase
    .from("batches")
    .select("id,name")
    .eq("class_id", myClass.id)
    .is("archived_at", null)
    .order("name");
  if (batchError) throw new Error("Could not load batches");
  const { data: students, error: studentError } = await supabase
    .from("enrollments")
    .select("id,display_name,batch_id,group_id")
    .eq("class_id", myClass.id)
    .eq("status", "active")
    .order("display_name")
    .limit(500);
  if (studentError) throw new Error("Could not load students");
  const rows = await Promise.all(
    (groups ?? []).map(async (group) => {
      const { count, error } = await supabase
        .from("enrollments")
        .select("id", { count: "exact", head: true })
        .eq("class_id", myClass.id)
        .eq("group_id", group.id)
        .eq("status", "active");
      if (error) throw new Error("Could not count students");
      return { ...group, count: count ?? 0 };
    }),
  );
  return (
    <>
      <AppHeader title={t("title")} backHref="/app/more" />
      <PageContainer width="reading" className="page-enter">
        <PageIntro
          title={t("title")}
          description={t("intro")}
          icon={<Layers className="size-6" />}
        />
        {error && (
          <FieldError id="group-error" message={t(`errors.${error}`)} />
        )}
        <form
          action={createGroup}
          className="surface-card flex flex-col gap-3 p-4"
        >
          <label htmlFor="new-group" className="font-semibold text-ink">
            {t("newName")}
          </label>
          <input
            id="new-group"
            name="name"
            required
            maxLength={40}
            className="field-control focus-ring"
          />
          <SubmitButton label={t("create")} pendingLabel={t("creating")} />
        </form>
        {rows.length === 0 ? (
          <EmptyState
            icon={<Layers className="size-6" aria-hidden="true" />}
            message={t("empty")}
          />
        ) : (
          rows.map((group) => (
            <Card key={group.id} className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="break-words text-lg font-bold text-ink">
                  {group.name}
                </h3>
                <span className="rounded-full bg-brand-tint px-3 py-1 text-sm font-semibold text-brand">
                  {t("count", { count: group.count })}
                </span>
              </div>
              <GroupStudentPicker
                groupId={group.id}
                batches={batches ?? []}
                students={students ?? []}
                labels={{
                  add: t("addStudents"),
                  title: t("assignTitle"),
                  choose: t("chooseBatch"),
                  none: t("noStudentsInBatch"),
                  save: t("assignStudents"),
                  saving: t("saving"),
                  close: t("close"),
                }}
              />
              <form action={renameGroup} className="flex flex-col gap-2">
                <input type="hidden" name="id" value={group.id} />
                <label
                  htmlFor={group.id}
                  className="text-sm font-semibold text-ink"
                >
                  {t("newName")}
                </label>
                <input
                  id={group.id}
                  name="name"
                  defaultValue={group.name}
                  required
                  maxLength={40}
                  className="field-control focus-ring"
                />
                <SubmitButton label={t("rename")} pendingLabel={t("saving")} />
              </form>
              <form action={archiveGroup} className="border-t border-line pt-2">
                <input type="hidden" name="id" value={group.id} />
                <button
                  type="submit"
                  className="tap focus-ring flex items-center gap-2 rounded-xl px-3 py-2 font-semibold text-danger"
                >
                  <Archive className="size-5" aria-hidden="true" />
                  {t("archive")}
                </button>
              </form>
            </Card>
          ))
        )}
      </PageContainer>
    </>
  );
}
