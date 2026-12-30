import { NextResponse, type NextRequest } from "next/server";
import { inviteCookieOptions, INVITE_COOKIE } from "@/lib/team/invite-cookie";
import { parseInviteToken } from "@/lib/team/invite-schemas";
import { redirectTarget } from "@/lib/auth/safe-redirect";
import { getPublicEnv } from "@/lib/security/env";

export function GET(request: NextRequest) {
    const response = NextResponse.redirect(redirectTarget(getPublicEnv().siteOrigin, '/join/accept'), 303);
    response.headers.set('Referrer-Policy', 'no-referrer');
    response.headers.set('Cache-Control', 'no-store');

    const token = parseInviteToken(request.nextUrl.searchParams.get('token'));

    if(token) response.cookies.set(INVITE_COOKIE, token, inviteCookieOptions());

    return response;

}