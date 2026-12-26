import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

// The front door only decides where to send you.
export default async function Home() {
  const { data } = await (await createClient()).auth.getUser();
  redirect(data.user ? '/app/new-class' : '/login');
}