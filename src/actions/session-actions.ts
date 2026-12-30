'use server';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth/auth';
import { getMyClass } from '@/lib/classes/classes';
import { parseUuid } from '@/lib/shared/ids';
import { parseSessionForm, sessionDbErrorCode } from '@/lib/sessions/session-schemas';

async function requireOwnerClass() {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();
  if (myClass?.role !== 'owner') redirect('/app/batches');
  return { supabase, myClass };
}
export async function saveSession(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const batch = parseUuid(formData.get('batchId'));
  const rawId = formData.get('sessionId');
  const id = rawId ? parseUuid(rawId) : null;
  if (!batch || (rawId && !id)) redirect('/app/batches');
  const path = `/app/batches/${batch}/sessions`;
  const parsed = parseSessionForm({ name: formData.get('name'), weekdays: formData.getAll('weekdays'),
    start: formData.get('start'), end: formData.get('end') });
  if (!parsed) redirect(path + '?error=invalid');
  const { data: b, error: batchError } = await supabase.from('batches').select('id')
    .eq('class_id', myClass.id).eq('id', batch).maybeSingle();
  if (batchError || !b) redirect('/app/batches');
  const values = { name: parsed.name, weekdays: parsed.weekdays, start_time: parsed.start, end_time: parsed.end };
  if (id) {
    const { data, error } = await supabase.from('batch_sessions').update(values)
      .eq('class_id', myClass.id).eq('batch_id', batch).eq('id', id).is('archived_at', null).select('id');
    if (error || !data?.length) redirect(path + '?error=' + sessionDbErrorCode(error ?? { code: '42501' }));
  } else {
    const { error } = await supabase.from('batch_sessions').insert({ class_id: myClass.id, batch_id: batch, ...values });
    if (error) redirect(path + '?error=' + sessionDbErrorCode(error));
  }
  redirect(path + '?saved=1');
}
export async function archiveSession(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const batch = parseUuid(formData.get('batchId'));
  const id = parseUuid(formData.get('sessionId'));
  if (!batch || !id) redirect('/app/batches');
  const path = `/app/batches/${batch}/sessions`;
  const { data, error } = await supabase.from('batch_sessions').update({ archived_at: new Date().toISOString() })
    .eq('class_id', myClass.id).eq('batch_id', batch).eq('id', id).is('archived_at', null).select('id');
  if (error || !data?.length) redirect(path + '?error=' + sessionDbErrorCode(error ?? { code: '42501' }));
  redirect(path + '?saved=1');
}
