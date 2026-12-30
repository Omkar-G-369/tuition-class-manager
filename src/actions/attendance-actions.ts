"use server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/auth";
import { getMyClass } from "@/lib/classes/classes";
import { parseUuid } from "@/lib/shared/ids";
import {
  parseAttendanceDate,
  readAttendanceEntries,
} from "@/lib/attendance/attendance-schemas";
import { parseGroupFilter, groupValue } from "@/lib/groups/group-filter";
import { requireUserClass } from "./shared/AuthorizedClass";

export async function saveAttendance(formData: FormData) {
  const { supabase, myClass } = await requireUserClass();
  const batch = parseUuid(formData.get("batchId"));
  const date = parseAttendanceDate(formData.get("date"));
  const filter = parseGroupFilter(formData.get("group"));
  if (!batch || !date) redirect("/app/attendance");
  const params = new URLSearchParams({ date, group: groupValue(filter) });
  const back = (error?: string) => {
    if (error) params.set("error", error);
    return `/app/attendance/${batch}?${params}`;
  };
  const entries = readAttendanceEntries(formData);
  if (!entries) redirect(back("invalid"));
  const { data: batchRow, error: batchError } = await supabase
    .from("batches")
    .select("id")
    .eq("class_id", myClass.id)
    .eq("id", batch)
    .maybeSingle();
  if (batchError || !batchRow) redirect(back("not_allowed"));
  const { data: students, error: studentError } = await supabase
    .from("enrollments")
    .select("id")
    .eq("class_id", myClass.id)
    .eq("batch_id", batch)
    .eq("status", "active")
    .in(
      "id",
      entries.map((e) => e.enrollment_id),
    );
  if (studentError || students?.length !== entries.length)
    redirect(back("not_allowed"));
  const { error } = await supabase.rpc("mark_attendance", {
    p_batch: batch,
    p_date: date,
    p_entries: entries,
  });
  if (error)
    redirect(
      back(
        error.code === "42501"
          ? "not_allowed"
          : error.code === "22023"
            ? "invalid"
            : "unknown",
      ),
    );
  redirect(back());
}
