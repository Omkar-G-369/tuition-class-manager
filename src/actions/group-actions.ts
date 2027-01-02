"use server";

import { redirect } from "next/navigation";
import {
  groupDbErrorCode,
  parseGroupId,
  parseGroupName,
} from "@/lib/groups/group-schemas";
import { requireOwnerClass } from "@/lib/auth/authorized-class";

function fail(code: string): never {
  redirect(`/app/groups?error=${code}`);
}

export async function loadGroupBatches() {
  const { supabase, myClass } = await requireOwnerClass();
  const { data, error } = await supabase
    .from("batches")
    .select("id,name")
    .eq("class_id", myClass.id)
    .is("archived_at", null)
    .order("name");
  if (error) throw new Error("Could not load batches");
  return data ?? [];
}

export async function loadGroupBatchStudents(value: string) {
  const { supabase, myClass } = await requireOwnerClass();
  const batchId = parseGroupId(value);
  if (!batchId) throw new Error("Invalid batch");
  const { data, error } = await supabase
    .from("enrollments")
    .select("id,display_name,group_id")
    .eq("class_id", myClass.id)
    .eq("batch_id", batchId)
    .eq("status", "active")
    .order("display_name")
    .order("id")
    .limit(100);
  if (error) throw new Error("Could not load students");
  return data ?? [];
}

export async function createGroup(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const parsed = parseGroupName({ name: formData.get("name") });
  if (!parsed.ok) fail(parsed.error);
  const { data, error } = await supabase
    .from("student_groups")
    .insert({ class_id: myClass.id, name: parsed.name })
    .select("id");
  if (error) fail(groupDbErrorCode(error));
  if (!data?.length) fail("not_allowed");
  redirect("/app/groups");
}

export async function renameGroup(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const id = parseGroupId(formData.get("id"));
  const parsed = parseGroupName({ name: formData.get("name") });
  if (!id) fail("not_allowed");
  if (!parsed.ok) fail(parsed.error);
  const { data, error } = await supabase
    .from("student_groups")
    .update({ name: parsed.name })
    .eq("class_id", myClass.id)
    .eq("id", id)
    .is("archived_at", null)
    .select("id");
  if (error) fail(groupDbErrorCode(error));
  if (!data?.length) fail("not_allowed");
  redirect("/app/groups");
}

export async function archiveGroup(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const id = parseGroupId(formData.get("id"));
  if (!id) fail("not_allowed");
  const { data, error } = await supabase
    .from("student_groups")
    .update({ archived_at: new Date().toISOString() })
    .eq("class_id", myClass.id)
    .eq("id", id)
    .is("archived_at", null)
    .select("id");
  if (error) fail(groupDbErrorCode(error));
  if (!data?.length) fail("not_allowed");
  redirect("/app/groups");
}

export async function assignStudentsToGroup(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const groupId = parseGroupId(formData.get("groupId"));
  const batchId = parseGroupId(formData.get("batchId"));
  const studentIds = [
    ...new Set(
      formData
        .getAll("studentId")
        .filter((id): id is string => typeof id === "string"),
    ),
  ];
  if (
    !groupId ||
    !batchId ||
    !studentIds.length ||
    studentIds.length > 100 ||
    studentIds.some((id) => !parseGroupId(id))
  )
    fail("not_allowed");
  const { data, error } = await supabase
    .from("enrollments")
    .update({ group_id: groupId })
    .eq("class_id", myClass.id)
    .eq("batch_id", batchId)
    .eq("status", "active")
    .in("id", studentIds)
    .select("id");
  if (error) fail(groupDbErrorCode(error));
  if (data?.length !== studentIds.length) fail("not_allowed");
  redirect("/app/groups");
}
