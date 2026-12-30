"use server";

import { requireUser } from "@/lib/auth/auth";
import { getMyClass } from "@/lib/classes/classes";
import { parseUuid } from "@/lib/shared/ids";
import {
  StudentFormState,
  StudentFormValues,
} from "@/lib/students/student-form-state";
import {
  isRemoveConfirmed,
  revokeDbErrorCode,
} from "@/lib/students/student-remove";
import {
  parseCreateStudentResult,
  studentDbErrorCode,
} from "@/lib/students/student-rpc";
import {
  CONSENT_TEXT_VERSION,
  parseStudent,
} from "@/lib/students/student-schemas";
import { redirect } from "next/navigation";

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

export const createStudent = async (
  previous: StudentFormState,
  formData: FormData,
): Promise<StudentFormState> => {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();

  if (!myClass) redirect("/app/new-class");

  const values: StudentFormValues = {
    name: text(formData.get("name")),
    parentName: text(formData.get("parentName")),
    parentPhone: text(formData.get("parentPhone")),
    batchId: text(formData.get("batchId")),
    groupId: text(formData.get("groupId")),
  };

  const fail = (
    error: StudentFormState["error"],
    duplicateNames: string[] = [],
  ): StudentFormState => ({
    error,
    duplicateNames,
    values,
  });

  if (myClass.role !== "owner") return fail("not_allowed");
  const parsed = parseStudent({ ...values, consent: formData.get("consent") });
  if (!parsed.ok) return fail(parsed.error);
  if (parsed.data.groupId) {
    const { data: group, error } = await supabase.from('student_groups').select('id')
      .eq('class_id', myClass.id).eq('id', parsed.data.groupId).is('archived_at', null).maybeSingle();
    if (error || !group) return fail('group_invalid');
  }

  const confirmDuplicate =
    formData.get("confirmDuplicate") === "true" &&
    previous.duplicateNames.length > 0 &&
    previous.values.name === values.name &&
    previous.values.parentPhone === values.parentPhone;

  const { data, error } = await supabase.rpc("create_class_student", {
    p_class: myClass.id,
    p_name: parsed.data.name,
    p_parent_name: parsed.data.parentName ?? null,
    p_parent_phone: parsed.data.parentPhone ?? null,
    p_batch: parsed.data.batchId ?? null,
    p_group: parsed.data.groupId ?? null,
    p_consent_version: CONSENT_TEXT_VERSION,
    p_confirm_duplicate: confirmDuplicate,
  });

  if (error) {
    const code = studentDbErrorCode(error);
    if (code === "not_signed_in") redirect("/login");
    return fail(code);
  }

  const result = parseCreateStudentResult(data);
  if (!result) return fail("unknown"); // an answer we do not recognise is not a success
  if (result.status === "duplicate") return fail(null, result.names);

  redirect(`/app/students/${result.enrollmentId}`);
};

export async function revokeStudent(formData: FormData) {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();

  const id = parseUuid(formData.get("id"));
  if (!id) redirect("/app/students");
  const back = `/app/students/${id}`;

  if (myClass?.role !== "owner") redirect(`${back}?error=not_allowed`);

  if (!isRemoveConfirmed(formData.get("confirm"))) redirect(back);

  const { error } = await supabase.rpc("revoke_enrollment", {
    p_class: myClass.id,
    p_enrollment: id,
  });
  
  if (error) {
    const code = revokeDbErrorCode(error);
    if (code === "not_signed_in") redirect("/login");
    if (code === "not_found") redirect("/app/students"); // already removed, or not in your class
    redirect(`${back}?error=${code}`);
  }

  redirect("/app/students");
}
