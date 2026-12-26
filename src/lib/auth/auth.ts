import 'server-only'
import { createClient } from "../supabase/server";
import { redirect } from 'next/navigation';

export const requireUser = async() => {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if(error || !data.user) redirect('/login');
    return { supabase, user: data.user };
}