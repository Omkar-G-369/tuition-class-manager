import 'server-only';
import { requireUser } from '@/lib/auth/auth';
import { getMyClass } from '@/lib/classes/classes';
import { redirect } from 'next/navigation';

export async function requireOwnerClass() {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();
  if (!myClass) redirect('/app/new-class');
  if (myClass.role !== 'owner') redirect('/app/more');
  return { supabase, myClass };
}

export async function requireUserClass() {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();
  if (!myClass) redirect('/app/new-class');
  return { supabase, myClass };
}
