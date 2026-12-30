import { NextRequest, NextResponse } from "next/server";
import { redirectTarget } from "@/lib/auth/safe-redirect";
import { parseAuthCode } from "@/lib/auth/auth-schemas";
import { createClient } from "@/lib/supabase/server";
import { getPublicEnv } from "@/lib/security/env";


export async function GET(request: NextRequest) {
    const { siteOrigin } = getPublicEnv();
    const params = request.nextUrl.searchParams;
    const fail = () => NextResponse.redirect(new URL('/login?error=auth', siteOrigin));

    const code = parseAuthCode(params.get('code'));
    if(!code) return fail();

    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if(error) return fail();

    return NextResponse.redirect(redirectTarget(siteOrigin, params.get('next')));
}