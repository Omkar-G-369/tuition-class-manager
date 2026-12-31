import 'server-only';
import { z } from 'zod';
import type { createClient } from '@/lib/supabase/server';

const uuid = z.string().uuid();
const rowsSchema = z.array(z.object({
  enrollment_id: uuid,
  parent_name: z.string().nullable(),
  parent_phone: z.string().nullable(),
}));

export async function getParentContacts(supabase: Awaited<ReturnType<typeof createClient>>, classId: string, ids: string[]) {
  if (ids.length > 100 || !uuid.safeParse(classId).success || !z.array(uuid).safeParse(ids).success)
    throw new Error('Invalid contact request');
  if (!ids.length) return [];
  const { data, error } = await supabase.rpc('get_parent_contacts', { p_class: classId, p_enrollments: ids });
  if (error) throw new Error('Could not load parent contacts');
  const parsed = rowsSchema.safeParse(data);
  if (!parsed.success || parsed.data.some(row => !ids.includes(row.enrollment_id)))
    throw new Error('Invalid contact response');
  return parsed.data;
}
