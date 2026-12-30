"use server";

import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth/auth';
import { getMyClass } from '@/lib/classes/classes';
import { parseStudent } from '@/lib/students/student-schemas';
import { parseUuid } from '@/lib/shared/ids';
import type { StudentFormState, StudentFormValues } from '@/lib/students/student-form-state';
import { studentDbErrorCode } from '@/lib/students/student-rpc';

const text = (value: FormDataEntryValue | null) => typeof value === 'string' ? value : '';

// Match the normalization used by the enrollment trigger.
const normalizedName = (name: string) => name.trim().normalize('NFKC').replace(/\s+/g, ' ').toLowerCase();
const normalizedPhone = (phone: string) => phone.replace(/\D/g, '').slice(-10);

export async function updateStudent(
  enrollmentId: string,
  previous: StudentFormState,
  formData: FormData,
): Promise<StudentFormState> {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();
  const values: StudentFormValues = {
    name: text(formData.get('name')),
    parentName: text(formData.get('parentName')),
    parentPhone: text(formData.get('parentPhone')),
    batchId: text(formData.get('batchId')),
    groupId: text(formData.get('groupId')),
  };
  const fail = (error: StudentFormState['error'], duplicateNames: string[] = []): StudentFormState =>
    ({ error, duplicateNames, values });

  const id = parseUuid(enrollmentId);
  if (!id || !myClass || myClass.role !== 'owner') return fail('not_allowed');

  const parsed = parseStudent({ ...values, consent: formData.get('consent') });
  if (!parsed.ok) return fail(parsed.error);

  const { data: existing, error: loadError } = await supabase.from('enrollments')
    .select('id, batch_id, status')
    .eq('id', id).eq('class_id', myClass.id).neq('status', 'revoked').maybeSingle();
  if (loadError || !existing) return fail('not_allowed');

  if (parsed.data.batchId && parsed.data.batchId !== existing.batch_id) {
    const { data: batch, error } = await supabase.from('batches').select('id')
      .eq('id', parsed.data.batchId).eq('class_id', myClass.id).is('archived_at', null).maybeSingle();
    if (error || !batch) return fail('batch_invalid');
  }
  if (parsed.data.groupId) {
    const { data: group, error } = await supabase.from('student_groups').select('id')
      .eq('class_id', myClass.id).eq('id', parsed.data.groupId).is('archived_at', null).maybeSingle();
    if (error || !group) return fail('group_invalid');
  }

  const phone = normalizedPhone(parsed.data.parentPhone ?? '');
  const confirmed = formData.get('confirmDuplicate') === 'true'
    && previous.duplicateNames.length > 0
    && previous.values.name === values.name
    && previous.values.parentPhone === values.parentPhone;
  if (phone && !confirmed) {
    const { data: matches, error } = await supabase.from('enrollments')
      .select('display_name')
      .eq('class_id', myClass.id)
      .eq('name_norm', normalizedName(parsed.data.name))
      .eq('parent_phone_norm', phone)
      .neq('id', id).neq('status', 'revoked').limit(5);
    if (error) return fail('unknown');
    if (matches?.length) return fail(null, matches.map(row => row.display_name));
  }

  const { data: updated, error } = await supabase.from('enrollments').update({
    display_name: parsed.data.name,
    parent_name: parsed.data.parentName ?? null,
    parent_phone: parsed.data.parentPhone ?? null,
    batch_id: parsed.data.batchId ?? null,
    group_id: parsed.data.groupId ?? null,
  }).eq('id', id).eq('class_id', myClass.id).neq('status', 'revoked').select('id').maybeSingle();

  if (error) return fail(studentDbErrorCode(error));
  if (!updated) return fail('not_allowed');
  redirect(`/app/students/${id}`);
}
