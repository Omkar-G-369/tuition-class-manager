import 'server-only'
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicEnv } from '../security/env';

export const createClient = async() => {
    const env = getPublicEnv();
    const cookieStore = await cookies();

    return createServerClient(env.supabaseUrl, env.supabasePublishableKey, {
        cookies: {
            getAll() {
                return cookieStore.getAll()
            },

            setAll(cookiesToSet) {
                try{
                    for(const { name, value, options } of cookiesToSet) {
                        cookieStore.set(name, value, options)
                    }
                } catch {

                }
            },

        },
    });
}