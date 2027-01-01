'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireOwnerClass } from '@/lib/auth/authorized-class';
import { parseUuid } from '@/lib/shared/ids';
import { timetableDbError } from '@/lib/timetable/timetable-schemas';

// trimmed, 1..40 characters, no control characters (the database checks the same)
const nameSchema = z.string().trim().min(1).max(40).regex(/^[^\u0000-\u001f\u007f]+$/);

function fail(code: string): never {
  redirect('/app/subjects?error=' + code);
}

export async function createSubject(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const name = nameSchema.safeParse(formData.get('name'));
  if (!name.success) fail('invalid_input');
  const { data, error } = await supabase.from('subjects').insert({ class_id: myClass.id, name: name.data }).select('id');
  if (error) fail(timetableDbError(error));
  if (data?.length !== 1) fail('not_allowed');
  revalidatePath('/app/timetable');
  redirect('/app/subjects?saved=1');
}

export async function archiveSubject(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const id = parseUuid(formData.get('id'));
  if (!id) fail('not_allowed');
  const { data, error } = await supabase
    .from('subjects')
    .update({ archived_at: new Date().toISOString() })
    .eq('class_id', myClass.id)
    .eq('id', id)
    .is('archived_at', null)
    .select('id');
  if (error) fail(timetableDbError(error)); // 55006 = still used by a timetable slot
  if (data?.length !== 1) fail('not_allowed');
  revalidatePath('/app/timetable');
  redirect('/app/subjects?saved=1');
}