'use server';

import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth/auth';
import { getMyClass } from '@/lib/classes/classes';
import { groupDbErrorCode, parseGroupId, parseGroupName } from '@/lib/groups/group-schemas';
import { requireOwnerClass } from './shared/AuthorizedClass';



function fail(code: string): never { redirect(`/app/groups?error=${code}`); }

export async function createGroup(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const parsed = parseGroupName({ name: formData.get('name') });
  if (!parsed.ok) fail(parsed.error);
  const { data, error } = await supabase.from('student_groups')
    .insert({ class_id: myClass.id, name: parsed.name }).select('id');
  if (error) fail(groupDbErrorCode(error));
  if (!data?.length) fail('not_allowed');
  redirect('/app/groups');
}

export async function renameGroup(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const id = parseGroupId(formData.get('id'));
  const parsed = parseGroupName({ name: formData.get('name') });
  if (!id) fail('not_allowed');
  if (!parsed.ok) fail(parsed.error);
  const { data, error } = await supabase.from('student_groups').update({ name: parsed.name })
    .eq('class_id', myClass.id).eq('id', id).is('archived_at', null).select('id');
  if (error) fail(groupDbErrorCode(error));
  if (!data?.length) fail('not_allowed');
  redirect('/app/groups');
}

export async function archiveGroup(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const id = parseGroupId(formData.get('id'));
  if (!id) fail('not_allowed');
  const { data, error } = await supabase.from('student_groups').update({ archived_at: new Date().toISOString() })
    .eq('class_id', myClass.id).eq('id', id).is('archived_at', null).select('id');
  if (error) fail(groupDbErrorCode(error));
  if (!data?.length) fail('not_allowed');
  redirect('/app/groups');
}
