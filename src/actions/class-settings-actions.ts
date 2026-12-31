'use server';

import { redirect } from 'next/navigation';
import { requireOwnerClass } from '@/lib/auth/authorized-class';
import { parseParentDetails } from '@/lib/classes/parent-settings';
import { revalidatePath } from 'next/cache';

export async function saveParentDetails(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const value = parseParentDetails(formData.get('teacherParentDetails'));
  if (!value) redirect('/app/settings/parent-details?error=invalid');
  const { data, error } = await supabase.from('class_settings')
    .update({ teacher_parent_details: value }).eq('class_id', myClass.id).select('class_id');
  if (error || data?.length !== 1) redirect('/app/settings/parent-details?error=save');
  revalidatePath('/app', 'layout');
  redirect('/app/settings/parent-details?saved=1');
}
