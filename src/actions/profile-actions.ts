'use server';

import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth/auth';
import { parseProfile } from '@/lib/profile/profile-schemas';
import { profileDbErrorCode } from '@/lib/profile/profile-rpc';
import type { ProfileFormState } from '@/lib/profile/profile-form-state';

export async function saveProfile(_previous: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const { supabase } = await requireUser();
  const read = (key: string) => typeof formData.get(key) === 'string' ? formData.get(key) as string : '';
  const values = { name: read('name'), phone: read('phone') };
  const parsed = parseProfile(values);
  if (!parsed.ok) return { error: parsed.error, values };
  const { error } = await supabase.rpc('set_my_profile', { p_name: parsed.data.name, p_phone: parsed.data.phone });
  if (error) return { error: profileDbErrorCode(error), values };
  redirect('/app');
}
