import { NextRequest, NextResponse } from "next/server";
import { isPublicPath, loginRedirectPath } from "./lib/auth/auth-rules";
import { refreshSession } from "./lib/supabase/proxy";
import { buildCsp } from "./lib/security/csp";

const supabaseOrigin = (): string | undefined => {
    try {
        return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').origin
    } catch {
        return undefined
    }
}

export const proxy = async(request: NextRequest) => {
    const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
    const csp = buildCsp({ nonce, isDev: process.env.NODE_ENV === "development", supabaseOrigin: supabaseOrigin()});

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-nonce', nonce);
    requestHeaders.set('Content-Security-Policy', csp);

    let response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set('Content-Security-Policy', csp);

    let signedIn = false;
    try {
      ({ signedIn } = await refreshSession(request, response));
    } catch {
      signedIn = false;
    }

    const { pathname } = request.nextUrl;
    if(!signedIn && !isPublicPath(pathname)) {
        const url = request.nextUrl.clone();
        const target = new URL(loginRedirectPath(pathname), url);
        url.pathname = target.pathname;
        url.search = target.search;
        const redirect = NextResponse.redirect(url);
        redirect.headers.set('Content-Security-Policy', csp);

        for(const c of redirect.cookies.getAll()) redirect.cookies.set(c);

        response = redirect
    }

    return response
}


export const config = {
  matcher: [
    {
      // everything except static files and prefetches
      source: '/((?!api|_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|icons/).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
