import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth/auth';
import { timed } from '@/lib/dev/timing';

export const requireProfile = cache(() => timed('requireProfile', async () => {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.from('profiles').select('user_id').eq('user_id', user.id).maybeSingle();
  if (error) throw new Error('Could not check profile');
  if (!data) redirect('/app/profile');
  return data;
}));
