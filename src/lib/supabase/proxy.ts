// Session refresh used by src/proxy.ts on every page request.
// 1. Reads the sign-in cookies. 2. If the access token is old, gets a fresh one. 3. Writes new cookies.
// It uses getClaims() (cheap: checks the token signature, no network call most of the time).
// It is NOT the final security check: /app/layout.tsx and every server action call getUser(),
// which asks Supabase directly and notices a signed-out or removed user.
import { createServerClient } from '@supabase/ssr';
import type { NextRequest, NextResponse } from 'next/server';
import { getPublicEnv } from '@/lib/security/env';

export type SessionResult = { signedIn: boolean };

export async function refreshSession(request: NextRequest, response: NextResponse): Promise<SessionResult> {
  const env = getPublicEnv();

  const supabase = createServerClient(env.supabaseUrl, env.supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, cacheHeaders) {
        // new cookies must go on the response so the browser stores them
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        // and the "do not cache" headers, so a shared cache never serves one person's cookies to another
        for (const [key, value] of Object.entries(cacheHeaders ?? {})) response.headers.set(key, value);
      },
    },
  });

  // Do not put any code between createServerClient and getClaims (Supabase requirement).
  const { data, error } = await supabase.auth.getClaims();
  return { signedIn: !error && !!data?.claims?.sub };
}