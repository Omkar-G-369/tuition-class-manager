'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { notifyTeacherAssigned } from '@/lib/push/notify';
import { requireOwnerClass } from '@/lib/auth/authorized-class';
import { parseBatchId, parseSlotForm, parseSlotId, parseWeekday, timetableDbError } from '@/lib/timetable/timetable-schemas';

// "never" written out on purpose: only then does TypeScript know that code after
// `if (!parsed) back(...)` is unreachable and `parsed` is safe to use. (An arrow function cannot promise this.)
function back(batch: string | null, error: string): never {
  // the batch id is checked BEFORE it is put into an address: a value like "../../login" must never get through
  redirect(batch ? `/app/timetable/${batch}?error=${error}` : `/app/timetable?error=${error}`);
}

export async function createSlot(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const batch = parseBatchId(formData.get('batchId'));
  if (!batch) back(null, 'invalid_input');
  const parsed = parseSlotForm(
    {
      sessionId: formData.get('sessionId'),
      weekdays: formData.getAll('weekday'),
      start: formData.get('start'),
      end: formData.get('end'),
      subjectId: formData.get('subjectId'),
      teacherId: formData.get('teacherId') ?? '',
      groupId: formData.get('groupId') ?? '',
    },
    true,
  );
  if (!parsed) back(batch, 'invalid_input');
  // one insert with many rows: the database applies all of them or none
  const { data, error } = await supabase
    .from('timetable_slots')
    .insert(
      parsed.weekdays.map((weekday) => ({
        class_id: myClass.id,
        batch_id: batch,
        session_id: parsed.sessionId,
        weekday,
        start_time: parsed.start,
        end_time: parsed.end,
        subject_id: parsed.subjectId,
        teacher_id: parsed.teacherId,
        group_id: parsed.groupId,
      })),
    )
    .select('id');
  if (error) back(batch, timetableDbError(error));
  if (data?.length !== parsed.weekdays.length) back(batch, 'not_allowed');
  const newTeacher = parsed.teacherId;
  if (newTeacher) after(() => notifyTeacherAssigned({ supabase, classId: myClass.id, teacherId: newTeacher, kind: 'timetable' }));
  revalidatePath('/app/timetable');
  redirect(`/app/timetable/${batch}?saved=1`);
}

export async function updateSlot(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const batch = parseBatchId(formData.get('batchId'));
  if (!batch) back(null, 'invalid_input');
  const id = parseSlotId(formData.get('slotId'));
  const parsed = parseSlotForm(
    {
      sessionId: formData.get('sessionId'),
      weekdays: [formData.get('weekday')],
      start: formData.get('start'),
      end: formData.get('end'),
      subjectId: formData.get('subjectId'),
      teacherId: formData.get('teacherId') ?? '',
      groupId: formData.get('groupId') ?? '',
    },
    false,
  );
  if (!id || !parsed) back(batch, 'invalid_input');
  const { data, error } = await supabase
    .from('timetable_slots')
    .update({
      weekday: parsed.weekdays[0],
      start_time: parsed.start,
      end_time: parsed.end,
      subject_id: parsed.subjectId,
      teacher_id: parsed.teacherId,
      group_id: parsed.groupId,
    })
    .eq('class_id', myClass.id)
    .eq('batch_id', batch)
    .eq('id', id)
    .select('id');
  if (error) back(batch, timetableDbError(error));
  if (data?.length !== 1) back(batch, 'not_allowed'); // zero rows = not yours / not found (no error is raised)
  const newTeacher = parsed.teacherId;
  if (newTeacher) after(() => notifyTeacherAssigned({ supabase, classId: myClass.id, teacherId: newTeacher, kind: 'timetable' }));
  revalidatePath('/app/timetable');
  redirect(`/app/timetable/${batch}?saved=1`);
}

export async function deleteSlot(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const batch = parseBatchId(formData.get('batchId'));
  if (!batch) back(null, 'invalid_input');
  const id = parseSlotId(formData.get('slotId'));
  if (!id) back(batch, 'invalid_input');
  const { data, error } = await supabase
    .from('timetable_slots')
    .delete()
    .eq('class_id', myClass.id)
    .eq('batch_id', batch)
    .eq('id', id)
    .select('id, teacher_id');
  if (error) back(batch, timetableDbError(error));
  if (data?.length !== 1) back(batch, 'not_allowed');
  const removedTeacher = typeof data[0]?.teacher_id === 'string' ? data[0].teacher_id : null;
  if (removedTeacher) after(() => notifyTeacherAssigned({ supabase, classId: myClass.id, teacherId: removedTeacher, kind: 'timetable' }));
  revalidatePath('/app/timetable');
  redirect(`/app/timetable/${batch}?saved=1`);
}

export async function copyDaySlots(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const batch = parseBatchId(formData.get('batchId'));
  if (!batch) back(null, 'invalid_input');
  const sourceDay = parseWeekday(formData.get('sourceDay'));
  const targetDay = parseWeekday(formData.get('targetDay'));
  if (!sourceDay || !targetDay || sourceDay === targetDay) back(batch, 'invalid_input');

  const { data: sourceSlots, error: sourceError } = await supabase
    .from('timetable_slots')
    .select('session_id,start_time,end_time,subject_id,teacher_id,group_id')
    .eq('class_id', myClass.id)
    .eq('batch_id', batch)
    .eq('weekday', sourceDay)
    .order('start_time')
    .limit(100);
  if (sourceError) back(batch, timetableDbError(sourceError));
  if (!sourceSlots?.length) back(batch, 'nothing_to_copy');

  const { data, error } = await supabase
    .from('timetable_slots')
    .insert(sourceSlots.map((slot) => ({
      class_id: myClass.id,
      batch_id: batch,
      session_id: slot.session_id,
      weekday: targetDay,
      start_time: slot.start_time,
      end_time: slot.end_time,
      subject_id: slot.subject_id,
      teacher_id: slot.teacher_id,
      group_id: slot.group_id,
    })))
    .select('id');
  if (error) back(batch, timetableDbError(error));
  if (data?.length !== sourceSlots.length) back(batch, 'not_allowed');
  revalidatePath('/app/timetable');
  redirect(`/app/timetable/${batch}?day=${targetDay}&saved=1`);
}
