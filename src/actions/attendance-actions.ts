"use server";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { parseUuid } from "@/lib/shared/ids";
import {
  parseAttendanceDate,
  todayIST,
  readAttendanceEntries,
} from "@/lib/attendance/attendance-schemas";
import { parseGroupFilter, groupValue } from "@/lib/groups/group-filter";
import { requireUserClass } from "@/lib/auth/authorized-class";
import { notifyOwnersAttendanceSaved } from '@/lib/push/notify';

export async function saveAttendance(formData: FormData) {
  const { supabase, myClass } = await requireUserClass();
  const batch = parseUuid(formData.get("batchId"));
  const session = parseUuid(formData.get("sessionId"));
  const date = parseAttendanceDate(formData.get("date"));
  const filter = parseGroupFilter(formData.get("group"));
  if (!batch || !session || !date || date > todayIST())
    redirect("/app/attendance");
  const params = new URLSearchParams({ date, group: groupValue(filter) });
  const back = (error?: string) => {
    if (error) params.set("error", error);
    return `/app/attendance/${batch}/${session}?${params}`;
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
  const { data: sessionRow, error: sessionError } = await supabase
    .from("batch_sessions")
    .select("id")
    .eq("class_id", myClass.id)
    .eq("batch_id", batch)
    .eq("id", session)
    .is("archived_at", null)
    .maybeSingle();
  if (sessionError || !sessionRow) redirect(back("not_allowed"));
  const { error } = await supabase.rpc("mark_session_attendance", {
    p_session: session,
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
  // after(): the notification is sent once the teacher already has their answer, so saving never waits for it
  const absent = entries.filter(entry => entry.status === 'absent').length;
  after(() => notifyOwnersAttendanceSaved({ supabase, classId: myClass.id, batchId: batch, sessionId: session, date, absent }));
  redirect(back() + "&saved=1");
}
