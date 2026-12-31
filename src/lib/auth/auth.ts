import 'server-only'
import { createClient } from "../supabase/server";
import { redirect } from 'next/navigation';
import { cache } from 'react';

// Share verification and the client within one server render only.
// React discards this cache between requests. getUser still verifies with Supabase.
export const requireUser = cache(async() => {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if(error || !data.user) redirect('/login');
    return { supabase, user: data.user };
});
