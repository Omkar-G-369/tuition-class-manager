import { createBrowserClient } from "@supabase/ssr";
import { getPublicEnv } from "../security/env";

export const createClient = () => {
    const env = getPublicEnv();
    return createBrowserClient(env.supabaseUrl, env.supabasePublishableKey)
}