'use server';

import { parseSignOutScope } from "@/lib/auth/auth-rules";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const signOut = async(formData: FormData) => {
    const scope = parseSignOutScope(formData.get('scope'));
    const supabase = await createClient();
    await supabase.auth.signOut({ scope });
    redirect('/login');
}