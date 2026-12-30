export const INVITE_COOKIE = 'cp_invite';

const ONE_HOUR_SECONDS = 60 * 60;

export function inviteCookieOptions(){
    return {
        httpOnly: true,
        sameSite: 'lax' as const,
        secure:  process.env.NODE_ENV === 'production',
        path: '/join',
        maxAge: ONE_HOUR_SECONDS
    }
}